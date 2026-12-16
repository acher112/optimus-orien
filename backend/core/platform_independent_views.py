from datetime import datetime, time, timedelta
from decimal import Decimal, InvalidOperation
import logging

from django.db import transaction
from django.db.models.deletion import ProtectedError
from django.db.models import Avg, Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError as APIValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.independent_views import _make_independent_credentials_receipt
from core.models import (
    IndependentAnnouncement,
    IndependentAnnouncementRead,
    IndependentAssessment,
    IndependentAttendance,
    IndependentBehaviourRecord,
    IndependentClassroom,
    IndependentDiscussionPost,
    IndependentEnrollment,
    IndependentFeeInvoice,
    IndependentGrade,
    IndependentGroupProject,
    IndependentHomework,
    IndependentHomeworkSubmission,
    IndependentParentMeetingSlot,
    IndependentRemedialWorksheet,
    IndependentResourceFolder,
    IndependentResourceItem,
    IndependentSeatingPlan,
    IndependentStudentGroup,
    IndependentStudyBuddyPair,
    IndependentTeacherProfile,
    IndependentTeacherPayment,
    SupportAccessGrant,
    IndependentTutorBooking,
    User,
)
from core.services.student_credentials import generate_temporary_password
from core.subscription_views import _is_platform_admin


PLAN_NAMES = {
    'free': '30-Day Free Trial',
    'trial': '30-Day Free Trial',
    'standard': 'Standard Tutor',
    'premium': 'Premium Academy',
    'custom': 'Custom Plan',
}
logger = logging.getLogger(__name__)

STATUS_DISPLAY = {
    'active': 'Active',
    'trial': '30-Day Trial',
    'past_due': 'Past Due',
    'limited': 'Limited (Read-Only)',
    'suspended': 'Suspended',
}


def _resolve_teacher_plan_info(teacher, profile, now):
    plan_code = (profile.plan_code if profile and profile.plan_code else 'free').lower()
    sub_status = (profile.subscription_status if profile and profile.subscription_status else 'active').lower()
    is_trial = plan_code in ('free', 'trial', 'no_plan') or sub_status == 'trial'
    plan_name = PLAN_NAMES.get(plan_code, plan_code.title())

    start_dt = profile.created_at if profile else teacher.date_joined
    days_passed = max(0, (now - start_dt).days) if start_dt else 0

    paid_until = profile.paid_until if profile else None
    if paid_until:
        days_remaining = max(0, (paid_until - now).days)
        is_expired = paid_until < now
    else:
        days_remaining = max(0, 30 - days_passed) if is_trial else None
        is_expired = False

    return {
        'plan_code': plan_code,
        'plan_name': plan_name,
        'status': sub_status,
        'status_display': STATUS_DISPLAY.get(sub_status, sub_status.capitalize()),
        'is_trial': is_trial,
        'is_expired': is_expired,
        'paid_until': paid_until.isoformat() if paid_until else None,
        'days_passed': days_passed,
        'days_remaining': days_remaining,
        'max_students': profile.max_students if profile else None,
        'admin_notes': profile.admin_notes if profile else '',
    }


def _parse_optional_decimal(val):
    if val is None or str(val).strip() == '':
        return None
    try:
        return Decimal(str(val).strip())
    except (InvalidOperation, ValueError):
        raise APIValidationError({'rate': f"Invalid numeric value: {val}"})


def _get_independent_teacher_or_404(teacher_id):
    return get_object_or_404(
        User.objects.select_related('independent_teacher_profile').distinct(),
        Q(role='teacher', is_independent=True)
        | Q(independent_teacher_profile__isnull=False)
        | Q(independent_classrooms__isnull=False),
        id=teacher_id,
    )


def _cleanup_orphaned_independent_user(u):
    if not u or u.is_superuser or u.role == 'platform_admin':
        return
    if not getattr(u, 'is_independent', False) or u.school_id or u.organisation_id:
        return
    if u.role == 'student':
        if not IndependentEnrollment.objects.filter(student_user=u).exists():
            u.delete()
    elif u.role == 'parent':
        if not IndependentEnrollment.objects.filter(guardian_user=u).exists():
            u.delete()


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def platform_admin_independent_teachers_list(request):
    """
    Platform admin directory of all Independent Teachers & Private Tutors,
    their profiles, plans, classrooms, enrolled students, and tuition billing totals.
    """
    if not _is_platform_admin(request.user):
        raise PermissionDenied("Platform administration access required.")

    now = timezone.now()
    teachers = (
        User.objects.filter(
            Q(role='teacher', is_independent=True)
            | Q(independent_teacher_profile__isnull=False)
            | Q(independent_classrooms__isnull=False)
        )
        .distinct()
        .select_related('independent_teacher_profile')
        .order_by('-date_joined')
    )

    results = []
    kpis = {
        'total_teachers': 0,
        'verified_teachers': 0,
        'public_teachers': 0,
        'active_teachers': 0,
        'trial_teachers': 0,
        'suspended_teachers': 0,
        'total_classrooms': 0,
        'total_enrollments': 0,
        'total_unique_students': 0,
        'total_assessments': 0,
        'total_homeworks': 0,
        'total_tuition_billed': Decimal('0.00'),
        'total_tuition_collected': Decimal('0.00'),
        'total_teacher_plan_revenue_usd': Decimal('0.00'),
    }
    global_unique_student_ids = set()

    for t in teachers:
        profile = getattr(t, 'independent_teacher_profile', None)
        plan_info = _resolve_teacher_plan_info(t, profile, now)

        cls_qs = IndependentClassroom.objects.filter(teacher=t)
        active_cls_count = cls_qs.filter(archived=False).count()
        archived_cls_count = cls_qs.filter(archived=True).count()

        enroll_qs = IndependentEnrollment.objects.filter(classroom__teacher=t)
        active_enroll_count = enroll_qs.filter(status='active').count()
        total_enroll_count = enroll_qs.count()
        teacher_unique_students = set(
            enroll_qs.filter(status='active').values_list('student_user_id', flat=True)
        )
        global_unique_student_ids.update(teacher_unique_students)

        assessments_count = IndependentAssessment.objects.filter(classroom__teacher=t).count()
        homeworks_count = IndependentHomework.objects.filter(classroom__teacher=t).count()
        attendance_count = IndependentAttendance.objects.filter(classroom__teacher=t).count()
        bookings_count = IndependentTutorBooking.objects.filter(teacher=t).count()

        inv_qs = IndependentFeeInvoice.objects.filter(classroom__teacher=t)
        tuition_billed = inv_qs.aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        tuition_paid = inv_qs.filter(status='paid').aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        tuition_unpaid = inv_qs.filter(status__in=['unpaid', 'overdue']).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        teacher_plan_revenue = IndependentTeacherPayment.objects.filter(
            teacher=t, status='paid', currency='USD'
        ).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')

        is_verified = bool(profile.is_verified) if profile else False
        is_public = bool(profile.is_publicly_discoverable) if profile else False

        kpis['total_teachers'] += 1
        if is_verified:
            kpis['verified_teachers'] += 1
        if is_public:
            kpis['public_teachers'] += 1
        if plan_info['status'] == 'suspended' or not t.is_active:
            kpis['suspended_teachers'] += 1
        elif plan_info['is_trial']:
            kpis['trial_teachers'] += 1
        elif plan_info['status'] == 'active':
            kpis['active_teachers'] += 1
        kpis['total_classrooms'] += active_cls_count
        kpis['total_enrollments'] += active_enroll_count
        kpis['total_assessments'] += assessments_count
        kpis['total_homeworks'] += homeworks_count
        kpis['total_tuition_billed'] += tuition_billed
        kpis['total_tuition_collected'] += tuition_paid

        results.append({
            'teacher_id': t.id,
            'username': t.username,
            'first_name': t.first_name,
            'last_name': t.last_name,
            'name': t.get_full_name() or t.username,
            'email': t.email or '',
            'is_active': t.is_active,
            'date_joined': t.date_joined.isoformat() if t.date_joined else None,
            'last_login': t.last_login.isoformat() if t.last_login else None,
            'headline': profile.headline if profile else '',
            'bio': profile.bio if profile else '',
            'qualification': profile.qualification if profile else '',
            'phone_number': profile.phone_number if profile else '',
            'whatsapp_number': profile.whatsapp_number if profile else '',
            'mode': profile.mode if profile else 'both',
            'currency': profile.currency if profile else 'USD',
            'hourly_rate': str(profile.hourly_rate) if (profile and profile.hourly_rate is not None) else '',
            'monthly_rate': str(profile.monthly_rate) if (profile and profile.monthly_rate is not None) else '',
            'subjects_offered': profile.subjects_offered if profile else [],
            'grades_offered': profile.grades_offered if profile else [],
            'is_verified': is_verified,
            'is_publicly_discoverable': is_public,
            'classrooms_count': active_cls_count,
            'archived_classrooms_count': archived_cls_count,
            'active_students': active_enroll_count,
            'unique_students': len(teacher_unique_students),
            'total_enrollments': total_enroll_count,
            'assessments_count': assessments_count,
            'homeworks_count': homeworks_count,
            'attendance_count': attendance_count,
            'bookings_count': bookings_count,
            'tuition_billed': str(tuition_billed),
            'tuition_paid': str(tuition_paid),
            'tuition_unpaid': str(tuition_unpaid),
            'teacher_plan_revenue_usd': str(teacher_plan_revenue),
            **plan_info,
        })

    kpis['total_unique_students'] = len(global_unique_student_ids)
    kpis['total_tuition_billed'] = str(kpis['total_tuition_billed'])
    kpis['total_tuition_collected'] = str(kpis['total_tuition_collected'])
    kpis['total_teacher_plan_revenue_usd'] = str(
        IndependentTeacherPayment.objects.filter(status='paid', currency='USD')
        .aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
    )

    return Response({'results': results, 'kpis': kpis})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def platform_admin_independent_teacher_detail(request, teacher_id):
    """
    Full inspection payload for an Independent Teacher: account, profile, plan,
    classrooms, enrolled students, assessments, homeworks, invoices, and bookings.
    """
    if not _is_platform_admin(request.user):
        raise PermissionDenied("Platform administration access required.")

    teacher = _get_independent_teacher_or_404(teacher_id)
    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=teacher)
    now = timezone.now()
    plan_info = _resolve_teacher_plan_info(teacher, profile, now)

    classrooms = (
        IndependentClassroom.objects.filter(teacher=teacher)
        .annotate(
            active_students=Count('enrollments', filter=Q(enrollments__status='active'), distinct=True),
            total_students=Count('enrollments', distinct=True),
            assessments_count=Count('assessments', distinct=True),
            homeworks_count=Count('homeworks', distinct=True),
            attendance_count=Count('attendance_records', distinct=True),
        )
        .order_by('archived', '-created_at')
    )

    enrollments = (
        IndependentEnrollment.objects.filter(classroom__teacher=teacher)
        .select_related('classroom', 'student_user', 'guardian_user')
        .order_by('-enrolled_at')
    )

    assessments = (
        IndependentAssessment.objects.filter(classroom__teacher=teacher)
        .select_related('classroom')
        .order_by('-date', '-created_at')[:30]
    )

    homeworks = (
        IndependentHomework.objects.filter(classroom__teacher=teacher)
        .select_related('classroom')
        .annotate(submissions_count=Count('submissions'))
        .order_by('-due_date', '-created_at')[:30]
    )

    invoices = (
        IndependentFeeInvoice.objects.filter(classroom__teacher=teacher)
        .select_related('classroom', 'student_user')
        .order_by('-due_date', '-created_at')[:50]
    )

    bookings = IndependentTutorBooking.objects.filter(teacher=teacher).select_related('requester').order_by('-created_at')[:30]

    students_payload = []
    for e in enrollments:
        att_total = IndependentAttendance.objects.filter(classroom=e.classroom, student_user=e.student_user).count()
        att_present = IndependentAttendance.objects.filter(
            classroom=e.classroom, student_user=e.student_user, status__in=['present', 'late']
        ).count()
        att_rate = round((att_present / att_total * 100), 1) if att_total > 0 else None
        avg_score = IndependentGrade.objects.filter(
            assessment__classroom=e.classroom, student_user=e.student_user, score__isnull=False
        ).aggregate(avg=Avg('score'))['avg']

        students_payload.append({
            'enrollment_id': e.id,
            'student_user_id': e.student_user_id,
            'student_name': e.student_name,
            'username': e.student_user.username,
            'admission_number': e.admission_number or f"IND-{e.student_user_id}",
            'classroom_id': e.classroom_id,
            'classroom_name': e.classroom.name,
            'classroom_code': e.classroom.code,
            'guardian_name': e.guardian_name,
            'guardian_phone': e.guardian_phone,
            'guardian_email': e.guardian_email,
            'monthly_fee': str(e.monthly_fee),
            'status': e.status,
            'user_active': e.student_user.is_active,
            'attendance_rate': att_rate,
            'grade_average': round(float(avg_score), 1) if avg_score is not None else None,
            'notes': e.notes,
            'enrolled_at': e.enrolled_at.isoformat(),
        })

    return Response({
        'teacher': {
            'teacher_id': teacher.id,
            'username': teacher.username,
            'first_name': teacher.first_name,
            'last_name': teacher.last_name,
            'name': teacher.get_full_name() or teacher.username,
            'email': teacher.email or '',
            'is_active': teacher.is_active,
            'date_joined': teacher.date_joined.isoformat() if teacher.date_joined else None,
            'last_login': teacher.last_login.isoformat() if teacher.last_login else None,
        },
        'profile': {
            'headline': profile.headline,
            'bio': profile.bio,
            'qualification': profile.qualification,
            'phone_number': profile.phone_number,
            'whatsapp_number': profile.whatsapp_number,
            'mode': profile.mode,
            'currency': profile.currency,
            'hourly_rate': str(profile.hourly_rate) if profile.hourly_rate is not None else '',
            'monthly_rate': str(profile.monthly_rate) if profile.monthly_rate is not None else '',
            'subjects_offered': profile.subjects_offered,
            'grades_offered': profile.grades_offered,
            'is_verified': profile.is_verified,
            'is_publicly_discoverable': profile.is_publicly_discoverable,
        },
        'subscription': plan_info,
        'classrooms': [
            {
                'id': c.id,
                'name': c.name,
                'code': c.code,
                'grade': c.grade,
                'subject': c.subject,
                'curriculum': c.curriculum,
                'academic_year': c.academic_year,
                'schedule': c.schedule,
                'capacity': c.capacity,
                'archived': c.archived,
                'active_students': c.active_students,
                'total_students': c.total_students,
                'assessments_count': c.assessments_count,
                'homeworks_count': c.homeworks_count,
                'attendance_count': c.attendance_count,
                'created_at': c.created_at.isoformat(),
            }
            for c in classrooms
        ],
        'students': students_payload,
        'assessments': [
            {
                'id': a.id,
                'title': a.title,
                'assessment_type': a.assessment_type,
                'classroom_name': a.classroom.name,
                'date': a.date.isoformat(),
                'max_marks': str(a.max_marks),
                'published': a.published,
            }
            for a in assessments
        ],
        'homeworks': [
            {
                'id': h.id,
                'title': h.title,
                'classroom_name': h.classroom.name,
                'due_date': h.due_date.isoformat(),
                'total_points': str(h.total_points),
                'submissions_count': h.submissions_count,
            }
            for h in homeworks
        ],
        'invoices': [
            {
                'id': inv.id,
                'invoice_number': inv.invoice_number,
                'title': inv.title,
                'classroom_name': inv.classroom.name,
                'student_name': inv.student_user.get_full_name() or inv.student_user.username,
                'amount': str(inv.amount),
                'currency': inv.currency,
                'due_date': inv.due_date.isoformat(),
                'status': inv.status,
                'receipt_number': inv.receipt_number,
                'paid_at': inv.paid_at.isoformat() if inv.paid_at else None,
            }
            for inv in invoices
        ],
        'bookings': [
            {
                'id': b.id,
                'student_name': b.student_name,
                'subject': b.subject,
                'preferred_time': b.preferred_time,
                'status': b.status,
                'message': b.message,
                'created_at': b.created_at.isoformat(),
            }
            for b in bookings
        ],
    })


@api_view(['POST', 'PATCH', 'PUT'])
@permission_classes([IsAuthenticated])
def platform_admin_independent_teacher_update(request, teacher_id):
    """
    Platform admin updates an independent teacher's account, tutor profile,
    verification/public listing, plan, subscription status, expiry, or student cap.
    """
    if not _is_platform_admin(request.user):
        raise PermissionDenied("Platform administration access required.")

    teacher = _get_independent_teacher_or_404(teacher_id)
    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=teacher)
    data = request.data or {}

    with transaction.atomic():
        if 'name' in data and str(data['name']).strip():
            parts = str(data['name']).strip().split(' ', 1)
            teacher.first_name = parts[0][:150]
            teacher.last_name = (parts[1] if len(parts) > 1 else '')[:150]
        if 'first_name' in data:
            teacher.first_name = str(data['first_name']).strip()[:150]
        if 'last_name' in data:
            teacher.last_name = str(data['last_name']).strip()[:150]

        if 'email' in data and str(data['email']).strip():
            email_val = str(data['email']).strip().lower()[:254]
            if email_val != (teacher.email or '').lower():
                if User.objects.filter(email__iexact=email_val).exclude(id=teacher.id).exists():
                    raise APIValidationError({'email': 'Email is already in use by another account.'})
                teacher.email = email_val

        if 'username' in data and str(data['username']).strip():
            uname = str(data['username']).strip()[:150]
            if uname.lower() != teacher.username.lower():
                if User.objects.filter(username__iexact=uname).exclude(id=teacher.id).exists():
                    raise APIValidationError({'username': 'Username is already taken.'})
                teacher.username = uname

        if 'is_active' in data:
            teacher.is_active = bool(data['is_active'])

        if 'new_password' in data and str(data['new_password']).strip():
            new_pwd = str(data['new_password']).strip()
            if len(new_pwd) < 8:
                raise APIValidationError({'new_password': 'Password must be at least 8 characters.'})
            teacher.set_password(new_pwd)

        teacher.save()

        for field in ('headline', 'bio', 'qualification', 'phone_number', 'whatsapp_number', 'mode', 'currency', 'admin_notes'):
            if field in data and data[field] is not None:
                setattr(profile, field, str(data[field]).strip())

        if 'is_verified' in data:
            profile.is_verified = bool(data['is_verified'])
        if 'is_publicly_discoverable' in data:
            profile.is_publicly_discoverable = bool(data['is_publicly_discoverable'])
        if 'hourly_rate' in data:
            profile.hourly_rate = _parse_optional_decimal(data['hourly_rate'])
        if 'monthly_rate' in data:
            profile.monthly_rate = _parse_optional_decimal(data['monthly_rate'])
        if 'subjects_offered' in data and isinstance(data['subjects_offered'], list):
            profile.subjects_offered = data['subjects_offered']
        if 'grades_offered' in data and isinstance(data['grades_offered'], list):
            profile.grades_offered = data['grades_offered']

        if 'plan_code' in data and str(data['plan_code']).strip():
            p_code = str(data['plan_code']).strip().lower()
            if p_code in ('free', 'trial', 'standard', 'premium', 'custom'):
                profile.plan_code = 'free' if p_code == 'trial' else p_code

        status_val = data.get('status') or data.get('subscription_status')
        if status_val and str(status_val).strip():
            st = str(status_val).strip().lower()
            if st in ('active', 'trial', 'past_due', 'limited', 'suspended'):
                profile.subscription_status = st

        if data.get('extend_days'):
            try:
                days = int(data['extend_days'])
                base_time = profile.paid_until if (profile.paid_until and profile.paid_until > timezone.now()) else timezone.now()
                profile.paid_until = base_time + timedelta(days=days)
                if profile.subscription_status in ('past_due', 'limited', 'suspended'):
                    profile.subscription_status = 'active'
            except (ValueError, TypeError):
                pass
        elif 'paid_until' in data:
            val = data['paid_until']
            if val is None or str(val).strip() in ('', 'null', 'None'):
                profile.paid_until = None
            else:
                dt = parse_datetime(str(val).strip())
                if not dt:
                    d = parse_date(str(val).strip())
                    if d:
                        dt = timezone.make_aware(datetime.combine(d, time(23, 59, 59)))
                if dt:
                    profile.paid_until = dt

        if 'max_students' in data:
            ms = data['max_students']
            if ms is None or str(ms).strip() in ('', 'null', 'None'):
                profile.max_students = None
            else:
                try:
                    profile.max_students = max(1, int(ms))
                except (ValueError, TypeError):
                    raise APIValidationError({'max_students': 'Student limit must be a positive integer.'})

        profile.save()

    return Response({
        'ok': True,
        'message': f"Independent teacher '{teacher.get_full_name() or teacher.username}' updated successfully.",
        'teacher_id': teacher.id,
        'subscription': _resolve_teacher_plan_info(teacher, profile, timezone.now()),
    })


@api_view(['DELETE', 'POST'])
@permission_classes([IsAuthenticated])
def platform_admin_independent_teacher_delete(request, teacher_id):
    """
    Safely deletes an independent teacher, their classrooms, and all associated
    independent classroom records without affecting any institutional schools.
    """
    if not _is_platform_admin(request.user):
        raise PermissionDenied("Platform administration access required.")

    teacher = _get_independent_teacher_or_404(teacher_id)
    if teacher.is_superuser or teacher.role == 'platform_admin':
        raise PermissionDenied("Platform administrator accounts cannot be deleted here.")
    teacher_name = teacher.get_full_name() or teacher.username

    cleanup_warnings = []
    try:
        with transaction.atomic():
            classrooms = IndependentClassroom.objects.filter(teacher=teacher)
            enrollments = list(IndependentEnrollment.objects.filter(classroom__in=classrooms).select_related('student_user', 'guardian_user'))
            candidate_users = set()
            for e in enrollments:
                if e.student_user_id:
                    candidate_users.add(e.student_user)
                if e.guardian_user_id:
                    candidate_users.add(e.guardian_user)

            SupportAccessGrant.objects.filter(
                Q(granted_by=teacher) | Q(granted_to=teacher)
            ).delete()
            teacher.delete()
            for u in candidate_users:
                try:
                    with transaction.atomic():
                        _cleanup_orphaned_independent_user(u)
                except ProtectedError as exc:
                    protected_models = sorted({
                        obj._meta.verbose_name for obj in exc.protected_objects
                    })
                    cleanup_warnings.append(
                        'An unused student or guardian account remains because '
                        f"protected records reference it: {', '.join(protected_models)}."
                    )
                    logger.warning(
                        'Could not remove orphaned independent student/guardian user id=%s; protected models: %s',
                        u.pk,
                        ', '.join(protected_models),
                    )
    except ProtectedError as exc:
        protected_models = sorted({
            obj._meta.verbose_name for obj in exc.protected_objects
        })
        return Response({
            'detail': (
                'This account is still referenced by protected records: '
                f"{', '.join(protected_models)}. Resolve those records before deleting."
            ),
        }, status=status.HTTP_409_CONFLICT)

    return Response({
        'ok': True,
        'message': f"Independent teacher '{teacher_name}' and all associated classroom records deleted.",
        'warnings': cleanup_warnings,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def platform_admin_independent_student_action(request, teacher_id, enrollment_id):
    """
    Platform admin actions on a student enrolled under an independent teacher:
    - update / set_status (active, inactive, suspended, completed)
    - reset_password (issues fresh temporary credentials receipt)
    - remove (removes enrollment and cleans up unused independent student account)
    """
    if not _is_platform_admin(request.user):
        raise PermissionDenied("Platform administration access required.")

    teacher = _get_independent_teacher_or_404(teacher_id)
    enrollment = get_object_or_404(
        IndependentEnrollment.objects.select_related('classroom', 'student_user', 'guardian_user'),
        id=enrollment_id,
        classroom__teacher=teacher,
    )
    data = request.data or {}
    action = str(data.get('action', 'update')).strip().lower()

    if action == 'reset_password':
        new_pwd = generate_temporary_password(12)
        enrollment.student_user.set_password(new_pwd)
        enrollment.student_user.is_active = True
        enrollment.student_user.save()
        receipt = _make_independent_credentials_receipt(
            teacher=teacher,
            classroom=enrollment.classroom,
            student_user=enrollment.student_user,
            temporary_password=new_pwd,
            guardian_phone=enrollment.guardian_phone,
        )
        receipt['enrollment_id'] = enrollment.id
        return Response({'ok': True, 'message': 'Student password reset.', 'receipt': receipt})

    if action == 'remove':
        student_user = enrollment.student_user
        guardian_user = enrollment.guardian_user
        student_name = enrollment.student_name
        with transaction.atomic():
            IndependentAttendance.objects.filter(classroom=enrollment.classroom, student_user=student_user).delete()
            IndependentGrade.objects.filter(assessment__classroom=enrollment.classroom, student_user=student_user).delete()
            IndependentHomeworkSubmission.objects.filter(homework__classroom=enrollment.classroom, student_user=student_user).delete()
            IndependentBehaviourRecord.objects.filter(classroom=enrollment.classroom, student_user=student_user).delete()
            IndependentFeeInvoice.objects.filter(classroom=enrollment.classroom, student_user=student_user).delete()
            IndependentRemedialWorksheet.objects.filter(classroom=enrollment.classroom, student_user=student_user).delete()
            enrollment.delete()
            _cleanup_orphaned_independent_user(student_user)
            _cleanup_orphaned_independent_user(guardian_user)
        return Response({'ok': True, 'message': f"Student '{student_name}' removed from classroom."})

    if action in ('update', 'set_status'):
        if 'status' in data and str(data['status']).strip():
            st = str(data['status']).strip().lower()
            if st in ('active', 'inactive', 'suspended', 'completed'):
                enrollment.status = st
                if getattr(enrollment.student_user, 'is_independent', False) and enrollment.student_user.role == 'student':
                    enrollment.student_user.is_active = (st != 'suspended')
                    enrollment.student_user.save(update_fields=['is_active'])
        if 'student_name' in data and str(data['student_name']).strip():
            enrollment.student_name = str(data['student_name']).strip()[:150]
        if 'guardian_name' in data:
            enrollment.guardian_name = str(data['guardian_name']).strip()[:150]
        if 'guardian_phone' in data:
            enrollment.guardian_phone = str(data['guardian_phone']).strip()[:50]
        if 'guardian_email' in data:
            enrollment.guardian_email = str(data['guardian_email']).strip().lower()[:150]
        if 'notes' in data:
            enrollment.notes = str(data['notes']).strip()
        if 'monthly_fee' in data and str(data['monthly_fee']).strip() != '':
            enrollment.monthly_fee = _parse_optional_decimal(data['monthly_fee']) or Decimal('0.00')
        enrollment.save()
        return Response({'ok': True, 'message': f"Enrollment for '{enrollment.student_name}' updated.", 'status': enrollment.status})

    raise APIValidationError({'action': f"Unsupported student action '{action}'."})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def platform_admin_independent_classroom_action(request, teacher_id, classroom_id):
    """
    Platform admin actions on an independent teacher's classroom:
    - archive / unarchive / update / delete
    """
    if not _is_platform_admin(request.user):
        raise PermissionDenied("Platform administration access required.")

    teacher = _get_independent_teacher_or_404(teacher_id)
    classroom = get_object_or_404(IndependentClassroom, id=classroom_id, teacher=teacher)
    data = request.data or {}
    action = str(data.get('action', 'update')).strip().lower()

    if action == 'archive':
        classroom.archived = True
        classroom.save(update_fields=['archived'])
        return Response({'ok': True, 'message': f"Classroom '{classroom.name}' archived.", 'archived': True})

    if action == 'unarchive':
        classroom.archived = False
        classroom.save(update_fields=['archived'])
        return Response({'ok': True, 'message': f"Classroom '{classroom.name}' restored.", 'archived': False})

    if action == 'delete':
        cls_name = classroom.name
        with transaction.atomic():
            enrollments = list(classroom.enrollments.select_related('student_user', 'guardian_user'))
            IndependentHomeworkSubmission.objects.filter(homework__classroom=classroom).delete()
            IndependentGrade.objects.filter(assessment__classroom=classroom).delete()
            classroom.delete()
            for e in enrollments:
                _cleanup_orphaned_independent_user(e.student_user)
                _cleanup_orphaned_independent_user(e.guardian_user)
        return Response({'ok': True, 'message': f"Classroom '{cls_name}' deleted."})

    if action == 'update':
        for field in ('name', 'subject', 'grade', 'curriculum', 'academic_year', 'schedule'):
            if field in data and data[field] is not None:
                setattr(classroom, field, str(data[field]).strip())
        if 'capacity' in data and str(data['capacity']).strip():
            try:
                classroom.capacity = max(1, int(data['capacity']))
            except (ValueError, TypeError):
                raise APIValidationError({'capacity': 'Capacity must be a positive integer.'})
        classroom.save()
        return Response({'ok': True, 'message': f"Classroom '{classroom.name}' updated."})

    raise APIValidationError({'action': f"Unsupported classroom action '{action}'."})
