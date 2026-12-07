import csv
from datetime import timedelta
from django.db import transaction
from django.db.models import Q
from django.http import HttpResponse, Http404
from django.utils import timezone
from django.core.cache import cache
from django.contrib.sessions.models import Session
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, NotFound, ValidationError

from core.models import (
    Student, SchoolClass, Enrollment, Attendance, Notification,
    AcademicYear, Homework, User, ClassTeacherAssignment, AuditEvent, Grade
)
from core.services.access import students_scope
from core.services.teacher_scope import get_teacher_scope
from core.services.audit import record_event
from core.services.student_credentials import (
    generate_temporary_password, generate_student_username, make_credentials_receipt
)
from core.services.aqi_scope import aqi_scope, AQIScope
from core.services.aqi_engine import get_student_aqi_profile
from core.services.quiz_generator import get_student_quiz_performance


def _resolve_student_for_user(request, student_id=None):
    """
    Resolves the target Student for the current request user according to the Golden Rule:
    - student: only their own Student record. student_id parameter is ignored or must match own id.
    - parent: only their own linked wards.
    - staff (org_admin, principal, teacher): student must be within students_scope.
    """
    user = request.user
    if not user.is_authenticated:
        raise PermissionDenied("Authentication required.")

    if user.role == 'student':
        student = Student.objects.filter(user=user).select_related('school', 'school__organisation').first()
        if not student:
            raise NotFound("Student profile not found.")
        if student_id and int(student_id) != student.id:
            raise Http404("Student record not found.")
        return student

    if user.role == 'parent':
        wards = user.wards.all().select_related('school', 'school__organisation')
        if not wards.exists():
            raise NotFound("No linked children profiles found.")
        if student_id:
            student = wards.filter(id=student_id).first()
            if not student:
                raise Http404("Student record not found.")
            return student
        return wards.first()

    # Staff role
    if not student_id:
        raise ValidationError({"detail": "Student ID is required."})

    student = None
    if user.is_superuser:
        student = Student.objects.filter(id=student_id).select_related('school', 'school__organisation').first()
    elif user.role == 'organisation_admin':
        student = Student.objects.filter(school__organisation_id=user.organisation_id, id=student_id).select_related('school', 'school__organisation').first()
    elif user.role in ('principal', 'school_admin'):
        student = Student.objects.filter(school_id=user.school_id, id=student_id).select_related('school', 'school__organisation').first()
    elif user.role == 'teacher':
        student = Student.objects.filter(school_id=user.school_id, id=student_id).select_related('school', 'school__organisation').first()

    if not student:
        raise Http404("Student record not found.")
    return student


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reset_student_password(request, pk):
    """
    Part 2: Reset student temporary password.
    Allowed for:
    - Superuser / Organisation Admin (of matching organisation)
    - School Admin / Principal (of matching campus)
    - Assigned Class Teacher (of the student's active class)
    All others: 403 Forbidden (or 404 if out-of-scope campus/org).
    Rate limit: max 10 resets per staff user per hour.
    """
    user = request.user
    if user.role in ('student', 'parent'):
        raise PermissionDenied("Students and parents cannot reset credentials.")

    # Rate limiting: max 10/hour
    cache_key = f"staff_student_pwd_reset_{user.id}"
    reset_count = cache.get(cache_key, 0)
    if reset_count >= 10:
        return Response(
            {'detail': 'Password reset rate limit exceeded (maximum 10 per hour). Please try again later.'},
            status=status.HTTP_429_TOO_MANY_REQUESTS
        )

    try:
        student = Student.objects.select_related('school', 'school__organisation', 'user').get(pk=pk)
    except Student.DoesNotExist:
        raise Http404("Student not found.")

    # Scope validation
    active_enr = student.enrollments.filter(end_date__isnull=True).select_related('school_class').first()
    school_class = active_enr.school_class if active_enr else None

    if user.is_superuser:
        pass
    elif user.role == 'organisation_admin':
        if user.organisation_id != student.school.organisation_id:
            raise Http404("Student not found.")
    elif user.role in ('principal', 'school_admin'):
        if user.school_id != student.school_id:
            raise Http404("Student not found.")
    elif user.role == 'teacher':
        if not school_class:
            raise PermissionDenied("Only the assigned class teacher may reset passwords for this student.")
        scope = get_teacher_scope(user, request)
        if not scope.is_class_teacher(school_class.id):
            raise PermissionDenied("Only the assigned class teacher may reset passwords for this class.")
    else:
        raise PermissionDenied("You do not have permission to reset student passwords.")

    # Generate new temporary password
    temp_password = generate_temporary_password(12)

    with transaction.atomic():
        if not student.user:
            username = generate_student_username(student.school, student.admission_number)
            student_user = User(
                username=username,
                first_name=student.first_name,
                last_name=student.last_name,
                role='student',
                school=student.school,
                organisation=student.school.organisation,
                must_change_password=False,
                is_active=True
            )
            student_user.set_password(temp_password)
            student_user.full_clean()
            student_user.save()
            student.user = student_user
            student.save(update_fields=['user'])
        else:
            student.user.set_password(temp_password)
            student.user.must_change_password = False
            student.user.save(update_fields=['password', 'must_change_password'])

        # Revoke active sessions for that student
        if student.user_id:
            for s in Session.objects.iterator():
                try:
                    data = s.get_decoded()
                    if str(data.get('_auth_user_id')) == str(student.user_id):
                        s.delete()
                except Exception:
                    pass

        # Increment rate limit cache
        cache.set(cache_key, reset_count + 1, timeout=3600)

        # Audit event - NEVER include the password
        record_event(
            actor=user,
            action='student_password_reset',
            obj=student
        )

        issued_by = user.get_full_name() or user.username
        receipt = make_credentials_receipt(
            student=student,
            school_class=school_class,
            username=student.user.username,
            temporary_password=temp_password,
            issued_by=issued_by
        )

    return Response({
        'ok': True,
        'detail': 'Password has been successfully reset. A new credentials receipt has been issued.',
        'receipt': receipt
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_dashboard(request):
    """
    Part 3 & 4: Overview dashboard for student portal.
    """
    student_id = request.query_params.get('student_id')
    student = _resolve_student_for_user(request, student_id)

    active_enr = student.enrollments.filter(end_date__isnull=True).select_related('school_class').first()
    school_class = active_enr.school_class if active_enr else None
    class_name = school_class.display_name if school_class and hasattr(school_class, 'display_name') else (
        f"{school_class.name} - {school_class.section}" if school_class and school_class.section else (school_class.name if school_class else 'Unassigned')
    )

    # Attendance summary (last 90 days or active year)
    att_qs = Attendance.objects.filter(student=student)
    total_days = att_qs.values('date').distinct().count()
    present_cnt = att_qs.filter(status='present').count()
    late_cnt = att_qs.filter(status='late').count()
    absent_cnt = att_qs.filter(status='absent').count()
    leave_cnt = att_qs.filter(status__in=['leave', 'excused']).count()

    denominator = max(total_days - leave_cnt, 0)
    attended = present_cnt + late_cnt
    if denominator > 0:
        att_rate = round((attended / denominator) * 100, 1)
    else:
        att_rate = 100.0 if total_days == 0 else 0.0

    if att_rate >= 90.0:
        att_status = {'level': 'on_track', 'label': 'On Track', 'color': '#10b981', 'message': 'Regular attendance helps keep your studies on track.'}
    elif att_rate >= 80.0:
        att_status = {'level': 'needs_attention', 'label': 'Needs Attention', 'color': '#f59e0b', 'message': 'A few more attended days will bring you back on track.'}
    else:
        att_status = {'level': 'needs_support', 'label': 'Needs Support', 'color': '#ef4444', 'message': 'Additional attendance support is recommended. Please connect with your class teacher.'}

    # AQI Profile
    aqi_sc = aqi_scope(request.user)
    profile_data = None
    try:
        profile_data = get_student_aqi_profile(aqi_sc, student.id)
    except Exception:
        profile_data = None

    # Homework items for this class
    homework_items = []
    if school_class:
        hw_qs = Homework.objects.filter(school_class=school_class).select_related('subject').order_by('-due_date')[:5]
        for hw in hw_qs:
            homework_items.append({
                'id': hw.id,
                'title': hw.title,
                'subject': hw.subject.name if hw.subject else 'General',
                'due_date': hw.due_date.isoformat() if hw.due_date else None,
                'description': hw.description
            })

    # Unread notifications
    unread_notifs = Notification.objects.filter(user=request.user, read=False).count()

    quiz_perf = get_student_quiz_performance(student=student, user=student.user)

    payload = {
        'student': {
            'id': student.id,
            'name': student.full_name,
            'first_name': student.first_name,
            'last_name': student.last_name,
            'admission_number': student.admission_number,
            'gender': student.gender,
            'campus_name': student.school.name,
            'campus_id': student.school.id,
            'class_id': school_class.id if school_class else None,
            'class_name': class_name,
            'section': school_class.section if school_class else '',
            'avatar_color': getattr(student.user, 'avatar_color', '#06b6d4') if student.user else '#06b6d4',
            'avatar_image': getattr(student.user, 'avatar_image', '') if student.user else '',
        },
        'attendance': {
            'rate': att_rate,
            'attended_days': attended,
            'held_days': total_days,
            'leave_days': leave_cnt,
            'absent_days': absent_cnt,
            'formula': f"{attended} of {denominator} days attended ({att_rate}%)",
            'status': att_status
        },
        'academic': {
            'overall_percentage': profile_data.get('overall_percentage') if profile_data else None,
            'class_average': profile_data.get('class_average') if profile_data else None,
            'difference': profile_data.get('difference') if profile_data else None,
            'difference_text': profile_data.get('difference_text') if profile_data else None,
            'status': profile_data.get('status') if profile_data else 'No marks yet',
            'status_color': profile_data.get('status_color') if profile_data else '#64748b',
            'subjects_count': len(profile_data.get('subjects', [])) if profile_data else 0,
        },
        'quiz_summary': quiz_perf['summary'],
        'quiz_performance': quiz_perf['attempts'][:5],
        'homework': homework_items,
        'unread_notifications_count': unread_notifs,
        'discussion_enabled': student.school.discussion_enabled
    }

    return Response(payload)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_attendance(request):
    """
    Part 4: My Attendance view for student/parent.
    Displays numerator/denominator formula, rates, calendar heatmap, monthly trend,
    consecutive absences alert, and CSV export.
    """
    student_id = request.query_params.get('student_id')
    student = _resolve_student_for_user(request, student_id)

    # Date range calculation
    range_type = request.query_params.get('range', 'academic_year')
    today = timezone.localdate()
    start_date = None
    end_date = today

    if range_type == 'last_30_days':
        start_date = today - timedelta(days=30)
    elif range_type == 'term':
        # approximate 90-day term or term config
        start_date = today - timedelta(days=90)
    elif range_type == 'custom':
        s_raw = request.query_params.get('start_date')
        e_raw = request.query_params.get('end_date')
        if s_raw:
            try:
                start_date = timezone.datetime.fromisoformat(s_raw).date()
            except ValueError:
                pass
        if e_raw:
            try:
                end_date = timezone.datetime.fromisoformat(e_raw).date()
            except ValueError:
                pass
    else:  # academic_year default
        ay = AcademicYear.objects.filter(school=student.school, active=True).first()
        if ay:
            start_date = ay.start_date
            end_date = min(ay.end_date, today)
        else:
            start_date = today - timedelta(days=180)

    qs = Attendance.objects.filter(student=student)
    if start_date:
        qs = qs.filter(date__gte=start_date)
    if end_date:
        qs = qs.filter(date__lte=end_date)
    qs = qs.order_by('date')

    # CSV Export format
    if request.query_params.get('format') == 'csv':
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="attendance_{student.admission_number}.csv"'
        writer = csv.writer(response)
        writer.writerow(['Date', 'Day', 'Status', 'Remarks'])
        for a in qs:
            writer.writerow([a.date.isoformat(), a.date.strftime('%A'), a.status.title(), a.remarks or ''])
        return response

    records = list(qs)
    total_records = len(records)
    present_cnt = sum(1 for r in records if r.status == 'present')
    late_cnt = sum(1 for r in records if r.status == 'late')
    absent_cnt = sum(1 for r in records if r.status == 'absent')
    leave_cnt = sum(1 for r in records if r.status in ('leave', 'excused'))

    held_days = len(set(r.date for r in records))
    attended = present_cnt + late_cnt
    denominator = max(held_days - leave_cnt, 0)
    if denominator > 0:
        att_rate = round((attended / denominator) * 100, 1)
    else:
        att_rate = 100.0 if held_days == 0 else 0.0

    if att_rate >= 90.0:
        att_status = {'level': 'on_track', 'label': 'On Track', 'color': '#10b981', 'message': 'Regular attendance helps keep your studies on track.'}
    elif att_rate >= 80.0:
        att_status = {'level': 'needs_attention', 'label': 'Needs Attention', 'color': '#f59e0b', 'message': 'A few more attended days will bring you back on track.'}
    else:
        att_status = {'level': 'needs_support', 'label': 'Needs Support', 'color': '#ef4444', 'message': 'Additional attendance support is recommended. Please connect with your class teacher.'}

    # Calendar heatmap days
    calendar_days = [{'date': r.date.isoformat(), 'status': r.status} for r in records]

    # Monthly Trend
    monthly_map = {}
    for r in records:
        m_key = r.date.strftime('%Y-%m')
        m_label = r.date.strftime('%b %Y')
        if m_key not in monthly_map:
            monthly_map[m_key] = {'month': m_label, 'month_code': m_key, 'present': 0, 'late': 0, 'absent': 0, 'leave': 0, 'held': 0}
        monthly_map[m_key]['held'] += 1
        if r.status == 'present':
            monthly_map[m_key]['present'] += 1
        elif r.status == 'late':
            monthly_map[m_key]['late'] += 1
        elif r.status == 'absent':
            monthly_map[m_key]['absent'] += 1
        elif r.status in ('leave', 'excused'):
            monthly_map[m_key]['leave'] += 1

    monthly_trend = []
    for m_key in sorted(monthly_map.keys()):
        item = monthly_map[m_key]
        m_denom = max(item['held'] - item['leave'], 0)
        m_att = item['present'] + item['late']
        item['rate'] = round((m_att / m_denom * 100), 1) if m_denom > 0 else 100.0
        monthly_trend.append(item)

    # Consecutive Absences Check
    consecutive_absences = 0
    current_streak = 0
    for r in records:
        if r.status == 'absent':
            current_streak += 1
            if current_streak > consecutive_absences:
                consecutive_absences = current_streak
        else:
            current_streak = 0

    consecutive_alert = None
    if consecutive_absences >= 3:
        consecutive_alert = f"{consecutive_absences} consecutive absences recorded. Please submit leave documentation to your class teacher if applicable."

    return Response({
        'summary': {
            'rate': att_rate,
            'attended_days': attended,
            'held_days': held_days,
            'present_count': present_cnt,
            'late_count': late_cnt,
            'absent_count': absent_cnt,
            'leave_count': leave_cnt,
            'denominator': denominator,
            'formula': f"{attended} of {denominator} days attended ({att_rate}%)",
            'policy_note': "Approved leave days are excluded from the attendance denominator per school policy.",
            'status': att_status,
            'consecutive_absences': consecutive_absences,
            'consecutive_alert': consecutive_alert,
        },
        'calendar_days': calendar_days,
        'monthly_trend': monthly_trend,
        'start_date': start_date.isoformat() if start_date else None,
        'end_date': end_date.isoformat() if end_date else None,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_results(request):
    """
    Part 5: My Results & Progress view for student/parent.
    AQI Level 5 profile:
    - Compares own % (gray), class average, boys average (blue), girls average (pink).
    - Privacy masking: group averages hidden if group < aqi_min_group_size.
    - Grade-level/campus comparison hidden if school.students_can_see_grade_level_average is False.
    - Subject risk badges & supportive guidance.
    """
    student_id = request.query_params.get('student_id')
    student = _resolve_student_for_user(request, student_id)

    academic_year_id = request.query_params.get('academic_year')
    ay_id = int(academic_year_id) if academic_year_id and str(academic_year_id).isdigit() else None

    aqi_sc = aqi_scope(request.user)
    profile = get_student_aqi_profile(aqi_sc, student.id, academic_year_id=ay_id)

    # Respect school.students_can_see_grade_level_average
    can_see_gl = getattr(student.school, 'students_can_see_grade_level_average', False) if student.school else False
    if not can_see_gl:
        profile['grade_level_average'] = None
        profile['campus_average'] = None
        profile['can_see_grade_level_average'] = False
    else:
        profile['can_see_grade_level_average'] = True

    # Subject risk levels and guidance
    subjects = profile.get('subjects', [])
    for s in subjects:
        pct = s.get('final_percentage')
        if pct is not None:
            if pct >= 75.0:
                s['risk_level'] = 'secure'
                s['risk_label'] = 'Secure'
                s['risk_color'] = '#10b981'
                s['guidance'] = 'Strong performance across assessments. Keep up the consistent effort!'
            elif pct >= 60.0:
                s['risk_level'] = 'progressing'
                s['risk_label'] = 'Progressing'
                s['risk_color'] = '#f59e0b'
                s['guidance'] = 'Consistent progress. Focus revision on weaker topic areas to advance.'
            else:
                s['risk_level'] = 'needs_support'
                s['risk_label'] = 'Needs Support'
                s['risk_color'] = '#ef4444'
                s['guidance'] = 'Focus area: review core concepts and practice sessions with your teacher.'
        else:
            s['risk_level'] = 'no_marks'
            s['risk_label'] = 'Pending'
            s['risk_color'] = '#94a3b8'
            s['guidance'] = 'No assessment marks published yet.'

    quiz_perf = get_student_quiz_performance(student=student, user=student.user)
    profile['quiz_summary'] = quiz_perf['summary']
    profile['quiz_performance'] = quiz_perf['attempts']

    return Response(profile)


def _independent_student_profile_response(user):
    """Builds the 360-degree profile payload for an independent student account."""
    from core.models import (
        IndependentEnrollment, IndependentAttendance, IndependentGrade,
        IndependentParentMeetingSlot,
    )

    enrollments = list(
        IndependentEnrollment.objects.filter(student_user=user, status='active')
        .select_related('classroom', 'classroom__teacher')
        .order_by('-enrolled_at')
    )
    if not enrollments:
        enrollments = list(
            IndependentEnrollment.objects.filter(student_user=user)
            .select_related('classroom', 'classroom__teacher')
            .order_by('-enrolled_at')
        )

    primary = enrollments[0] if enrollments else None
    teacher = primary.classroom.teacher if primary and primary.classroom else None
    teacher_name = (teacher.get_full_name() or teacher.username) if teacher else 'Independent Tutor'
    class_names = [e.classroom.name for e in enrollments if e.classroom]
    class_display = ', '.join(dict.fromkeys(class_names)) if class_names else 'Independent Classroom'
    ay_name = primary.classroom.academic_year if (primary and primary.classroom and primary.classroom.academic_year) else 'Current Academic Year'

    att_records = IndependentAttendance.objects.filter(student_user=user)
    held_days = att_records.count()
    present_cnt = att_records.filter(status='present').count()
    late_cnt = att_records.filter(status='late').count()
    absent_cnt = att_records.filter(status='absent').count()
    leave_cnt = att_records.filter(status__in=['leave', 'excused']).count()
    denominator = max(held_days - leave_cnt, 0)
    attended = present_cnt + late_cnt
    att_rate = round((attended / denominator * 100), 1) if denominator > 0 else 0.0

    grades = list(
        IndependentGrade.objects.filter(student_user=user, assessment__published=True)
        .select_related('assessment', 'assessment__classroom')
        .order_by('-assessment__date')[:12]
    )
    recent_grades = []
    pcts = []
    for g in grades:
        max_m = g.assessment.max_marks or 100
        pct = round((float(g.score) / float(max_m) * 100), 1) if (max_m and g.score is not None) else None
        if pct is not None:
            pcts.append(pct)
        recent_grades.append({
            'assessment_title': g.assessment.title,
            'subject_name': g.assessment.subject or (g.assessment.classroom.subject if g.assessment.classroom else 'General'),
            'marks': float(g.score) if g.score is not None else None,
            'max_marks': float(max_m),
            'percentage': pct,
            'date': g.assessment.date.isoformat() if g.assessment.date else None,
        })

    overall_pct = round(sum(pcts) / len(pcts), 1) if pcts else None
    quiz_perf = get_student_quiz_performance(student=None, user=user)
    full_name = user.get_full_name() or (primary.student_name if primary else user.username)

    today = timezone.localdate()
    classroom_ids = [e.classroom_id for e in enrollments if e.classroom_id]
    teacher_ids = list({e.classroom.teacher_id for e in enrollments if e.classroom and e.classroom.teacher_id})

    def _serialize_ptm(pm):
        return {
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
        }

    parent_meetings = [
        _serialize_ptm(pm)
        for pm in IndependentParentMeetingSlot.objects.filter(
            student_user=user
        ).exclude(status='cancelled').select_related('teacher', 'classroom').order_by('-date', '-start_time')[:20]
    ]
    available_meeting_slots = [
        _serialize_ptm(pm)
        for pm in IndependentParentMeetingSlot.objects.filter(
            teacher_id__in=teacher_ids,
            status='available',
            date__gte=today,
        ).filter(Q(classroom_id__in=classroom_ids) | Q(classroom__isnull=True)).select_related('teacher', 'classroom').order_by('date', 'start_time')[:15]
    ] if teacher_ids else []

    return Response({
        'id': user.id,
        'is_independent': True,
        'full_name': full_name,
        'first_name': user.first_name or (full_name.split(' ')[0] if full_name else ''),
        'last_name': user.last_name or '',
        'admission_number': primary.admission_number if primary else f"IND-{user.id}",
        'father_name': primary.guardian_name if primary else '',
        'mother_name': '',
        'guardian_phone': primary.guardian_phone if primary else '',
        'email': user.email or '',
        'gender': getattr(user, 'gender', '') or '',
        'avatar_image': getattr(user, 'avatar_image', '') or '',
        'date_of_birth': None,
        'enrolled_on': primary.enrolled_at.date().isoformat() if primary and primary.enrolled_at else None,
        'school_id': None,
        'school_name': f"{teacher_name}'s Independent Academy" if teacher else 'Independent Classroom',
        'school_code': primary.classroom.code if primary and primary.classroom else 'IND',
        'city': '',
        'class_id': primary.classroom_id if primary else None,
        'class_name': class_display,
        'section': primary.classroom.grade if primary and primary.classroom else '',
        'class_teacher_name': teacher_name,
        'academic_year': ay_name,
        'active': user.is_active,
        'guardians': [],
        'username': user.username,
        'has_account': True,
        'must_change_password': getattr(user, 'must_change_password', False),
        'attendance_summary': {
            'rate': att_rate,
            'attended_days': attended,
            'held_days': held_days,
            'present_count': present_cnt,
            'late_count': late_cnt,
            'absent_count': absent_cnt,
            'leave_count': leave_cnt,
            'formula': f"{attended} of {denominator} days attended ({att_rate}%)"
        },
        'academic_summary': {
            'overall_percentage': overall_pct,
            'class_average': None,
            'difference': None,
            'difference_text': None,
            'status': 'published' if overall_pct is not None else 'pending',
            'subjects': [],
            'boys_class_average': None,
            'girls_class_average': None,
        },
        'recent_grades': recent_grades,
        'quiz_summary': quiz_perf['summary'],
        'quiz_performance': quiz_perf['attempts'],
        'performance_trajectory': [],
        'grade_history': [],
        'transfer_record': None,
        'parent_meetings': parent_meetings,
        'available_meeting_slots': available_meeting_slots,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_profile(request):
    """
    Unified 360-degree Student Profile for admin, principals, teachers, and students/parents:
    Includes identity, parental details, academic results & AQI performance,
    recent assessment grades, and full attendance overview.
    """
    student_id = request.query_params.get('student_id')
    if request.user.role == 'student' and not Student.objects.filter(user=request.user).exists():
        from core.models import IndependentEnrollment
        if getattr(request.user, 'is_independent', False) or IndependentEnrollment.objects.filter(student_user=request.user).exists():
            return _independent_student_profile_response(request.user)
    student = _resolve_student_for_user(request, student_id)

    active_enr = student.enrollments.filter(end_date__isnull=True).select_related('school_class__academic_year', 'school_class__school').first()
    school_class = active_enr.school_class if active_enr else None
    class_display = school_class.display_name if school_class and hasattr(school_class, 'display_name') else (
        f"{school_class.name} - {school_class.section}" if school_class and school_class.section else (school_class.name if school_class else 'Unassigned')
    )

    # Class Teacher
    teacher_name = "Not assigned yet"
    if school_class:
        cta = ClassTeacherAssignment.objects.filter(school_class=school_class).filter(
            Q(end_date__isnull=True) | Q(end_date__gte=timezone.localdate())
        ).select_related('teacher').first()
        if cta and cta.teacher:
            staff_rec = getattr(cta.teacher, 'staff_record', None)
            if staff_rec and (staff_rec.first_name or staff_rec.last_name):
                teacher_name = f"{staff_rec.first_name} {staff_rec.last_name}".strip()
            else:
                teacher_name = cta.teacher.get_full_name() or cta.teacher.username

    # Academic Year
    ay_name = "Current Academic Year"
    if school_class and school_class.academic_year:
        ay_name = school_class.academic_year.name
    else:
        ay = AcademicYear.objects.filter(school=student.school, active=True).first()
        if ay:
            ay_name = ay.name

    # Attendance Summary
    att_records = Attendance.objects.filter(student=student)
    held_days = att_records.count()
    present_cnt = att_records.filter(status='present').count()
    late_cnt = att_records.filter(status='late').count()
    absent_cnt = att_records.filter(status='absent').count()
    leave_cnt = att_records.filter(status__in=['leave', 'excused']).count()
    denominator = max(held_days - leave_cnt, 0)
    attended = present_cnt + late_cnt
    att_rate = round((attended / denominator * 100), 1) if denominator > 0 else 0.0

    # Academic Performance & AQI Profile
    academic_summary = {
        'overall_percentage': None,
        'class_average': None,
        'difference': None,
        'difference_text': None,
        'status': 'pending',
        'subjects': [],
        'boys_class_average': None,
        'girls_class_average': None,
    }
    try:
        aqi_sc = aqi_scope(request.user)
        aqi_prof = get_student_aqi_profile(aqi_sc, student.id)
        if aqi_prof:
            subjects = aqi_prof.get('subjects', [])
            for s in subjects:
                pct = s.get('final_percentage')
                if pct is not None:
                    if pct >= 75.0:
                        s['risk_level'] = 'secure'
                        s['risk_label'] = 'Secure'
                        s['risk_color'] = '#10b981'
                        s['guidance'] = 'Strong performance across assessments. Keep up the consistent effort!'
                    elif pct >= 60.0:
                        s['risk_level'] = 'progressing'
                        s['risk_label'] = 'Progressing'
                        s['risk_color'] = '#f59e0b'
                        s['guidance'] = 'Consistent progress. Focus revision on weaker topic areas to advance.'
                    else:
                        s['risk_level'] = 'needs_support'
                        s['risk_label'] = 'Needs Support'
                        s['risk_color'] = '#ef4444'
                        s['guidance'] = 'Focus area: review core concepts and practice sessions with your teacher.'
                else:
                    s['risk_level'] = 'no_marks'
                    s['risk_label'] = 'Pending'
                    s['risk_color'] = '#94a3b8'
                    s['guidance'] = 'No assessment marks published yet.'

            academic_summary = {
                'overall_percentage': aqi_prof.get('overall_percentage'),
                'class_average': aqi_prof.get('class_average'),
                'difference': aqi_prof.get('difference'),
                'difference_text': aqi_prof.get('difference_text'),
                'status': aqi_prof.get('status', 'pending'),
                'subjects': subjects,
                'boys_class_average': aqi_prof.get('boys_class_average'),
                'girls_class_average': aqi_prof.get('girls_class_average'),
            }
    except Exception:
        pass

    # Recent assessment grades
    recent_grades = []
    grades = Grade.objects.filter(student=student).select_related('assessment__subject').order_by('-assessment__date')[:8]
    for g in grades:
        max_m = g.assessment.max_marks or 100
        pct = round((float(g.marks) / float(max_m) * 100), 1) if (max_m and g.marks is not None) else None
        recent_grades.append({
            'assessment_title': g.assessment.title,
            'subject_name': g.assessment.subject.name if g.assessment.subject else 'General',
            'marks': float(g.marks) if g.marks is not None else None,
            'max_marks': float(max_m),
            'percentage': pct,
            'date': g.assessment.date.isoformat() if g.assessment.date else None
        })

    guardians = []
    for g in student.guardians.all():
        guardians.append({
            'id': g.id,
            'name': g.get_full_name() or g.username,
            'email': g.email,
        })

    # Longitudinal Performance Trajectory & Records
    perf_trajectory = []
    grade_history = []
    transfer_record = None
    if getattr(student, 'previous_school', None):
        transfer_record = {
            'current_enrollment': {
                'school_name': student.school.name,
                'details': f"Joined {student.enrolled_on.strftime('%B %Y') if student.enrolled_on else 'Current'} • Active Session",
            },
            'previous_institution': {
                'school_name': student.previous_school,
                'details': 'Prior academic institution'
            }
        }

    quiz_perf = get_student_quiz_performance(student=student, user=student.user)

    return Response({
        'id': student.id,
        'full_name': student.full_name,
        'first_name': student.first_name,
        'last_name': student.last_name,
        'admission_number': student.admission_number,
        'father_name': student.father_name,
        'mother_name': student.mother_name,
        'guardian_phone': student.guardian_phone,
        'gender': student.gender,
        'date_of_birth': student.date_of_birth.isoformat() if student.date_of_birth else None,
        'enrolled_on': student.enrolled_on.isoformat() if student.enrolled_on else None,
        'school_id': student.school_id,
        'school_name': student.school.name,
        'school_code': student.school.code,
        'class_id': school_class.id if school_class else None,
        'class_name': class_display,
        'section': school_class.section if school_class else '',
        'class_teacher_name': teacher_name,
        'academic_year': ay_name,
        'active': student.active,
        'guardians': guardians,
        'username': student.user.username if student.user else None,
        'has_account': bool(student.user),
        'must_change_password': getattr(student.user, 'must_change_password', False) if student.user else False,
        'attendance_summary': {
            'rate': att_rate,
            'attended_days': attended,
            'held_days': held_days,
            'present_count': present_cnt,
            'late_count': late_cnt,
            'absent_count': absent_cnt,
            'leave_count': leave_cnt,
            'formula': f"{attended} of {denominator} days attended ({att_rate}%)"
        },
        'academic_summary': academic_summary,
        'recent_grades': recent_grades,
        'quiz_summary': quiz_perf['summary'],
        'quiz_performance': quiz_perf['attempts'],
        'performance_trajectory': perf_trajectory,
        'grade_history': grade_history,
        'transfer_record': transfer_record,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def inform_parent_risk(request, pk):
    """
    Part 6: Staff notification to parents for students requiring support.
    Allowed for:
    - Assigned Class Teacher of student's class
    - Campus Principal / School Admin
    - Organisation Admin / Superuser
    Rate limit: at most 1 notification per student per category per 7 days.
    """
    user = request.user
    if user.role in ('student', 'parent'):
        raise PermissionDenied("Students and parents cannot send risk notifications.")

    try:
        student = Student.objects.select_related('school', 'school__organisation').get(pk=pk)
    except Student.DoesNotExist:
        raise Http404("Student not found.")

    active_enr = student.enrollments.filter(end_date__isnull=True).select_related('school_class').first()
    school_class = active_enr.school_class if active_enr else None

    # Permission check
    if user.is_superuser:
        pass
    elif user.role == 'organisation_admin':
        if user.organisation_id != student.school.organisation_id:
            raise Http404("Student not found.")
    elif user.role in ('principal', 'school_admin'):
        if user.school_id != student.school_id:
            raise Http404("Student not found.")
    elif user.role == 'teacher':
        if not school_class:
            raise PermissionDenied("You are not the class teacher of this student.")
        scope = get_teacher_scope(user, request)
        if not scope.is_class_teacher(school_class.id):
            raise PermissionDenied("Only the designated class teacher may notify parents of this student.")
    else:
        raise PermissionDenied("Access denied.")

    category = request.data.get('category', 'general')  # attendance | academic | general
    reason = request.data.get('reason', 'Academic or attendance progress update')
    custom_msg = request.data.get('message', '').strip()

    # Rate limit: 1 notification per student per category per week
    cache_key = f"inform_parent_rate_{student.id}_{category}"
    if cache.get(cache_key):
        return Response(
            {'detail': f"A parent notification for {category} has already been sent for this student in the last 7 days."},
            status=status.HTTP_429_TOO_MANY_REQUESTS
        )

    guardians = student.guardians.filter(is_active=True)
    if not guardians.exists():
        return Response({
            'ok': False,
            'has_linked_guardian': False,
            'guardian_phone': student.guardian_phone or 'No phone number on record',
            'detail': f"No guardian portal account linked. Guardian phone: {student.guardian_phone or 'N/A'}. Please contact by phone."
        })

    title = f"Academic / Attendance Update: {student.full_name}"
    body = custom_msg or (
        f"Dear Parent/Guardian, this is an update regarding {student.full_name}. "
        f"Reason: {reason}. We encourage reviewing study progress together and connecting with the class teacher if support is needed."
    )

    with transaction.atomic():
        for g in guardians:
            Notification.objects.create(
                user=g,
                title=title,
                body=body
            )

        # Set 7-day rate limit
        cache.set(cache_key, True, timeout=7 * 86400)

        record_event(
            actor=user,
            action='inform_parent_risk',
            obj=student
        )

    return Response({
        'ok': True,
        'has_linked_guardian': True,
        'detail': f"Support notification successfully sent to {guardians.count()} linked guardian(s)."
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def student_credentials_view(request, pk):
    """
    Returns or updates credentials (email, username, password) for a student.
    Accessible to authorized staff (superuser, organisation_admin, school_admin, principal, teacher).
    """
    user = request.user
    if user.role in ('student', 'parent'):
        raise PermissionDenied("Students and parents cannot view credentials management.")

    try:
        student = Student.objects.select_related('school', 'school__organisation', 'user').get(pk=pk)
    except Student.DoesNotExist:
        raise Http404("Student not found.")

    # Scope validation
    active_enr = student.enrollments.filter(end_date__isnull=True).select_related('school_class').first()
    school_class = active_enr.school_class if active_enr else None

    if user.is_superuser or getattr(user, 'is_platform_admin', False) or user.role in ('platform_admin', 'owner'):
        pass
    elif user.role == 'organisation_admin':
        if user.organisation_id != student.school.organisation_id:
            raise Http404("Student not found.")
    elif user.role in ('principal', 'school_admin'):
        if user.school_id != student.school_id:
            raise Http404("Student not found.")
    elif user.role == 'teacher':
        if student.school_id != user.school_id:
            raise Http404("Student not found.")
        scope = get_teacher_scope(user, request)
        if school_class and not (scope.is_class_teacher(school_class.id) or scope.teaches_class(school_class.id)):
            raise PermissionDenied("You do not have permission to view credentials for students outside your classes.")
    else:
        raise PermissionDenied("Unauthorized to view student credentials.")

    # Ensure student has a linked User account
    with transaction.atomic():
        if not student.user:
            username = generate_student_username(student.school, student.admission_number)
            temp_password = generate_temporary_password(12)
            student_user = User(
                username=username,
                first_name=student.first_name,
                last_name=student.last_name,
                role='student',
                school=student.school,
                organisation=student.school.organisation,
                must_change_password=False,
                is_active=True
            )
            student_user.set_password(temp_password)
            student_user.save()
            student.user = student_user
            student.save(update_fields=['user'])
        elif not student.user.raw_password:
            temp_password = generate_temporary_password(12)
            student.user.set_password(temp_password)
            student.user.save(update_fields=['password', 'raw_password'])

        if request.method == 'POST':
            action = request.data.get('action')
            new_pwd = (request.data.get('password') or '').strip()
            if not new_pwd or action == 'regenerate':
                new_pwd = generate_temporary_password(12)
            student.user.set_password(new_pwd)
            student.user.must_change_password = False
            student.user.save(update_fields=['password', 'raw_password', 'must_change_password'])
            record_event(actor=user, action='student_credentials_update', obj=student)

    resolved_email = student.user.email
    if not resolved_email:
        school_code = (student.school.code if student.school and student.school.code else 'school').lower().replace(' ', '')
        resolved_email = f"{student.user.username}@{school_code}.edu"

    return Response({
        'ok': True,
        'student_id': student.id,
        'user_id': student.user.id,
        'admission_number': student.admission_number,
        'full_name': student.full_name,
        'email': resolved_email,
        'username': student.user.username,
        'password': student.user.raw_password,
        'role': 'student',
        'school_name': student.school.name if student.school else '',
        'school_code': student.school.code if student.school else '',
        'class_name': school_class.display_name if school_class else 'Unassigned',
        'guardian_phone': student.guardian_phone or '',
        'avatar_image': getattr(student.user, 'avatar_image', '') or '',
        'gender': student.gender,
        'login_url': '/app'
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def user_credentials_view(request, pk):
    """
    Returns or updates credentials (email, username, password) for any user (staff, teacher, principal, student).
    Accessible to authorized staff within hierarchy boundaries.
    """
    user = request.user
    if user.role in ('student', 'parent'):
        raise PermissionDenied("Students and parents cannot view user credentials.")

    try:
        target_user = User.objects.select_related('school', 'organisation').get(pk=pk)
    except User.DoesNotExist:
        raise Http404("User not found.")

    # Hierarchy validation
    if user.is_superuser or user.role in ('platform_admin', 'owner'):
        pass
    elif user.role == 'organisation_admin':
        if target_user.organisation_id != user.organisation_id:
            raise Http404("User not found.")
        if target_user.role in ('platform_admin', 'owner') or (target_user.is_superuser and not user.is_superuser):
            raise PermissionDenied("Cannot view credentials for platform administrators.")
    elif user.role in ('principal', 'school_admin'):
        if target_user.school_id != user.school_id:
            raise Http404("User not found.")
        if target_user.role in ('platform_admin', 'owner', 'organisation_admin'):
            raise PermissionDenied("Cannot view credentials for higher-tier administrators.")
    else:
        raise PermissionDenied("Unauthorized to view user credentials.")

    with transaction.atomic():
        if not target_user.raw_password:
            temp_pwd = generate_temporary_password(12)
            target_user.set_password(temp_pwd)
            target_user.save(update_fields=['password', 'raw_password'])

        if request.method == 'POST':
            action = request.data.get('action')
            new_pwd = (request.data.get('password') or '').strip()
            if not new_pwd or action == 'regenerate':
                new_pwd = generate_temporary_password(12)
            target_user.set_password(new_pwd)
            target_user.must_change_password = False
            target_user.save(update_fields=['password', 'raw_password', 'must_change_password'])
            record_event(actor=user, action='user_credentials_update', obj=target_user)

    resolved_email = target_user.email or f"{target_user.username}@optimus.local"
    full_name = target_user.get_full_name() or target_user.username

    class_name = None
    if target_user.role == 'student' and hasattr(target_user, 'student_record'):
        st = target_user.student_record
        active_enr = st.enrollments.filter(end_date__isnull=True).select_related('school_class').first()
        if active_enr and active_enr.school_class:
            class_name = active_enr.school_class.display_name

    return Response({
        'ok': True,
        'user_id': target_user.id,
        'full_name': full_name,
        'email': resolved_email,
        'username': target_user.username,
        'password': target_user.raw_password,
        'role': target_user.role,
        'avatar_image': getattr(target_user, 'avatar_image', '') or '',
        'school_name': target_user.school.name if target_user.school else (target_user.organisation.name if target_user.organisation else 'System'),
        'class_name': class_name,
        'login_url': '/app'
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def lookup_user_credentials(request):
    """
    Search and retrieve credentials for users by query (username, email, name, admission number).
    """
    user = request.user
    if user.role in ('student', 'parent'):
        raise PermissionDenied("Access denied.")

    q = (request.query_params.get('q') or '').strip()
    if not q:
        return Response({'results': []})

    qs = User.objects.select_related('school', 'organisation')
    if user.is_superuser or user.role in ('platform_admin', 'owner'):
        pass
    elif user.role == 'organisation_admin':
        qs = qs.filter(organisation_id=user.organisation_id).exclude(role__in=['platform_admin', 'owner'])
    elif user.role in ('principal', 'school_admin'):
        qs = qs.filter(school_id=user.school_id).exclude(role__in=['platform_admin', 'owner', 'organisation_admin'])
    elif user.role == 'teacher':
        qs = qs.filter(school_id=user.school_id, role='student')
    else:
        return Response({'results': []})

    matches = qs.filter(
        Q(username__icontains=q) |
        Q(email__icontains=q) |
        Q(first_name__icontains=q) |
        Q(last_name__icontains=q) |
        Q(student_record__admission_number__icontains=q)
    ).distinct()[:15]

    results = []
    for u in matches:
        if not u.raw_password:
            temp = generate_temporary_password(12)
            u.set_password(temp)
            u.save(update_fields=['password', 'raw_password'])
        results.append({
            'user_id': u.id,
            'full_name': u.get_full_name() or u.username,
            'email': u.email or f"{u.username}@optimus.local",
            'username': u.username,
            'password': u.raw_password,
            'role': u.role,
            'school_name': u.school.name if u.school else '',
            'login_url': '/app'
        })

    return Response({'results': results})

