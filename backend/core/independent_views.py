import io
import re
import urllib.parse
from decimal import Decimal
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
    User, Student, IndependentTeacherProfile, IndependentClassroom,
    IndependentEnrollment, IndependentAttendance, IndependentAssessment,
    IndependentGrade, IndependentHomework, IndependentHomeworkSubmission,
    IndependentBehaviourRecord, IndependentDiscussionPost,
    IndependentStudyBuddyPair, IndependentFeeInvoice,
    IndependentRemedialWorksheet, IndependentTutorBooking
)
from core.services.student_credentials import (
    generate_temporary_password, generate_student_username
)
from core.views import user_payload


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
        'instructions': 'Sign in to Optimus Orien with your official username and password to access your classroom, learning materials, and homework.',
        'warning': 'Keep this credentials slip safe and private. This is your official account password.',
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
        f"Login Link: https://optimus-orien.vercel.app/login",
        f"━━━━━━━━━━━━━━━━━━━━━━",
        f"Please save these credentials safely. Your child can use them to submit homework, view assessments, and join classroom discussions."
    ]
    encoded_text = urllib.parse.quote("\n".join(msg_lines))
    receipt['whatsapp_url'] = f"https://wa.me/{clean_phone}?text={encoded_text}" if clean_phone else f"https://api.whatsapp.com/send?text={encoded_text}"

    return receipt


# ============================================================================
# 1. AUTHENTICATION & TEACHER REGISTRATION
# ============================================================================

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
            is_publicly_discoverable=False
        )

    login(request, user)
    payload = user_payload(user)
    payload['is_independent'] = True
    payload['headline'] = profile.headline
    return Response(payload, status=status.HTTP_201_CREATED)


# ============================================================================
# 2. TEACHER WORKSPACE & CLASSROOM MANAGEMENT
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_classrooms_list_create(request):
    """
    GET: List all independent classrooms belonging to current teacher.
    POST: Create a new independent classroom.
    """
    user = request.user
    if user.role != 'teacher' and not user.is_superuser:
        raise PermissionDenied("Only teachers can manage independent classrooms.")

    if request.method == 'GET':
        classrooms = IndependentClassroom.objects.filter(
            teacher=user,
            archived=False
        ).annotate(
            student_count=Count('enrollments', filter=Q(enrollments__status='active')),
            assessment_count=Count('assessments', distinct=True),
            homework_count=Count('homeworks', distinct=True)
        ).order_by('-created_at')

        res = []
        for c in classrooms:
            res.append({
                'id': c.id,
                'name': c.name,
                'code': c.code,
                'grade': c.grade,
                'subject': c.subject,
                'curriculum': c.curriculum,
                'academic_year': c.academic_year,
                'schedule': c.schedule,
                'capacity': c.capacity,
                'color': c.color,
                'student_count': c.student_count,
                'assessment_count': c.assessment_count,
                'homework_count': c.homework_count,
                'created_at': c.created_at.isoformat(),
            })
        return Response(res)

    # POST
    data = request.data
    name = str(data.get('name', '')).strip()
    subject = str(data.get('subject', '')).strip()
    if not name or not subject:
        raise APIValidationError({'name': 'Classroom name and subject are required.'})

    code = _generate_classroom_code(subject)
    classroom = IndependentClassroom.objects.create(
        teacher=user,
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
        'student_count': 0,
        'created_at': classroom.created_at.isoformat(),
    }, status=status.HTTP_201_CREATED)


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

    # POST: Enrol Student
    data = request.data
    student_name = str(data.get('student_name', '')).strip()
    if not student_name:
        raise APIValidationError({'student_name': 'Student name is required.'})

    guardian_name = str(data.get('guardian_name', '')).strip()
    guardian_phone = str(data.get('guardian_phone', '')).strip()
    guardian_email = str(data.get('guardian_email', '')).strip().lower()
    monthly_fee = Decimal(str(data.get('monthly_fee', '0.00')).strip() or '0.00')
    existing_username = str(data.get('existing_username', '')).strip()

    with transaction.atomic():
        student_user = None
        temporary_password = None

        # Check capacity
        current_count = classroom.enrollments.filter(status='active').count()
        if current_count >= classroom.capacity:
            raise APIValidationError({'capacity': f"Classroom capacity limit of {classroom.capacity} reached."})

        # Scenario A: Linking an existing Optimus Orien user/student
        if existing_username:
            student_user = User.objects.filter(username__iexact=existing_username).first()
            if not student_user:
                raise APIValidationError({'existing_username': f"No student user found with username '{existing_username}'."})
            temporary_password = student_user.raw_password or "(Existing account password preserved)"
        else:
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
        existing_enr = classroom.enrollments.filter(student_user=student_user).first()
        if existing_enr:
            if existing_enr.status == 'active':
                raise APIValidationError({'student': 'Student is already actively enrolled in this classroom.'})
            existing_enr.status = 'active'
            existing_enr.save()
            enrollment = existing_enr
        else:
            # Check or create parent guardian account if info provided
            guardian_user = None
            if guardian_phone or guardian_email:
                guardian_user = User.objects.filter(
                    Q(email__iexact=guardian_email) | Q(username__iexact=f"parent_{guardian_phone}")
                ).first()
                if not guardian_user and guardian_name:
                    p_names = guardian_name.split(' ', 1)
                    p_first = p_names[0]
                    p_last = p_names[1] if len(p_names) > 1 else 'Parent'
                    p_uname = f"parent_{guardian_phone}" if guardian_phone else f"prnt_{get_random_string(6).lower()}"
                    p_pwd = generate_temporary_password(12)
                    guardian_user = User(
                        username=p_uname,
                        email=guardian_email,
                        first_name=p_first,
                        last_name=p_last,
                        role='parent',
                        is_independent=True,
                        is_active=True
                    )
                    guardian_user.set_password(p_pwd)
                    guardian_user.save()

            adm_no = f"IND-{classroom.code}-{student_user.id}"
            enrollment = IndependentEnrollment.objects.create(
                classroom=classroom,
                student_user=student_user,
                student_name=student_name,
                admission_number=adm_no,
                guardian_name=guardian_name,
                guardian_phone=guardian_phone,
                guardian_email=guardian_email,
                guardian_user=guardian_user,
                monthly_fee=monthly_fee,
                status='active'
            )

        # Generate credentials receipt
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
        'enrollment_id': enrollment.id,
        'student_user_id': student_user.id,
        'student_name': student_name,
        'username': student_user.username,
        'admission_number': enrollment.admission_number,
        'receipt': receipt
    }, status=status.HTTP_201_CREATED)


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
            Paragraph("https://optimus-orien.vercel.app/login", value_style),
            Paragraph("Keep credentials private. Change upon request.", value_style)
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
        assessments = classroom.assessments.all().order_by('-date')
        res = []
        for a in assessments:
            recorded_count = a.grades.filter(score__isnull=False).count()
            avg_score = a.grades.filter(score__isnull=False).aggregate(Avg('score'))['score__avg']
            res.append({
                'id': a.id,
                'title': a.title,
                'assessment_type': a.assessment_type,
                'date': a.date.isoformat(),
                'max_marks': str(a.max_marks),
                'weight': str(a.weight),
                'topic': a.topic,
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

    assessment = IndependentAssessment.objects.create(
        classroom=classroom,
        title=title,
        assessment_type=str(data.get('assessment_type', 'Quiz')).strip() or 'Quiz',
        date=a_date,
        max_marks=Decimal(str(data.get('max_marks', '100.00'))),
        weight=Decimal(str(data.get('weight', '1.00'))),
        topic=str(data.get('topic', '')).strip(),
        published=bool(data.get('published', False))
    )

    return Response({
        'id': assessment.id,
        'title': assessment.title,
        'assessment_type': assessment.assessment_type,
        'date': assessment.date.isoformat(),
        'max_marks': str(assessment.max_marks),
        'weight': str(assessment.weight),
        'published': assessment.published
    }, status=status.HTTP_201_CREATED)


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
    Computes class-level analytics, median, grade distribution, longitudinal trends,
    and early-warning indicators (consecutive declines, missing assignments, attendance drops).
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Access denied.")

    enrollments = classroom.enrollments.filter(status='active').select_related('student_user')
    assessments = classroom.assessments.filter(published=True).order_by('date')

    # Class-wide scores
    all_grades = IndependentGrade.objects.filter(
        assessment__classroom=classroom,
        assessment__published=True,
        score__isnull=False
    ).select_related('assessment', 'student_user')

    scores_list = [float(g.score / g.assessment.max_marks * 100) for g in all_grades if g.assessment.max_marks > 0]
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

    # Student Performance Breakdown & Early Warnings
    student_stats = []
    early_warnings = []

    for e in enrollments:
        student_grades = [g for g in all_grades if g.student_user_id == e.student_user_id]
        percentages = [float(g.score / g.assessment.max_marks * 100) for g in student_grades if g.assessment.max_marks > 0]
        st_avg = round(sum(percentages) / len(percentages), 1) if percentages else None

        # Attendance
        att_total = classroom.attendance_records.filter(student_user=e.student_user).count()
        att_present = classroom.attendance_records.filter(student_user=e.student_user, status__in=['present', 'late']).count()
        att_rate = round(att_present / att_total * 100, 1) if att_total > 0 else 100.0

        # Missing homework
        total_hw = classroom.homeworks.count()
        submitted_hw = IndependentHomeworkSubmission.objects.filter(homework__classroom=classroom, student_user=e.student_user).count()
        missing_hw = max(0, total_hw - submitted_hw)

        student_stats.append({
            'student_id': e.student_user_id,
            'name': e.student_name,
            'average': st_avg,
            'attendance_rate': att_rate,
            'missing_homework': missing_hw
        })

        # Early Warning Checks:
        reasons = []
        interventions = []

        # 1. Consecutive score declines (last 2 or more tests)
        if len(percentages) >= 2 and percentages[-1] < percentages[-2] - 5:
            reasons.append(f"Score dropped by {round(percentages[-2] - percentages[-1], 1)}% in latest assessment.")
            interventions.append("Schedule 1-on-1 revision and generate remedial practice worksheet.")

        # 2. Attendance below 80%
        if att_rate < 80.0 and att_total >= 3:
            reasons.append(f"Low session attendance ({att_rate}%).")
            interventions.append("Reach out to guardian via WhatsApp to discuss attendance hurdles.")

        # 3. Missing 2 or more assignments
        if missing_hw >= 2:
            reasons.append(f"{missing_hw} outstanding homework assignments.")
            interventions.append("Review homework workload and assign a peer study buddy.")

        if reasons:
            early_warnings.append({
                'student_id': e.student_user_id,
                'student_name': e.student_name,
                'reasons': reasons,
                'suggested_interventions': interventions,
                'risk_level': 'High' if len(reasons) >= 2 else 'Moderate'
            })

    return Response({
        'class_average': class_average,
        'median_score': median_score,
        'grade_distribution': distribution,
        'total_students': enrollments.count(),
        'early_warnings': early_warnings,
        'student_performance': sorted(student_stats, key=lambda x: (x['average'] is None, -(x['average'] or 0)))
    })


# ============================================================================
# 7. BEHAVIOUR, RECOGNITION & STICKERS
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_behaviour_views(request, classroom_id):
    """
    GET: List behaviour records, praise badges, stickers.
    POST: Award sticker or record behaviour observation.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        records = classroom.behaviour_records.select_related('student_user').order_by('-created_at')[:50]
        return Response([{
            'id': r.id,
            'student_user_id': r.student_user_id,
            'student_name': r.student_user.get_full_name() or r.student_user.username,
            'category': r.category,
            'type': r.type,
            'badge_icon': r.badge_icon,
            'note': r.note,
            'created_at': r.created_at.isoformat()
        } for r in records])

    # POST: Teacher only
    if classroom.teacher_id != user.id and not user.is_superuser:
        raise PermissionDenied("Only the classroom teacher can award stickers and record behaviour.")

    data = request.data
    s_uid = data.get('student_user_id')
    category = str(data.get('category', 'Consistency & Effort')).strip()
    b_type = str(data.get('type', 'positive')).strip()
    badge_icon = str(data.get('badge_icon', 'star')).strip()
    note = str(data.get('note', '')).strip()

    rec = IndependentBehaviourRecord.objects.create(
        classroom=classroom,
        student_user_id=s_uid,
        category=category,
        type=b_type,
        badge_icon=badge_icon,
        note=note
    )

    return Response({
        'id': rec.id,
        'category': rec.category,
        'type': rec.type,
        'badge_icon': rec.badge_icon,
        'created_at': rec.created_at.isoformat()
    }, status=status.HTTP_201_CREATED)


# ============================================================================
# 8. HOMEWORK & ASSIGNMENTS
# ============================================================================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def independent_homework_list_create(request, classroom_id):
    """
    GET: List homework for classroom.
    POST: Create homework assignment.
    """
    user = request.user
    classroom = IndependentClassroom.objects.filter(pk=classroom_id).first()
    if not classroom:
        raise Http404("Classroom not found.")

    if request.method == 'GET':
        hw_list = classroom.homeworks.all().order_by('-due_date')
        res = []
        for h in hw_list:
            sub_count = h.submissions.count()
            res.append({
                'id': h.id,
                'title': h.title,
                'description': h.description,
                'due_date': h.due_date.isoformat(),
                'total_points': str(h.total_points),
                'attachment_url': h.attachment_url,
                'submission_count': sub_count,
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
        due_date=due_date,
        total_points=Decimal(str(data.get('total_points', '100.00'))),
        attachment_url=str(data.get('attachment_url', '')).strip()
    )

    return Response({
        'id': hw.id,
        'title': hw.title,
        'due_date': hw.due_date.isoformat(),
        'total_points': str(hw.total_points)
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def independent_homework_submit(request, homework_id):
    """
    Allows an enrolled student to submit homework.
    """
    user = request.user
    hw = IndependentHomework.objects.select_related('classroom').filter(pk=homework_id).first()
    if not hw:
        raise Http404("Homework not found.")

    # Student validation
    is_enrolled = hw.classroom.enrollments.filter(student_user=user, status='active').exists()
    if not is_enrolled and not user.is_superuser:
        raise PermissionDenied("You are not enrolled in this classroom.")

    content = str(request.data.get('content', '')).strip()
    file_url = str(request.data.get('file_url', '')).strip()

    sub, _ = IndependentHomeworkSubmission.objects.update_or_create(
        homework=hw,
        student_user=user,
        defaults={
            'content': content,
            'file_url': file_url,
            'status': 'submitted'
        }
    )

    return Response({'ok': True, 'submission_id': sub.id, 'status': sub.status})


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


# ============================================================================
# 11. TUTORING MARKETPLACE & BILLING
# ============================================================================

@api_view(['GET'])
@permission_classes([AllowAny])
def independent_tutors_directory(request):
    """
    Public directory of independent tutors and private teachers.
    Filterable by subject, grade, and mode (online, in_person).
    """
    qs = IndependentTeacherProfile.objects.filter(is_publicly_discoverable=True).select_related('user')

    subject = request.query_params.get('subject')
    grade = request.query_params.get('grade')
    mode = request.query_params.get('mode')

    if subject:
        qs = qs.filter(subjects_offered__icontains=subject)
    if grade:
        qs = qs.filter(grades_offered__icontains=grade)
    if mode:
        qs = qs.filter(mode=mode)

    return Response([{
        'id': p.id,
        'teacher_user_id': p.user_id,
        'name': p.user.get_full_name() or p.user.username,
        'headline': p.headline,
        'bio': p.bio,
        'qualification': p.qualification,
        'is_verified': p.is_verified,
        'subjects': p.subjects_offered,
        'grades': p.grades_offered,
        'hourly_rate': str(p.hourly_rate) if p.hourly_rate else None,
        'monthly_rate': str(p.monthly_rate) if p.monthly_rate else None,
        'currency': p.currency,
        'mode': p.mode,
        'phone_number': p.phone_number,
        'whatsapp_number': p.whatsapp_number,
    } for p in qs])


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
    ).select_related('classroom', 'classroom__teacher')

    classroom_ids = [e.classroom_id for e in enrollments]

    # Classrooms list
    classrooms_data = []
    for e in enrollments:
        c = e.classroom
        classrooms_data.append({
            'id': c.id,
            'name': c.name,
            'code': c.code,
            'grade': c.grade,
            'subject': c.subject,
            'schedule': c.schedule,
            'color': c.color,
            'teacher_name': c.teacher.get_full_name() or c.teacher.username,
        })

    # Upcoming Homework
    upcoming_hw = IndependentHomework.objects.filter(
        classroom_id__in=classroom_ids,
        due_date__gte=timezone.localdate()
    ).order_by('due_date')[:6]

    submissions = {
        s.homework_id: s
        for s in IndependentHomeworkSubmission.objects.filter(student_user=user, homework_id__in=[h.id for h in upcoming_hw])
    }

    hw_data = [{
        'id': h.id,
        'classroom_name': h.classroom.name,
        'title': h.title,
        'due_date': h.due_date.isoformat(),
        'total_points': str(h.total_points),
        'status': submissions[h.id].status if h.id in submissions else 'pending',
        'grade': str(submissions[h.id].grade) if h.id in submissions and submissions[h.id].grade is not None else None
    } for h in upcoming_hw]

    # Recent Published Grades
    recent_grades = IndependentGrade.objects.filter(
        student_user=user,
        assessment__published=True
    ).select_related('assessment', 'assessment__classroom').order_by('-assessment__date')[:8]

    grades_data = [{
        'assessment_id': g.assessment_id,
        'assessment_title': g.assessment.title,
        'classroom_name': g.assessment.classroom.name,
        'score': str(g.score) if g.score is not None else 'Absent',
        'max_marks': str(g.assessment.max_marks),
        'date': g.assessment.date.isoformat(),
        'feedback': g.feedback
    } for g in recent_grades]

    # Attendance Stats
    att_total = IndependentAttendance.objects.filter(classroom_id__in=classroom_ids, student_user=user).count()
    att_present = IndependentAttendance.objects.filter(classroom_id__in=classroom_ids, student_user=user, status__in=['present', 'late']).count()
    att_rate = round(att_present / att_total * 100, 1) if att_total > 0 else 100.0

    # Badges & Stickers
    stickers = IndependentBehaviourRecord.objects.filter(
        student_user=user
    ).select_related('classroom').order_by('-created_at')[:10]

    stickers_data = [{
        'id': s.id,
        'classroom_name': s.classroom.name,
        'category': s.category,
        'type': s.type,
        'badge_icon': s.badge_icon,
        'note': s.note,
        'created_at': s.created_at.isoformat()
    } for s in stickers]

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

    return Response({
        'student_name': user.get_full_name() or user.username,
        'username': user.username,
        'classrooms': classrooms_data,
        'upcoming_homework': hw_data,
        'recent_grades': grades_data,
        'attendance_rate': att_rate,
        'stickers': stickers_data,
        'study_buddies': buddies_data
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
