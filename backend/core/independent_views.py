import io
import re
import urllib.parse
from decimal import Decimal
from collections import defaultdict
from datetime import date, datetime, timedelta

from django.db import transaction
from django.db.models import Avg, Count, Q, Max, Min
from django.http import HttpResponse, Http404
from django.utils import timezone
from django.utils.crypto import get_random_string
from django.contrib.auth import login

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError as APIValidationError

from reportlab.lib import pagesizes, colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas

from core.models import (
    User, Student, Notification, IndependentTeacherProfile, IndependentClassGroup, IndependentClassroom,
    IndependentEnrollment, IndependentAttendance, IndependentAssessment,
    IndependentGrade, IndependentHomework, IndependentHomeworkSubmission,
    IndependentBehaviourRecord, IndependentDiscussionPost,
    IndependentStudyBuddyPair, IndependentFeeInvoice,
    IndependentRemedialWorksheet, IndependentTutorBooking,
    IndependentParentMeetingSlot, IndependentResourceFolder,
    IndependentResourceItem, IndependentAnnouncement,
    IndependentAnnouncementRead, IndependentSeatingPlan,
    IndependentStudentGroup, IndependentGroupProject,
    IndependentStudentTodo, IndependentStudySession, IndependentStudyGoal
)
from core.services.student_credentials import (
    generate_temporary_password, generate_student_username
)
from core.services.entitlements import all_features_free
from core.services.independent_teacher_payments import (
    cancel_teacher_plan_subscription,
    create_teacher_plan_checkout,
    teacher_plan_prices,
    verify_teacher_plan_payment,
)
from core.services.payments.base import PaymentProviderError
from core.views import user_payload


DEFAULT_INDEPENDENT_BANDS = [
    {'min_percent': '90.00', 'max_percent': '100.00', 'letter': 'A+', 'grade_point': '4.00', 'description': 'Outstanding Performance'},
    {'min_percent': '80.00', 'max_percent': '89.99', 'letter': 'A', 'grade_point': '3.70', 'description': 'Excellent Achievement'},
    {'min_percent': '70.00', 'max_percent': '79.99', 'letter': 'B', 'grade_point': '3.00', 'description': 'Good Understanding'},
    {'min_percent': '60.00', 'max_percent': '69.99', 'letter': 'C', 'grade_point': '2.00', 'description': 'Satisfactory Progress'},
    {'min_percent': '40.00', 'max_percent': '59.99', 'letter': 'D', 'grade_point': '1.00', 'description': 'Passing Grade'},
    {'min_percent': '0.00', 'max_percent': '39.99', 'letter': 'F', 'grade_point': '0.00', 'description': 'Needs Remedial Support'},
]


def _default_independent_criteria():
    return {
        'id': 1,
        'name': 'Standard Teacher Criteria (60/20/15/5)',
        'school_id': 0,
        'school_name': 'Independent Teacher Studio',
        'is_default': True,
        'passing_percentage': '40.00',
        'exam_weight': '60.00',
        'homework_weight': '20.00',
        'classwork_weight': '15.00',
        'attendance_weight': '5.00',
        'custom_components': [],
        'custom_presets': [],
        'description': 'Default evaluation breakdown: 60% Exams, 20% Homework, 15% Classwork/Quizzes, 5% Attendance.',
        'bands': list(DEFAULT_INDEPENDENT_BANDS),
        'updated_at': timezone.now().isoformat(),
    }


def _get_independent_criteria_list(teacher):
    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=teacher)
    sched = profile.availability_schedule if isinstance(profile.availability_schedule, dict) else {}
    scales = sched.get('exam_criteria')
    if not isinstance(scales, list) or len(scales) == 0:
        scales = [_default_independent_criteria()]
        sched = dict(sched)
        sched['exam_criteria'] = scales
        profile.availability_schedule = sched
        profile.save(update_fields=['availability_schedule'])
    return profile, scales


def _get_active_independent_criteria(teacher):
    _, scales = _get_independent_criteria_list(teacher)
    return next((s for s in scales if s.get('is_default')), scales[0])


def _map_pct_to_band(pct, criteria):
    if pct is None:
        return None
    bands = criteria.get('bands') or DEFAULT_INDEPENDENT_BANDS
    sorted_bands = sorted(bands, key=lambda b: float(b.get('min_percent', 0)), reverse=True)
    for b in sorted_bands:
        mn = float(b.get('min_percent', 0))
        mx = float(b.get('max_percent', 100))
        if mn <= pct <= mx:
            return b
    # Fallback by min_percent threshold
    for b in sorted_bands:
        if pct >= float(b.get('min_percent', 0)):
            return b
    return sorted_bands[-1] if sorted_bands else None


def _compute_independent_student_composite(criteria, exam_pct, hw_pct, cw_pct, att_pct):
    """
    Computes weighted composite percentage using active teacher exam criteria.
    Only components with available data or attendance contribute; when none of
    exam/hw/cw/att have data, returns None.
    """
    ew = float(criteria.get('exam_weight', 60) or 0)
    hw_w = float(criteria.get('homework_weight', 20) or 0)
    cw_w = float(criteria.get('classwork_weight', 15) or 0)
    att_w = float(criteria.get('attendance_weight', 5) or 0)

    parts = []
    if exam_pct is not None and ew > 0:
        parts.append((exam_pct, ew))
    if hw_pct is not None and hw_w > 0:
        parts.append((hw_pct, hw_w))
    if cw_pct is not None and cw_w > 0:
        parts.append((cw_pct, cw_w))
    if att_pct is not None and att_w > 0:
        parts.append((att_pct, att_w))

    if not parts:
        return None
    total_w = sum(w for _, w in parts)
    if total_w <= 0:
        return None
    score = sum(val * w for val, w in parts) / total_w
    return round(score, 1)


def _session_hours_from_schedule(schedule):
    """Hours in one class sitting, parsed from a schedule like 'Mon/Wed 16:00-17:30'."""
    matches = re.findall(r'(\d{1,2}):(\d{2})', schedule or '')
    if len(matches) >= 2:
        start = int(matches[0][0]) * 60 + int(matches[0][1])
        end = int(matches[1][0]) * 60 + int(matches[1][1])
        if end > start:
            return round((end - start) / 60.0, 2)
    return 1.0


def _time_to_minutes(t_str):
    try:
        parts = str(t_str or '').strip().split(':')
        return int(parts[0]) * 60 + int(parts[1])
    except Exception:
        return None


def _generate_classroom_code(subject_prefix="IC"):
    """Generates unique readable join code like IC-7K9A2."""
    prefix = re.sub(r'[^A-Z0-9]', '', (subject_prefix or 'IC').upper()[:3]) or 'IC'
    while True:
        suffix = get_random_string(5, allowed_chars='23456789ABCDEFGHJKLMNPQRSTUVWXYZ')
        code = f"{prefix}-{suffix}"
        if not IndependentClassroom.objects.filter(code=code).exists():
            return code


def _make_independent_credentials_receipt(teacher, classroom, student_user, temporary_password, guardian_phone=''):
    """
    Constructs the credentials receipt dictionary formatted for the Independent Classroom Ecosystem,
    including direct WhatsApp sharing link and PDF slip download endpoint.
    """
    teacher_name = teacher.get_full_name() or teacher.username
    student_name = student_user.get_full_name() or student_user.username
    school_brand = f"{teacher_name}'s Independent Academy"

    receipt = {
        'school_name': school_brand,
        'campus_code': classroom.code,
        'student_id': student_user.id,
        'admission_number': f"IND-{student_user.id}",
        'student_name': student_name,
        'class_name': classroom.name,
        'section': classroom.grade or 'Independent',
        'class_teacher_name': teacher_name,
        'academic_year': classroom.academic_year or 'Current Session',
        'username': student_user.username,
        'temporary_password': temporary_password,
        'login_url': '/login',
        'issued_date': timezone.localdate().isoformat(),
        'issued_by': teacher_name,
        'instructions': 'Sign in to Optimus Orien with your official username and password to access your classroom, learning materials, and homework. You can change it later in your profile.',
        'warning': 'Keep credentials private. You can change it later in your profile.',
        'guardian_phone': guardian_phone,
    }

    # WhatsApp Shareable message
    clean_phone = re.sub(r'[^0-9]', '', guardian_phone or '')
    msg_lines = [
        f"🎓 *Optimus Orien — Student Login Credentials*",
        f"━━━━━━━━━━━━━━━━━━━━━━",
        f"Class: *{classroom.name}* ({classroom.code})",
        f"Teacher: *{teacher_name}*",
        f"Student: *{student_name}*",
        f"Username: `{student_user.username}`",
        f"Temporary Password: `{temporary_password}`",
        f"Login Link: https://optimusorien.com/login",
        f"━━━━━━━━━━━━━━━━━━━━━━",
        f"Please save these credentials safely. Your child can use them to submit homework, view assessments, and join classroom discussions."
    ]
    encoded_text = urllib.parse.quote("\n".join(msg_lines))
    receipt['whatsapp_url'] = f"https://wa.me/{clean_phone}?text={encoded_text}" if clean_phone else f"https://api.whatsapp.com/send?text={encoded_text}"

    return receipt


# ============================================================================
# 1. AUTHENTICATION & TEACHER REGISTRATION
# ============================================================================

def _issue_teacher_verification(user, profile, request):
    import secrets
    from django.conf import settings
    from django.core.signing import TimestampSigner
    from core.services.email_service import send_teacher_verification_email

    code = f"{secrets.randbelow(900000) + 100000}"
    profile.email_verification_code = code
    profile.email_verification_sent_at = timezone.now()
    profile.save(update_fields=['email_verification_code', 'email_verification_sent_at'])

    token = TimestampSigner(salt='teacher-email-verify').sign(f"{user.id}:{code}")
    origin = (request.META.get('HTTP_ORIGIN') or '').strip().rstrip('/')
    base_url = origin or getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:5173').rstrip('/')
    verify_url = f"{base_url}/login?verify_email={urllib.parse.quote(token)}"
    return send_teacher_verification_email(user, code, verify_url)


@api_view(['POST'])
@permission_classes([AllowAny])
def independent_teacher_register(request):
    """
    Allows independent teachers and tutors to register directly without institutional approval.
    Creates User (role='teacher', is_independent=True) and IndependentTeacherProfile.
    """
    data = request.data
    first_name = str(data.get('first_name', '')).strip()
    last_name = str(data.get('last_name', '')).strip()
    email = str(data.get('email', '')).strip().lower()
    username = str(data.get('username', '')).strip()
    password = str(data.get('password', '')).strip()
    headline = str(data.get('headline', '')).strip()
    qualification = str(data.get('qualification', '')).strip()
    phone = str(data.get('phone', '')).strip()

    if not first_name or not last_name:
        raise APIValidationError({'name': 'First and last name are required.'})
    if not email:
        raise APIValidationError({'email': 'Email is required.'})
    if not password or len(password) < 8:
        raise APIValidationError({'password': 'Password must be at least 8 characters long.'})

    if not username:
        base_username = re.sub(r'[^a-zA-Z0-9]', '', email.split('@')[0]) or 'teacher'
        username = base_username
        count = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}{count}"
            count += 1
    elif User.objects.filter(username__iexact=username).exists():
        raise APIValidationError({'username': 'Username already taken.'})

    if User.objects.filter(email__iexact=email).exists():
        raise APIValidationError({'email': 'Email already registered.'})

    with transaction.atomic():
        user = User(
            username=username,
            email=email,
            first_name=first_name,
            last_name=last_name,
            role='teacher',
            is_independent=True,
            is_active=True
        )
        user.set_password(password)
        user.save()

        profile = IndependentTeacherProfile.objects.create(
            user=user,
            headline=headline or 'Independent Educator & Private Tutor',
            qualification=qualification,
            phone_number=phone,
            whatsapp_number=phone,
            is_publicly_discoverable=False,
            email_verified=False,
            plan_code='free',
            subscription_status='trial',
            paid_until=timezone.now() + timedelta(days=30),
        )

    delivery = _issue_teacher_verification(user, profile, request)
    login(request, user)
    payload = user_payload(user)
    payload['is_independent'] = True
    payload['headline'] = profile.headline
    payload['email_verified'] = False
    payload['requires_email_verification'] = True
    payload['email_delivery'] = delivery
    payload['isNewTeacher'] = True
    return Response(payload, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([AllowAny])
def independent_teacher_verify_email(request):
    """
    Verifies an independent teacher's email via either:
      - signed `token` from the verification link, or
      - `email` + 6-digit `code`.
    """
    from django.core.signing import TimestampSigner, BadSignature, SignatureExpired

    data = request.data or {}
    token = str(data.get('token', '')).strip()
    email = str(data.get('email', '')).strip().lower()
    code = str(data.get('code', '')).strip()

    user = None
    profile = None

    if token:
        try:
            raw = TimestampSigner(salt='teacher-email-verify').unsign(token, max_age=86400)
            uid_str, tok_code = raw.split(':', 1)
            user = User.objects.filter(pk=int(uid_str), role='teacher', is_independent=True).first()
            profile = getattr(user, 'independent_teacher_profile', None) if user else None
            if not user or not profile:
                raise APIValidationError({'detail': 'Invalid verification link.'})
            if not profile.email_verified and profile.email_verification_code != tok_code:
                raise APIValidationError({'detail': 'Verification link is no longer valid. Request a new code.'})
        except SignatureExpired:
            raise APIValidationError({'detail': 'Verification link has expired. Please request a new verification email.'})
        except (BadSignature, ValueError):
            raise APIValidationError({'detail': 'Invalid verification link.'})
    else:
        if not email or not code:
            raise APIValidationError({'detail': 'Email and 6-digit verification code are required.'})
        user = User.objects.filter(email__iexact=email, role='teacher', is_independent=True).first()
        profile = getattr(user, 'independent_teacher_profile', None) if user else None
        if not user or not profile:
            raise APIValidationError({'detail': 'No independent teacher account found for this email.'})
        if not profile.email_verified:
            if not profile.email_verification_sent_at or (timezone.now() - profile.email_verification_sent_at) > timedelta(hours=24):
                raise APIValidationError({'detail': 'Verification code has expired. Please request a new code.'})
            if profile.email_verification_code != code:
                raise APIValidationError({'detail': 'Incorrect verification code. Please check your email and try again.'})

    if not profile.email_verified:
        profile.email_verified = True
        profile.email_verification_code = ''
        profile.save(update_fields=['email_verified', 'email_verification_code'])

    login(request, user)
    payload = user_payload(user)
    payload['verified'] = True
    payload['email_verified'] = True
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def independent_teacher_resend_verification(request):
    """
    Resends the 6-digit email verification code & link to an unverified independent teacher.
    """
    email = str((request.data or {}).get('email', '')).strip().lower()
    user = None
    if email:
        user = User.objects.filter(email__iexact=email, role='teacher', is_independent=True).first()
    elif request.user.is_authenticated and getattr(request.user, 'is_independent', False) and request.user.role == 'teacher':
        user = request.user

    if not user:
        raise APIValidationError({'detail': 'Independent teacher account not found for this email.'})

    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=user)
    if profile.email_verified:
        return Response({'ok': True, 'already_verified': True, 'message': 'Email is already verified.'})

    if profile.email_verification_sent_at and (timezone.now() - profile.email_verification_sent_at) < timedelta(seconds=30):
        raise APIValidationError({'detail': 'Please wait 30 seconds before requesting another verification email.'})

    delivery = _issue_teacher_verification(user, profile, request)
    if not delivery.get('ok'):
        return Response({
            'ok': False,
            'detail': delivery.get('error') or 'Failed to send verification email. Check your email provider settings.',
        }, status=status.HTTP_502_BAD_GATEWAY)
    return Response({'ok': True, 'provider': delivery.get('provider'), 'message': f'Verification email sent to {user.email}.'})


# ============================================================================
# 2. TEACHER WORKSPACE: CLASS GROUPS & SUBJECT CLASSROOM MANAGEMENT
# ============================================================================

def _serialize_classroom_summary(c):
    return {
        'id': c.id,
        'class_group_id': c.class_group_id,
        'class_group_name': c.class_group.name if c.class_group else '',
        'name': c.name,
        'code': c.code,
        'grade': c.grade,
        'subject': c.subject,
        'curriculum': c.curriculum,
        'academic_year': c.academic_year,
        'schedule': c.schedule,
        'capacity': c.capacity,
        'color': c.color,
        'student_count': getattr(c, 'student_count', c.enrollments.filter(status='active').count()),
        'assessment_count': getattr(c, 'assessment_count', 0),
        'homework_count': getattr(c, 'homework_count', 0),
        'created_at': c.created_at.isoformat(),
    }


def _check_teacher_student_cap_for(teacher, target_student_user_id=None):
    teacher_profile = getattr(teacher, 'independent_teacher_profile', None)
    if not all_features_free() and teacher_profile and teacher_profile.max_students:
        active_teacher_qs = IndependentEnrollment.objects.filter(
            classroom__teacher=teacher,
            status='active'
        )
        if target_student_user_id and active_teacher_qs.filter(student_user_id=target_student_user_id).exists():
            return
        distinct_students = active_teacher_qs.values('student_user_id').distinct().count()
        if distinct_students >= teacher_profile.max_students:
            raise APIValidationError({
                'capacity': f"Your current plan supports up to {teacher_profile.max_students} active students. Please upgrade or contact platform administration."
            })


def _parse_monthly_fee(raw_val):
    if raw_val is None or str(raw_val).strip() == '':
        return Decimal('0.00')
    try:
        val = Decimal(str(raw_val).strip())
        return max(Decimal('0.00'), val)
    except Exception:
        raise APIValidationError({'monthly_fee': 'Enter a valid non-negative monthly fee amount.'})


def _activate_or_create_enrollment(classroom, student_user, s_name, g_name='', g_phone='', g_email='', m_fee=Decimal('0.00'), g_user=None):
    existing_enr = classroom.enrollments.filter(student_user=student_user).first()
    if existing_enr:
        if existing_enr.status == 'active':
            return existing_enr, False
        existing_enr.status = 'active'
        existing_enr.student_name = s_name or existing_enr.student_name
        existing_enr.save()
        return existing_enr, True

    g_phone_clean = str(g_phone or '').strip()
    g_email_clean = str(g_email or '').strip().lower()
    g_name_clean = str(g_name or '').strip()

    if not g_user and (g_phone_clean or g_email_clean):
        g_cond = Q()
        if g_email_clean:
            g_cond |= Q(email__iexact=g_email_clean)
        if g_phone_clean:
            g_cond |= Q(username__iexact=f"parent_{g_phone_clean}")
        if g_cond:
            g_user = User.objects.filter(g_cond).first()
        if not g_user and g_name_clean:
            p_names = g_name_clean.split(' ', 1)
            p_first = p_names[0]
            p_last = p_names[1] if len(p_names) > 1 else 'Parent'
            base_uname = f"parent_{g_phone_clean}" if g_phone_clean else f"prnt_{get_random_string(6).lower()}"
            p_uname = base_uname
            while User.objects.filter(username__iexact=p_uname).exists():
                p_uname = f"{base_uname}_{get_random_string(4).lower()}"
            p_pwd = generate_temporary_password(12)
            g_user = User(
                username=p_uname,
                email=g_email_clean,
                first_name=p_first,
                last_name=p_last,
                role='parent',
                is_independent=True,
                is_active=True
            )
            g_user.set_password(p_pwd)
            g_user.save()

    adm_no = f"IND-{classroom.code}-{student_user.id}"
    enr = IndependentEnrollment.objects.create(
        classroom=classroom,
        student_user=student_user,
        student_name=s_name,
        admission_number=adm_no,
        guardian_name=g_name_clean,
        guardian_phone=g_phone_clean,
        guardian_email=g_email_clean,
        guardian_user=g_user,
        monthly_fee=m_fee,
        status='active'
    )
    return enr, True


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_class_groups_list_create(request):
    """
    GET: List all top-level Classes (with nested Subjects & unique student counts),
         plus any legacy ungrouped subject classrooms.
    POST: Create a new Class (e.g. 'Class 6') and optional initial subjects.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage independent classes.")

    if request.method == 'GET':
        groups = list(IndependentClassGroup.objects.filter(teacher=user, archived=False).order_by('-created_at'))
        classrooms = list(
            IndependentClassroom.objects.filter(teacher=user, archived=False)
            .select_related('class_group')
            .annotate(
                student_count=Count('enrollments', filter=Q(enrollments__status='active')),
                assessment_count=Count('assessments', distinct=True),
                homework_count=Count('homeworks', distinct=True),
            )
            .order_by('created_at')
        )

        # Map unique active students per class_group
        active_enrs = IndependentEnrollment.objects.filter(
            classroom__teacher=user,
            classroom__archived=False,
            status='active'
        ).values('classroom__class_group_id', 'student_user_id')

        unique_students_by_group = {}
        for row in active_enrs:
            gid = row['classroom__class_group_id']
            if gid:
                unique_students_by_group.setdefault(gid, set()).add(row['student_user_id'])

        subjects_by_group = {}
        ungrouped = []
        for c in classrooms:
            serialized = _serialize_classroom_summary(c)
            if c.class_group_id:
                subjects_by_group.setdefault(c.class_group_id, []).append(serialized)
            else:
                ungrouped.append(serialized)

        groups_payload = []
        for g in groups:
            g_subjects = subjects_by_group.get(g.id, [])
            groups_payload.append({
                'id': g.id,
                'name': g.name,
                'grade': g.grade,
                'curriculum': g.curriculum,
                'academic_year': g.academic_year,
                'color': g.color,
                'subjects': g_subjects,
                'subject_count': len(g_subjects),
                'unique_student_count': len(unique_students_by_group.get(g.id, set())),
                'created_at': g.created_at.isoformat(),
            })

        return Response({
            'class_groups': groups_payload,
            'ungrouped_classrooms': ungrouped,
        })

    # POST: Create Class (and optional initial subjects)
    data = request.data
    name = str(data.get('name', '')).strip()
    if not name:
        raise APIValidationError({'name': 'Class name is required (e.g. Class 6).'})

    grade = str(data.get('grade', '')).strip() or name
    curriculum = str(data.get('curriculum', '')).strip()
    academic_year = str(data.get('academic_year', '2026-2027')).strip() or '2026-2027'
    color = str(data.get('color', '#06b6d4')).strip() or '#06b6d4'
    raw_subjects = data.get('subjects') or []

    with transaction.atomic():
        group = IndependentClassGroup.objects.create(
            teacher=user,
            name=name,
            grade=grade,
            curriculum=curriculum,
            academic_year=academic_year,
            color=color,
        )

        created_subjects = []
        for item in raw_subjects:
            if isinstance(item, str):
                subj_name = item.strip()
                sched = ''
                cap = 35
                col = color
            elif isinstance(item, dict):
                subj_name = str(item.get('subject', '')).strip()
                sched = str(item.get('schedule', '')).strip()
                cap = int(item.get('capacity', 35) or 35)
                col = str(item.get('color', color)).strip() or color
            else:
                continue

            if not subj_name:
                continue

            code = _generate_classroom_code(subj_name)
            cls_obj = IndependentClassroom.objects.create(
                teacher=user,
                class_group=group,
                name=f"{group.name} - {subj_name}",
                code=code,
                grade=grade,
                subject=subj_name,
                curriculum=curriculum,
                academic_year=academic_year,
                schedule=sched,
                capacity=cap,
                color=col,
            )
            created_subjects.append(_serialize_classroom_summary(cls_obj))

    return Response({
        'id': group.id,
        'name': group.name,
        'grade': group.grade,
        'curriculum': group.curriculum,
        'academic_year': group.academic_year,
        'color': group.color,
        'subjects': created_subjects,
        'subject_count': len(created_subjects),
        'unique_student_count': 0,
        'created_at': group.created_at.isoformat(),
    }, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_class_group_detail(request, group_id):
    """
    GET: Full overview of a Class Group: its Subjects and all Students with their Subject enrollments.
    PATCH: Edit Class Group metadata.
    DELETE: Archive Class Group and its subjects.
    """
    user = request.user
    group = IndependentClassGroup.objects.filter(pk=group_id, archived=False).first()
    if not group:
        raise Http404("Class not found.")
    if group.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the class teacher can manage this class.")

    if request.method == 'GET':
        subjects = list(
            IndependentClassroom.objects.filter(class_group=group, archived=False)
            .select_related('class_group')
            .annotate(
                student_count=Count('enrollments', filter=Q(enrollments__status='active')),
                assessment_count=Count('assessments', distinct=True),
                homework_count=Count('homeworks', distinct=True),
            )
            .order_by('created_at')
        )
        subject_ids = [s.id for s in subjects]

        # Build roster of students enrolled in this class + all teacher students for quick assignment
        all_teacher_enrs = (
            IndependentEnrollment.objects.filter(classroom__teacher=group.teacher, classroom__archived=False)
            .select_related('student_user', 'classroom')
            .order_by('student_name', '-enrolled_at')
        )

        teacher_students_map = {}
        for e in all_teacher_enrs:
            su = e.student_user
            if not su:
                continue
            entry = teacher_students_map.get(su.id)
            if not entry:
                entry = {
                    'student_user_id': su.id,
                    'student_name': e.student_name or su.get_full_name() or su.username,
                    'username': su.username,
                    'avatar_image': getattr(su, 'avatar_image', '') or '',
                    'avatar_color': getattr(su, 'avatar_color', '#06b6d4') or '#06b6d4',
                    'guardian_name': e.guardian_name or '',
                    'guardian_phone': e.guardian_phone or '',
                    'guardian_email': e.guardian_email or '',
                    'enrolled_classroom_ids': [],
                    'other_subjects': [],
                    'in_this_class': False,
                }
                teacher_students_map[su.id] = entry

            if e.status == 'active':
                if e.classroom_id in subject_ids:
                    entry['in_this_class'] = True
                    if e.classroom_id not in entry['enrolled_classroom_ids']:
                        entry['enrolled_classroom_ids'].append(e.classroom_id)
                elif e.classroom:
                    label = f"{e.classroom.name} ({e.classroom.subject})"
                    if label not in entry['other_subjects']:
                        entry['other_subjects'].append(label)

        class_students = [st for st in teacher_students_map.values() if st['in_this_class']]
        all_teacher_students = list(teacher_students_map.values())

        return Response({
            'id': group.id,
            'name': group.name,
            'grade': group.grade,
            'curriculum': group.curriculum,
            'academic_year': group.academic_year,
            'color': group.color,
            'subjects': [_serialize_classroom_summary(s) for s in subjects],
            'students': class_students,
            'all_teacher_students': all_teacher_students,
        })

    if request.method == 'PATCH':
        data = request.data
        for field in ('name', 'grade', 'curriculum', 'academic_year', 'color'):
            if field in data:
                setattr(group, field, str(data[field]).strip())
        group.save()
        return Response({'ok': True, 'id': group.id, 'name': group.name})

    if request.method == 'DELETE':
        with transaction.atomic():
            group.archived = True
            group.save(update_fields=['archived'])
            group.subjects.update(archived=True)
        return Response({'ok': True, 'archived': True})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_class_group_add_subject(request, group_id):
    """
    Adds one or multiple subjects inside an existing Class Group.
    Each subject is backed by an IndependentClassroom so attendance, marks,
    homework, analytics, and the student portal all operate per subject.
    """
    user = request.user
    group = IndependentClassGroup.objects.filter(pk=group_id, archived=False).first()
    if not group:
        raise Http404("Class not found.")
    if group.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the class teacher can add subjects.")

    data = request.data
    subjects_input = data.get('subjects')
    if not subjects_input:
        single_subj = str(data.get('subject', '')).strip()
        if not single_subj:
            raise APIValidationError({'subject': 'Subject name is required.'})
        subjects_input = [{
            'subject': single_subj,
            'name': str(data.get('name', '')).strip(),
            'schedule': str(data.get('schedule', '')).strip(),
            'capacity': int(data.get('capacity', 35) or 35),
            'color': str(data.get('color', group.color)).strip() or group.color,
        }]

    created = []
    with transaction.atomic():
        for item in subjects_input:
            if isinstance(item, str):
                subj_name = item.strip()
                custom_name = ''
                schedule = ''
                capacity = 35
                color = group.color
            elif isinstance(item, dict):
                subj_name = str(item.get('subject', '')).strip()
                custom_name = str(item.get('name', '')).strip()
                schedule = str(item.get('schedule', '')).strip()
                capacity = int(item.get('capacity', 35) or 35)
                color = str(item.get('color', group.color)).strip() or group.color
            else:
                continue

            if not subj_name:
                continue

            code = _generate_classroom_code(subj_name)
            cls_obj = IndependentClassroom.objects.create(
                teacher=user,
                class_group=group,
                name=custom_name or f"{group.name} - {subj_name}",
                code=code,
                grade=group.grade or group.name,
                subject=subj_name,
                curriculum=group.curriculum,
                academic_year=group.academic_year,
                schedule=schedule,
                capacity=capacity,
                color=color,
            )
            created.append(_serialize_classroom_summary(cls_obj))

    if not created:
        raise APIValidationError({'subject': 'Please provide at least one valid subject name.'})

    return Response({
        'ok': True,
        'subjects': created,
        'subject': created[0],
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_class_group_enroll_student(request, group_id):
    """
    Enrols a new student (creates ONE account + ONE credentials receipt) OR
    updates existing student(s)' subject enrollments inside this Class Group
    WITHOUT generating new credentials.
    """
    user = request.user
    group = IndependentClassGroup.objects.filter(pk=group_id, archived=False).first()
    if not group:
        raise Http404("Class not found.")
    if group.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the class teacher can enroll students.")

    data = request.data
    raw_classroom_ids = data.get('classroom_ids') or []
    try:
        classroom_ids = [int(cid) for cid in raw_classroom_ids]
    except (TypeError, ValueError):
        raise APIValidationError({'classroom_ids': 'Invalid subject classroom IDs.'})

    if not classroom_ids:
        raise APIValidationError({'classroom_ids': 'Please select at least one subject for enrollment.'})

    target_classrooms = list(
        IndependentClassroom.objects.filter(id__in=classroom_ids, class_group=group, archived=False)
    )
    if len(target_classrooms) != len(set(classroom_ids)):
        raise APIValidationError({'classroom_ids': 'One or more selected subjects do not belong to this class.'})

    # Optional single-subject toggle removal for existing student matrix
    action = str(data.get('action', 'add')).strip().lower()
    raw_sids = data.get('student_user_ids')
    if raw_sids is None and data.get('student_user_id') is not None:
        raw_sids = [data.get('student_user_id')]

    if action == 'remove' and raw_sids:
        try:
            sids = [int(x) for x in raw_sids]
        except (TypeError, ValueError):
            raise APIValidationError({'student_user_ids': 'Invalid student IDs.'})
        IndependentEnrollment.objects.filter(
            classroom_id__in=classroom_ids,
            student_user_id__in=sids,
            status='active'
        ).update(status='dropped')
        return Response({
            'ok': True,
            'is_new_account': False,
            'credentials_issued': False,
            'updated_student_portal': True,
            'action': 'removed',
        })

    # Case A: Enrolling existing student(s) into new subject(s) -> NEVER issue new credentials!
    if isinstance(raw_sids, list) and len(raw_sids) > 0:
        try:
            student_ids = [int(x) for x in raw_sids]
        except (TypeError, ValueError):
            raise APIValidationError({'student_user_ids': 'Invalid student IDs.'})

        enrolled_count = 0
        with transaction.atomic():
            for sid in student_ids:
                prior_enr = (
                    IndependentEnrollment.objects.filter(
                        classroom__teacher=group.teacher,
                        student_user_id=sid
                    )
                    .select_related('student_user', 'guardian_user')
                    .order_by('-enrolled_at')
                    .first()
                )
                if not prior_enr and not user.is_superuser:
                    raise APIValidationError({'student_user_ids': f"Student #{sid} does not belong to your existing classrooms."})
                student_user = prior_enr.student_user if prior_enr else User.objects.filter(pk=sid, role='student').first()
                if not student_user:
                    raise APIValidationError({'student_user_ids': f"Student #{sid} not found."})

                _check_teacher_student_cap_for(group.teacher, student_user.id)

                s_name = (prior_enr.student_name if prior_enr else '') or student_user.get_full_name() or student_user.username
                g_name = prior_enr.guardian_name if prior_enr else ''
                g_phone = prior_enr.guardian_phone if prior_enr else ''
                g_email = prior_enr.guardian_email if prior_enr else ''
                g_user = prior_enr.guardian_user if prior_enr else None
                m_fee = prior_enr.monthly_fee if prior_enr else Decimal('0.00')

                for cls_obj in target_classrooms:
                    if cls_obj.enrollments.filter(status='active').count() >= cls_obj.capacity:
                        raise APIValidationError({'capacity': f"{cls_obj.subject} has reached capacity ({cls_obj.capacity})."})
                    _, was_added = _activate_or_create_enrollment(
                        cls_obj, student_user, s_name, g_name, g_phone, g_email, m_fee, g_user
                    )
                    if was_added:
                        enrolled_count += 1

        return Response({
            'ok': True,
            'is_new_account': False,
            'credentials_issued': False,
            'updated_student_portal': True,
            'enrolled_count': enrolled_count,
            'receipt': None,
        }, status=status.HTTP_201_CREATED)

    # Case B: Linking an existing student by username OR creating a brand-new student account
    existing_username = str(data.get('existing_username', '')).strip()
    student_name = str(data.get('student_name', '')).strip()
    if not existing_username and not student_name:
        raise APIValidationError({'student_name': 'Student name is required.'})

    guardian_name = str(data.get('guardian_name', '')).strip()
    guardian_phone = str(data.get('guardian_phone', '')).strip()
    guardian_email = str(data.get('guardian_email', '')).strip().lower()
    monthly_fee = _parse_monthly_fee(data.get('monthly_fee'))

    with transaction.atomic():
        if existing_username:
            student_user = User.objects.filter(username__iexact=existing_username).first()
            if not student_user:
                raise APIValidationError({'existing_username': f"No student user found with username '{existing_username}'."})
            if student_user.role != 'student' and not student_user.is_superuser:
                raise APIValidationError({'existing_username': f"Account '{existing_username}' is a {student_user.role} account, not a student."})
            _check_teacher_student_cap_for(group.teacher, student_user.id)

            prior_enr = (
                IndependentEnrollment.objects.filter(student_user=student_user)
                .select_related('guardian_user')
                .order_by('-enrolled_at')
                .first()
            )
            s_name = student_name or (prior_enr.student_name if prior_enr else '') or student_user.get_full_name() or student_user.username
            g_name = guardian_name or (prior_enr.guardian_name if prior_enr else '')
            g_phone = guardian_phone or (prior_enr.guardian_phone if prior_enr else '')
            g_email = guardian_email or (prior_enr.guardian_email if prior_enr else '')
            g_user = prior_enr.guardian_user if prior_enr else None
            m_fee = monthly_fee if monthly_fee > 0 else (prior_enr.monthly_fee if prior_enr else Decimal('0.00'))

            enrolled_count = 0
            for cls_obj in target_classrooms:
                if cls_obj.enrollments.filter(status='active').count() >= cls_obj.capacity:
                    raise APIValidationError({'capacity': f"{cls_obj.subject} has reached capacity ({cls_obj.capacity})."})
                _, was_added = _activate_or_create_enrollment(
                    cls_obj, student_user, s_name, g_name, g_phone, g_email, m_fee, g_user
                )
                if was_added:
                    enrolled_count += 1
            if enrolled_count == 0:
                raise APIValidationError({'student': f"Student '{student_user.username}' is already actively enrolled in all selected subjects."})

            return Response({
                'ok': True,
                'is_new_account': False,
                'credentials_issued': False,
                'updated_student_portal': True,
                'enrolled_count': enrolled_count,
                'student_user_id': student_user.id,
                'student_name': s_name,
                'username': student_user.username,
                'receipt': None,
            }, status=status.HTTP_201_CREATED)

        _check_teacher_student_cap_for(group.teacher, None)
        for cls_obj in target_classrooms:
            if cls_obj.enrollments.filter(status='active').count() >= cls_obj.capacity:
                raise APIValidationError({'capacity': f"{cls_obj.subject} has reached capacity ({cls_obj.capacity})."})

        name_parts = student_name.split(' ', 1)
        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else 'Student'
        temp_admission = get_random_string(4, allowed_chars='0123456789')
        username = generate_student_username(None, temp_admission)
        temporary_password = generate_temporary_password(12)

        student_user = User(
            username=username,
            first_name=first_name,
            last_name=last_name,
            role='student',
            is_independent=True,
            is_active=True
        )
        student_user.set_password(temporary_password)
        student_user.save()

        first_enrollment = None
        for cls_obj in target_classrooms:
            enr, _ = _activate_or_create_enrollment(
                cls_obj, student_user, student_name, guardian_name, guardian_phone, guardian_email, monthly_fee
            )
            if first_enrollment is None:
                first_enrollment = enr

        receipt = _make_independent_credentials_receipt(
            teacher=user,
            classroom=target_classrooms[0],
            student_user=student_user,
            temporary_password=temporary_password,
            guardian_phone=guardian_phone
        )
        receipt['class_name'] = f"{group.name} ({', '.join(c.subject for c in target_classrooms)})"
        receipt['enrollment_id'] = first_enrollment.id
        receipt['pdf_url'] = f"/api/v1/independent/enrollments/{first_enrollment.id}/credentials-pdf/"

    return Response({
        'ok': True,
        'is_new_account': True,
        'credentials_issued': True,
        'student_user_id': student_user.id,
        'student_name': student_name,
        'username': student_user.username,
        'enrolled_classroom_ids': [c.id for c in target_classrooms],
        'receipt': receipt,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_classrooms_list_create(request):
    """
    GET: List all independent classrooms belonging to current teacher.
    POST: Create a new independent classroom (optionally linked to a class_group_id).
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage independent classrooms.")

    if request.method == 'GET':
        classrooms = IndependentClassroom.objects.filter(
            teacher=user,
            archived=False
        ).select_related('class_group').annotate(
            student_count=Count('enrollments', filter=Q(enrollments__status='active')),
            assessment_count=Count('assessments', distinct=True),
            homework_count=Count('homeworks', distinct=True)
        ).order_by('-created_at')

        return Response([_serialize_classroom_summary(c) for c in classrooms])

    # POST
    data = request.data
    name = str(data.get('name', '')).strip()
    subject = str(data.get('subject', '')).strip()
    if not name or not subject:
        raise APIValidationError({'name': 'Classroom name and subject are required.'})

    class_group = None
    cg_id = data.get('class_group_id')
    if cg_id:
        class_group = IndependentClassGroup.objects.filter(pk=cg_id, teacher=user, archived=False).first()
        if not class_group:
            raise APIValidationError({'class_group_id': 'Selected class group not found.'})

    code = _generate_classroom_code(subject)
    classroom = IndependentClassroom.objects.create(
        teacher=user,
        class_group=class_group,
        name=name,
        code=code,
        grade=str(data.get('grade', '')).strip(),
        subject=subject,
        curriculum=str(data.get('curriculum', '')).strip(),
        academic_year=str(data.get('academic_year', '2026-2027')).strip(),
        schedule=str(data.get('schedule', '')).strip(),
        capacity=int(data.get('capacity', 35)),
        color=str(data.get('color', '#4f46e5')).strip() or '#4f46e5'
    )

    return Response(_serialize_classroom_summary(classroom), status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_classroom_detail(request, pk):
    """
    Retrieve, update or archive an independent classroom.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=pk).first()
    if not classroom:
        raise Http404("Classroom not found.")

    # Access control: teacher must own the classroom (or superuser)
    if classroom.teacher_id != user.id and not user.is_superuser:
        # If student or parent, verify enrollment
        if user.role == 'student':
            if not classroom.enrollments.filter(student_user=user, status='active').exists():
                raise PermissionDenied("Not enrolled in this classroom.")
        elif user.role == 'parent':
            if not classroom.enrollments.filter(guardian_user=user, status='active').exists():
                raise PermissionDenied("Not linked to any student in this classroom.")
        else:
            raise PermissionDenied("Access denied.")

    if request.method == 'GET':
        enrollments = classroom.enrollments.filter(status='active').select_related('student_user')
        recent_assessments = classroom.assessments.all()[:5]
        recent_homework = classroom.homeworks.all()[:5]

        return Response({
            'id': classroom.id,
            'name': classroom.name,
            'code': classroom.code,
            'grade': classroom.grade,
            'subject': classroom.subject,
            'curriculum': classroom.curriculum,
            'academic_year': classroom.academic_year,
            'schedule': classroom.schedule,
            'capacity': classroom.capacity,
            'color': classroom.color,
            'teacher_name': classroom.teacher.get_full_name() or classroom.teacher.username,
            'student_count': enrollments.count(),
            'students': [{
                'enrollment_id': e.id,
                'student_user_id': e.student_user_id,
                'name': e.student_name,
                'username': e.student_user.username,
                'admission_number': e.admission_number,
                'guardian_name': e.guardian_name,
                'guardian_phone': e.guardian_phone,
                'guardian_email': e.guardian_email,
                'monthly_fee': str(e.monthly_fee),
                'enrolled_at': e.enrolled_at.isoformat()
            } for e in enrollments],
            'recent_assessments': [{
                'id': a.id,
                'title': a.title,
                'type': a.assessment_type,
                'date': a.date.isoformat(),
                'max_marks': str(a.max_marks),
                'published': a.published
            } for a in recent_assessments],
            'recent_homework': [{
                'id': h.id,
                'title': h.title,
                'due_date': h.due_date.isoformat(),
                'total_points': str(h.total_points)
            } for h in recent_homework]
        })

    # Modifying classroom settings requires teacher ownership
    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only classroom teacher can modify settings.")

    if request.method == 'PATCH':
        data = request.data
        for field in ('name', 'grade', 'subject', 'curriculum', 'academic_year', 'schedule', 'color'):
            if field in data:
                setattr(classroom, field, str(data[field]).strip())
        if 'capacity' in data:
            classroom.capacity = int(data['capacity'])
        classroom.save()
        return Response({'ok': True, 'name': classroom.name, 'code': classroom.code})

    if request.method == 'DELETE':
        classroom.archived = True
        classroom.save(update_fields=['archived'])
        return Response({'ok': True, 'archived': True})


# ============================================================================
# 3. STUDENT ENROLMENT, CREDENTIALS, PDF & WHATSAPP SHARING
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_classroom_students(request, classroom_id):
    """
    GET: List students in an independent classroom.
    POST: Enrol a student into an independent classroom.
    Reuses Optimus Orien's existing credential generation, credentials receipt,
    PDF creation, and direct WhatsApp sharing.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can manage student enrollments.")

    if request.method == 'GET':
        enrollments = classroom.enrollments.filter(status='active').select_related('student_user').order_by('student_name')
        res = []
        for e in enrollments:
            # compute attendance rate
            att_total = classroom.attendance_records.filter(student_user=e.student_user).count()
            att_present = classroom.attendance_records.filter(student_user=e.student_user, status__in=['present', 'late']).count()
            att_rate = round((att_present / att_total * 100), 1) if att_total > 0 else None

            # compute grade average
            avg_score = IndependentGrade.objects.filter(
                assessment__classroom=classroom,
                student_user=e.student_user,
                score__isnull=False
            ).aggregate(avg=Avg('score'))['avg']

            res.append({
                'enrollment_id': e.id,
                'student_user_id': e.student_user.id,
                'name': e.student_name,
                'username': e.student_user.username,
                'avatar_image': getattr(e.student_user, 'avatar_image', '') or '',
                'avatar_color': getattr(e.student_user, 'avatar_color', '#06b6d4') or '#06b6d4',
                'admission_number': e.admission_number or f"IND-{e.student_user.id}",
                'guardian_name': e.guardian_name,
                'guardian_phone': e.guardian_phone,
                'guardian_email': e.guardian_email,
                'monthly_fee': str(e.monthly_fee),
                'attendance_rate': att_rate,
                'academic_average': round(float(avg_score), 1) if avg_score is not None else None,
                'raw_password': e.student_user.raw_password,
                'enrolled_at': e.enrolled_at.isoformat()
            })
        return Response(res)

    # POST: Enrol Student (supports batch import of existing students, linking by username, or creating new)
    data = request.data
    raw_ids = data.get('student_user_ids')
    if raw_ids is None and data.get('student_user_id') is not None:
        raw_ids = [data.get('student_user_id')]

    teacher_profile = getattr(classroom.teacher, 'independent_teacher_profile', None)

    def _check_teacher_student_cap(target_student_user_id=None):
        if not all_features_free() and teacher_profile and teacher_profile.max_students:
            active_teacher_qs = IndependentEnrollment.objects.filter(
                classroom__teacher=classroom.teacher,
                status='active'
            )
            if target_student_user_id and active_teacher_qs.filter(student_user_id=target_student_user_id).exists():
                return
            distinct_students = active_teacher_qs.values('student_user_id').distinct().count()
            if distinct_students >= teacher_profile.max_students:
                raise APIValidationError({
                    'capacity': f"Your current plan supports up to {teacher_profile.max_students} active students. Please upgrade or contact platform administration."
                })

    # Batch / click-to-import existing students taught by this teacher
    if isinstance(raw_ids, list) and len(raw_ids) > 0:
        try:
            student_ids = [int(x) for x in raw_ids]
        except (TypeError, ValueError):
            raise APIValidationError({'student_user_ids': 'Invalid student IDs.'})

        receipts = []
        enrolled_items = []
        with transaction.atomic():
            current_count = classroom.enrollments.filter(status='active').count()
            for sid in student_ids:
                if current_count >= classroom.capacity:
                    raise APIValidationError({'capacity': f"Classroom capacity limit of {classroom.capacity} reached."})

                prior_enr = (
                    IndependentEnrollment.objects.filter(
                        classroom__teacher=classroom.teacher,
                        student_user_id=sid
                    )
                    .select_related('student_user', 'guardian_user')
                    .order_by('-enrolled_at')
                    .first()
                )
                if not prior_enr and not user.is_superuser:
                    raise APIValidationError({'student_user_ids': f"Student #{sid} does not belong to your existing classrooms."})

                student_user = prior_enr.student_user if prior_enr else User.objects.filter(pk=sid, role='student').first()
                if not student_user:
                    raise APIValidationError({'student_user_ids': f"Student #{sid} not found."})

                _check_teacher_student_cap(student_user.id)

                s_name = (prior_enr.student_name if prior_enr else '') or student_user.get_full_name() or student_user.username
                g_name = prior_enr.guardian_name if prior_enr else ''
                g_phone = prior_enr.guardian_phone if prior_enr else ''
                g_email = prior_enr.guardian_email if prior_enr else ''
                g_user = prior_enr.guardian_user if prior_enr else None
                m_fee = prior_enr.monthly_fee if prior_enr else Decimal('0.00')

                enrollment, was_added = _activate_or_create_enrollment(
                    classroom, student_user, s_name, g_name, g_phone, g_email, m_fee, g_user
                )
                if not was_added:
                    continue

                current_count += 1
                temp_pwd = student_user.raw_password or "(Existing account password preserved)"
                receipt = _make_independent_credentials_receipt(
                    teacher=user,
                    classroom=classroom,
                    student_user=student_user,
                    temporary_password=temp_pwd,
                    guardian_phone=g_phone
                )
                receipt['enrollment_id'] = enrollment.id
                receipt['pdf_url'] = f"/api/v1/independent/enrollments/{enrollment.id}/credentials-pdf/"
                receipts.append(receipt)
                enrolled_items.append({
                    'enrollment_id': enrollment.id,
                    'student_user_id': student_user.id,
                    'student_name': s_name,
                    'username': student_user.username,
                    'admission_number': enrollment.admission_number,
                })

        if not enrolled_items:
            raise APIValidationError({'student': 'Selected student(s) are already actively enrolled in this classroom.'})

        return Response({
            'ok': True,
            'is_new_account': False,
            'credentials_issued': False,
            'updated_student_portal': True,
            'enrolled_count': len(enrolled_items),
            'enrolled_students': enrolled_items,
            'receipts': [],
            'receipt': None,
            'enrollment_id': enrolled_items[0]['enrollment_id'],
            'student_user_id': enrolled_items[0]['student_user_id'],
            'student_name': enrolled_items[0]['student_name'],
            'username': enrolled_items[0]['username'],
            'admission_number': enrolled_items[0]['admission_number'],
        }, status=status.HTTP_201_CREATED)

    student_name = str(data.get('student_name', '')).strip()
    guardian_name = str(data.get('guardian_name', '')).strip()
    guardian_phone = str(data.get('guardian_phone', '')).strip()
    guardian_email = str(data.get('guardian_email', '')).strip().lower()
    monthly_fee = _parse_monthly_fee(data.get('monthly_fee'))
    existing_username = str(data.get('existing_username', '')).strip()

    if not existing_username and not student_name:
        raise APIValidationError({'student_name': 'Student name is required.'})

    with transaction.atomic():
        student_user = None
        temporary_password = None
        g_user = None

        # Check capacity (classroom capacity + optional teacher-level plan student cap)
        current_count = classroom.enrollments.filter(status='active').count()
        if current_count >= classroom.capacity:
            raise APIValidationError({'capacity': f"Classroom capacity limit of {classroom.capacity} reached."})

        # Scenario A: Linking an existing Optimus Orien user/student
        if existing_username:
            student_user = User.objects.filter(username__iexact=existing_username).first()
            if not student_user:
                raise APIValidationError({'existing_username': f"No student user found with username '{existing_username}'."})
            if student_user.role != 'student' and not student_user.is_superuser:
                raise APIValidationError({'existing_username': f"Account '{existing_username}' is a {student_user.role} account, not a student."})
            _check_teacher_student_cap(student_user.id)
            prior_enr = (
                IndependentEnrollment.objects.filter(student_user=student_user)
                .select_related('guardian_user')
                .order_by('-enrolled_at')
                .first()
            )
            if not student_name:
                student_name = (prior_enr.student_name if prior_enr else '') or student_user.get_full_name() or student_user.username
            if prior_enr:
                guardian_name = guardian_name or prior_enr.guardian_name
                guardian_phone = guardian_phone or prior_enr.guardian_phone
                guardian_email = guardian_email or prior_enr.guardian_email
                g_user = prior_enr.guardian_user
                if monthly_fee == Decimal('0.00'):
                    monthly_fee = prior_enr.monthly_fee
            temporary_password = student_user.raw_password or "(Existing account password preserved)"
        else:
            _check_teacher_student_cap(None)
            # Scenario B: Create a new Student account using Optimus Orien's existing credential generation
            name_parts = student_name.split(' ', 1)
            first_name = name_parts[0]
            last_name = name_parts[1] if len(name_parts) > 1 else 'Student'

            # Generate credentials
            temp_admission = get_random_string(4, allowed_chars='0123456789')
            username = generate_student_username(None, temp_admission)
            temporary_password = generate_temporary_password(12)

            student_user = User(
                username=username,
                first_name=first_name,
                last_name=last_name,
                role='student',
                is_independent=True,
                is_active=True
            )
            student_user.set_password(temporary_password)
            student_user.save()

        # Check if already enrolled in this classroom
        enrollment, was_added = _activate_or_create_enrollment(
            classroom, student_user, student_name, guardian_name, guardian_phone, guardian_email, monthly_fee, g_user
        )
        if not was_added:
            raise APIValidationError({'student': 'Student is already actively enrolled in this classroom.'})

        if existing_username:
            return Response({
                'ok': True,
                'is_new_account': False,
                'credentials_issued': False,
                'updated_student_portal': True,
                'enrollment_id': enrollment.id,
                'student_user_id': student_user.id,
                'student_name': student_name,
                'username': student_user.username,
                'admission_number': enrollment.admission_number,
                'receipt': None,
            }, status=status.HTTP_201_CREATED)

        # Generate credentials receipt ONLY for newly created student accounts
        receipt = _make_independent_credentials_receipt(
            teacher=user,
            classroom=classroom,
            student_user=student_user,
            temporary_password=temporary_password,
            guardian_phone=guardian_phone
        )
        receipt['enrollment_id'] = enrollment.id
        receipt['pdf_url'] = f"/api/v1/independent/enrollments/{enrollment.id}/credentials-pdf/"

    return Response({
        'ok': True,
        'is_new_account': True,
        'credentials_issued': True,
        'enrollment_id': enrollment.id,
        'student_user_id': student_user.id,
        'student_name': student_name,
        'username': student_user.username,
        'admission_number': enrollment.admission_number,
        'receipt': receipt
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_importable_students(request, classroom_id):
    """
    Lists existing students taught by the classroom's teacher across all their classrooms
    so the teacher can visually click to import/enrol them into another subject classroom.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can view importable students.")

    all_enrollments = (
        IndependentEnrollment.objects.filter(classroom__teacher=classroom.teacher)
        .select_related('student_user', 'classroom')
        .order_by('student_name', '-enrolled_at')
    )

    students_map = {}
    for e in all_enrollments:
        su = e.student_user
        if not su:
            continue
        entry = students_map.get(su.id)
        if not entry:
            entry = {
                'student_user_id': su.id,
                'student_name': e.student_name or su.get_full_name() or su.username,
                'username': su.username,
                'avatar_image': getattr(su, 'avatar_image', '') or '',
                'avatar_color': getattr(su, 'avatar_color', '#06b6d4') or '#06b6d4',
                'guardian_name': e.guardian_name or '',
                'guardian_phone': e.guardian_phone or '',
                'guardian_email': e.guardian_email or '',
                'monthly_fee': str(e.monthly_fee),
                'enrolled_classrooms': [],
                'already_in_classroom': False,
            }
            students_map[su.id] = entry
        else:
            if not entry['guardian_name'] and e.guardian_name:
                entry['guardian_name'] = e.guardian_name
            if not entry['guardian_phone'] and e.guardian_phone:
                entry['guardian_phone'] = e.guardian_phone
            if not entry['guardian_email'] and e.guardian_email:
                entry['guardian_email'] = e.guardian_email

        if e.status == 'active':
            if e.classroom_id == classroom.id:
                entry['already_in_classroom'] = True
            if e.classroom and not any(c['id'] == e.classroom_id for c in entry['enrolled_classrooms']):
                entry['enrolled_classrooms'].append({
                    'id': e.classroom_id,
                    'name': e.classroom.name,
                    'subject': e.classroom.subject,
                    'grade': e.classroom.grade,
                    'code': e.classroom.code,
                })

    return Response({'students': list(students_map.values())})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_enrollment_detail(request, enrollment_id):
    """Removes/unenrolls a student enrollment from an independent classroom."""
    enrollment = IndependentEnrollment.objects.select_related('classroom').filter(pk=enrollment_id).first()
    if not enrollment:
        raise Http404("Enrollment not found.")
    if enrollment.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can remove this student enrollment.")
    enrollment.delete()
    return Response({'ok': True})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_enrollment_credentials(request, enrollment_id):
    """
    Returns credentials receipt for an enrolled student.
    Accessible by the classroom teacher.
    """
    user = request.user
    enrollment = IndependentEnrollment.objects.select_related('classroom', 'classroom__teacher', 'student_user').filter(pk=enrollment_id).first()
    if not enrollment:
        raise Http404("Enrollment not found.")

    if enrollment.classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can access credentials.")

    receipt = _make_independent_credentials_receipt(
        teacher=enrollment.classroom.teacher,
        classroom=enrollment.classroom,
        student_user=enrollment.student_user,
        temporary_password=enrollment.student_user.raw_password or "(Secured)",
        guardian_phone=enrollment.guardian_phone
    )
    receipt['enrollment_id'] = enrollment.id
    receipt['pdf_url'] = f"/api/v1/independent/enrollments/{enrollment.id}/credentials-pdf/"
    return Response(receipt)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_enrollment_reset_credentials(request, enrollment_id):
    """
    Regenerates temporary password for an independent student account.
    """
    user = request.user
    enrollment = IndependentEnrollment.objects.select_related('classroom', 'classroom__teacher', 'student_user').filter(pk=enrollment_id).first()
    if not enrollment:
        raise Http404("Enrollment not found.")

    if enrollment.classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can reset student credentials.")

    new_pwd = generate_temporary_password(12)
    enrollment.student_user.set_password(new_pwd)
    enrollment.student_user.save()

    receipt = _make_independent_credentials_receipt(
        teacher=enrollment.classroom.teacher,
        classroom=enrollment.classroom,
        student_user=enrollment.student_user,
        temporary_password=new_pwd,
        guardian_phone=enrollment.guardian_phone
    )
    receipt['enrollment_id'] = enrollment.id
    receipt['pdf_url'] = f"/api/v1/independent/enrollments/{enrollment.id}/credentials-pdf/"
    return Response(receipt)


# ============================================================================
# REPORTLAB PDF CREDENTIALS GENERATION
# ============================================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_credentials_pdf(request, enrollment_id):
    """
    Generates a high-fidelity, printable PDF credentials slip using ReportLab,
    branded for the independent classroom and teacher.
    """
    user = request.user
    enrollment = IndependentEnrollment.objects.select_related('classroom', 'classroom__teacher', 'student_user').filter(pk=enrollment_id).first()
    if not enrollment:
        raise Http404("Enrollment not found.")

    # Access control: teacher, or student himself, or parent of student
    if enrollment.classroom.teacher_id != user.id and enrollment.student_user_id != user.id and enrollment.guardian_user_id != user.id and not user.is_superuser:
        raise PermissionDenied("Access denied.")

    classroom = enrollment.classroom
    teacher = classroom.teacher
    teacher_name = teacher.get_full_name() or teacher.username
    student_name = enrollment.student_name
    username = enrollment.student_user.username
    password = enrollment.student_user.raw_password or "••••••••"

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=pagesizes.A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=colors.HexColor('#1E1B4B')
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor('#4F46E5')
    )
    label_style = ParagraphStyle(
        'FieldLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor('#64748B')
    )
    value_style = ParagraphStyle(
        'FieldValue',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=11,
        leading=14,
        textColor=colors.HexColor('#0F172A')
    )
    cred_label_style = ParagraphStyle(
        'CredLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=13,
        textColor=colors.HexColor('#475569')
    )
    cred_value_style = ParagraphStyle(
        'CredValue',
        parent=styles['Normal'],
        fontName='Courier-Bold',
        fontSize=15,
        leading=18,
        textColor=colors.HexColor('#0F172A')
    )
    pwd_value_style = ParagraphStyle(
        'PwdValue',
        parent=styles['Normal'],
        fontName='Courier-Bold',
        fontSize=15,
        leading=18,
        textColor=colors.HexColor('#DC2626')
    )

    story = []

    # Header Card
    story.append(Paragraph("Optimus Orien • Independent Classroom Ecosystem", subtitle_style))
    story.append(Spacer(1, 4))
    story.append(Paragraph(f"{teacher_name}'s Classroom — Official Credentials Slip", title_style))
    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#4F46E5'), spaceAfter=14))

    # Classroom & Student Metadata Table
    meta_data = [
        [
            Paragraph("STUDENT NAME", label_style),
            Paragraph("ADMISSION / ID", label_style),
            Paragraph("CLASSROOM", label_style)
        ],
        [
            Paragraph(student_name, value_style),
            Paragraph(enrollment.admission_number, value_style),
            Paragraph(f"{classroom.name} ({classroom.code})", value_style)
        ],
        [
            Paragraph("TEACHER / TUTOR", label_style),
            Paragraph("SUBJECT & GRADE", label_style),
            Paragraph("ISSUED DATE", label_style)
        ],
        [
            Paragraph(teacher_name, value_style),
            Paragraph(f"{classroom.subject} · {classroom.grade or 'Standard'}", value_style),
            Paragraph(timezone.localdate().isoformat(), value_style)
        ]
    ]

    meta_table = Table(meta_data, colWidths=[180, 150, 190])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F8FAFC')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#E2E8F0')),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 18))

    # Credentials Box
    cred_data = [
        [Paragraph("STUDENT LOGIN USERNAME", cred_label_style), Paragraph("TEMPORARY PASSWORD", cred_label_style)],
        [Paragraph(username, cred_value_style), Paragraph(password, pwd_value_style)],
        [Paragraph("LOGIN PORTAL URL", cred_label_style), Paragraph("SECURITY NOTICE", cred_label_style)],
        [
            Paragraph("https://optimusorien.com/login", value_style),
            Paragraph("Keep credentials private. You can change it later in your profile.", value_style)
        ]
    ]
    cred_table = Table(cred_data, colWidths=[260, 260])
    cred_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F1F5F9')),
        ('BOX', (0, 0), (-1, -1), 1.5, colors.HexColor('#94A3B8')),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
    ]))
    story.append(cred_table)
    story.append(Spacer(1, 16))

    # Instructions Box
    instructions_text = (
        "<b>Instructions for Students and Parents:</b><br/>"
        "1. Visit the Optimus Orien login portal at the URL above.<br/>"
        "2. Enter your unique username and temporary password to access your dedicated learning portal.<br/>"
        "3. Once logged in, you can view your enrolled classrooms, upcoming homework, test dates, and teacher announcements.<br/>"
        "4. If you have any questions or misplace your credentials, contact your teacher directly."
    )
    inst_style = ParagraphStyle(
        'InstText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=14,
        textColor=colors.HexColor('#334155')
    )
    story.append(Paragraph(instructions_text, inst_style))
    story.append(Spacer(1, 24))

    # Footer note
    footer_text = "Generated by Optimus Orien Educational Platform • Independent Classroom Ecosystem"
    foot_style = ParagraphStyle(
        'FooterNote',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#94A3B8'),
        alignment=1
    )
    story.append(Paragraph(footer_text, foot_style))

    doc.build(story)
    pdf_value = buffer.getvalue()
    buffer.close()

    filename = f"Credentials_{username}_{classroom.code}.pdf"
    response = HttpResponse(pdf_value, content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response


# ============================================================================
# 4. ACADEMIC MANAGEMENT: ATTENDANCE
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_attendance_view(request, classroom_id):
    """
    GET: Retrieve attendance for a classroom on a specific date (defaults to today).
    POST: Record or update attendance for students in an independent classroom.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can record attendance.")

    target_date_str = request.query_params.get('date') or request.data.get('date') or timezone.localdate().isoformat()
    try:
        target_date = datetime.strptime(target_date_str, '%Y-%m-%d').date()
    except ValueError:
        target_date = timezone.localdate()

    if request.method == 'GET':
        enrollments = classroom.enrollments.filter(status='active').select_related('student_user').order_by('student_name')
        existing_records = {
            rec.student_user_id: rec
            for rec in classroom.attendance_records.filter(date=target_date)
        }

        records = []
        for e in enrollments:
            rec = existing_records.get(e.student_user_id)
            records.append({
                'student_user_id': e.student_user_id,
                'student_name': e.student_name,
                'status': rec.status if rec else 'present',
                'remarks': rec.remarks if rec else ''
            })

        return Response({
            'date': target_date.isoformat(),
            'classroom_id': classroom.id,
            'records': records
        })

    # POST: Bulk record
    records_data = request.data.get('records', [])
    with transaction.atomic():
        for item in records_data:
            s_uid = item.get('student_user_id')
            s_status = item.get('status', 'present')
            s_remarks = str(item.get('remarks', '')).strip()

            IndependentAttendance.objects.update_or_create(
                classroom=classroom,
                student_user_id=s_uid,
                date=target_date,
                defaults={
                    'status': s_status,
                    'remarks': s_remarks,
                    'recorded_by': user
                }
            )

    return Response({'ok': True, 'date': target_date.isoformat(), 'count': len(records_data)})


# ============================================================================
# 5. ACADEMIC MANAGEMENT: ASSESSMENTS & MARKS ENTRY
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_assessments_list_create(request, classroom_id):
    """
    GET: List assessments for a classroom.
    POST: Create an assessment (Quiz, Test, Exam, Assignment).
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can manage assessments.")

    if request.method == 'GET':
        assessments = classroom.assessments.all().order_by('-date', 'start_time')
        res = []
        for a in assessments:
            recorded_count = a.grades.filter(score__isnull=False).count()
            avg_score = a.grades.filter(score__isnull=False).aggregate(Avg('score'))['score__avg']
            res.append({
                'id': a.id,
                'classroom_id': a.classroom_id,
                'classroom_name': classroom.name,
                'title': a.title,
                'assessment_type': a.assessment_type,
                'subject': a.subject or classroom.subject,
                'chapter': a.chapter,
                'syllabus_coverage': a.syllabus_coverage,
                'date': a.date.isoformat(),
                'start_time': a.start_time,
                'duration_minutes': a.duration_minutes,
                'max_marks': str(a.max_marks),
                'weight': str(a.weight),
                'topic': a.topic,
                'notify_students': a.notify_students,
                'published': a.published,
                'graded_count': recorded_count,
                'class_average': round(float(avg_score), 1) if avg_score is not None else None,
            })
        return Response(res)

    # POST
    data = request.data
    title = str(data.get('title', '')).strip()
    if not title:
        raise APIValidationError({'title': 'Assessment title is required.'})

    a_date_str = data.get('date') or timezone.localdate().isoformat()
    try:
        a_date = datetime.strptime(str(a_date_str).strip(), '%Y-%m-%d').date()
    except ValueError:
        a_date = timezone.localdate()

    # Check same-day clashes across this teacher's classrooms
    clashes = list(
        IndependentAssessment.objects.filter(
            classroom__teacher=classroom.teacher,
            date=a_date
        ).select_related('classroom').values('id', 'title', 'classroom__name', 'start_time')
    )
    if clashes and not bool(data.get('allow_same_day', False)):
        clash_names = ', '.join(f"{c['title']} ({c['classroom__name']})" for c in clashes[:3])
        raise APIValidationError({
            'clash': f"Another test is already scheduled on {a_date.isoformat()}: {clash_names}. Enable 'Allow same-day test' to override."
        })

    raw_notify = data.get('notify_students', True)
    if isinstance(raw_notify, bool):
        notify_students = raw_notify
    else:
        notify_students = str(raw_notify).strip().lower() not in ('false', '0', 'no', 'off')
    subject = str(data.get('subject', '')).strip() or classroom.subject
    chapter = str(data.get('chapter', '')).strip()
    syllabus_coverage = str(data.get('syllabus_coverage', '')).strip()
    start_time = str(data.get('start_time', '')).strip()
    duration_minutes = int(data.get('duration_minutes') or 60)

    assessment = IndependentAssessment.objects.create(
        classroom=classroom,
        title=title,
        assessment_type=str(data.get('assessment_type', 'Quiz')).strip() or 'Quiz',
        subject=subject,
        chapter=chapter,
        syllabus_coverage=syllabus_coverage,
        date=a_date,
        start_time=start_time,
        duration_minutes=max(5, duration_minutes),
        max_marks=Decimal(str(data.get('max_marks', '100.00'))),
        weight=Decimal(str(data.get('weight', '1.00'))),
        topic=str(data.get('topic', '')).strip() or chapter,
        notify_students=notify_students,
        published=bool(data.get('published', False))
    )

    notifs = []
    if notify_students:
        enrolled_student_ids = list(
            classroom.enrollments.filter(status='active', student_user__isnull=False)
            .values_list('student_user_id', flat=True)
            .distinct()
        )
        notif_title = f"Upcoming {assessment.assessment_type}: {assessment.title}"[:180]
        notif_body = (
            f"{classroom.name} ({subject}) scheduled for {a_date.isoformat()}"
            + (f" at {start_time}" if start_time else "")
            + (f" — Syllabus: {syllabus_coverage or chapter}" if (syllabus_coverage or chapter) else "")
        )[:400]
        notifs = [
            Notification(
                user_id=sid,
                title=notif_title,
                body=notif_body,
            )
            for sid in enrolled_student_ids
        ]
        if notifs:
            Notification.objects.bulk_create(notifs)

    return Response({
        'id': assessment.id,
        'title': assessment.title,
        'assessment_type': assessment.assessment_type,
        'subject': assessment.subject,
        'chapter': assessment.chapter,
        'syllabus_coverage': assessment.syllabus_coverage,
        'date': assessment.date.isoformat(),
        'start_time': assessment.start_time,
        'duration_minutes': assessment.duration_minutes,
        'max_marks': str(assessment.max_marks),
        'weight': str(assessment.weight),
        'published': assessment.published,
        'same_day_clashes': len(clashes),
        'notified_students_count': len(notifs),
    }, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_assessment_detail(request, assessment_id):
    """Deletes an independent assessment/test and its grades."""
    assessment = IndependentAssessment.objects.select_related('classroom').filter(pk=assessment_id).first()
    if not assessment:
        raise Http404("Assessment not found.")
    if assessment.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can delete this assessment.")
    assessment.delete()
    return Response({'ok': True})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_assessment_grades_grid(request, assessment_id):
    """
    Spreadsheet-style marks entry grid for an assessment.
    GET: Returns marks entry table for all active students.
    POST: Saves scores and optional publishing flag.
    """
    user = request.user
    assessment = IndependentAssessment.objects.select_related('classroom').filter(pk=assessment_id).first()
    if not assessment:
        raise Http404("Assessment not found.")

    if assessment.classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can enter marks.")

    classroom = assessment.classroom
    enrollments = classroom.enrollments.filter(status='active').select_related('student_user').order_by('student_name')

    if request.method == 'GET':
        existing_grades = {
            g.student_user_id: g
            for g in assessment.grades.all()
        }

        rows = []
        for e in enrollments:
            g = existing_grades.get(e.student_user_id)
            rows.append({
                'student_user_id': e.student_user_id,
                'student_name': e.student_name,
                'admission_number': e.admission_number,
                'score': str(g.score) if g and g.score is not None else '',
                'status': g.status if g else 'recorded',
                'feedback': g.feedback if g else ''
            })

        return Response({
            'assessment': {
                'id': assessment.id,
                'title': assessment.title,
                'max_marks': str(assessment.max_marks),
                'published': assessment.published,
                'date': assessment.date.isoformat()
            },
            'rows': rows
        })

    # POST: Save spreadsheet marks
    grades_data = request.data.get('grades', [])
    publish = request.data.get('publish', None)

    with transaction.atomic():
        for item in grades_data:
            s_uid = item.get('student_user_id')
            raw_score = item.get('score')
            score = Decimal(str(raw_score)) if raw_score is not None and str(raw_score).strip() != '' else None
            status_val = item.get('status', 'recorded')
            feedback = str(item.get('feedback', '')).strip()

            IndependentGrade.objects.update_or_create(
                assessment=assessment,
                student_user_id=s_uid,
                defaults={
                    'score': score,
                    'status': status_val,
                    'feedback': feedback
                }
            )

        if publish is not None:
            assessment.published = bool(publish)
            assessment.save(update_fields=['published'])

    return Response({'ok': True, 'published': assessment.published, 'count': len(grades_data)})


# ============================================================================
# 6. ANALYTICS & EARLY-WARNING ENGINE
# ============================================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_classroom_analytics(request, classroom_id):
    """
    Computes rich class-level analytics for the Independent Teacher Portal:
    - KPI summary, median, grade distribution, early-warning interventions
    - Mastery heat map & progress matrix (students x assessments/topics)
    - Topic breakdown, strengths & areas for improvement, knowledge gaps (<80%)
    - Growth trajectory (historical + forecast), homework insights, weekly activity, activity wall
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Access denied.")

    enrollments = list(classroom.enrollments.filter(status='active').select_related('student_user').order_by('student_name'))
    all_assessments = list(classroom.assessments.all().order_by('date', 'created_at'))
    published_assessments = [a for a in all_assessments if a.published]
    matrix_assessments = published_assessments if published_assessments else all_assessments

    # Class-wide scores
    all_grades = list(IndependentGrade.objects.filter(
        assessment__classroom=classroom,
        score__isnull=False
    ).select_related('assessment', 'student_user'))

    published_grades = [g for g in all_grades if g.assessment.published]
    effective_grades = published_grades if published_grades else all_grades

    scores_list = [float(g.score / g.assessment.max_marks * 100) for g in effective_grades if g.assessment.max_marks > 0]
    class_average = round(sum(scores_list) / len(scores_list), 1) if scores_list else None

    # Median score
    median_score = None
    if scores_list:
        sorted_scores = sorted(scores_list)
        mid = len(sorted_scores) // 2
        median_score = round(sorted_scores[mid] if len(sorted_scores) % 2 != 0 else (sorted_scores[mid - 1] + sorted_scores[mid]) / 2, 1)

    # Grade distribution: A (>=85), B (70-84), C (55-69), D (40-54), F (<40)
    distribution = {'A': 0, 'B': 0, 'C': 0, 'D': 0, 'F': 0}
    for s in scores_list:
        if s >= 85: distribution['A'] += 1
        elif s >= 70: distribution['B'] += 1
        elif s >= 55: distribution['C'] += 1
        elif s >= 40: distribution['D'] += 1
        else: distribution['F'] += 1

    # Load active Exam Criteria for this independent teacher
    active_criteria = _get_active_independent_criteria(classroom.teacher)
    passing_pct = float(active_criteria.get('passing_percentage', 40) or 40)

    # Preload homework & attendance
    homeworks = list(classroom.homeworks.prefetch_related('submissions').order_by('due_date'))
    total_hw = len(homeworks)
    all_att = list(classroom.attendance_records.all())

    grades_by_student_asmt = {(g.student_user_id, g.assessment_id): g for g in all_grades}

    # Student Performance Breakdown, Activity Wall & Matrix Rows
    student_stats = []
    early_warnings = []
    matrix_rows = []
    activity_wall = []

    for e in enrollments:
        student_grades = [g for g in effective_grades if g.student_user_id == e.student_user_id]
        percentages = [float(g.score / g.assessment.max_marks * 100) for g in student_grades if g.assessment.max_marks > 0]
        st_avg = round(sum(percentages) / len(percentages), 1) if percentages else None

        # Split exam vs classwork/quiz grades for criteria weighting
        exam_pcts = [
            float(g.score / g.assessment.max_marks * 100)
            for g in student_grades
            if g.assessment.max_marks > 0 and str(g.assessment.assessment_type or '').lower() not in ('quiz', 'classwork', 'worksheet', 'practice', 'lab')
        ]
        cw_pcts = [
            float(g.score / g.assessment.max_marks * 100)
            for g in student_grades
            if g.assessment.max_marks > 0 and str(g.assessment.assessment_type or '').lower() in ('quiz', 'classwork', 'worksheet', 'practice', 'lab')
        ]
        exam_pct_val = round(sum(exam_pcts) / len(exam_pcts), 1) if exam_pcts else st_avg
        cw_pct_val = round(sum(cw_pcts) / len(cw_pcts), 1) if cw_pcts else None

        st_att = [a for a in all_att if a.student_user_id == e.student_user_id]
        att_total = len(st_att)
        att_present = sum(1 for a in st_att if a.status in ('present', 'late'))
        att_rate = round(att_present / att_total * 100, 1) if att_total > 0 else 0.0

        hw_subs_st = [
            s for h in homeworks for s in h.submissions.all()
            if s.student_user_id == e.student_user_id
        ]
        hw_graded_st = [
            float(s.grade / s.homework.total_points * 100)
            for s in hw_subs_st if s.grade is not None and s.homework.total_points > 0
        ]
        submitted_hw = sum(
            1 for h in homeworks
            if any(s.student_user_id == e.student_user_id and s.status in ('submitted', 'graded', 'late') for s in h.submissions.all())
        )
        missing_hw = max(0, total_hw - submitted_hw)
        hw_pct_val = round(sum(hw_graded_st) / len(hw_graded_st), 1) if hw_graded_st else (
            round(submitted_hw / total_hw * 100, 1) if total_hw > 0 and submitted_hw > 0 else None
        )

        composite_pct = _compute_independent_student_composite(
            active_criteria,
            exam_pct_val,
            hw_pct_val,
            cw_pct_val,
            att_rate if att_total > 0 else None,
        )
        band = _map_pct_to_band(composite_pct if composite_pct is not None else st_avg, active_criteria)
        letter_grade = band['letter'] if band else '—'
        grade_point = band['grade_point'] if band else None
        effective_score = composite_pct if composite_pct is not None else st_avg
        passed = (effective_score >= passing_pct) if effective_score is not None else None

        student_stats.append({
            'student_id': e.student_user_id,
            'name': e.student_name,
            'average': st_avg,
            'composite_score': composite_pct,
            'letter_grade': letter_grade,
            'grade_point': grade_point,
            'passed': passed,
            'attendance_rate': att_rate,
            'missing_homework': missing_hw,
            'submitted_homework': submitted_hw,
        })

        # Early Warning Checks (using active criteria passing_percentage)
        reasons = []
        interventions = []
        if len(percentages) >= 2 and percentages[-1] < percentages[-2] - 5:
            reasons.append(f"Score dropped by {round(percentages[-2] - percentages[-1], 1)}% in latest assessment.")
            interventions.append("Schedule 1-on-1 revision and generate remedial practice worksheet.")
        if att_rate < 80.0 and att_total >= 3:
            reasons.append(f"Low session attendance ({att_rate}%).")
            interventions.append("Reach out to guardian via WhatsApp to discuss attendance hurdles.")
        if missing_hw >= 2:
            reasons.append(f"{missing_hw} outstanding homework assignments.")
            interventions.append("Review homework workload and assign a peer study buddy.")
        if effective_score is not None and effective_score < passing_pct:
            reasons.append(f"Weighted score ({effective_score}%) is below passing criteria ({passing_pct}%).")
            interventions.append("Assign targeted remedial worksheet for weak chapters.")
        elif st_avg is not None and st_avg < 60.0:
            reasons.append(f"Overall class average below 60% ({st_avg}%).")
            interventions.append("Assign targeted remedial worksheet for weak chapters.")

        if reasons:
            early_warnings.append({
                'student_id': e.student_user_id,
                'student_name': e.student_name,
                'reasons': reasons,
                'suggested_interventions': interventions,
                'risk_level': 'High' if len(reasons) >= 2 else 'Moderate'
            })

        cell_scores = {}
        for a in matrix_assessments:
            g = grades_by_student_asmt.get((e.student_user_id, a.id))
            if g and g.score is not None and a.max_marks > 0:
                pct = round(float(g.score / a.max_marks * 100), 1)
                cell_scores[str(a.id)] = {
                    'pct': pct,
                    'score': str(g.score),
                    'max_marks': str(a.max_marks),
                    'status': g.status,
                    'feedback': g.feedback,
                }
            elif g:
                cell_scores[str(a.id)] = {
                    'pct': None,
                    'score': '',
                    'max_marks': str(a.max_marks),
                    'status': g.status,
                    'feedback': g.feedback,
                }

        matrix_rows.append({
            'student_id': e.student_user_id,
            'name': e.student_name,
            'admission_number': e.admission_number,
            'overall_average': st_avg,
            'composite_score': composite_pct,
            'letter_grade': letter_grade,
            'grade_point': grade_point,
            'passed': passed,
            'attendance_rate': att_rate,
            'scores': cell_scores,
        })

        latest_asmt = matrix_assessments[-1] if matrix_assessments else None
        latest_pct = cell_scores.get(str(latest_asmt.id), {}).get('pct') if latest_asmt else st_avg
        activity_wall.append({
            'student_id': e.student_user_id,
            'name': e.student_name,
            'current_topic': (latest_asmt.chapter or latest_asmt.topic or latest_asmt.title) if latest_asmt else classroom.subject,
            'tasks_completed': submitted_hw + len(percentages),
            'total_tasks': max(1, total_hw + len(matrix_assessments)),
            'latest_score': latest_pct if latest_pct is not None else st_avg,
            'needs_help': bool(reasons),
        })

    # Columns & Topic Breakdown
    matrix_columns = []
    topic_overview = []
    growth_trajectory = []
    for a in matrix_assessments:
        a_grades = [grades_by_student_asmt[(e.student_user_id, a.id)] for e in enrollments if (e.student_user_id, a.id) in grades_by_student_asmt]
        a_pcts = [round(float(g.score / a.max_marks * 100), 1) for g in a_grades if g.score is not None and a.max_marks > 0]
        a_avg = round(sum(a_pcts) / len(a_pcts), 1) if a_pcts else None
        a_min = round(min(a_pcts), 1) if a_pcts else None
        a_max = round(max(a_pcts), 1) if a_pcts else None
        pass_70 = round(sum(1 for p in a_pcts if p >= 70) / len(a_pcts) * 100, 1) if a_pcts else None
        mastery_85 = round(sum(1 for p in a_pcts if p >= 85) / len(a_pcts) * 100, 1) if a_pcts else None
        mastered = sum(1 for p in a_pcts if p >= 80)
        satisfactory = sum(1 for p in a_pcts if 60 <= p < 80)
        needs_help = sum(1 for p in a_pcts if p < 60)
        no_data = max(0, len(enrollments) - len(a_pcts))

        label = a.chapter or a.topic or a.title
        matrix_columns.append({
            'id': a.id,
            'title': a.title,
            'topic': label,
            'assessment_type': a.assessment_type,
            'date': a.date.isoformat(),
            'max_marks': str(a.max_marks),
            'class_average': a_avg,
            'min_pct': a_min,
            'max_pct': a_max,
            'published': a.published,
        })
        topic_overview.append({
            'id': a.id,
            'topic': label,
            'title': a.title,
            'average_pct': a_avg,
            'min_pct': a_min,
            'max_pct': a_max,
            'pass_70_pct': pass_70,
            'mastery_85_pct': mastery_85,
            'participation_rate': round(len(a_pcts) / len(enrollments) * 100, 1) if enrollments else 0,
            'completed': mastered,
            'in_progress': satisfactory,
            'needs_help': needs_help,
            'no_data': no_data,
            'students_below_80': sum(1 for p in a_pcts if p < 80),
            'total_students': len(enrollments),
        })
        if a_avg is not None:
            growth_trajectory.append({
                'label': a.date.isoformat(),
                'title': a.title,
                'historical': a_avg,
                'forecast_with': None,
                'forecast_without': None,
            })

    # Forecast extension for Growth Trajectory
    if growth_trajectory:
        last_pt = growth_trajectory[-1]
        last_val = last_pt['historical']
        last_pt['forecast_with'] = last_val
        last_pt['forecast_without'] = last_val
        slope = (growth_trajectory[-1]['historical'] - growth_trajectory[0]['historical']) / max(1, len(growth_trajectory) - 1) if len(growth_trajectory) > 1 else 2.0
        for step in (1, 2, 3):
            growth_trajectory.append({
                'label': f'Next +{step}',
                'title': f'Projected Term +{step}',
                'historical': None,
                'forecast_with': round(min(100.0, max(10.0, last_val + abs(slope) * step + 3 * step)), 1),
                'forecast_without': round(min(100.0, max(10.0, last_val - 2.5 * step)), 1),
            })

    scored_topics = [t for t in topic_overview if t['average_pct'] is not None]
    strengths = sorted(scored_topics, key=lambda x: x['average_pct'], reverse=True)[:4]
    areas_for_improvement = sorted(scored_topics, key=lambda x: x['average_pct'])[:4]

    # Homework Insights (Nebular-style)
    hw_total_slots = total_hw * len(enrollments)
    hw_subs_all = [s for h in homeworks for s in h.submissions.all()]
    hw_submitted_cnt = sum(1 for s in hw_subs_all if s.status in ('submitted', 'graded', 'late'))
    hw_late_cnt = sum(1 for s in hw_subs_all if s.status == 'late')
    hw_graded_scores = [
        round(float(s.grade / s.homework.total_points * 100), 1)
        for s in hw_subs_all
        if s.grade is not None and s.homework.total_points > 0
    ]
    hw_trends = []
    for h in homeworks:
        h_subs = list(h.submissions.all())
        sub_r = round(sum(1 for s in h_subs if s.status in ('submitted', 'graded', 'late')) / len(enrollments) * 100, 1) if enrollments else 0
        h_scores = [float(s.grade / h.total_points * 100) for s in h_subs if s.grade is not None and h.total_points > 0]
        corr_r = round(sum(h_scores) / len(h_scores), 1) if h_scores else sub_r
        hw_trends.append({
            'label': h.due_date.isoformat(),
            'title': h.title,
            'submission_rate': sub_r,
            'correctness': corr_r,
        })

    hw_score_buckets = [
        {'bucket': '0-40%', 'count': sum(1 for x in hw_graded_scores if x < 40)},
        {'bucket': '40-60%', 'count': sum(1 for x in hw_graded_scores if 40 <= x < 60)},
        {'bucket': '60-80%', 'count': sum(1 for x in hw_graded_scores if 60 <= x < 80)},
        {'bucket': '80-100%', 'count': sum(1 for x in hw_graded_scores if x >= 80)},
    ]
    hw_status_bars = [
        {'status': 'Submitted', 'count': sum(1 for s in hw_subs_all if s.status == 'submitted')},
        {'status': 'Graded', 'count': sum(1 for s in hw_subs_all if s.status == 'graded')},
        {'status': 'Late', 'count': hw_late_cnt},
        {'status': 'Pending', 'count': max(0, hw_total_slots - hw_submitted_cnt)},
    ]

    # Weekly Activity Overview (Last 7 days)
    today = timezone.localdate()
    week_days = [(today - timedelta(days=offset)) for offset in range(6, -1, -1)]
    att_by_student_day = {(a.student_user_id, a.date): a.status for a in all_att}
    weekly_rows = []
    for e in enrollments:
        days_list = []
        for d in week_days:
            st = att_by_student_day.get((e.student_user_id, d), 'none')
            days_list.append({'date': d.isoformat(), 'status': st})
        weekly_rows.append({
            'student_id': e.student_user_id,
            'name': e.student_name,
            'days': days_list,
        })

    # Real Engagement & Materials Metrics (Images 2, 6, 11)
    shared_resources = list(IndependentResourceItem.objects.filter(classroom=classroom, is_shared=True))
    ann_qs = list(IndependentAnnouncement.objects.filter(Q(classroom=classroom) | Q(classroom__isnull=True, teacher=classroom.teacher)).prefetch_related('reads'))
    ann_views = sum(a.reads.count() for a in ann_qs)
    disc_count = classroom.discussions.count()
    att_present_total = sum(1 for a in all_att if a.status in ('present', 'late'))
    att_rate_overall = round(att_present_total / len(all_att) * 100, 1) if all_att else 0.0

    # Behaviour & Well-Being stacked bars (Strictly 0 when no records exist — zero dummy/synthetic values!)
    beh_records = list(classroom.behaviour_records.all())
    pos_beh = sum(1 for b in beh_records if b.type in ('positive', 'participation', 'punctuality', 'homework_discipline'))
    mid_beh = sum(1 for b in beh_records if b.type in ('neutral',))
    chk_beh = sum(1 for b in beh_records if b.type in ('improvement_area', 'warning'))
    beh_total = pos_beh + mid_beh + chk_beh

    att_total_cnt = len(all_att)
    att_present_only = sum(1 for a in all_att if a.status == 'present')
    att_late_excused = sum(1 for a in all_att if a.status in ('late', 'excused'))
    att_high = round(att_present_only / att_total_cnt * 100) if att_total_cnt > 0 else 0
    att_between = round(att_late_excused / att_total_cnt * 100) if att_total_cnt > 0 else 0
    att_checkin = max(0, 100 - att_high - att_between) if att_total_cnt > 0 else 0

    overdue_hw_count = sum(1 for h in homeworks if h.due_date < today)
    hw_has_activity = bool(hw_subs_all) or (overdue_hw_count > 0 and len(enrollments) > 0)
    if hw_has_activity:
        hw_ontime_cnt = sum(1 for s in hw_subs_all if s.status in ('submitted', 'graded'))
        hw_denom = hw_total_slots if overdue_hw_count > 0 else max(1, len(hw_subs_all))
        hw_high = round(hw_ontime_cnt / hw_denom * 100)
        hw_between = round(hw_late_cnt / hw_denom * 100)
        hw_checkin = max(0, 100 - hw_high - hw_between)
    else:
        hw_high = 0
        hw_between = 0
        hw_checkin = 0

    wellbeing_bars = [
        {
            'name': 'Behaviour',
            'high': round(pos_beh / beh_total * 100) if beh_total > 0 else 0,
            'between': round(mid_beh / beh_total * 100) if beh_total > 0 else 0,
            'checkin': round(chk_beh / beh_total * 100) if beh_total > 0 else 0,
        },
        {
            'name': 'Attendance',
            'high': att_high,
            'between': att_between,
            'checkin': att_checkin,
        },
        {
            'name': 'Homework',
            'high': hw_high,
            'between': hw_between,
            'checkin': hw_checkin,
        },
    ]

    materials_breakdown = [
        {'name': 'Homework Tasks', 'value': hw_submitted_cnt, 'color': '#2563eb'},
        {'name': 'Shared Resources', 'value': len(shared_resources), 'color': '#f59e0b'},
        {'name': 'Notice Views', 'value': ann_views, 'color': '#10b981'},
        {'name': 'Doubt Posts', 'value': disc_count, 'color': '#ef4444'},
    ]

    return Response({
        'class_average': class_average,
        'median_score': median_score,
        'attendance_rate_overall': att_rate_overall,
        'grade_distribution': distribution,
        'total_students': len(enrollments),
        'active_criteria': {
            'id': active_criteria.get('id'),
            'name': active_criteria.get('name'),
            'passing_percentage': active_criteria.get('passing_percentage'),
            'exam_weight': active_criteria.get('exam_weight'),
            'homework_weight': active_criteria.get('homework_weight'),
            'classwork_weight': active_criteria.get('classwork_weight'),
            'attendance_weight': active_criteria.get('attendance_weight'),
            'bands': active_criteria.get('bands', []),
        },
        'early_warnings': early_warnings,
        'student_performance': sorted(student_stats, key=lambda x: (x['average'] is None, -(x['average'] or 0))),
        'matrix_columns': matrix_columns,
        'matrix_rows': matrix_rows,
        'topic_overview': topic_overview,
        'strengths': strengths,
        'areas_for_improvement': areas_for_improvement,
        'growth_trajectory': growth_trajectory,
        'activity_wall': activity_wall,
        'wellbeing_bars': wellbeing_bars,
        'engagement_metrics': {
            'total_interactions': hw_submitted_cnt + ann_views + disc_count + len(shared_resources),
            'attendance_sessions': len(all_att),
            'notice_views': ann_views,
            'discussion_posts': disc_count,
            'shared_resources_count': len(shared_resources),
            'materials_breakdown': materials_breakdown,
        },
        'homework_insights': {
            'submission_rate': round(hw_submitted_cnt / hw_total_slots * 100, 1) if hw_total_slots > 0 else 0,
            'avg_completion': round(len(hw_subs_all) / hw_total_slots * 100, 1) if hw_total_slots > 0 else 0,
            'avg_correctness': round(sum(hw_graded_scores) / len(hw_graded_scores), 1) if hw_graded_scores else 0,
            'at_risk_count': len(early_warnings),
            'trends': hw_trends,
            'score_buckets': hw_score_buckets,
            'status_bars': hw_status_bars,
            'total_assignments': total_hw,
        },
        'weekly_overview': {
            'dates': [{'date': d.isoformat(), 'day': d.strftime('%a'), 'label': d.strftime('%b %d')} for d in week_days],
            'rows': weekly_rows,
        },
    })


# ============================================================================
# 7. BEHAVIOUR, RECOGNITION & STICKERS
# ============================================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_teacher_behaviours_list(request):
    """
    GET: List behaviour records across all classrooms owned by the teacher,
         with optional classroom_id, student_user_id, and category filters.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can view all-class behaviour records.")

    qs = IndependentBehaviourRecord.objects.filter(
        classroom__teacher=user
    ).select_related('student_user', 'classroom').order_by('-created_at')

    classroom_filter = request.query_params.get('classroom_id')
    if classroom_filter and classroom_filter != 'all':
        qs = qs.filter(classroom_id=int(classroom_filter))

    student_filter = request.query_params.get('student_user_id')
    if student_filter:
        qs = qs.filter(student_user_id=int(student_filter))

    category_filter = request.query_params.get('category')
    if category_filter:
        qs = qs.filter(category__iexact=category_filter.strip())

    records = [{
        'id': r.id,
        'classroom_id': r.classroom_id,
        'classroom_name': f"{r.classroom.name} ({r.classroom.subject})" if r.classroom.subject else r.classroom.name,
        'student_user_id': r.student_user_id,
        'student_name': r.student_user.get_full_name() or r.student_user.username,
        'category': r.category,
        'type': r.type,
        'badge_icon': r.badge_icon,
        'note': r.note,
        'is_private': r.is_private,
        'created_at': r.created_at.isoformat(),
    } for r in qs[:200]]

    enroll_qs = IndependentEnrollment.objects.filter(
        classroom__teacher=user,
        status='active',
    ).select_related('student_user')
    if classroom_filter and classroom_filter != 'all':
        enroll_qs = enroll_qs.filter(classroom_id=int(classroom_filter))

    seen_sids = set()
    all_students = []
    for en in enroll_qs:
        if en.student_user_id not in seen_sids:
            seen_sids.add(en.student_user_id)
            all_students.append({
                'student_user_id': en.student_user_id,
                'name': en.student_user.get_full_name() or en.student_user.username,
            })

    return Response({'records': records, 'students': all_students})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_behaviour_views(request, classroom_id):
    """
    GET: List behaviour records & observation notes.
         Private notes (is_private=True) are strictly restricted to the classroom teacher.
    POST: Record observation, behaviour note, or positive recognition.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    is_teacher = (classroom.teacher_id == user.id or user.is_superuser)
    is_enrolled_student = classroom.enrollments.filter(student_user=user, status='active').exists()
    if not is_teacher and not is_enrolled_student and not user.is_superuser:
        raise PermissionDenied("You do not have access to this classroom.")

    if request.method == 'GET':
        qs = classroom.behaviour_records.select_related('student_user').order_by('-created_at')
        if not is_teacher:
            # Sensitive private observations are teacher-only; students only see their own non-private records
            qs = qs.filter(student_user=user, is_private=False)
        else:
            student_filter = request.query_params.get('student_user_id')
            if student_filter:
                qs = qs.filter(student_user_id=int(student_filter))
            category_filter = request.query_params.get('category')
            if category_filter:
                qs = qs.filter(category__iexact=category_filter.strip())

        records = qs[:100]
        return Response([{
            'id': r.id,
            'student_user_id': r.student_user_id,
            'student_name': r.student_user.get_full_name() or r.student_user.username,
            'category': r.category,
            'type': r.type,
            'badge_icon': r.badge_icon,
            'note': r.note,
            'is_private': r.is_private,
            'created_at': r.created_at.isoformat()
        } for r in records])

    # POST: Teacher only
    if not is_teacher:
        raise PermissionDenied("Only the classroom teacher can record behaviour observations.")

    data = request.data
    s_uid = data.get('student_user_id')
    if not s_uid:
        raise APIValidationError({'student_user_id': 'Student is required.'})

    category = str(data.get('category', 'Classroom Behaviour')).strip() or 'Classroom Behaviour'
    b_type = str(data.get('type', 'positive')).strip()
    badge_icon = str(data.get('badge_icon', 'star')).strip()
    note = str(data.get('note', '')).strip()
    is_private = bool(data.get('is_private', False))

    rec = IndependentBehaviourRecord.objects.create(
        classroom=classroom,
        student_user_id=s_uid,
        category=category,
        type=b_type,
        badge_icon=badge_icon,
        note=note,
        is_private=is_private
    )

    return Response({
        'id': rec.id,
        'student_user_id': rec.student_user_id,
        'student_name': rec.student_user.get_full_name() or rec.student_user.username,
        'category': rec.category,
        'type': rec.type,
        'badge_icon': rec.badge_icon,
        'note': rec.note,
        'is_private': rec.is_private,
        'created_at': rec.created_at.isoformat()
    }, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_behaviour_detail(request, record_id):
    """Delete a behaviour observation record (teacher only)."""
    rec = IndependentBehaviourRecord.objects.select_related('classroom').filter(pk=record_id).first()
    if not rec:
        raise Http404("Observation record not found.")
    if rec.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can delete this record.")
    rec.delete()
    return Response({'ok': True})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_behaviour_categories(request):
    """
    GET: Return default + teacher's custom behaviour observation categories.
    POST: Add or update custom behaviour categories on IndependentTeacherProfile.
    """
    default_categories = [
        'Classroom Behaviour',
        'Participation',
        'Punctuality',
        'Homework Discipline',
        'Positive Contribution',
        'Area Requiring Improvement',
        'Important Observation',
    ]
    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=request.user)
    custom = list(profile.custom_behaviour_categories or [])

    if request.method == 'POST':
        new_cat = str(request.data.get('category', '')).strip()
        action = str(request.data.get('action', 'add')).strip()
        if new_cat:
            if action == 'remove':
                custom = [c for c in custom if c.lower() != new_cat.lower()]
            elif new_cat not in default_categories and not any(c.lower() == new_cat.lower() for c in custom):
                custom.append(new_cat)
            profile.custom_behaviour_categories = custom
            profile.save(update_fields=['custom_behaviour_categories'])

    return Response({
        'default_categories': default_categories,
        'custom_categories': custom,
        'all_categories': default_categories + custom,
    })


# ============================================================================
# 8. HOMEWORK & ASSIGNMENTS
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_homework_list_create(request, classroom_id):
    """
    GET: List homework for classroom with submission summary counts.
    POST: Create homework assignment with instructions and file attachment.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        active_students = classroom.enrollments.filter(status='active').count()
        hw_list = classroom.homeworks.all().order_by('-due_date', '-created_at')
        res = []
        for h in hw_list:
            subs = list(h.submissions.all())
            submitted_count = sum(1 for s in subs if s.status in ('submitted', 'graded', 'late'))
            graded_count = sum(1 for s in subs if s.status == 'graded')
            late_count = sum(1 for s in subs if s.status == 'late')
            pending_count = max(0, active_students - submitted_count)
            res.append({
                'id': h.id,
                'classroom_id': classroom.id,
                'classroom_name': classroom.name,
                'title': h.title,
                'description': h.description,
                'instructions': h.instructions,
                'due_date': h.due_date.isoformat(),
                'total_points': str(h.total_points),
                'attachment_url': h.attachment_url,
                'attachment_name': h.attachment_name,
                'attachment_data': h.attachment_data,
                'submission_count': submitted_count,
                'graded_count': graded_count,
                'late_count': late_count,
                'pending_count': pending_count,
                'total_students': active_students,
                'created_at': h.created_at.isoformat()
            })
        return Response(res)

    # POST
    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only classroom teacher can assign homework.")

    data = request.data
    title = str(data.get('title', '')).strip()
    if not title:
        raise APIValidationError({'title': 'Homework title is required.'})

    due_date_str = data.get('due_date') or (timezone.localdate() + timedelta(days=3)).isoformat()
    try:
        due_date = datetime.strptime(str(due_date_str).strip(), '%Y-%m-%d').date()
    except ValueError:
        due_date = timezone.localdate() + timedelta(days=3)

    hw = IndependentHomework.objects.create(
        classroom=classroom,
        title=title,
        description=str(data.get('description', '')).strip(),
        instructions=str(data.get('instructions', '')).strip(),
        due_date=due_date,
        total_points=Decimal(str(data.get('total_points', '100.00'))),
        attachment_url=str(data.get('attachment_url', '')).strip(),
        attachment_name=str(data.get('attachment_name', '')).strip(),
        attachment_data=str(data.get('attachment_data', '')).strip()
    )

    enrolled_ids = list(classroom.enrollments.filter(status='active').values_list('student_user_id', flat=True))
    Notification.objects.bulk_create([
        Notification(
            user_id=sid,
            title=f"New Homework: {hw.title}"[:180],
            body=f"{classroom.name} — Due {hw.due_date.isoformat()}"[:400]
        ) for sid in enrolled_ids
    ])

    return Response({
        'id': hw.id,
        'title': hw.title,
        'due_date': hw.due_date.isoformat(),
        'total_points': str(hw.total_points),
        'attachment_name': hw.attachment_name,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_teacher_homework_dashboard(request):
    """
    Unified Homework & Assignment Manager dashboard across all of the teacher's classrooms.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can access the homework dashboard.")

    classrooms = IndependentClassroom.objects.filter(teacher=user, archived=False)
    classroom_id = request.query_params.get('classroom_id')
    if classroom_id:
        classrooms = classrooms.filter(pk=int(classroom_id))

    enroll_counts = dict(
        IndependentEnrollment.objects.filter(classroom__in=classrooms, status='active')
        .values('classroom_id')
        .annotate(c=Count('id'))
        .values_list('classroom_id', 'c')
    )

    homeworks = IndependentHomework.objects.filter(classroom__in=classrooms).select_related('classroom').prefetch_related('submissions').order_by('-due_date', '-created_at')
    items = []
    today = timezone.localdate()
    total_pending = 0
    total_submitted = 0
    total_late = 0

    for h in homeworks:
        total_students = enroll_counts.get(h.classroom_id, 0)
        subs = list(h.submissions.all())
        submitted_count = sum(1 for s in subs if s.status in ('submitted', 'graded', 'late'))
        graded_count = sum(1 for s in subs if s.status == 'graded')
        late_count = sum(1 for s in subs if s.status == 'late')
        pending_count = max(0, total_students - submitted_count)
        total_pending += pending_count
        total_submitted += submitted_count
        total_late += late_count
        items.append({
            'id': h.id,
            'classroom_id': h.classroom_id,
            'classroom_name': h.classroom.name,
            'subject': h.classroom.subject,
            'title': h.title,
            'description': h.description,
            'instructions': h.instructions,
            'due_date': h.due_date.isoformat(),
            'is_overdue': h.due_date < today,
            'total_points': str(h.total_points),
            'attachment_url': h.attachment_url,
            'attachment_name': h.attachment_name,
            'attachment_data': h.attachment_data,
            'total_students': total_students,
            'submitted_count': submitted_count,
            'graded_count': graded_count,
            'late_count': late_count,
            'pending_count': pending_count,
            'created_at': h.created_at.isoformat(),
        })

    return Response({
        'summary': {
            'total_assignments': len(items),
            'total_submitted': total_submitted,
            'total_pending': total_pending,
            'total_late': total_late,
        },
        'assignments': items,
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_homework_submissions(request, homework_id):
    """
    GET: Returns all enrolled students for this homework (auto-identifying unsubmitted students as pending).
    POST: Teacher updates status (submitted/pending/late/graded/resubmit), marks, and comments.
    """
    hw = IndependentHomework.objects.select_related('classroom').filter(pk=homework_id).first()
    if not hw:
        raise Http404("Homework not found.")
    if hw.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can manage homework submissions.")

    if request.method == 'POST':
        items = request.data.get('submissions')
        if not isinstance(items, list):
            items = [request.data]
        for row in items:
            s_uid = row.get('student_user_id')
            if not s_uid:
                continue
            status_val = str(row.get('status', 'pending')).strip()
            if status_val not in ('pending', 'submitted', 'late', 'graded', 'resubmit'):
                status_val = 'pending'
            raw_grade = row.get('grade')
            grade_val = Decimal(str(raw_grade)) if raw_grade not in (None, '') else None
            feedback = str(row.get('teacher_feedback', '')).strip()
            if status_val == 'pending' and grade_val is None and not feedback:
                IndependentHomeworkSubmission.objects.filter(homework=hw, student_user_id=s_uid).delete()
            else:
                IndependentHomeworkSubmission.objects.update_or_create(
                    homework=hw,
                    student_user_id=s_uid,
                    defaults={
                        'status': status_val,
                        'grade': grade_val,
                        'teacher_feedback': feedback,
                        'graded_at': timezone.now() if (grade_val is not None or status_val == 'graded') else None,
                    }
                )
        return Response({'ok': True})

    enrollments = hw.classroom.enrollments.filter(status='active').select_related('student_user').order_by('student_name')
    subs_map = {s.student_user_id: s for s in hw.submissions.all()}
    rows = []
    unsubmitted_students = []
    for e in enrollments:
        sub = subs_map.get(e.student_user_id)
        status_val = sub.status if sub else 'pending'
        if status_val == 'pending':
            unsubmitted_students.append({
                'student_user_id': e.student_user_id,
                'student_name': e.student_name,
            })
        rows.append({
            'student_user_id': e.student_user_id,
            'student_name': e.student_name,
            'admission_number': e.admission_number,
            'status': status_val,
            'content': sub.content if sub else '',
            'file_url': sub.file_url if sub else '',
            'grade': str(sub.grade) if (sub and sub.grade is not None) else '',
            'teacher_feedback': sub.teacher_feedback if sub else '',
            'submitted_at': sub.submitted_at.isoformat() if sub else None,
        })

    return Response({
        'homework': {
            'id': hw.id,
            'title': hw.title,
            'due_date': hw.due_date.isoformat(),
            'total_points': str(hw.total_points),
            'instructions': hw.instructions,
            'description': hw.description,
        },
        'rows': rows,
        'unsubmitted_students': unsubmitted_students,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_homework_submit(request, homework_id):
    """
    Allows an enrolled student to submit homework (marks late automatically if past due_date).
    """
    user = request.user
    hw = IndependentHomework.objects.select_related('classroom').filter(pk=homework_id).first()
    if not hw:
        raise Http404("Homework not found.")

    is_enrolled = hw.classroom.enrollments.filter(student_user=user, status='active').exists()
    if not is_enrolled and not user.is_superuser:
        raise PermissionDenied("You are not enrolled in this classroom.")

    content = str(request.data.get('content', '')).strip()
    file_url = str(request.data.get('file_url', '')).strip()
    if not content and not file_url:
        raise APIValidationError({'content': 'Please provide written work or upload a file/image.'})
    is_late = timezone.localdate() > hw.due_date

    sub, _ = IndependentHomeworkSubmission.objects.update_or_create(
        homework=hw,
        student_user=user,
        defaults={
            'content': content,
            'file_url': file_url,
            'status': 'late' if is_late else 'submitted'
        }
    )

    student_label = user.get_full_name() or user.username
    Notification.objects.create(
        user=hw.classroom.teacher,
        title=f"Homework Submitted: {hw.title}"[:180],
        body=f"{student_label} submitted work for {hw.classroom.name} ({'Late' if is_late else 'On Time'})."[:400],
    )

    return Response({'ok': True, 'submission_id': sub.id, 'status': sub.status})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_homework_detail(request, homework_id):
    """Deletes an independent homework assignment and its submissions."""
    hw = IndependentHomework.objects.select_related('classroom').filter(pk=homework_id).first()
    if not hw:
        raise Http404("Homework not found.")
    if hw.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can delete this homework.")
    hw.delete()
    return Response({'ok': True})


# ============================================================================
# 9. DISCUSSIONS & DOUBT BOARD
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_discussion_list_create(request, classroom_id):
    """
    GET: List discussion posts / doubts for classroom.
    POST: Post question or doubt.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        posts = classroom.discussions.filter(parent_post__isnull=True).select_related('author').prefetch_related('replies__author').order_by('-created_at')
        return Response([{
            'id': p.id,
            'title': p.title,
            'content': p.content,
            'is_doubt': p.is_doubt,
            'is_verified_answer': p.is_verified_answer,
            'image_url': p.image_url,
            'author_name': p.author.get_full_name() or p.author.username,
            'author_role': p.author.role,
            'created_at': p.created_at.isoformat(),
            'replies': [{
                'id': r.id,
                'content': r.content,
                'is_verified_answer': r.is_verified_answer,
                'author_name': r.author.get_full_name() or r.author.username,
                'author_role': r.author.role,
                'created_at': r.created_at.isoformat()
            } for r in p.replies.all()]
        } for p in posts])

    data = request.data
    content = str(data.get('content', '')).strip()
    if not content:
        raise APIValidationError({'content': 'Content is required.'})

    post = IndependentDiscussionPost.objects.create(
        classroom=classroom,
        author=user,
        title=str(data.get('title', '')).strip(),
        content=content,
        is_doubt=bool(data.get('is_doubt', False)),
        image_url=str(data.get('image_url', '')).strip()
    )

    return Response({'ok': True, 'id': post.id}, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_discussion_reply(request, post_id):
    """
    Reply to a discussion post or answer a doubt. Teacher can mark is_verified_answer=True.
    """
    user = request.user
    parent_post = IndependentDiscussionPost.objects.select_related('classroom').filter(pk=post_id).first()
    if not parent_post:
        raise Http404("Post not found.")

    content = str(request.data.get('content', '')).strip()
    if not content:
        raise APIValidationError({'content': 'Content is required.'})

    is_verified = bool(request.data.get('is_verified_answer', False)) and (user.id == parent_post.classroom.teacher_id or user.is_superuser)

    reply = IndependentDiscussionPost.objects.create(
        classroom=parent_post.classroom,
        author=user,
        parent_post=parent_post,
        content=content,
        is_verified_answer=is_verified
    )

    return Response({
        'id': reply.id,
        'content': reply.content,
        'is_verified_answer': reply.is_verified_answer,
        'created_at': reply.created_at.isoformat()
    }, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_discussion_detail(request, post_id):
    """Deletes a discussion/doubt post (allowed for post author or classroom teacher)."""
    post = IndependentDiscussionPost.objects.select_related('classroom').filter(pk=post_id).first()
    if not post:
        raise Http404("Discussion post not found.")
    if post.author_id != request.user.id and post.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the post author or classroom teacher can delete this post.")
    post.delete()
    return Response({'ok': True})


# ============================================================================
# 10. REMEDIAL WORKSHEETS GENERATOR
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_remedial_worksheets(request, classroom_id):
    """
    GET: List remedial worksheets generated for classroom.
    POST: Generate targeted remedial worksheet for a student based on concept gaps.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        worksheets = classroom.remedial_worksheets.select_related('student_user').order_by('-created_at')
        return Response([{
            'id': w.id,
            'student_user_id': w.student_user_id,
            'student_name': w.student_user.get_full_name() or w.student_user.username,
            'topic': w.topic,
            'difficulty': w.difficulty,
            'content': w.content,
            'suggested_exercises': w.suggested_exercises,
            'created_at': w.created_at.isoformat()
        } for w in worksheets])

    # POST: Teacher generate worksheet
    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can generate remedial worksheets.")

    data = request.data
    s_uid = data.get('student_user_id')
    topic = str(data.get('topic', '')).strip() or f"{classroom.subject} Core Mastery"

    exercises = [
        {"q": f"Concept Drill 1: Explain the fundamental law of {topic}.", "type": "Short Answer"},
        {"q": f"Application Problem: Solve for the unknown variable using {topic} principles.", "type": "Calculation"},
        {"q": f"Critical Thinking: Identify and correct the common mistake in the given {topic} solution.", "type": "Error Analysis"},
    ]

    ws = IndependentRemedialWorksheet.objects.create(
        classroom=classroom,
        student_user_id=s_uid,
        topic=topic,
        difficulty='targeted_practice',
        content=f"Tailored remedial worksheet for {topic}. Focus on foundational principles and step-by-step problem breakdown.",
        suggested_exercises=exercises
    )

    return Response({
        'id': ws.id,
        'topic': ws.topic,
        'exercises': ws.suggested_exercises,
        'created_at': ws.created_at.isoformat()
    }, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_remedial_worksheet_detail(request, worksheet_id):
    """Deletes a remedial worksheet."""
    w = IndependentRemedialWorksheet.objects.select_related('classroom').filter(pk=worksheet_id).first()
    if not w:
        raise Http404("Worksheet not found.")
    if w.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can delete this worksheet.")
    w.delete()
    return Response({'ok': True})


# ============================================================================
# 11. TUTORING MARKETPLACE & BILLING
# ============================================================================

@api_view(['GET'])
@permission_classes([AllowAny])
def independent_tutors_directory(request):
    """
    Public directory of every active independent tutor and private teacher.
    Filterable by search query (q), subject, grade, and mode (online, in_person).
    """
    qs = User.objects.filter(
        role='teacher',
        is_independent=True,
        is_active=True,
    ).select_related('independent_teacher_profile')

    q = (request.query_params.get('q') or '').strip()
    subject = (request.query_params.get('subject') or '').strip()
    grade = (request.query_params.get('grade') or '').strip()
    mode = (request.query_params.get('mode') or '').strip()

    if q:
        qs = qs.filter(
            Q(first_name__icontains=q) |
            Q(last_name__icontains=q) |
            Q(username__icontains=q) |
            Q(independent_teacher_profile__headline__icontains=q) |
            Q(independent_teacher_profile__bio__icontains=q) |
            Q(independent_teacher_profile__qualification__icontains=q) |
            Q(independent_teacher_profile__subjects_offered__icontains=q)
        )
    if subject and subject != 'all':
        qs = qs.filter(independent_teacher_profile__subjects_offered__icontains=subject)
    if grade and grade != 'all':
        qs = qs.filter(independent_teacher_profile__grades_offered__icontains=grade)
    if mode and mode != 'all':
        qs = qs.filter(independent_teacher_profile__mode=mode)

    results = []
    for teacher in qs:
        p = getattr(teacher, 'independent_teacher_profile', None)
        cls_qs = IndependentClassroom.objects.filter(teacher=teacher, archived=False)
        cls_subjects = list(cls_qs.values_list('subject', flat=True).distinct())
        cls_grades = list(cls_qs.values_list('grade', flat=True).distinct())
        profile_subjects = p.subjects_offered if p else []
        profile_grades = p.grades_offered if p else []
        merged_subjects = list(dict.fromkeys([s for s in profile_subjects + cls_subjects if s]))
        merged_grades = list(dict.fromkeys([g for g in profile_grades + cls_grades if g]))
        results.append({
            'id': p.id if p else teacher.id,
            'teacher_user_id': teacher.id,
            'name': teacher.get_full_name() or teacher.username,
            'headline': p.headline if p else 'Independent Educator',
            'bio': p.bio if p else '',
            'qualification': p.qualification if p else '',
            'is_verified': p.is_verified if p else False,
            'subjects': merged_subjects,
            'grades': merged_grades,
            'hourly_rate': str(p.hourly_rate) if p and p.hourly_rate else None,
            'monthly_rate': str(p.monthly_rate) if p and p.monthly_rate else None,
            'currency': p.currency if p else 'USD',
            'mode': p.mode if p else 'both',
            'phone_number': p.phone_number if p else '',
            'whatsapp_number': p.whatsapp_number if p else '',
            'classroom_count': cls_qs.count(),
            'student_count': IndependentEnrollment.objects.filter(classroom__teacher=teacher, status='active').count(),
        })
    return Response(results)


@api_view(['POST'])
@permission_classes([AllowAny])
def independent_tutor_trial_inquiry(request, teacher_user_id):
    """
    Allows parents, students, or visitors to submit a trial session inquiry to a registered tutor.
    """
    teacher = User.objects.filter(
        pk=teacher_user_id,
        role='teacher',
        is_independent=True,
        is_active=True,
    ).first()
    if not teacher:
        raise Http404("Independent tutor not found.")

    data = request.data
    inquirer_name = str(data.get('name', '')).strip()
    contact = str(data.get('contact', '')).strip()
    subject = str(data.get('subject', '')).strip()
    preferred_mode = str(data.get('preferred_mode', 'online')).strip()
    message = str(data.get('message', '')).strip()
    if not inquirer_name or not contact:
        raise APIValidationError({'detail': 'Your name and phone/email contact are required.'})

    Notification.objects.create(
        user=teacher,
        title=f"New Trial Inquiry from {inquirer_name}"[:180],
        body=(
            f"{inquirer_name} ({contact}) requested a {preferred_mode.replace('_', ' ')} trial session"
            f"{f' for {subject}' if subject else ''}. "
            f"{message}"
        ).strip()[:400]
    )

    conv_id = None
    in_inbox = False
    if request.user.is_authenticated and request.user.id != teacher.id:
        from core.models import Block, Conversation, EncryptedMessage
        from core.services.inbox_service import backend_encrypt_text
        is_blocked = Block.objects.filter(
            Q(blocker=request.user, blocked=teacher) | Q(blocker=teacher, blocked=request.user)
        ).exists()
        if not is_blocked:
            p_a, p_b = (request.user, teacher) if request.user.id < teacher.id else (teacher, request.user)
            conv, _ = Conversation.objects.get_or_create(
                participant_a=p_a,
                participant_b=p_b,
                defaults={'status': 'active', 'is_inquiry': True}
            )
            update_fields = []
            if not conv.is_inquiry:
                conv.is_inquiry = True
                update_fields.append('is_inquiry')
            if conv.status != 'active':
                conv.status = 'active'
                update_fields.append('status')
            if update_fields:
                conv.save(update_fields=update_fields)

            inq_lines = [f"Trial Session Inquiry from {inquirer_name}"]
            if subject:
                inq_lines.append(f"Subject: {subject}")
            inq_lines.append(f"Preferred Mode: {preferred_mode.replace('_', ' ').title()}")
            inq_lines.append(f"Contact: {contact}")
            if message:
                inq_lines.append(f"Message: {message}")
            inquiry_text = "\n".join(inq_lines)

            enc_ct, enc_nonce = backend_encrypt_text(
                inquiry_text,
                conv.id,
                conv.participant_a_id,
                conv.participant_b_id,
            )
            EncryptedMessage.objects.create(
                conversation=conv,
                sender=request.user,
                ciphertext=enc_ct,
                nonce=enc_nonce,
                sender_signature='',
                size_bytes=len(enc_ct.encode('utf-8')),
            )
            conv.last_activity_at = timezone.now()
            conv.save(update_fields=['last_activity_at'])
            conv_id = conv.id
            in_inbox = True

    return Response({
        'ok': True,
        'message': 'Trial session inquiry sent to the tutor.',
        'conversation_id': conv_id,
        'in_inbox': in_inbox,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def independent_teacher_profile(request):
    """
    Teacher views or updates their professional tutor profile.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers have a tutoring profile.")

    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=user)

    if request.method == 'GET':
        p_code = (profile.plan_code or 'free').lower()
        p_names = {'free': '30-Day Free Trial', 'standard': 'Standard Tutor', 'premium': 'Premium Academy', 'custom': 'Custom Plan'}
        return Response({
            'headline': profile.headline,
            'bio': profile.bio,
            'qualification': profile.qualification,
            'is_verified': profile.is_verified,
            'subjects_offered': profile.subjects_offered,
            'grades_offered': profile.grades_offered,
            'hourly_rate': str(profile.hourly_rate) if profile.hourly_rate else '',
            'monthly_rate': str(profile.monthly_rate) if profile.monthly_rate else '',
            'currency': profile.currency,
            'mode': profile.mode,
            'is_publicly_discoverable': profile.is_publicly_discoverable,
            'phone_number': profile.phone_number,
            'whatsapp_number': profile.whatsapp_number,
            'plan_code': p_code,
            'plan_name': p_names.get(p_code, p_code.title()),
            'subscription_status': (profile.subscription_status or 'active').lower(),
            'paid_until': profile.paid_until.isoformat() if profile.paid_until else None,
            'max_students': profile.max_students,
        })

    data = request.data
    for field in ('headline', 'bio', 'qualification', 'currency', 'mode', 'phone_number', 'whatsapp_number'):
        if field in data:
            setattr(profile, field, str(data[field]).strip())
    if 'is_publicly_discoverable' in data:
        profile.is_publicly_discoverable = bool(data['is_publicly_discoverable'])
    if 'hourly_rate' in data and str(data['hourly_rate']).strip():
        profile.hourly_rate = Decimal(str(data['hourly_rate']))
    if 'monthly_rate' in data and str(data['monthly_rate']).strip():
        profile.monthly_rate = Decimal(str(data['monthly_rate']))
    if 'subjects_offered' in data:
        profile.subjects_offered = data['subjects_offered']
    if 'grades_offered' in data:
        profile.grades_offered = data['grades_offered']

    profile.save()
    return Response({'ok': True, 'is_publicly_discoverable': profile.is_publicly_discoverable})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_teacher_plan_subscription(request):
    user = request.user
    if user.role != 'teacher' or not user.is_independent:
        raise PermissionDenied("Only independent teachers can manage teacher plans.")

    if request.method == 'GET':
        from core.models import IndependentTeacherSubscription

        current = IndependentTeacherSubscription.objects.filter(
            teacher=user
        ).order_by('-created_at').first()
        return Response({
            'prices_usd_monthly': {} if all_features_free() else teacher_plan_prices(),
            'subscription': {
                'plan_code': current.plan_code,
                'status': current.status,
                'checkout_transaction_id': current.checkout_transaction_id,
                'checkout_url': current.checkout_url,
                'current_period_end': current.current_period_end.isoformat() if current.current_period_end else None,
                'cancel_at_period_end': current.cancel_at_period_end,
            } if current else None,
        })

    if all_features_free():
        return Response(
            {'detail': 'Teacher plan purchases are disabled because all platform features are free.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        result = create_teacher_plan_checkout(
            teacher=user,
            plan_code=request.data.get('plan_code'),
            idempotency_key=request.data.get('idempotency_key'),
        )
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except PaymentProviderError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
    return Response(result, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_teacher_plan_payment_verify(request):
    user = request.user
    if user.role != 'teacher' or not user.is_independent:
        raise PermissionDenied("Only independent teachers can verify teacher plan payments.")

    try:
        result = verify_teacher_plan_payment(
            teacher=user,
            transaction_id=request.data.get('transaction_id'),
        )
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except PaymentProviderError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
    return Response(result, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_teacher_plan_subscription_cancel(request):
    user = request.user
    if user.role != 'teacher' or not user.is_independent:
        raise PermissionDenied("Only independent teachers can manage teacher plans.")

    try:
        result = cancel_teacher_plan_subscription(teacher=user)
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except PaymentProviderError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
    return Response(result, status=status.HTTP_200_OK)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_billing_invoices(request):
    """
    GET: Overview of tuition fee invoices for teacher's classrooms.
    POST: Generate tuition invoice for a student.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage tuition invoices.")

    if request.method == 'GET':
        invoices = IndependentFeeInvoice.objects.filter(
            classroom__teacher=user
        ).select_related('classroom', 'student_user').order_by('-due_date')

        total_billed = sum(inv.amount for inv in invoices)
        total_paid = sum(inv.amount for inv in invoices if inv.status == 'paid')
        total_unpaid = sum(inv.amount for inv in invoices if inv.status in ('unpaid', 'overdue'))

        return Response({
            'total_billed': str(total_billed),
            'total_paid': str(total_paid),
            'total_unpaid': str(total_unpaid),
            'invoices': [{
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
                'paid_at': inv.paid_at.isoformat() if inv.paid_at else None
            } for inv in invoices]
        })

    # POST: Create invoice
    data = request.data
    classroom_id = data.get('classroom_id')
    student_user_id = data.get('student_user_id')
    title = str(data.get('title', 'Monthly Tuition Fee')).strip()
    amount = Decimal(str(data.get('amount', '0.00')).strip() or '0.00')
    due_date_str = data.get('due_date') or (timezone.localdate() + timedelta(days=15)).isoformat()
    try:
        due_date = datetime.strptime(str(due_date_str).strip(), '%Y-%m-%d').date()
    except ValueError:
        due_date = timezone.localdate() + timedelta(days=15)

    inv_num = f"INV-{get_random_string(6).upper()}"
    inv = IndependentFeeInvoice.objects.create(
        classroom_id=classroom_id,
        student_user_id=student_user_id,
        invoice_number=inv_num,
        title=title,
        amount=amount,
        currency=str(data.get('currency', 'USD')).strip() or 'USD',
        due_date=due_date,
        status='unpaid'
    )

    return Response({
        'id': inv.id,
        'invoice_number': inv.invoice_number,
        'amount': str(inv.amount),
        'status': inv.status
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_invoice_record_payment(request, invoice_id):
    """
    Marks an invoice as paid and generates digital receipt number.
    """
    user = request.user
    inv = IndependentFeeInvoice.objects.select_related('classroom').filter(pk=invoice_id).first()
    if not inv:
        raise Http404("Invoice not found.")

    if inv.classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the teacher can record payments.")

    inv.status = 'paid'
    inv.paid_at = timezone.now()
    inv.payment_method = str(request.data.get('payment_method', 'Cash')).strip()
    inv.receipt_number = f"RCP-{get_random_string(8).upper()}"
    inv.save()

    return Response({
        'ok': True,
        'status': inv.status,
        'receipt_number': inv.receipt_number,
        'paid_at': inv.paid_at.isoformat()
    })


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_billing_invoice_detail(request, invoice_id):
    """Deletes a tuition fee invoice."""
    inv = IndependentFeeInvoice.objects.select_related('classroom').filter(pk=invoice_id).first()
    if not inv:
        raise Http404("Invoice not found.")
    if inv.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the teacher can delete this invoice.")
    inv.delete()
    return Response({'ok': True})


# ============================================================================
# 12. STUDENT PORTAL DASHBOARD API
# ============================================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_student_dashboard(request):
    """
    Dedicated dashboard API for enrolled students.
    Returns: enrolled classrooms, upcoming homework & quizzes, recent grades,
    attendance summary, earned stickers & badges, study buddies, and teacher announcements.
    """
    user = request.user
    if user.role != 'student' and not user.is_superuser:
        raise PermissionDenied("Only students can access the student portal.")

    enrollments = IndependentEnrollment.objects.filter(
        student_user=user,
        status='active'
    ).select_related('classroom', 'classroom__teacher', 'classroom__class_group')

    classroom_ids = [e.classroom_id for e in enrollments]

    # Classrooms list
    classrooms_data = []
    for e in enrollments:
        c = e.classroom
        classrooms_data.append({
            'id': c.id,
            'class_group_id': c.class_group_id,
            'class_group_name': c.class_group.name if c.class_group else '',
            'name': c.name,
            'code': c.code,
            'grade': c.grade,
            'subject': c.subject,
            'schedule': c.schedule,
            'color': c.color,
            'teacher_name': c.teacher.get_full_name() or c.teacher.username,
        })

    # All Homework (for Kanban board + Upcoming Deadlines + Calendar)
    all_hw_qs = list(IndependentHomework.objects.filter(
        classroom_id__in=classroom_ids
    ).select_related('classroom').order_by('due_date', '-created_at'))

    all_submissions = {
        s.homework_id: s
        for s in IndependentHomeworkSubmission.objects.filter(student_user=user, homework_id__in=[h.id for h in all_hw_qs])
    }

    def _hw_dict(h):
        sub = all_submissions.get(h.id)
        return {
            'id': h.id,
            'classroom_id': h.classroom_id,
            'classroom_name': h.classroom.name,
            'subject': h.classroom.subject,
            'title': h.title,
            'description': h.description,
            'instructions': h.instructions,
            'due_date': h.due_date.isoformat(),
            'total_points': str(h.total_points),
            'attachment_name': h.attachment_name,
            'attachment_data': h.attachment_data,
            'attachment_url': h.attachment_url,
            'status': sub.status if sub else 'pending',
            'file_url': sub.file_url if sub else '',
            'grade': str(sub.grade) if sub and sub.grade is not None else None,
            'teacher_feedback': sub.teacher_feedback if sub else '',
        }

    all_hw_data = [_hw_dict(h) for h in all_hw_qs]
    hw_data = [h for h in all_hw_data if h['due_date'] >= timezone.localdate().isoformat()][:6]

    # Published Grades + Overall Average + GPA + Per-Subject Grades
    all_grades_qs = list(IndependentGrade.objects.filter(
        student_user=user,
        assessment__published=True
    ).select_related('assessment', 'assessment__classroom').order_by('-assessment__date'))

    grades_data = [{
        'assessment_id': g.assessment_id,
        'assessment_title': g.assessment.title,
        'classroom_id': g.assessment.classroom_id,
        'classroom_name': g.assessment.classroom.name,
        'subject': g.assessment.subject or g.assessment.classroom.subject,
        'assessment_type': g.assessment.assessment_type,
        'score': str(g.score) if g.score is not None else 'Absent',
        'max_marks': str(g.assessment.max_marks),
        'pct': round(float(g.score / g.assessment.max_marks * 100), 1) if (g.score is not None and g.assessment.max_marks > 0) else None,
        'date': g.assessment.date.isoformat(),
        'feedback': g.feedback
    } for g in all_grades_qs[:12]]

    all_pcts = [
        float(g.score / g.assessment.max_marks * 100)
        for g in all_grades_qs
        if g.score is not None and g.assessment.max_marks > 0
    ]
    overall_average = round(sum(all_pcts) / len(all_pcts), 1) if all_pcts else None
    # Convert 0-100% into 0.0-5.0 scale cleanly (or 4.0+ scale shown in Image 1/3)
    gpa_scale = round(min(5.0, max(0.0, (overall_average / 20.0))), 1) if overall_average is not None else None

    def _letter_grade(pct):
        if pct is None: return '—'
        if pct >= 93: return 'A'
        if pct >= 90: return 'A-'
        if pct >= 87: return 'B+'
        if pct >= 83: return 'B'
        if pct >= 80: return 'B-'
        if pct >= 75: return 'C+'
        if pct >= 70: return 'C'
        return 'D'

    subject_grades = []
    for e in enrollments:
        c = e.classroom
        t_profile = getattr(c.teacher, 'independent_teacher_profile', None)
        t_sched = (t_profile.availability_schedule if t_profile and isinstance(t_profile.availability_schedule, dict) else {})
        t_saved_scales = t_sched.get('exam_criteria') if isinstance(t_sched.get('exam_criteria'), list) else None
        t_criteria = next((s for s in t_saved_scales if s.get('is_default')), t_saved_scales[0]) if t_saved_scales else None
        c_pcts = [
            float(g.score / g.assessment.max_marks * 100)
            for g in all_grades_qs
            if g.assessment.classroom_id == c.id and g.score is not None and g.assessment.max_marks > 0
        ]
        c_avg = round(sum(c_pcts) / len(c_pcts), 1) if c_pcts else None
        c_band = _map_pct_to_band(c_avg, t_criteria) if (c_avg is not None and t_criteria) else None
        subject_grades.append({
            'classroom_id': c.id,
            'classroom_name': c.name,
            'subject': c.subject,
            'teacher_name': c.teacher.get_full_name() or c.teacher.username,
            'average_pct': c_avg,
            'gpa': float(c_band['grade_point']) if c_band else (round(min(5.0, c_avg / 20.0), 1) if c_avg is not None else None),
            'letter_grade': c_band['letter'] if c_band else _letter_grade(c_avg),
            'assessments_count': len(c_pcts),
        })

    # Attendance Stats (0.0 when no attendance recorded yet)
    att_total = IndependentAttendance.objects.filter(classroom_id__in=classroom_ids, student_user=user).count()
    att_present = IndependentAttendance.objects.filter(classroom_id__in=classroom_ids, student_user=user, status__in=['present', 'late']).count()
    att_rate = round(att_present / att_total * 100, 1) if att_total > 0 else 0.0

    # Badges & Stickers (exclude private teacher-only observations and negative alerts)
    stickers = IndependentBehaviourRecord.objects.filter(
        student_user=user,
        is_private=False,
    ).exclude(
        type__in=['warning', 'needs_attention']
    ).select_related('classroom').order_by('-created_at')[:15]

    stickers_data = [{
        'id': s.id,
        'classroom_name': s.classroom.name,
        'category': s.category,
        'type': s.type,
        'badge_icon': s.badge_icon,
        'note': s.note,
        'created_at': s.created_at.isoformat()
    } for s in stickers]

    # Upcoming Tests & Exams
    today = timezone.localdate()
    upcoming_tests = IndependentAssessment.objects.filter(
        classroom_id__in=classroom_ids,
        date__gte=today
    ).select_related('classroom').order_by('date', 'start_time')[:10]
    tests_data = [{
        'id': t.id,
        'classroom_name': t.classroom.name,
        'title': t.title,
        'assessment_type': t.assessment_type,
        'subject': t.subject or t.classroom.subject,
        'chapter': t.chapter,
        'syllabus_coverage': t.syllabus_coverage,
        'date': t.date.isoformat(),
        'start_time': t.start_time,
        'duration_minutes': t.duration_minutes,
        'max_marks': str(t.max_marks),
    } for t in upcoming_tests]

    # Class Announcements (non-expired)
    teacher_ids = list({e.classroom.teacher_id for e in enrollments})
    ann_qs = IndependentAnnouncement.objects.filter(
        Q(classroom_id__in=classroom_ids) | Q(classroom__isnull=True, teacher_id__in=teacher_ids)
    ).filter(Q(expires_at__isnull=True) | Q(expires_at__gte=today)).select_related('classroom', 'teacher').order_by('-is_pinned', '-created_at')[:20]
    read_ids = set(
        IndependentAnnouncementRead.objects.filter(student_user=user, announcement_id__in=[a.id for a in ann_qs]).values_list('announcement_id', flat=True)
    )
    announcements_data = [{
        'id': a.id,
        'classroom_name': a.classroom.name if a.classroom else 'All Classes',
        'teacher_name': a.teacher.get_full_name() or a.teacher.username,
        'title': a.title,
        'content': a.content,
        'attachment_name': a.attachment_name,
        'attachment_data': a.attachment_data,
        'expires_at': a.expires_at.isoformat() if a.expires_at else None,
        'is_pinned': a.is_pinned,
        'viewed': a.id in read_ids,
        'created_at': a.created_at.isoformat(),
    } for a in ann_qs]

    # Shared Classroom Resources
    shared_res = IndependentResourceItem.objects.filter(
        classroom_id__in=classroom_ids,
        is_shared=True
    ).select_related('classroom', 'folder').order_by('-created_at')[:30]
    resources_data = [{
        'id': r.id,
        'classroom_name': r.classroom.name if r.classroom else '',
        'folder_name': r.folder.name if r.folder else 'General',
        'title': r.title,
        'resource_type': r.resource_type,
        'subject': r.subject,
        'description': r.description,
        'file_name': r.file_name,
        'file_data': r.file_data,
        'file_url': r.file_url,
        'created_at': r.created_at.isoformat(),
    } for r in shared_res]

    # Study Buddies
    buddies = IndependentStudyBuddyPair.objects.filter(
        Q(student_a=user) | Q(student_b=user),
        approved_by_teacher=True
    ).select_related('classroom', 'student_a', 'student_b')

    buddies_data = []
    for b in buddies:
        buddy_user = b.student_b if b.student_a_id == user.id else b.student_a
        buddies_data.append({
            'buddy_name': buddy_user.get_full_name() or buddy_user.username,
            'classroom_name': b.classroom.name
        })

    # Student Groups & Projects
    groups_qs = IndependentStudentGroup.objects.filter(classroom_id__in=classroom_ids).prefetch_related('projects').select_related('classroom', 'leader_user')
    my_groups = []
    for g in groups_qs:
        if user.id in (g.member_ids or []) or g.leader_user_id == user.id:
            my_groups.append({
                'id': g.id,
                'name': g.name,
                'classroom_name': g.classroom.name,
                'leader_name': (g.leader_user.get_full_name() or g.leader_user.username) if g.leader_user else '',
                'projects': [{
                    'id': p.id,
                    'title': p.title,
                    'due_date': p.due_date.isoformat() if p.due_date else None,
                    'progress_percent': p.progress_percent,
                    'status': p.status,
                    'teacher_feedback': p.teacher_feedback,
                } for p in g.projects.all()]
            })

    # Student To-Do List
    todos = [{
        'id': td.id,
        'title': td.title,
        'notes': td.notes,
        'due_label': td.due_label,
        'color_tag': td.color_tag,
        'completed': td.completed,
        'kanban_status': td.kanban_status,
    } for td in IndependentStudentTodo.objects.filter(student_user=user)[:50]]

    # Study Routine Summary (Sessions, Goals, Streak, 7-day Consistency)
    sessions_qs = list(IndependentStudySession.objects.filter(student_user=user).order_by('-session_date', '-created_at')[:30])
    goals_qs = list(IndependentStudyGoal.objects.filter(student_user=user).order_by('is_completed', '-created_at')[:20])
    total_study_mins = sum(s.duration_minutes for s in sessions_qs)
    session_dates = {s.session_date for s in sessions_qs}
    streak = 0
    chk_day = today
    while chk_day in session_dates:
        streak += 1
        chk_day = chk_day - timedelta(days=1)

    consistency_series = []
    for offset in range(6, -1, -1):
        d = today - timedelta(days=offset)
        mins = sum(s.duration_minutes for s in sessions_qs if s.session_date == d)
        consistency_series.append({'day': d.strftime('%a'), 'date': d.isoformat(), 'hours': round(mins / 60.0, 2), 'minutes': mins})

    avg_goal_pct = round(sum(g.progress_percent for g in goals_qs) / len(goals_qs)) if goals_qs else (100 if sessions_qs else 0)

    parent_meetings = [{
        'id': pm.id,
        'title': pm.title,
        'teacher_name': pm.teacher.get_full_name() or pm.teacher.username,
        'classroom_name': pm.classroom.name if pm.classroom else 'All Classes',
        'date': pm.date.isoformat(),
        'start_time': pm.start_time,
        'end_time': pm.end_time,
        'meeting_mode': pm.meeting_mode,
        'location_or_link': pm.location_or_link,
        'status': pm.status,
        'attendance_status': pm.attendance_status,
        'meeting_notes': pm.meeting_notes,
        'improvement_targets': pm.improvement_targets,
        'follow_up_date': pm.follow_up_date.isoformat() if pm.follow_up_date else None,
    } for pm in IndependentParentMeetingSlot.objects.filter(
        student_user=user
    ).exclude(status='cancelled').select_related('teacher', 'classroom').order_by('date', 'start_time')[:15]]

    open_parent_meetings = [{
        'id': pm.id,
        'title': pm.title,
        'teacher_name': pm.teacher.get_full_name() or pm.teacher.username,
        'classroom_name': pm.classroom.name if pm.classroom else 'All Classes',
        'date': pm.date.isoformat(),
        'start_time': pm.start_time,
        'end_time': pm.end_time,
        'meeting_mode': pm.meeting_mode,
        'location_or_link': pm.location_or_link,
        'status': pm.status,
    } for pm in IndependentParentMeetingSlot.objects.filter(
        teacher_id__in=teacher_ids,
        status='available',
        date__gte=today,
    ).filter(Q(classroom_id__in=classroom_ids) | Q(classroom__isnull=True)).select_related('teacher', 'classroom').order_by('date', 'start_time')[:15]]

    notifications_qs = Notification.objects.filter(user=user).order_by('-created_at')
    unread_notifications_count = notifications_qs.filter(read=False).count()
    notifications_data = [{
        'id': n.id,
        'title': n.title,
        'body': n.body,
        'read': n.read,
        'created_at': n.created_at.isoformat(),
    } for n in notifications_qs[:20]]

    # Class attendance hours, anonymous academic comparison, and behaviour comparison.
    # Classmate rows are numbered only — names of other students are never returned.
    member_rows = list(
        IndependentEnrollment.objects.filter(classroom_id__in=classroom_ids, status='active').only(
            'classroom_id', 'student_user_id'
        )
    )
    members_by_class = defaultdict(list)
    for row in member_rows:
        members_by_class[row.classroom_id].append(row.student_user_id)

    att_by_class_date = defaultdict(lambda: defaultdict(dict))
    for rec in IndependentAttendance.objects.filter(classroom_id__in=classroom_ids).only(
        'classroom_id', 'student_user_id', 'date', 'status'
    ):
        att_by_class_date[rec.classroom_id][rec.date][rec.student_user_id] = rec.status

    pcts_by_class_student = defaultdict(lambda: defaultdict(list))
    for g in IndependentGrade.objects.filter(
        assessment__classroom_id__in=classroom_ids,
        assessment__published=True,
        score__isnull=False,
    ).select_related('assessment'):
        if g.assessment.max_marks and g.assessment.max_marks > 0:
            pcts_by_class_student[g.assessment.classroom_id][g.student_user_id].append(
                float(g.score) / float(g.assessment.max_marks) * 100
            )

    positive_types = {'positive', 'participation', 'punctuality', 'homework_discipline'}
    beh_by_class_student = defaultdict(lambda: defaultdict(lambda: {'positive': 0, 'attention': 0}))
    my_behaviour = []
    for b in IndependentBehaviourRecord.objects.filter(
        classroom_id__in=classroom_ids, is_private=False
    ).select_related('classroom').order_by('-created_at'):
        bucket = 'positive' if b.type in positive_types else 'attention'
        beh_by_class_student[b.classroom_id][b.student_user_id][bucket] += 1
        if b.student_user_id == user.id:
            my_behaviour.append({
                'id': b.id,
                'classroom_id': b.classroom_id,
                'classroom_name': b.classroom.name,
                'subject': b.classroom.subject,
                'category': b.category,
                'type': b.type,
                'badge_icon': b.badge_icon,
                'note': b.note,
                'created_at': b.created_at.isoformat(),
            })

    class_attendance = []
    academic_compare = []
    behaviour_compare = []
    for e in enrollments:
        c = e.classroom
        member_ids = members_by_class.get(c.id, [])
        member_set = set(member_ids)
        session_hours = _session_hours_from_schedule(c.schedule)
        complete_sessions = 0
        attended_sessions = 0
        for _dt, statuses in att_by_class_date.get(c.id, {}).items():
            if member_set and member_set.issubset(statuses.keys()):
                complete_sessions += 1
                if statuses.get(user.id) in ('present', 'late'):
                    attended_sessions += 1
        class_attendance.append({
            'classroom_id': c.id,
            'classroom_name': c.name,
            'subject': c.subject,
            'fully_marked': complete_sessions > 0,
            'complete_sessions': complete_sessions,
            'class_size': len(member_set),
            'session_hours': session_hours,
            'total_hours': round(complete_sessions * session_hours, 2),
            'attended_sessions': attended_sessions,
            'attended_hours': round(attended_sessions * session_hours, 2),
        })

        per_student = pcts_by_class_student.get(c.id, {})
        raw_rows = []
        scored = []
        for sid in member_ids:
            vals = per_student.get(sid) or []
            avg = round(sum(vals) / len(vals), 1) if vals else None
            if avg is not None:
                scored.append(avg)
            raw_rows.append({'pct': avg, 'is_you': sid == user.id})
        classmates = []
        for idx, row in enumerate(sorted(raw_rows, key=lambda r: (r['pct'] is None, -(r['pct'] or 0))), start=1):
            classmates.append({'number': idx, 'pct': row['pct'], 'is_you': row['is_you']})
        academic_compare.append({
            'classroom_id': c.id,
            'classroom_name': c.name,
            'subject': c.subject,
            'my_pct': next((r['pct'] for r in raw_rows if r['is_you']), None),
            'class_average': round(sum(scored) / len(scored), 1) if scored else None,
            'classmates': classmates,
        })

        beh_raw = []
        for sid in member_ids:
            counts = beh_by_class_student.get(c.id, {}).get(sid) or {'positive': 0, 'attention': 0}
            beh_raw.append({
                'positive': counts['positive'],
                'attention': counts['attention'],
                'is_you': sid == user.id,
            })
        beh_classmates = []
        for idx, row in enumerate(sorted(beh_raw, key=lambda r: -(r['positive'] - r['attention'])), start=1):
            beh_classmates.append({
                'number': idx,
                'positive': row['positive'],
                'attention': row['attention'],
                'is_you': row['is_you'],
            })
        mine = next((r for r in beh_raw if r['is_you']), {'positive': 0, 'attention': 0})
        class_positive = [r['positive'] for r in beh_raw]
        behaviour_compare.append({
            'classroom_id': c.id,
            'classroom_name': c.name,
            'subject': c.subject,
            'my_positive': mine['positive'],
            'my_attention': mine['attention'],
            'class_positive_avg': round(sum(class_positive) / len(class_positive), 1) if class_positive else 0,
            'classmates': beh_classmates,
        })

    return Response({
        'student_name': user.get_full_name() or user.username,
        'username': user.username,
        'educators_count': len(teacher_ids),
        'overall_average': overall_average,
        'gpa_scale': gpa_scale,
        'subject_grades': subject_grades,
        'classrooms': classrooms_data,
        'upcoming_homework': hw_data,
        'all_homework': all_hw_data,
        'recent_grades': grades_data,
        'attendance_rate': att_rate,
        'class_attendance': class_attendance,
        'academic_compare': academic_compare,
        'behaviour_compare': behaviour_compare,
        'my_behaviour': my_behaviour,
        'stickers': stickers_data,
        'study_buddies': buddies_data,
        'upcoming_tests': tests_data,
        'announcements': announcements_data,
        'notifications': notifications_data,
        'unread_notifications_count': unread_notifications_count,
        'shared_resources': resources_data,
        'my_groups': my_groups,
        'todos': todos,
        'parent_meetings': parent_meetings,
        'open_parent_meetings': open_parent_meetings,
        'study_routine': {
            'sessions': [{
                'id': s.id,
                'subject': s.subject,
                'title': s.title,
                'session_type': s.session_type,
                'duration_minutes': s.duration_minutes,
                'session_date': s.session_date.isoformat(),
            } for s in sessions_qs[:12]],
            'goals': [{
                'id': g.id,
                'subject': g.subject,
                'title': g.title,
                'target_minutes': g.target_minutes,
                'completed_minutes': g.completed_minutes,
                'progress_percent': g.progress_percent,
                'is_completed': g.is_completed,
            } for g in goals_qs],
            'sessions_count': len(sessions_qs),
            'goals_count': len(goals_qs),
            'streak_days': streak,
            'total_study_hours': round(total_study_mins / 60.0, 1),
            'weekly_goal_pct': avg_goal_pct,
            'consistency_series': consistency_series,
        },
    })


# ============================================================================
# 13. PARENT PORTAL DASHBOARD API
# ============================================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_parent_dashboard(request):
    """
    Dedicated dashboard API for parents.
    Allows linking multiple children across independent teachers and classrooms.
    Returns: children list, academic progress, attendance percentage, assessment scores,
    homework statuses, teacher announcements, stickers/recognition, and tuition invoices.
    """
    user = request.user
    if user.role != 'parent' and not user.is_superuser:
        raise PermissionDenied("Only parents can access the parent portal.")

    # Find all independent enrollments linked to this parent
    enrollments = IndependentEnrollment.objects.filter(
        Q(guardian_user=user) | Q(guardian_phone=user.username.replace('parent_', ''))
    ).select_related('classroom', 'classroom__teacher', 'student_user')

    # Group by child
    children_map = {}
    for e in enrollments:
        sid = e.student_user_id
        if sid not in children_map:
            children_map[sid] = {
                'student_user_id': sid,
                'name': e.student_name,
                'username': e.student_user.username,
                'admission_number': e.admission_number,
                'classes': []
            }
        children_map[sid]['classes'].append({
            'classroom_id': e.classroom_id,
            'classroom_name': e.classroom.name,
            'subject': e.classroom.subject,
            'teacher_name': e.classroom.teacher.get_full_name() or e.classroom.teacher.username,
            'teacher_phone': getattr(e.classroom.teacher, 'independent_teacher_profile', None).phone_number if hasattr(e.classroom.teacher, 'independent_teacher_profile') else '',
            'monthly_fee': str(e.monthly_fee)
        })

    children_list = list(children_map.values())
    child_ids = [c['student_user_id'] for c in children_list]

    # Child-specific assessments and attendance
    all_grades = IndependentGrade.objects.filter(
        student_user_id__in=child_ids,
        assessment__published=True
    ).select_related('assessment', 'assessment__classroom').order_by('-assessment__date')[:12]

    grades_data = [{
        'student_user_id': g.student_user_id,
        'assessment_title': g.assessment.title,
        'classroom_name': g.assessment.classroom.name,
        'score': str(g.score) if g.score is not None else 'Absent',
        'max_marks': str(g.assessment.max_marks),
        'feedback': g.feedback,
        'date': g.assessment.date.isoformat()
    } for g in all_grades]

    # Invoices
    invoices = IndependentFeeInvoice.objects.filter(
        student_user_id__in=child_ids
    ).select_related('classroom').order_by('-due_date')

    invoices_data = [{
        'id': inv.id,
        'invoice_number': inv.invoice_number,
        'title': inv.title,
        'classroom_name': inv.classroom.name,
        'student_user_id': inv.student_user_id,
        'amount': str(inv.amount),
        'currency': inv.currency,
        'due_date': inv.due_date.isoformat(),
        'status': inv.status,
        'receipt_number': inv.receipt_number
    } for inv in invoices]

    # Stickers / Achievements
    stickers = IndependentBehaviourRecord.objects.filter(
        student_user_id__in=child_ids
    ).select_related('classroom').order_by('-created_at')[:8]

    stickers_data = [{
        'student_user_id': s.student_user_id,
        'classroom_name': s.classroom.name,
        'category': s.category,
        'type': s.type,
        'badge_icon': s.badge_icon,
        'note': s.note,
        'created_at': s.created_at.isoformat()
    } for s in stickers]

    return Response({
        'parent_name': user.get_full_name() or user.username,
        'children': children_list,
        'recent_grades': grades_data,
        'invoices': invoices_data,
        'stickers': stickers_data
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_parent_link_child(request):
    """
    Allows a parent to link a child to their account using the child's username and admission/code.
    """
    user = request.user
    if user.role != 'parent' and not user.is_superuser:
        raise PermissionDenied("Only parents can link children.")

    username = str(request.data.get('username', '')).strip()
    code = str(request.data.get('code', '')).strip()

    if not username:
        raise APIValidationError({'username': 'Student username is required.'})

    student_user = User.objects.filter(username__iexact=username, role='student').first()
    if not student_user:
        raise APIValidationError({'username': 'Student account not found.'})

    enrollment_qs = IndependentEnrollment.objects.filter(student_user=student_user)
    if code:
        enrollment_qs = enrollment_qs.filter(Q(classroom__code__iexact=code) | Q(admission_number__iexact=code))

    enrollments = list(enrollment_qs)
    if not enrollments:
        raise APIValidationError({'detail': 'No independent classroom enrollment found matching this code.'})

    for e in enrollments:
        e.guardian_user = user
        e.save(update_fields=['guardian_user'])

    return Response({
        'ok': True,
        'student_name': student_user.get_full_name() or student_user.username,
        'linked_classes_count': len(enrollments)
    })


# ============================================================================
# 14. TEST & EXAMINATION SCHEDULER (UNIFIED ACROSS TEACHER'S CLASSROOMS)
# ============================================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_test_scheduler(request):
    """
    Unified Test & Examination Scheduler across all classrooms of an independent teacher.
    Returns upcoming tests, completed history, and same-day clash dates.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can access the test scheduler.")

    classrooms = IndependentClassroom.objects.filter(teacher=user, archived=False)
    assessments = IndependentAssessment.objects.filter(
        classroom__in=classrooms
    ).select_related('classroom').order_by('date', 'start_time')

    today = timezone.localdate()
    date_counts = {}
    items = []
    for a in assessments:
        d_str = a.date.isoformat()
        date_counts[d_str] = date_counts.get(d_str, 0) + 1
        recorded_count = a.grades.filter(score__isnull=False).count()
        avg_score = a.grades.filter(score__isnull=False).aggregate(Avg('score'))['score__avg']
        items.append({
            'id': a.id,
            'classroom_id': a.classroom_id,
            'classroom_name': a.classroom.name,
            'title': a.title,
            'assessment_type': a.assessment_type,
            'subject': a.subject or a.classroom.subject,
            'chapter': a.chapter,
            'syllabus_coverage': a.syllabus_coverage,
            'date': d_str,
            'start_time': a.start_time,
            'duration_minutes': a.duration_minutes,
            'max_marks': str(a.max_marks),
            'published': a.published,
            'notify_students': a.notify_students,
            'is_completed': a.date < today,
            'graded_count': recorded_count,
            'class_average': round(float(avg_score), 1) if avg_score is not None else None,
        })

    clash_dates = [d for d, cnt in date_counts.items() if cnt > 1]
    return Response({
        'upcoming': [it for it in items if not it['is_completed']],
        'history': sorted([it for it in items if it['is_completed']], key=lambda x: x['date'], reverse=True),
        'clash_dates': clash_dates,
        'date_counts': date_counts,
    })


# ============================================================================
# 15. PARENT MEETING MANAGER (TEACHER & PARENT SLOTS)
# ============================================================================

def _resolve_independent_guardian_user_ids(enrollments):
    """Collect unique active parent user IDs linked directly or by guardian phone/email."""
    guardian_ids = set()
    phones = set()
    emails = set()
    for e in enrollments:
        if e.guardian_user_id:
            guardian_ids.add(e.guardian_user_id)
        phone = str(getattr(e, 'guardian_phone', '') or '').strip()
        if phone:
            phones.add(f"parent_{phone}")
        email = str(getattr(e, 'guardian_email', '') or '').strip()
        if email:
            emails.add(email.lower())

    if phones or emails:
        cond = Q()
        if phones:
            cond |= Q(username__in=list(phones))
        if emails:
            cond |= Q(email__in=list(emails))
        matched_ids = User.objects.filter(cond, role='parent', is_active=True).values_list('id', flat=True)
        guardian_ids.update(matched_ids)
    return guardian_ids


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_meetings_list_create(request):
    """
    GET: List all parent-teacher meeting slots created by this teacher.
    POST: Create a single slot or batch of sequential time slots on a date.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage parent meeting schedules.")

    if request.method == 'GET':
        qs = IndependentParentMeetingSlot.objects.filter(teacher=user).select_related('classroom', 'student_user', 'booked_by_parent').order_by('date', 'start_time')
        classroom_id = request.query_params.get('classroom_id')
        if classroom_id:
            qs = qs.filter(classroom_id=int(classroom_id))
        status_filter = request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)

        return Response([{
            'id': m.id,
            'classroom_id': m.classroom_id,
            'classroom_name': m.classroom.name if m.classroom else 'All Classes',
            'title': m.title,
            'date': m.date.isoformat(),
            'start_time': m.start_time,
            'end_time': m.end_time,
            'meeting_mode': m.meeting_mode,
            'location_or_link': m.location_or_link,
            'status': m.status,
            'student_user_id': m.student_user_id,
            'student_name': (m.student_user.get_full_name() or m.student_user.username) if m.student_user else '',
            'parent_name': m.parent_name or ((m.booked_by_parent.get_full_name() or m.booked_by_parent.username) if m.booked_by_parent else ''),
            'parent_phone': m.parent_phone,
            'attendance_status': m.attendance_status,
            'meeting_notes': m.meeting_notes,
            'improvement_targets': m.improvement_targets,
            'follow_up_date': m.follow_up_date.isoformat() if m.follow_up_date else None,
        } for m in qs])

    data = request.data
    date_str = data.get('date') or timezone.localdate().isoformat()
    try:
        m_date = datetime.strptime(str(date_str).strip(), '%Y-%m-%d').date()
    except ValueError:
        raise APIValidationError({'date': 'Valid date YYYY-MM-DD is required.'})

    classroom = None
    if data.get('classroom_id'):
        classroom = IndependentClassroom.objects.filter(pk=data['classroom_id'], teacher=user).first()

    title = str(data.get('title', 'Parent-Teacher Progress Review')).strip() or 'Parent-Teacher Progress Review'
    meeting_mode = str(data.get('meeting_mode', 'online')).strip()
    location_or_link = str(data.get('location_or_link', '')).strip()

    # Optional batch slots: slots: [{start_time, end_time}] or single start_time/end_time
    raw_slots = data.get('slots')
    if not isinstance(raw_slots, list) or not raw_slots:
        start_time = str(data.get('start_time', '16:00')).strip()
        end_time = str(data.get('end_time', '16:20')).strip()
        raw_slots = [{'start_time': start_time, 'end_time': end_time}]

    # Check time/date clashes against existing non-cancelled slots for this teacher on this date
    existing_day_slots = list(
        IndependentParentMeetingSlot.objects.filter(
            teacher=user,
            date=m_date
        ).exclude(status='cancelled').select_related('student_user', 'classroom')
    )

    parsed_new_slots = []
    for s in raw_slots:
        st = str(s.get('start_time', '')).strip()
        et = str(s.get('end_time', '')).strip()
        if not st or not et:
            continue
        ns = _time_to_minutes(st)
        ne = _time_to_minutes(et)
        if ns is None or ne is None or ne <= ns:
            raise APIValidationError({'detail': f'Invalid time range {st}–{et}. End time must be after start time.'})
        for ex in existing_day_slots:
            es = _time_to_minutes(ex.start_time)
            ee = _time_to_minutes(ex.end_time)
            if es is not None and ee is not None and es < ne and ns < ee:
                ex_student = (ex.student_user.get_full_name() or ex.student_user.username) if ex.student_user else ''
                who = f"student {ex_student}" if ex_student else f"existing slot '{ex.title}'"
                msg = (
                    f"Time clash on {m_date.isoformat()} ({st}–{et}): "
                    f"overlaps with {who} ({ex.start_time}–{ex.end_time}). Please choose another time."
                )
                raise APIValidationError({'time_clash': msg, 'detail': msg})
        parsed_new_slots.append((st, et))

    student_user = None
    enr = None
    parent_name = str(data.get('parent_name', '')).strip()
    parent_phone = str(data.get('parent_phone', '')).strip()
    slot_status = 'available'
    if data.get('student_user_id'):
        student_user = User.objects.filter(pk=data['student_user_id']).first()
        if student_user:
            slot_status = 'booked'
            enr_qs = IndependentEnrollment.objects.filter(student_user=student_user, classroom__teacher=user)
            if classroom:
                enr_qs = enr_qs.filter(classroom=classroom)
            enr = enr_qs.first()
            if enr and not parent_name:
                parent_name = enr.guardian_name or f"Parent of {enr.student_name}"
                parent_phone = parent_phone or enr.guardian_phone

    created = []
    for st, et in parsed_new_slots:
        slot = IndependentParentMeetingSlot.objects.create(
            teacher=user,
            classroom=classroom,
            title=title,
            date=m_date,
            start_time=st,
            end_time=et,
            meeting_mode=meeting_mode,
            location_or_link=location_or_link,
            status=slot_status,
            student_user=student_user,
            parent_name=parent_name,
            parent_phone=parent_phone,
        )
        created.append({
            'id': slot.id,
            'date': slot.date.isoformat(),
            'start_time': slot.start_time,
            'end_time': slot.end_time,
            'status': slot.status,
            'student_user_id': slot.student_user_id,
        })

    notified_student_ids = set()
    notified_parent_ids = set()

    if created:
        slot_summary = ', '.join(f"{c['start_time']}–{c['end_time']}" for c in created)
        cls_label = f" ({classroom.name})" if classroom else ''
        mode_label = meeting_mode.replace('_', ' ').title()
        link_note = f" · Link/Location: {location_or_link}" if location_or_link else ''
        teacher_name = user.get_full_name() or user.username

        if student_user:
            # Direct targeted meeting for one student (notify student + linked guardians)
            notif_msg = (
                f"{teacher_name} scheduled a Parent-Teacher Meeting{cls_label} "
                f"for {m_date.isoformat()} at {slot_summary} [{mode_label}]{link_note}."
            )[:400]
            enr_qs = IndependentEnrollment.objects.filter(
                student_user=student_user,
                classroom__teacher=user,
                status='active',
            )
            if classroom:
                enr_qs = enr_qs.filter(classroom=classroom)
            student_enrs = list(enr_qs)
            if not student_enrs and enr:
                student_enrs = [enr]

            notifs_to_create = [
                Notification(
                    user_id=student_user.id,
                    title=f"Parent-Teacher Meeting: {title}"[:180],
                    body=notif_msg,
                )
            ]
            notified_student_ids.add(student_user.id)

            student_label = (enr.student_name if enr and enr.student_name else (student_user.get_full_name() or student_user.username))
            for gid in _resolve_independent_guardian_user_ids(student_enrs):
                if gid not in notified_parent_ids and gid != student_user.id:
                    notified_parent_ids.add(gid)
                    notifs_to_create.append(
                        Notification(
                            user_id=gid,
                            title=f"Parent-Teacher Meeting Scheduled for {student_label}"[:180],
                            body=notif_msg,
                        )
                    )
            Notification.objects.bulk_create(notifs_to_create)
        else:
            # Open booking slots: notify all active students and linked parents in target classroom(s)
            target_enrs_qs = IndependentEnrollment.objects.filter(
                classroom__teacher=user,
                classroom__archived=False,
                status='active',
            )
            if classroom:
                target_enrs_qs = target_enrs_qs.filter(classroom=classroom)
            target_enrs = list(target_enrs_qs)

            student_msg = (
                f"{teacher_name} created Parent-Teacher Meeting slot(s){cls_label} "
                f"on {m_date.isoformat()} ({slot_summary}) [{mode_label}]{link_note}."
            )[:400]
            parent_msg = (
                f"{teacher_name} opened Parent-Teacher Meeting slot(s){cls_label} "
                f"on {m_date.isoformat()} ({slot_summary}) [{mode_label}]{link_note}. "
                f"Book a slot from your Parent Portal."
            )[:400]

            notifs_to_create = []
            for e in target_enrs:
                if e.student_user_id and e.student_user_id not in notified_student_ids:
                    notified_student_ids.add(e.student_user_id)
                    notifs_to_create.append(
                        Notification(
                            user_id=e.student_user_id,
                            title=f"Parent-Teacher Meeting: {title}"[:180],
                            body=student_msg,
                        )
                    )
            for gid in _resolve_independent_guardian_user_ids(target_enrs):
                if gid not in notified_parent_ids and gid not in notified_student_ids:
                    notified_parent_ids.add(gid)
                    notifs_to_create.append(
                        Notification(
                            user_id=gid,
                            title=f"Parent-Teacher Meeting Open for Booking: {title}"[:180],
                            body=parent_msg,
                        )
                    )
            if notifs_to_create:
                Notification.objects.bulk_create(notifs_to_create)

    return Response({
        'created': created,
        'count': len(created),
        'notified_students_count': len(notified_student_ids),
        'notified_parents_count': len(notified_parent_ids),
    }, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_meeting_detail(request, slot_id):
    """
    PATCH: Update meeting attendance, notes, agreed improvement targets, follow-up date, or status.
    DELETE: Remove slot.
    """
    slot = IndependentParentMeetingSlot.objects.filter(pk=slot_id).first()
    if not slot:
        raise Http404("Meeting slot not found.")
    if slot.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the teacher can manage this meeting slot.")

    if request.method == 'DELETE':
        slot.delete()
        return Response({'ok': True})

    data = request.data
    for field in ('title', 'meeting_mode', 'location_or_link', 'status', 'attendance_status', 'meeting_notes', 'improvement_targets', 'parent_name', 'parent_phone'):
        if field in data:
            setattr(slot, field, str(data[field]).strip())

    if 'follow_up_date' in data:
        f_str = str(data.get('follow_up_date') or '').strip()
        if f_str:
            try:
                slot.follow_up_date = datetime.strptime(f_str, '%Y-%m-%d').date()
            except ValueError:
                pass
        else:
            slot.follow_up_date = None

    slot.save()
    return Response({'ok': True, 'id': slot.id, 'status': slot.status, 'attendance_status': slot.attendance_status})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_parent_meetings(request):
    """
    Parent endpoint: view available meeting slots from their linked children's independent teachers
    plus all booked/completed meetings with notes & improvement targets.
    """
    user = request.user
    if user.role != 'parent' and not user.is_superuser:
        raise PermissionDenied("Only parents can access parent meeting bookings.")

    enrollments = IndependentEnrollment.objects.filter(
        Q(guardian_user=user) | Q(guardian_phone=user.username.replace('parent_', ''))
    ).select_related('classroom', 'classroom__teacher', 'student_user')

    teacher_ids = list({e.classroom.teacher_id for e in enrollments})
    classroom_ids = list({e.classroom_id for e in enrollments})
    child_ids = list({e.student_user_id for e in enrollments})

    available_slots = IndependentParentMeetingSlot.objects.filter(
        teacher_id__in=teacher_ids,
        status='available',
        date__gte=timezone.localdate()
    ).filter(Q(classroom_id__in=classroom_ids) | Q(classroom__isnull=True)).select_related('teacher', 'classroom').order_by('date', 'start_time')

    my_meetings = IndependentParentMeetingSlot.objects.filter(
        Q(booked_by_parent=user) | Q(student_user_id__in=child_ids)
    ).exclude(status='available').select_related('teacher', 'classroom', 'student_user').order_by('-date', '-start_time')

    def _ser(m):
        return {
            'id': m.id,
            'teacher_name': m.teacher.get_full_name() or m.teacher.username,
            'classroom_name': m.classroom.name if m.classroom else 'All Classes',
            'title': m.title,
            'date': m.date.isoformat(),
            'start_time': m.start_time,
            'end_time': m.end_time,
            'meeting_mode': m.meeting_mode,
            'location_or_link': m.location_or_link,
            'status': m.status,
            'student_user_id': m.student_user_id,
            'student_name': (m.student_user.get_full_name() or m.student_user.username) if m.student_user else '',
            'attendance_status': m.attendance_status,
            'meeting_notes': m.meeting_notes,
            'improvement_targets': m.improvement_targets,
            'follow_up_date': m.follow_up_date.isoformat() if m.follow_up_date else None,
        }

    return Response({
        'available_slots': [_ser(s) for s in available_slots],
        'my_meetings': [_ser(m) for m in my_meetings],
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_parent_book_meeting(request, slot_id):
    """Allows a parent to book an available meeting slot for one of their linked children."""
    user = request.user
    if user.role != 'parent' and not user.is_superuser:
        raise PermissionDenied("Only parents can book meeting slots.")

    slot = IndependentParentMeetingSlot.objects.filter(pk=slot_id, status='available').first()
    if not slot:
        raise APIValidationError({'detail': 'This meeting slot is no longer available.'})

    student_user_id = request.data.get('student_user_id')
    enr_qs = IndependentEnrollment.objects.filter(
        Q(guardian_user=user) | Q(guardian_phone=user.username.replace('parent_', '')),
        classroom__teacher_id=slot.teacher_id
    )
    if student_user_id:
        enr_qs = enr_qs.filter(student_user_id=int(student_user_id))
    enr = enr_qs.first()
    if not enr:
        raise PermissionDenied("You are not linked to a student in this teacher's class.")

    slot.status = 'booked'
    slot.booked_by_parent = user
    slot.student_user_id = enr.student_user_id
    slot.parent_name = user.get_full_name() or enr.guardian_name or user.username
    slot.parent_phone = enr.guardian_phone
    slot.save()

    book_notifs = [
        Notification(
            user=slot.teacher,
            title=f"PTM Slot Booked: {enr.student_name}"[:180],
            body=f"{slot.parent_name} booked {slot.date.isoformat()} {slot.start_time}-{slot.end_time}"[:400]
        )
    ]
    if enr.student_user_id:
        book_notifs.append(
            Notification(
                user_id=enr.student_user_id,
                title=f"Parent-Teacher Meeting Booked: {slot.title}"[:180],
                body=f"{slot.parent_name} booked {slot.date.isoformat()} ({slot.start_time}–{slot.end_time})"[:400]
            )
        )
    Notification.objects.bulk_create(book_notifs)

    return Response({'ok': True, 'slot_id': slot.id, 'status': slot.status})


# ============================================================================
# 16. CLASSROOM RESOURCE LIBRARY (FOLDERS, UPLOADS, PERSONAL/SHARED, REUSE)
# ============================================================================

@api_view(['GET', 'POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_resource_folders(request):
    """Manage folders in the independent teacher's resource library."""
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage resource folders.")

    if request.method == 'DELETE':
        fid = request.query_params.get('id') or request.data.get('id')
        folder = IndependentResourceFolder.objects.filter(pk=fid, teacher=user).first()
        if not folder:
            raise Http404("Folder not found.")
        folder.delete()
        return Response({'ok': True})

    if request.method == 'GET':
        qs = IndependentResourceFolder.objects.filter(teacher=user).select_related('classroom')
        if request.query_params.get('classroom_id'):
            qs = qs.filter(classroom_id=int(request.query_params['classroom_id']))
        return Response([{
            'id': f.id,
            'name': f.name,
            'classroom_id': f.classroom_id,
            'classroom_name': f.classroom.name if f.classroom else 'Personal Library',
            'subject': f.subject,
            'academic_year': f.academic_year,
            'is_shared_with_students': f.is_shared_with_students,
            'item_count': f.items.count(),
        } for f in qs])

    data = request.data
    name = str(data.get('name', '')).strip()
    if not name:
        raise APIValidationError({'name': 'Folder name is required.'})
    classroom = None
    if data.get('classroom_id'):
        classroom = IndependentClassroom.objects.filter(pk=data['classroom_id'], teacher=user).first()

    folder = IndependentResourceFolder.objects.create(
        teacher=user,
        classroom=classroom,
        name=name,
        subject=str(data.get('subject', '')).strip() or (classroom.subject if classroom else ''),
        academic_year=str(data.get('academic_year', '2025-2026')).strip(),
        is_shared_with_students=bool(data.get('is_shared_with_students', False)),
    )
    return Response({'id': folder.id, 'name': folder.name}, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_resources_list_create(request):
    """
    GET: List teaching resources (filterable by classroom_id, folder_id, subject, academic_year, scope=personal|shared).
    POST: Upload/save a document, worksheet, presentation, or link.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage the classroom resource library.")

    if request.method == 'GET':
        qs = IndependentResourceItem.objects.filter(teacher=user).select_related('classroom', 'folder')
        if request.query_params.get('classroom_id'):
            qs = qs.filter(classroom_id=int(request.query_params['classroom_id']))
        if request.query_params.get('folder_id'):
            qs = qs.filter(folder_id=int(request.query_params['folder_id']))
        if request.query_params.get('subject'):
            qs = qs.filter(subject__icontains=request.query_params['subject'].strip())
        if request.query_params.get('academic_year'):
            qs = qs.filter(academic_year=request.query_params['academic_year'].strip())
        scope = request.query_params.get('scope')
        if scope == 'shared':
            qs = qs.filter(is_shared=True)
        elif scope == 'personal':
            qs = qs.filter(is_shared=False)

        return Response([{
            'id': r.id,
            'classroom_id': r.classroom_id,
            'classroom_name': r.classroom.name if r.classroom else 'Personal Library',
            'folder_id': r.folder_id,
            'folder_name': r.folder.name if r.folder else 'Root',
            'title': r.title,
            'resource_type': r.resource_type,
            'subject': r.subject,
            'academic_year': r.academic_year,
            'description': r.description,
            'file_name': r.file_name,
            'file_data': r.file_data,
            'file_url': r.file_url,
            'is_shared': r.is_shared,
            'created_at': r.created_at.isoformat(),
        } for r in qs])

    data = request.data
    title = str(data.get('title', '')).strip()
    if not title:
        raise APIValidationError({'title': 'Resource title is required.'})

    classroom = None
    if data.get('classroom_id'):
        classroom = IndependentClassroom.objects.filter(pk=data['classroom_id'], teacher=user).first()
    folder = None
    if data.get('folder_id'):
        folder = IndependentResourceFolder.objects.filter(pk=data['folder_id'], teacher=user).first()

    item = IndependentResourceItem.objects.create(
        teacher=user,
        classroom=classroom,
        folder=folder,
        title=title,
        resource_type=str(data.get('resource_type', 'document')).strip(),
        subject=str(data.get('subject', '')).strip() or (classroom.subject if classroom else ''),
        academic_year=str(data.get('academic_year', '2025-2026')).strip(),
        description=str(data.get('description', '')).strip(),
        file_name=str(data.get('file_name', '')).strip(),
        file_data=str(data.get('file_data', '')).strip(),
        file_url=str(data.get('file_url', '')).strip(),
        is_shared=bool(data.get('is_shared', False)),
    )
    return Response({'id': item.id, 'title': item.title, 'is_shared': item.is_shared}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_resource_detail(request, resource_id):
    """Toggle personal/shared, move folder/class, or delete resource."""
    item = IndependentResourceItem.objects.filter(pk=resource_id, teacher=request.user).first()
    if not item:
        raise Http404("Resource not found.")
    if request.method == 'DELETE':
        item.delete()
        return Response({'ok': True})

    data = request.data
    if 'is_shared' in data:
        item.is_shared = bool(data['is_shared'])
    if 'classroom_id' in data:
        item.classroom = IndependentClassroom.objects.filter(pk=data['classroom_id'], teacher=request.user).first() if data['classroom_id'] else None
    if 'folder_id' in data:
        item.folder = IndependentResourceFolder.objects.filter(pk=data['folder_id'], teacher=request.user).first() if data['folder_id'] else None
    for f in ('title', 'subject', 'academic_year', 'description', 'resource_type'):
        if f in data:
            setattr(item, f, str(data[f]).strip())
    item.save()
    return Response({'ok': True, 'is_shared': item.is_shared})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_resource_clone(request, resource_id):
    """Reuse a teaching resource into a target classroom and/or academic year."""
    src = IndependentResourceItem.objects.filter(pk=resource_id, teacher=request.user).first()
    if not src:
        raise Http404("Resource not found.")

    target_classroom = None
    if request.data.get('classroom_id'):
        target_classroom = IndependentClassroom.objects.filter(pk=request.data['classroom_id'], teacher=request.user).first()
    target_year = str(request.data.get('academic_year') or src.academic_year).strip()

    cloned = IndependentResourceItem.objects.create(
        teacher=request.user,
        classroom=target_classroom,
        folder=None,
        title=src.title,
        resource_type=src.resource_type,
        subject=src.subject,
        academic_year=target_year,
        description=src.description,
        file_name=src.file_name,
        file_data=src.file_data,
        file_url=src.file_url,
        is_shared=bool(request.data.get('is_shared', src.is_shared)),
    )
    return Response({'ok': True, 'id': cloned.id, 'title': cloned.title}, status=status.HTTP_201_CREATED)


# ============================================================================
# 17. CLASS ANNOUNCEMENTS & NOTICEBOARD (EXPIRY + VIEW TRACKING)
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_announcements_list_create(request):
    """
    GET: List announcements for teacher (with read receipts) or enrolled student.
    POST: Publish announcement with optional attachment, expiry date, and class targeting.
    """
    user = request.user
    today = timezone.localdate()

    if request.method == 'GET':
        if user.role == 'teacher' or user.is_superuser:
            qs = IndependentAnnouncement.objects.filter(teacher=user).select_related('classroom').prefetch_related('reads__student_user')
            if request.query_params.get('classroom_id'):
                cid = int(request.query_params['classroom_id'])
                qs = qs.filter(Q(classroom_id=cid) | Q(classroom__isnull=True))

            res = []
            for a in qs:
                reads = list(a.reads.all())
                if a.classroom_id:
                    target_total = a.classroom.enrollments.filter(status='active').count()
                else:
                    target_total = IndependentEnrollment.objects.filter(classroom__teacher=user, status='active').values('student_user_id').distinct().count()
                res.append({
                    'id': a.id,
                    'classroom_id': a.classroom_id,
                    'classroom_name': a.classroom.name if a.classroom else 'All My Classes',
                    'title': a.title,
                    'content': a.content,
                    'attachment_name': a.attachment_name,
                    'attachment_data': a.attachment_data,
                    'expires_at': a.expires_at.isoformat() if a.expires_at else None,
                    'is_expired': bool(a.expires_at and a.expires_at < today),
                    'is_pinned': a.is_pinned,
                    'viewed_count': len(reads),
                    'target_total': target_total,
                    'viewed_students': [{
                        'student_user_id': r.student_user_id,
                        'student_name': r.student_user.get_full_name() or r.student_user.username,
                        'viewed_at': r.viewed_at.isoformat(),
                    } for r in reads],
                    'created_at': a.created_at.isoformat(),
                })
            return Response(res)

        # Student read view
        enrollments = IndependentEnrollment.objects.filter(student_user=user, status='active').select_related('classroom')
        cids = [e.classroom_id for e in enrollments]
        tids = list({e.classroom.teacher_id for e in enrollments})
        qs = IndependentAnnouncement.objects.filter(
            Q(classroom_id__in=cids) | Q(classroom__isnull=True, teacher_id__in=tids)
        ).filter(Q(expires_at__isnull=True) | Q(expires_at__gte=today)).select_related('classroom', 'teacher')
        read_ids = set(IndependentAnnouncementRead.objects.filter(student_user=user).values_list('announcement_id', flat=True))
        return Response([{
            'id': a.id,
            'classroom_name': a.classroom.name if a.classroom else 'All Classes',
            'teacher_name': a.teacher.get_full_name() or a.teacher.username,
            'title': a.title,
            'content': a.content,
            'attachment_name': a.attachment_name,
            'attachment_data': a.attachment_data,
            'expires_at': a.expires_at.isoformat() if a.expires_at else None,
            'is_pinned': a.is_pinned,
            'viewed': a.id in read_ids,
            'created_at': a.created_at.isoformat(),
        } for a in qs])

    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can publish announcements.")

    data = request.data
    title = str(data.get('title', '')).strip()
    content = str(data.get('content', '')).strip()
    if not title or not content:
        raise APIValidationError({'detail': 'Announcement title and content are required.'})

    classroom = None
    if data.get('classroom_id'):
        classroom = IndependentClassroom.objects.filter(pk=data['classroom_id'], teacher=user).first()

    expires_at = None
    if data.get('expires_at'):
        try:
            expires_at = datetime.strptime(str(data['expires_at']).strip(), '%Y-%m-%d').date()
        except ValueError:
            pass

    ann = IndependentAnnouncement.objects.create(
        teacher=user,
        classroom=classroom,
        title=title,
        content=content,
        attachment_name=str(data.get('attachment_name', '')).strip(),
        attachment_data=str(data.get('attachment_data', '')).strip(),
        expires_at=expires_at,
        is_pinned=bool(data.get('is_pinned', False)),
    )

    if classroom:
        target_sids = list(classroom.enrollments.filter(status='active').values_list('student_user_id', flat=True))
    else:
        target_sids = list(IndependentEnrollment.objects.filter(classroom__teacher=user, status='active').values_list('student_user_id', flat=True).distinct())

    if target_sids:
        Notification.objects.bulk_create([
            Notification(
                user_id=sid,
                title=f"Notice: {ann.title}"[:180],
                body=ann.content[:400]
            ) for sid in target_sids
        ])

    return Response({'id': ann.id, 'title': ann.title}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_announcement_detail(request, announcement_id):
    """Pin/unpin, update, or delete an announcement."""
    ann = IndependentAnnouncement.objects.filter(pk=announcement_id, teacher=request.user).first()
    if not ann:
        raise Http404("Announcement not found.")
    if request.method == 'DELETE':
        ann.delete()
        return Response({'ok': True})
    if 'is_pinned' in request.data:
        ann.is_pinned = bool(request.data['is_pinned'])
    ann.save()
    return Response({'ok': True, 'is_pinned': ann.is_pinned})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_announcement_mark_viewed(request, announcement_id):
    """Record that the student has viewed an announcement."""
    ann = IndependentAnnouncement.objects.filter(pk=announcement_id).first()
    if not ann:
        raise Http404("Announcement not found.")
    IndependentAnnouncementRead.objects.get_or_create(announcement=ann, student_user=request.user)
    return Response({'ok': True})


# ============================================================================
# 18. SEATING ARRANGEMENT MANAGER
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_seating_plans_list_create(request, classroom_id):
    """List or create seating arrangements for a classroom."""
    classroom = IndependentClassroom.objects.filter(pk=classroom_id, teacher=request.user).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        plans = classroom.seating_plans.all()
        return Response([{
            'id': p.id,
            'name': p.name,
            'lesson_topic': p.lesson_topic,
            'rows': p.rows,
            'cols': p.cols,
            'layout_json': p.layout_json,
            'is_active': p.is_active,
            'updated_at': p.updated_at.isoformat(),
        } for p in plans])

    data = request.data
    name = str(data.get('name', 'Default Seating Plan')).strip() or 'Default Seating Plan'
    rows = max(1, min(12, int(data.get('rows') or 4)))
    cols = max(1, min(12, int(data.get('cols') or 5)))
    layout_json = data.get('layout_json') if isinstance(data.get('layout_json'), list) else []

    if bool(data.get('is_active', True)):
        classroom.seating_plans.update(is_active=False)

    plan = IndependentSeatingPlan.objects.create(
        classroom=classroom,
        name=name,
        lesson_topic=str(data.get('lesson_topic', '')).strip(),
        rows=rows,
        cols=cols,
        layout_json=layout_json,
        is_active=bool(data.get('is_active', True)),
    )
    return Response({
        'id': plan.id,
        'name': plan.name,
        'lesson_topic': plan.lesson_topic,
        'rows': plan.rows,
        'cols': plan.cols,
        'layout_json': plan.layout_json,
        'is_active': plan.is_active,
    }, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_seating_plan_detail(request, plan_id):
    """Update layout, rows/cols, active plan, or delete seating plan."""
    plan = IndependentSeatingPlan.objects.select_related('classroom').filter(pk=plan_id).first()
    if not plan:
        raise Http404("Seating plan not found.")
    if plan.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can update seating plans.")

    if request.method == 'DELETE':
        plan.delete()
        return Response({'ok': True})

    data = request.data
    if 'name' in data:
        plan.name = str(data['name']).strip() or plan.name
    if 'lesson_topic' in data:
        plan.lesson_topic = str(data['lesson_topic']).strip()
    if 'rows' in data:
        plan.rows = max(1, min(12, int(data['rows'])))
    if 'cols' in data:
        plan.cols = max(1, min(12, int(data['cols'])))
    if 'layout_json' in data and isinstance(data['layout_json'], list):
        plan.layout_json = data['layout_json']
    if data.get('is_active'):
        plan.classroom.seating_plans.exclude(pk=plan.id).update(is_active=False)
        plan.is_active = True
    plan.save()
    return Response({'ok': True, 'id': plan.id})


# ============================================================================
# 19. CLASSROOM GROUP & PROJECT MANAGER
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_groups_list_create(request, classroom_id):
    """List or create student groups with leaders and member contributions."""
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    is_teacher = (classroom.teacher_id == request.user.id or request.user.is_superuser)
    is_student = classroom.enrollments.filter(student_user=request.user, status='active').exists()
    if not is_teacher and not is_student:
        raise PermissionDenied("No access to this classroom.")

    if request.method == 'GET':
        enroll_map = {
            e.student_user_id: e.student_name
            for e in classroom.enrollments.filter(status='active')
        }
        groups = classroom.student_groups.select_related('leader_user').prefetch_related('projects')
        return Response([{
            'id': g.id,
            'name': g.name,
            'leader_user_id': g.leader_user_id,
            'leader_name': (g.leader_user.get_full_name() or g.leader_user.username) if g.leader_user else '',
            'member_ids': g.member_ids or [],
            'members': [{'student_user_id': uid, 'student_name': enroll_map.get(uid, f'Student #{uid}')} for uid in (g.member_ids or [])],
            'contributions_json': g.contributions_json or {},
            'projects': [{
                'id': p.id,
                'title': p.title,
                'description': p.description,
                'due_date': p.due_date.isoformat() if p.due_date else None,
                'progress_percent': p.progress_percent,
                'status': p.status,
                'teacher_feedback': p.teacher_feedback,
            } for p in g.projects.all()],
        } for g in groups])

    if not is_teacher:
        raise PermissionDenied("Only the classroom teacher can create groups.")

    data = request.data
    name = str(data.get('name', '')).strip()
    if not name:
        raise APIValidationError({'name': 'Group name is required.'})

    member_ids = [int(x) for x in (data.get('member_ids') or []) if str(x).isdigit()]
    leader_id = data.get('leader_user_id')
    if leader_id and int(leader_id) not in member_ids:
        member_ids.append(int(leader_id))

    group = IndependentStudentGroup.objects.create(
        classroom=classroom,
        name=name,
        leader_user_id=int(leader_id) if leader_id else None,
        member_ids=member_ids,
        contributions_json=data.get('contributions_json') if isinstance(data.get('contributions_json'), dict) else {},
    )
    return Response({'id': group.id, 'name': group.name}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_group_detail(request, group_id):
    """Update group members, leader, individual contribution notes, or delete group."""
    group = IndependentStudentGroup.objects.select_related('classroom').filter(pk=group_id).first()
    if not group:
        raise Http404("Group not found.")
    if group.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can update this group.")

    if request.method == 'DELETE':
        group.delete()
        return Response({'ok': True})

    data = request.data
    if 'name' in data:
        group.name = str(data['name']).strip() or group.name
    if 'leader_user_id' in data:
        group.leader_user_id = int(data['leader_user_id']) if data['leader_user_id'] else None
    if 'member_ids' in data and isinstance(data['member_ids'], list):
        group.member_ids = [int(x) for x in data['member_ids'] if str(x).isdigit()]
    if 'contributions_json' in data and isinstance(data['contributions_json'], dict):
        group.contributions_json = data['contributions_json']
    group.save()
    return Response({'ok': True, 'id': group.id})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_projects_list_create(request, classroom_id):
    """List or assign projects to student groups in a classroom."""
    classroom = IndependentClassroom.objects.filter(pk=classroom_id, teacher=request.user).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        projects = classroom.group_projects.select_related('group').all()
        return Response([{
            'id': p.id,
            'group_id': p.group_id,
            'group_name': p.group.name,
            'title': p.title,
            'description': p.description,
            'due_date': p.due_date.isoformat() if p.due_date else None,
            'progress_percent': p.progress_percent,
            'status': p.status,
            'teacher_feedback': p.teacher_feedback,
        } for p in projects])

    data = request.data
    group = IndependentStudentGroup.objects.filter(pk=data.get('group_id'), classroom=classroom).first()
    if not group:
        raise APIValidationError({'group_id': 'Valid group is required.'})
    title = str(data.get('title', '')).strip()
    if not title:
        raise APIValidationError({'title': 'Project title is required.'})

    due_date = None
    if data.get('due_date'):
        try:
            due_date = datetime.strptime(str(data['due_date']).strip(), '%Y-%m-%d').date()
        except ValueError:
            pass

    proj = IndependentGroupProject.objects.create(
        classroom=classroom,
        group=group,
        title=title,
        description=str(data.get('description', '')).strip(),
        due_date=due_date,
        progress_percent=max(0, min(100, int(data.get('progress_percent') or 0))),
        status=str(data.get('status', 'not_started')).strip(),
        teacher_feedback=str(data.get('teacher_feedback', '')).strip(),
    )
    return Response({'id': proj.id, 'title': proj.title}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_project_detail(request, project_id):
    """Update project progress, status, teacher feedback, or delete project."""
    proj = IndependentGroupProject.objects.select_related('classroom').filter(pk=project_id).first()
    if not proj:
        raise Http404("Project not found.")
    if proj.classroom.teacher_id != request.user.id and not request.user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can update projects.")

    if request.method == 'DELETE':
        proj.delete()
        return Response({'ok': True})

    data = request.data
    if 'title' in data:
        proj.title = str(data['title']).strip() or proj.title
    if 'description' in data:
        proj.description = str(data['description']).strip()
    if 'progress_percent' in data:
        proj.progress_percent = max(0, min(100, int(data['progress_percent'])))
    if 'status' in data:
        proj.status = str(data['status']).strip()
    if 'teacher_feedback' in data:
        proj.teacher_feedback = str(data['teacher_feedback']).strip()
    if 'due_date' in data:
        d_str = str(data.get('due_date') or '').strip()
        if d_str:
            try:
                proj.due_date = datetime.strptime(d_str, '%Y-%m-%d').date()
            except ValueError:
                pass
        else:
            proj.due_date = None
    proj.save()
    return Response({'ok': True, 'id': proj.id, 'progress_percent': proj.progress_percent, 'status': proj.status})


# ============================================================================
# 20. STUDENT PERSONAL TO-DO LIST & STUDY ROUTINE (POMODORO / GOALS / SESSIONS)
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_student_todos(request):
    """List or create student personal to-do / Kanban tasks."""
    user = request.user
    if request.method == 'GET':
        todos = IndependentStudentTodo.objects.filter(student_user=user)
        return Response([{
            'id': td.id,
            'title': td.title,
            'notes': td.notes,
            'due_label': td.due_label,
            'color_tag': td.color_tag,
            'completed': td.completed,
            'kanban_status': td.kanban_status,
        } for td in todos])

    title = str(request.data.get('title', '')).strip()
    if not title:
        raise APIValidationError({'title': 'Task title is required.'})
    td = IndependentStudentTodo.objects.create(
        student_user=user,
        title=title,
        notes=str(request.data.get('notes', '')).strip(),
        due_label=str(request.data.get('due_label', 'Today')).strip() or 'Today',
        color_tag=str(request.data.get('color_tag', 'teal')).strip() or 'teal',
        kanban_status=str(request.data.get('kanban_status', 'not_started')).strip(),
    )
    return Response({'id': td.id, 'title': td.title}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_student_todo_detail(request, todo_id):
    """Toggle complete, move Kanban column, or delete a student to-do task."""
    td = IndependentStudentTodo.objects.filter(pk=todo_id, student_user=request.user).first()
    if not td:
        raise Http404("Task not found.")
    if request.method == 'DELETE':
        td.delete()
        return Response({'ok': True})
    data = request.data
    if 'completed' in data:
        td.completed = bool(data['completed'])
        if td.completed:
            td.kanban_status = 'completed'
    if 'kanban_status' in data:
        td.kanban_status = str(data['kanban_status']).strip()
        td.completed = (td.kanban_status == 'completed')
    for f in ('title', 'notes', 'due_label', 'color_tag'):
        if f in data:
            setattr(td, f, str(data[f]).strip())
    td.save()
    return Response({'ok': True, 'completed': td.completed, 'kanban_status': td.kanban_status})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_student_study_routine(request):
    """
    GET: Return student study sessions and goals.
    POST: Log a study/Pomodoro session (kind='session') or create a study goal (kind='goal').
    """
    user = request.user
    if request.method == 'GET':
        sessions = IndependentStudySession.objects.filter(student_user=user)[:25]
        goals = IndependentStudyGoal.objects.filter(student_user=user)[:25]
        return Response({
            'sessions': [{
                'id': s.id, 'subject': s.subject, 'title': s.title,
                'session_type': s.session_type, 'duration_minutes': s.duration_minutes,
                'session_date': s.session_date.isoformat(),
            } for s in sessions],
            'goals': [{
                'id': g.id, 'subject': g.subject, 'title': g.title,
                'target_minutes': g.target_minutes, 'completed_minutes': g.completed_minutes,
                'progress_percent': g.progress_percent, 'is_completed': g.is_completed,
            } for g in goals],
        })

    data = request.data
    kind = str(data.get('kind', 'session')).strip()
    subject = str(data.get('subject', 'General Study')).strip() or 'General Study'
    title = str(data.get('title', 'Study Focus Session')).strip() or 'Study Focus Session'

    if kind == 'goal':
        target_mins = max(15, int(data.get('target_minutes') or 120))
        g = IndependentStudyGoal.objects.create(
            student_user=user,
            subject=subject,
            title=title,
            target_minutes=target_mins,
            completed_minutes=0,
            progress_percent=0,
        )
        return Response({'id': g.id, 'title': g.title}, status=status.HTTP_201_CREATED)

    duration = max(1, int(data.get('duration_minutes') or 25))
    s = IndependentStudySession.objects.create(
        student_user=user,
        subject=subject,
        title=title,
        session_type=str(data.get('session_type', 'practice')).strip(),
        duration_minutes=duration,
        session_date=timezone.localdate(),
    )
    # Auto-advance matching subject goal if present
    matching_goal = IndependentStudyGoal.objects.filter(student_user=user, subject__iexact=subject, is_completed=False).first()
    if matching_goal:
        matching_goal.completed_minutes += duration
        matching_goal.progress_percent = min(100, round(matching_goal.completed_minutes / max(1, matching_goal.target_minutes) * 100))
        if matching_goal.progress_percent >= 100:
            matching_goal.is_completed = True
        matching_goal.save()

    return Response({'id': s.id, 'title': s.title, 'duration_minutes': s.duration_minutes}, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_student_study_goal_detail(request, goal_id):
    """Update progress or delete a student study goal."""
    g = IndependentStudyGoal.objects.filter(pk=goal_id, student_user=request.user).first()
    if not g:
        raise Http404("Study goal not found.")
    if request.method == 'DELETE':
        g.delete()
        return Response({'ok': True})
    if 'progress_percent' in request.data:
        g.progress_percent = max(0, min(100, int(request.data['progress_percent'])))
        g.is_completed = (g.progress_percent >= 100)
    if 'is_completed' in request.data:
        g.is_completed = bool(request.data['is_completed'])
        if g.is_completed:
            g.progress_percent = 100
    g.save()
    return Response({'ok': True, 'progress_percent': g.progress_percent, 'is_completed': g.is_completed})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def independent_student_study_session_detail(request, session_id):
    """Deletes a student study session."""
    s = IndependentStudySession.objects.filter(pk=session_id, student_user=request.user).first()
    if not s:
        raise Http404("Study session not found.")
    s.delete()
    return Response({'ok': True})


# ============================================================================
# 18. EXAM CRITERIA & GRADING SCALES (INDEPENDENT TEACHER SYSTEM)
# ============================================================================

def _save_independent_criteria_list(profile, scales):
    sched = dict(profile.availability_schedule) if isinstance(profile.availability_schedule, dict) else {}
    sched['exam_criteria'] = scales
    profile.availability_schedule = sched
    profile.save(update_fields=['availability_schedule'])


def _validate_criteria_weights(data, existing=None):
    exam_w = Decimal(str(data.get('exam_weight', existing.get('exam_weight', '60.00') if existing else '60.00')))
    hw_w = Decimal(str(data.get('homework_weight', existing.get('homework_weight', '20.00') if existing else '20.00')))
    cw_w = Decimal(str(data.get('classwork_weight', existing.get('classwork_weight', '15.00') if existing else '15.00')))
    att_w = Decimal(str(data.get('attendance_weight', existing.get('attendance_weight', '5.00') if existing else '5.00')))
    custom_components = data.get('custom_components', existing.get('custom_components', []) if existing else []) or []

    custom_sum = Decimal('0.00')
    for c in custom_components:
        try:
            custom_sum += Decimal(str(c.get('weight', 0)))
        except Exception:
            pass

    total_w = exam_w + hw_w + cw_w + att_w + custom_sum
    if abs(total_w - Decimal('100.00')) > Decimal('0.01'):
        raise APIValidationError({'weights': f"Total assessment weightage must equal 100.00%. Current sum: {total_w}%"})
    return exam_w, hw_w, cw_w, att_w, custom_components


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_exam_criteria(request):
    """
    List or create grading scales and exam weightage criteria for an independent teacher.
    Uses the same structure as the institutional GradingScale API while staying 100% isolated.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage exam criteria.")

    profile, scales = _get_independent_criteria_list(user)
    if request.method == 'GET':
        ordered = sorted(scales, key=lambda s: (not bool(s.get('is_default')), str(s.get('name', ''))))
        return Response({'results': ordered})

    data = request.data
    name = str(data.get('name', '')).strip()[:80]
    if not name:
        raise APIValidationError({'name': 'Scale name required.'})

    exam_w, hw_w, cw_w, att_w, custom_components = _validate_criteria_weights(data)
    pass_pct = Decimal(str(data.get('passing_percentage', '40.00')))
    is_default = bool(data.get('is_default', False)) or len(scales) == 0
    custom_presets = data.get('custom_presets') or []
    raw_bands = data.get('bands')
    bands = [
        {
            'min_percent': str(Decimal(str(b.get('min_percent', 0)))),
            'max_percent': str(Decimal(str(b.get('max_percent', 100)))),
            'letter': str(b.get('letter', 'P'))[:8],
            'grade_point': str(Decimal(str(b.get('grade_point', 0)))),
            'description': str(b.get('description', ''))[:60],
        }
        for b in (raw_bands if isinstance(raw_bands, list) and len(raw_bands) > 0 else DEFAULT_INDEPENDENT_BANDS)
    ]

    if is_default:
        for s in scales:
            s['is_default'] = False

    next_id = max((int(s.get('id', 0)) for s in scales), default=0) + 1
    new_scale = {
        'id': next_id,
        'name': name,
        'school_id': 0,
        'school_name': 'Independent Teacher Studio',
        'is_default': is_default,
        'passing_percentage': str(pass_pct),
        'exam_weight': str(exam_w),
        'homework_weight': str(hw_w),
        'classwork_weight': str(cw_w),
        'attendance_weight': str(att_w),
        'custom_components': custom_components,
        'custom_presets': custom_presets,
        'description': str(data.get('description', '')).strip()[:255],
        'bands': bands,
        'updated_at': timezone.now().isoformat(),
    }
    scales.append(new_scale)
    _save_independent_criteria_list(profile, scales)
    return Response(new_scale, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def independent_exam_criteria_detail(request, scale_id):
    """Retrieve, update, or delete an independent teacher exam criteria scale."""
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage exam criteria.")

    profile, scales = _get_independent_criteria_list(user)
    idx = next((i for i, s in enumerate(scales) if int(s.get('id', 0)) == int(scale_id)), None)
    if idx is None:
        raise Http404("Exam criteria scale not found.")

    scale = scales[idx]
    if request.method == 'GET':
        return Response(scale)

    if request.method == 'DELETE':
        if len(scales) <= 1:
            raise APIValidationError({'detail': 'At least one exam criteria scale must remain active.'})
        was_default = bool(scale.get('is_default'))
        scales.pop(idx)
        if was_default and scales:
            scales[0]['is_default'] = True
        _save_independent_criteria_list(profile, scales)
        return Response({'ok': True})

    data = request.data
    if 'custom_presets' in data and len(data) == 1:
        scale['custom_presets'] = data.get('custom_presets') or []
        scale['updated_at'] = timezone.now().isoformat()
        _save_independent_criteria_list(profile, scales)
        return Response(scale)

    exam_w, hw_w, cw_w, att_w, custom_components = _validate_criteria_weights(data, existing=scale)
    is_default = bool(data.get('is_default', scale.get('is_default', False)))
    if is_default:
        for s in scales:
            s['is_default'] = False

    scale['name'] = str(data.get('name', scale['name'])).strip()[:80] or scale['name']
    scale['is_default'] = is_default
    scale['passing_percentage'] = str(Decimal(str(data.get('passing_percentage', scale.get('passing_percentage', '40.00')))))
    scale['exam_weight'] = str(exam_w)
    scale['homework_weight'] = str(hw_w)
    scale['classwork_weight'] = str(cw_w)
    scale['attendance_weight'] = str(att_w)
    scale['custom_components'] = custom_components
    if 'custom_presets' in data:
        scale['custom_presets'] = data.get('custom_presets') or []
    if 'description' in data:
        scale['description'] = str(data.get('description', '')).strip()[:255]
    if isinstance(data.get('bands'), list) and len(data['bands']) > 0:
        scale['bands'] = [
            {
                'min_percent': str(Decimal(str(b.get('min_percent', 0)))),
                'max_percent': str(Decimal(str(b.get('max_percent', 100)))),
                'letter': str(b.get('letter', 'P'))[:8],
                'grade_point': str(Decimal(str(b.get('grade_point', 0)))),
                'description': str(b.get('description', ''))[:60],
            }
            for b in data['bands']
        ]
    scale['updated_at'] = timezone.now().isoformat()
    scales[idx] = scale
    _save_independent_criteria_list(profile, scales)
    return Response(scale)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_exam_criteria_set_default(request, scale_id):
    """Set the active default exam criteria for this independent teacher."""
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage exam criteria.")

    profile, scales = _get_independent_criteria_list(user)
    target = next((s for s in scales if int(s.get('id', 0)) == int(scale_id)), None)
    if not target:
        raise Http404("Exam criteria scale not found.")

    for s in scales:
        s['is_default'] = (int(s.get('id', 0)) == int(scale_id))
    _save_independent_criteria_list(profile, scales)
    return Response({'ok': True, 'id': scale_id})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_exam_criteria_composite(request):
    """
    Live Verification endpoint for independent teachers: calculates composite scores
    for enrolled independent students using the active Exam Criteria.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can evaluate exam criteria.")

    _, scales = _get_independent_criteria_list(user)
    scale_id = request.query_params.get('scale')
    student_id = request.query_params.get('student')
    classroom_id = request.query_params.get('classroom')

    scale = next((s for s in scales if scale_id and int(s.get('id', 0)) == int(scale_id)), None)
    if not scale:
        scale = next((s for s in scales if s.get('is_default')), scales[0])

    enr_qs = IndependentEnrollment.objects.filter(
        classroom__teacher=user,
        status='active'
    ).select_related('classroom', 'student_user')
    if classroom_id:
        enr_qs = enr_qs.filter(classroom_id=int(classroom_id))
    if student_id:
        enr_qs = enr_qs.filter(student_user_id=int(student_id))

    enrollments = list(enr_qs[:20])
    if not enrollments:
        return Response({'results': [], 'message': 'Enrol students in a classroom to run live verification.'})

    exam_w = float(scale.get('exam_weight', 60) or 0)
    hw_w = float(scale.get('homework_weight', 20) or 0)
    cw_w = float(scale.get('classwork_weight', 15) or 0)
    att_w = float(scale.get('attendance_weight', 5) or 0)
    pass_thresh = float(scale.get('passing_percentage', 40) or 40)

    results = []
    for enr in enrollments:
        cls = enr.classroom
        st_uid = enr.student_user_id

        grades = list(IndependentGrade.objects.filter(
            assessment__classroom=cls,
            student_user_id=st_uid,
            score__isnull=False
        ).select_related('assessment'))

        exam_pcts = [
            float(g.score / g.assessment.max_marks * 100)
            for g in grades
            if g.assessment.max_marks > 0 and str(g.assessment.assessment_type or '').lower() not in ('quiz', 'classwork', 'worksheet', 'practice', 'lab')
        ]
        cw_pcts = [
            float(g.score / g.assessment.max_marks * 100)
            for g in grades
            if g.assessment.max_marks > 0 and str(g.assessment.assessment_type or '').lower() in ('quiz', 'classwork', 'worksheet', 'practice', 'lab')
        ]
        exam_score = round(sum(exam_pcts) / len(exam_pcts), 2) if exam_pcts else None
        cw_score = round(sum(cw_pcts) / len(cw_pcts), 2) if cw_pcts else None

        homeworks = list(cls.homeworks.prefetch_related('submissions'))
        hw_subs = [s for h in homeworks for s in h.submissions.all() if s.student_user_id == st_uid]
        hw_graded = [float(s.grade / s.homework.total_points * 100) for s in hw_subs if s.grade is not None and s.homework.total_points > 0]
        hw_submitted = sum(1 for h in homeworks if any(s.student_user_id == st_uid and s.status in ('submitted', 'graded', 'late') for s in h.submissions.all()))
        hw_score = round(sum(hw_graded) / len(hw_graded), 2) if hw_graded else (
            round(hw_submitted / len(homeworks) * 100, 2) if homeworks and hw_submitted > 0 else None
        )

        att_qs = IndependentAttendance.objects.filter(classroom=cls, student_user_id=st_uid)
        att_total = att_qs.count()
        att_score = round(att_qs.filter(status__in=['present', 'late']).count() / att_total * 100, 2) if att_total > 0 else None

        components = []
        if exam_score is not None:
            components.append({'component': 'Examinations', 'score': exam_score, 'weight': exam_w, 'contribution': round(exam_score * exam_w / 100.0, 2)})
        if hw_score is not None:
            components.append({'component': 'Homework & Assignments', 'score': hw_score, 'weight': hw_w, 'contribution': round(hw_score * hw_w / 100.0, 2)})
        if cw_score is not None:
            components.append({'component': 'Class Assessments', 'score': cw_score, 'weight': cw_w, 'contribution': round(cw_score * cw_w / 100.0, 2)})
        if att_score is not None:
            components.append({'component': 'Attendance & Standing', 'score': att_score, 'weight': att_w, 'contribution': round(att_score * att_w / 100.0, 2)})

        if components:
            tot_w = sum(c['weight'] for c in components)
            composite_percentage = round(sum(c['contribution'] for c in components) * (100.0 / tot_w), 2) if tot_w > 0 else None
        else:
            composite_percentage = None

        band = _map_pct_to_band(composite_percentage, scale)
        passed = (composite_percentage >= pass_thresh) if composite_percentage is not None else None

        results.append({
            'student_id': st_uid,
            'student_name': enr.student_name,
            'admission_number': enr.admission_number,
            'school_id': 0,
            'school_name': cls.name,
            'scale_id': scale.get('id'),
            'scale_name': scale.get('name'),
            'composite_percentage': composite_percentage,
            'letter_grade': band['letter'] if band else 'N/A',
            'grade_point': band['grade_point'] if band else '0.00',
            'description': band['description'] if band else 'Pending Assessment',
            'passed': passed,
            'passing_threshold': pass_thresh,
            'components': components,
            'weights_configured': {
                'exam_weight': exam_w,
                'homework_weight': hw_w,
                'classwork_weight': cw_w,
                'attendance_weight': att_w,
                'custom_components': scale.get('custom_components') or [],
            }
        })

    return Response({'results': results})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_teacher_all_enrolled_students(request):
    """
    Return all enrolled students across every classroom owned by the teacher.
    Supports optional ?classroom_id= and ?q= filters.
    """
    user = request.user
    classrooms = list(
        IndependentClassroom.objects.filter(teacher=user).order_by('name')
    )
    classroom_ids = [c.id for c in classrooms]
    if not classroom_ids:
        return Response({'classrooms': [], 'students': [], 'total_enrollments': 0, 'unique_students': 0})

    enrollments_qs = IndependentEnrollment.objects.filter(
        classroom_id__in=classroom_ids,
        status='active',
    ).select_related('classroom', 'student_user').order_by('student_name', 'classroom__name')

    cls_filter = request.query_params.get('classroom_id')
    if cls_filter and str(cls_filter).isdigit():
        enrollments_qs = enrollments_qs.filter(classroom_id=int(cls_filter))

    q = (request.query_params.get('q') or '').strip()
    if q:
        enrollments_qs = enrollments_qs.filter(
            Q(student_name__icontains=q)
            | Q(admission_number__icontains=q)
            | Q(student_user__username__icontains=q)
            | Q(student_user__email__icontains=q)
            | Q(classroom__name__icontains=q)
            | Q(classroom__subject__icontains=q)
        )

    students_data = []
    unique_ids = set()
    for e in enrollments_qs:
        unique_ids.add(e.student_user_id or f'name:{e.student_name}')
        students_data.append({
            'enrollment_id': e.id,
            'student_user_id': e.student_user_id,
            'student_name': e.student_name,
            'username': e.student_user.username if e.student_user else '',
            'email': e.student_user.email if e.student_user else '',
            'admission_number': e.admission_number,
            'parent_phone': e.guardian_phone,
            'guardian_phone': e.guardian_phone,
            'classroom_id': e.classroom_id,
            'classroom_name': e.classroom.name,
            'subject': e.classroom.subject,
            'grade_level': e.classroom.grade,
            'enrolled_at': e.enrolled_at.isoformat() if e.enrolled_at else None,
            'status': e.status,
        })

    return Response({
        'classrooms': [{
            'id': c.id,
            'name': c.name,
            'subject': c.subject,
            'grade_level': c.grade,
        } for c in classrooms],
        'students': students_data,
        'total_enrollments': len(students_data),
        'unique_students': len(unique_ids),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def independent_teacher_performance_overview(request):
    """
    Aggregated class performance metrics and chart series across all classrooms
    owned by the independent teacher.
    """
    user = request.user
    classrooms = list(
        IndependentClassroom.objects.filter(teacher=user).order_by('name')
    )
    if not classrooms:
        return Response({
            'overall_avg': 0,
            'total_students': 0,
            'total_assessments': 0,
            'pass_rate': 0,
            'classes': [],
            'assessment_trend': [],
        })

    classroom_ids = [c.id for c in classrooms]
    active_criteria = _get_active_independent_criteria(user)
    passing_pct = float(active_criteria.get('passing_percentage', 40) or 40)

    enroll_counts = defaultdict(int)
    for enr in IndependentEnrollment.objects.filter(classroom_id__in=classroom_ids, status='active').only('classroom_id'):
        enroll_counts[enr.classroom_id] += 1

    att_totals = defaultdict(int)
    att_presents = defaultdict(int)
    for rec in IndependentAttendance.objects.filter(classroom_id__in=classroom_ids).only('classroom_id', 'status'):
        att_totals[rec.classroom_id] += 1
        if rec.status in ('present', 'late'):
            att_presents[rec.classroom_id] += 1

    grades_by_class = defaultdict(list)
    grades_by_assessment = defaultdict(list)
    for g in IndependentGrade.objects.filter(
        assessment__classroom_id__in=classroom_ids,
        score__isnull=False,
    ).select_related('assessment'):
        if g.assessment.max_marks and g.assessment.max_marks > 0:
            pct = float(g.score) / float(g.assessment.max_marks) * 100
            grades_by_class[g.assessment.classroom_id].append(pct)
            grades_by_assessment[g.assessment_id].append(pct)

    beh_counts = defaultdict(lambda: {'positive': 0, 'attention': 0})
    positive_types = {'positive', 'participation', 'punctuality', 'homework_discipline'}
    for b in IndependentBehaviourRecord.objects.filter(classroom_id__in=classroom_ids).only('classroom_id', 'type'):
        if b.type in positive_types:
            beh_counts[b.classroom_id]['positive'] += 1
        else:
            beh_counts[b.classroom_id]['attention'] += 1

    classes_data = []
    all_pcts = []
    for c in classrooms:
        pcts = grades_by_class.get(c.id, [])
        all_pcts.extend(pcts)
        avg_pct = round(sum(pcts) / len(pcts), 1) if pcts else 0.0
        pass_cnt = sum(1 for p in pcts if p >= passing_pct)
        pass_rate = round(pass_cnt / len(pcts) * 100, 1) if pcts else 0.0
        att_tot = att_totals.get(c.id, 0)
        att_rate = round(att_presents.get(c.id, 0) / att_tot * 100, 1) if att_tot > 0 else 0.0
        classes_data.append({
            'classroom_id': c.id,
            'classroom_name': c.name,
            'subject': c.subject,
            'grade_level': c.grade,
            'student_count': enroll_counts.get(c.id, 0),
            'average_pct': avg_pct,
            'pass_rate': pass_rate,
            'attendance_rate': att_rate,
            'graded_count': len(pcts),
            'positive_behaviours': beh_counts[c.id]['positive'],
            'attention_behaviours': beh_counts[c.id]['attention'],
        })

    recent_assessments = IndependentAssessment.objects.filter(
        classroom_id__in=classroom_ids
    ).select_related('classroom').order_by('date', 'id')[:12]
    assessment_trend = []
    for a in recent_assessments:
        pcts = grades_by_assessment.get(a.id, [])
        if pcts:
            assessment_trend.append({
                'id': a.id,
                'title': a.title,
                'classroom_name': a.classroom.name,
                'subject': a.subject or a.classroom.subject,
                'date': a.date.isoformat() if a.date else '',
                'average_pct': round(sum(pcts) / len(pcts), 1),
            })

    overall_avg = round(sum(all_pcts) / len(all_pcts), 1) if all_pcts else 0.0
    overall_pass = round(sum(1 for p in all_pcts if p >= passing_pct) / len(all_pcts) * 100, 1) if all_pcts else 0.0

    return Response({
        'overall_avg': overall_avg,
        'pass_rate': overall_pass,
        'passing_threshold': passing_pct,
        'total_students': sum(enroll_counts.values()),
        'total_assessments': len(assessment_trend),
        'classes': classes_data,
        'assessment_trend': assessment_trend,
    })




