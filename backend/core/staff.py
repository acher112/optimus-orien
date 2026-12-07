"""Staff management: add, promote, assign role, terminate / reinstate, with full history.

Staff records are HR records, separate from sign-in accounts. Managers are organisation
admins, school admins and principals, each limited to their own campus scope. Terminating
a staff member switches off any linked login at once; nothing is ever hard-deleted.
"""
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
import secrets
import hashlib

from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from core.models import (
    StaffEvent, StaffMember, StaffAttendance, User,
    SalaryStructure, SalaryRecord, FinanceCategory, FinanceEntry, RoleAssignment,
    ClassTeacherAssignment, TeachingAssignment, SchoolClass, Subject, UserInvitation, OrganisationRolePolicy
)
from core.services.access import schools_scope
from core.services.audit import record_event

MANAGERS = ('organisation_admin', 'school_admin', 'principal')
LOGIN_ROLES = ('organisation_admin', 'school_admin', 'principal', 'teacher')       # roles that map to a sign-in role
LEADERSHIP = ('organisation_admin', 'school_admin', 'principal')                    # only senior managers may grant these
STAFF_ROLES = ['teacher', 'principal', 'school_admin', 'organisation_admin', 'accountant', 'librarian', 'counsellor', 'support', 'additional', 'other']


def _require_manager(user):
    if not user.is_authenticated or not user.is_active:
        raise PermissionDenied('Active account required')
    if not user.is_superuser and user.role not in MANAGERS:
        raise PermissionDenied('Staff management requires an administrator or principal')


def _scope(user):
    return StaffMember.objects.filter(school__in=schools_scope(user)).select_related('school', 'user')


def _get(user, pk):
    obj = _scope(user).filter(pk=pk).first()
    if not obj:
        raise NotFound()
    return obj


def _row(s):
    return {'id': s.id, 'first_name': s.first_name, 'last_name': s.last_name, 'full_name': s.full_name,
            'email': s.email, 'phone': s.phone, 'position': s.position, 'role': s.role,
            'teacher_type': getattr(s, 'teacher_type', '') or (s.compute_teacher_type() if s.user_id and s.role == 'teacher' else ''),
            'status': s.status, 'hired_on': s.hired_on, 'terminated_on': s.terminated_on,
            'school': s.school_id, 'school_name': s.school.name,
            'has_login': bool(s.user_id), 'username': s.user.username if s.user_id else None, 'login_email': s.user.email if s.user_id and s.user.email else (s.email or '')}


def _event_row(e):
    return {'id': e.id, 'kind': e.kind, 'from_value': e.from_value, 'to_value': e.to_value, 'note': e.note,
            'actor': (e.actor.get_full_name() or e.actor.username) if e.actor_id else None,
            'created_at': e.created_at.isoformat()}


def _log(staff, kind, actor, frm='', to='', note=''):
    return StaffEvent.objects.create(staff=staff, kind=kind, actor=actor, from_value=frm, to_value=to, note=note[:255])


def _text(data, key, required=False, maxlen=120):
    v = (data.get(key) or '').strip()
    if required and not v:
        raise ValidationError({key: 'This field is required.'})
    return v[:maxlen]


def _check_role(actor, role):
    if role not in STAFF_ROLES:
        raise ValidationError({'role': f'Role must be one of: {", ".join(STAFF_ROLES)}'})
    if role in LEADERSHIP and not actor.is_superuser and actor.role not in ('organisation_admin', 'school_admin'):
        raise PermissionDenied('Only an organisation or school administrator can assign leadership roles')
    if role == 'organisation_admin' and not actor.is_superuser and actor.role != 'organisation_admin':
        raise PermissionDenied('Only an organisation administrator can assign the organisation administrator role')


def _own_record(actor, staff):
    if staff.user_id and staff.user_id == actor.id:
        raise PermissionDenied('You cannot change your own staff record')


def _sync_login(staff, role):
    """Keep the linked sign-in role aligned when a login-capable role is assigned."""
    if staff.user_id and role in LOGIN_ROLES and staff.user.role != role:
        staff.user.role = role
        staff.user.save(update_fields=['role'])


def resolve_salary_category(school, staff):
    """
    Resolve role-specific finance expense category for salary disbursement:
    - Teacher / Faculty -> 'Teacher Salary'
    - Principal / Headmaster -> 'Principal Salary'
    - Admin / Accountant / Clerk -> 'Administration Salary'
    - All other staff -> 'Staff Salary'
    """
    pos = (getattr(staff, 'position', '') or '').lower()
    role = (getattr(staff, 'role', '') or '').lower()

    if 'teacher' in pos or 'faculty' in pos or 'teacher' in role:
        cat_name = 'Teacher Salary'
    elif 'principal' in pos or 'headmaster' in pos or 'headmistress' in pos or 'principal' in role:
        cat_name = 'Principal Salary'
    elif 'admin' in pos or 'administrator' in pos or 'accountant' in pos or 'clerk' in pos or 'admin' in role:
        cat_name = 'Administration Salary'
    else:
        cat_name = 'Staff salaries'

    cat = FinanceCategory.objects.filter(school=school, kind='expense', name__iexact=cat_name).first()
    if not cat:
        cat = FinanceCategory.objects.create(school=school, kind='expense', name=cat_name, active=True)
    return cat


@api_view(['GET', 'POST'])
def staff_list(request):
    user = request.user
    _require_manager(user)
    if request.method == 'GET':
        qs = _scope(user)
        for key in ('status', 'role', 'school'):
            v = request.query_params.get(key)
            if v:
                qs = qs.filter(**{(key if key != 'school' else 'school_id'): v})
        q = (request.query_params.get('q') or '').strip()
        if q:
            from django.db.models import Q
            qs = qs.filter(Q(first_name__icontains=q) | Q(last_name__icontains=q) | Q(position__icontains=q))
        rows = [_row(s) for s in qs]
        from core.services.exports import handle_export
        export_res = handle_export(
            request, rows, filename='staff-directory', title='Staff Directory',
            columns=[
                {'key': 'first_name', 'label': 'First Name'},
                {'key': 'last_name', 'label': 'Last Name'},
                {'key': 'role', 'label': 'Role'},
                {'key': 'position', 'label': 'Position'},
                {'key': 'school_name', 'label': 'Campus'},
                {'key': 'email', 'label': 'Email'},
                {'key': 'phone', 'label': 'Phone'},
                {'key': 'status', 'label': 'Status'},
                {'key': 'hired_on', 'label': 'Hired On'}
            ]
        )
        if export_res:
            return export_res
        return Response({'results': rows, 'summary': {
            'total': len(rows), 'active': sum(r['status'] == 'active' for r in rows),
            'terminated': sum(r['status'] == 'terminated' for r in rows)}, 'roles': STAFF_ROLES})
    data = request.data
    school = schools_scope(user).filter(pk=data.get('school') or (user.school_id if user.role != 'organisation_admin' else None)).first()
    if not school:
        raise NotFound('Campus not found.')
    role = (data.get('role') or 'teacher').strip()
    _check_role(user, role)
    if user.role == 'principal':
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.invite_teachers', True) and not policy.get('staff.manage_assignments', True):
            raise PermissionDenied('Principals are not permitted to invite teachers.')
        if school.pk != user.school_id:
            raise PermissionDenied('Principals may only manage staff for their assigned campus.')
    try:
        hired = date.fromisoformat(data.get('hired_on') or date.today().isoformat())
    except ValueError:
        raise ValidationError({'hired_on': 'Use YYYY-MM-DD.'})
    link = None
    temporary_pwd = None
    invitation_token = None
    invite_url = None
    target_class = None
    active_cta = None
    effective_date = hired
    subject_rows = []
    teacher_type = ''
    set_temp = False
    token_hash = None
    expires_at = None

    create_portal_raw = data.get('create_portal_account')
    if create_portal_raw is not None:
        create_portal = str(create_portal_raw).lower() in ('true', '1', 'yes')
    else:
        create_portal = bool(
            data.get('password') or
            data.get('temporary_password') or
            data.get('set_temporary_password') or
            (role == 'teacher' and data.get('email'))
        )

    if data.get('user'):
        link = User.objects.filter(pk=data['user'], school=school, organisation=school.organisation).first()
        if not link:
            raise ValidationError({'user': 'Login account not found on this campus.'})
        if StaffMember.objects.filter(user=link).exists():
            raise ValidationError({'user': 'That login is already linked to a staff record.'})
        if role == 'teacher':
            teacher_type = (data.get('teacher_type') or 'class_teacher').strip()
    elif create_portal:
        email_val = (data.get('email') or '').strip().lower()
        raw_pwd = str(data.get('password') or data.get('temporary_password') or '').strip()
        set_temp = data.get('set_temporary_password')

        if not email_val:
            raise ValidationError({'email': 'Email is required to create a portal account.'})
        if User.objects.filter(email__iexact=email_val).exists():
            raise ValidationError({'email': 'An account with this email address already exists.'})

        if role == 'teacher':
            teacher_type = (data.get('teacher_type') or 'class_teacher').strip()
            if teacher_type not in ('class_teacher', 'subject_teacher', 'both'):
                raise ValidationError({'teacher_type': 'Teacher type is required: Class teacher, Subject teacher, or Both.'})

            if teacher_type in ('class_teacher', 'both'):
                cid = data.get('class_teacher_class') or data.get('class_id')
                if cid:
                    try:
                        target_class = SchoolClass.objects.filter(pk=int(cid), school=school).first()
                    except (ValueError, TypeError):
                        raise ValidationError({'class_teacher_class': 'Invalid class ID.'})
                    if not target_class:
                        raise ValidationError({'class_teacher_class': 'Class not found on this campus.'})
                    active_cta = ClassTeacherAssignment.objects.filter(school_class=target_class, end_date__isnull=True).first()
                    if active_cta:
                        replace = data.get('replace_existing') or data.get('replace_class_teacher')
                        if not replace:
                            curr_name = active_cta.teacher.get_full_name() or active_cta.teacher.username
                            return Response({'conflict': True, 'current_teacher': curr_name, 'class_id': target_class.id, 'class_name': target_class.display_name, 'detail': f"Class {target_class.display_name} already has an active class teacher ({curr_name}). Confirm replacement to proceed."}, status=409)
                        eff_raw = data.get('effective_date')
                        if eff_raw:
                            try:
                                effective_date = date.fromisoformat(str(eff_raw)[:10])
                            except ValueError:
                                effective_date = hired
                elif teacher_type == 'class_teacher' and data.get('class_teacher_class') is not None and not data.get('assign_later'):
                    raise ValidationError({'class_teacher_class': 'Class is required for Class Teacher.'})

            if teacher_type in ('subject_teacher', 'both'):
                assign_later = data.get('assign_later')
                raw_subj = data.get('subject_assignments') or []
                if not assign_later and raw_subj:
                    for item in raw_subj:
                        sc_id = item.get('class_id') or item.get('school_class')
                        sb_id = item.get('subject_id') or item.get('subject')
                        if sc_id and sb_id:
                            sc_obj = SchoolClass.objects.filter(pk=sc_id, school=school).first()
                            if not sc_obj:
                                raise ValidationError({'subject_assignments': f'Class {sc_id} not found on this campus.'})
                            sb_obj = Subject.objects.filter(pk=sb_id, school=school).first()
                            if not sb_obj:
                                raise ValidationError({'subject_assignments': f'Subject {sb_id} not found on this campus.'})
                            subject_rows.append((sc_obj, sb_obj))

            if set_temp:
                if not getattr(school.organisation, 'allow_temporary_passwords', False):
                    raise ValidationError({'temporary_password': 'Temporary passwords are disabled by organisation policy.'})
            if raw_pwd:
                if len(raw_pwd) < 8:
                    err_k = 'temporary_password' if set_temp else 'password'
                    raise ValidationError({err_k: 'Password must be at least 8 characters.'})
                from django.contrib.auth.password_validation import validate_password
                from django.core.exceptions import ValidationError as DjangoValidationError
                try:
                    validate_password(raw_pwd)
                except DjangoValidationError as e:
                    err_k = 'temporary_password' if set_temp else 'password'
                    raise ValidationError({err_k: ' '.join(e.messages)})
                temporary_pwd = raw_pwd
                link = User.objects.create(
                    username=email_val, email=email_val, first_name=_text(data, 'first_name', True, 100),
                    last_name=_text(data, 'last_name', True, 100), role='teacher', school=school,
                    organisation=school.organisation, is_active=True, must_change_password=bool(set_temp)
                )
                link.set_password(raw_pwd)
                link.save()
            else:
                raw_token = secrets.token_urlsafe(32)
                token_hash = hashlib.sha256(raw_token.encode('utf-8')).hexdigest()
                expires_at = timezone.now() + timedelta(hours=72)
                invitation_token = raw_token
                invite_url = f"/invitation/accept?token={raw_token}"
                link = User.objects.create(
                    username=email_val, email=email_val, first_name=_text(data, 'first_name', True, 100),
                    last_name=_text(data, 'last_name', True, 100), role='teacher', school=school,
                    organisation=school.organisation, is_active=True, must_change_password=False
                )
                link.set_unusable_password()
                link.save()
        else:
            # Non-teacher roles: principal, school_admin, etc.
            if raw_pwd:
                if len(raw_pwd) < 8:
                    raise ValidationError({'password': 'Password must be at least 8 characters.'})
                from django.contrib.auth.password_validation import validate_password
                from django.core.exceptions import ValidationError as DjangoValidationError
                try:
                    validate_password(raw_pwd)
                except DjangoValidationError as e:
                    raise ValidationError({'password': ' '.join(e.messages)})

            uname = (data.get('username') or '').strip()
            if not uname and email_val:
                uname = email_val
            if not uname:
                uname = f"{_text(data, 'first_name', True, 100).lower()}_{_text(data, 'last_name', True, 100).lower()}_{school.id}"

            if User.objects.filter(username=uname).exists():
                raise ValidationError({'username': 'Username is already taken.'})
            if email_val and User.objects.filter(email=email_val).exists():
                raise ValidationError({'email': 'Email is already registered.'})

            u_role = role if role in LOGIN_ROLES else 'teacher'
            link = User(
                username=uname,
                email=email_val,
                first_name=_text(data, 'first_name', True, 100),
                last_name=_text(data, 'last_name', True, 100),
                role=u_role,
                school=school,
                organisation=school.organisation,
                is_active=True
            )
            if raw_pwd:
                link.set_password(raw_pwd)
                temporary_pwd = raw_pwd
            else:
                link.set_unusable_password()
            link.full_clean()
            link.save()
            if u_role == 'principal':
                RoleAssignment.objects.get_or_create(
                    user=link,
                    role='principal',
                    school=school,
                    defaults={'effective_from': hired}
                )
    with transaction.atomic():
        s = StaffMember.objects.create(
            school=school, user=link, first_name=_text(data, 'first_name', True, 100),
            last_name=_text(data, 'last_name', True, 100), email=_text(data, 'email', maxlen=254),
            phone=_text(data, 'phone', maxlen=40), position=_text(data, 'position', True), role=role,
            teacher_type=teacher_type, hired_on=hired)
        _log(s, 'hired', user, to=f'{s.position} ({role})')
        _sync_login(s, role)

        if role == 'teacher':
            if not link:
                fn = (s.first_name or 'Teacher').strip().lower()
                ln = (s.last_name or str(s.id)).strip().lower()
                base_username = f"tch_{fn}_{ln}"[:20]
                uname = base_username
                c = 1
                while User.objects.filter(username=uname).exists():
                    uname = f"{base_username}_{c}"[:30]
                    c += 1
                email_to_use = s.email or f"{uname}@institutional.local"
                link = User.objects.create(
                    username=uname,
                    email=email_to_use,
                    first_name=s.first_name,
                    last_name=s.last_name,
                    role='teacher',
                    school=school,
                    organisation=school.organisation,
                    is_active=True
                )
                link.set_unusable_password()
                link.save()
                s.user = link
                s.save(update_fields=['user'])

            if invitation_token:
                UserInvitation.objects.create(
                    token_hash=token_hash, email=link.email, role='teacher',
                    organisation=school.organisation, school=school, staff_member=s,
                    invited_user=link, created_by=user, expires_at=expires_at
                )
            if set_temp:
                record_event(actor=user, action='set_temporary_password', obj=link)

            if target_class:
                if active_cta:
                    active_cta.end_date = effective_date
                    active_cta.save(update_fields=['end_date'])
                    old_staff = StaffMember.objects.filter(user=active_cta.teacher).first()
                    if old_staff:
                        old_staff.sync_teacher_type()
                        _log(old_staff, 'role_changed', user, note=f'Replaced as class teacher of {target_class.display_name}')
                ClassTeacherAssignment.objects.create(
                    school_class=target_class, teacher=link, start_date=effective_date, created_by=user
                )
                target_class.teacher = link
                target_class.save(update_fields=['teacher'])

            for sc_item, sb_item in subject_rows:
                TeachingAssignment.objects.create(
                    school=school, teacher=link, school_class=sc_item, subject=sb_item,
                    start_date=hired, created_by=user
                )
            s.sync_teacher_type()

        salary_str = str(data.get('salary') or '').strip()
        salary_val = Decimal('0')
        if salary_str:
            try:
                salary_val = Decimal(salary_str)
                if salary_val < 0:
                    raise ValidationError({'salary': 'Base salary cannot be negative.'})
            except InvalidOperation:
                raise ValidationError({'salary': 'Enter a valid base salary amount.'})
        if salary_val > 0:
                currency = getattr(school, 'currency', None) or 'USD'
                SalaryStructure.objects.create(
                    staff=s,
                    effective_from=hired,
                    basic=salary_val,
                    allowances=[],
                    fixed_deductions=[],
                    currency=currency
                )
                salary_status = (data.get('salary_status') or '').strip().lower()
                record_exp = data.get('record_expense')
                if salary_status == 'paid' or str(record_exp).lower() in ('true', '1'):
                    final_status = 'paid'
                elif salary_status in ('pending', 'draft', 'cancelled'):
                    final_status = salary_status
                else:
                    final_status = 'pending'

                due_date_raw = data.get('salary_due_date') or data.get('due_date')
                parsed_due_date = None
                if due_date_raw:
                    try:
                        parsed_due_date = date.fromisoformat(str(due_date_raw)[:10])
                    except ValueError:
                        pass
                if not parsed_due_date:
                    parsed_due_date = hired

                f_entry = None
                if final_status == 'paid':
                    cat = resolve_salary_category(school, s)
                    f_entry = FinanceEntry.objects.create(
                        school=school,
                        category=cat,
                        amount=salary_val,
                        date=hired,
                        description=f"Salary disbursement for {s.full_name} ({s.position})",
                        created_by=user
                    )

                SalaryRecord.objects.create(
                    staff=s,
                    school=school,
                    month=hired.strftime('%Y-%m'),
                    basic=salary_val,
                    gross=salary_val,
                    deductions_total=Decimal('0.00'),
                    additions_total=Decimal('0.00'),
                    advance_recovered=Decimal('0.00'),
                    net=salary_val,
                    status=final_status,
                    due_date=parsed_due_date,
                    paid_on=hired if final_status == 'paid' else None,
                    method=data.get('payment_method') or 'bank',
                    reference=f"HIRE-SAL-{s.id}",
                    finance_entry=f_entry
                )

        record_event(actor=user, action='create', obj=s)

    recipient_email = (link.email if link else None) or s.email
    if recipient_email:
        try:
            from django.core.mail import send_mail
            from django.conf import settings
            _raw_fe = getattr(settings, 'FRONTEND_URL', '') or 'https://optimusorien.com'
            base_fe = ('https://optimusorien.com' if 'optimus-orien.vercel.app' in _raw_fe else _raw_fe).rstrip('/')
            if temporary_pwd:
                subject = f"Your Login Credentials for {school.name} - Optimus Orien"
                message = (
                    f"Hello {s.full_name},\n\n"
                    f"A staff account has been created for you at {school.name}.\n\n"
                    f"Your login credentials:\n"
                    f"Portal: {base_fe}/login\n"
                    f"Sign-in Email / Username: {recipient_email}\n"
                    f"Password: {temporary_pwd}\n\n"
                    f"Please keep your credentials secure.\n\n"
                    f"Best regards,\n"
                    f"{school.name} Administration"
                )
                send_mail(
                    subject,
                    message,
                    getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@optimus-orien.com'),
                    [recipient_email],
                    fail_silently=True,
                )
            elif invitation_token:
                full_invite = f"{base_fe}{invite_url}" if str(invite_url).startswith('/') else str(invite_url)
                subject = f"Invitation to join {school.name} - Optimus Orien"
                message = (
                    f"Hello {s.full_name},\n\n"
                    f"You have been invited to access the staff portal for {school.name}.\n\n"
                    f"Please click the link below to set up your password:\n"
                    f"{full_invite}\n\n"
                    f"This link expires in 72 hours.\n\n"
                    f"Best regards,\n"
                    f"{school.name} Administration"
                )
                send_mail(
                    subject,
                    message,
                    getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@optimus-orien.com'),
                    [recipient_email],
                    fail_silently=True,
                )
        except Exception as mail_err:
            logger.warning(f"Failed sending staff credential email: {mail_err}")

    payload = _row(s)
    if temporary_pwd:
        payload['temporary_password'] = temporary_pwd
    if invitation_token:
        payload['invitation_token'] = invitation_token
        payload['invite_url'] = invite_url
    return Response(payload, status=201)


@api_view(['GET', 'PATCH', 'DELETE'])
def staff_detail(request, pk):
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if request.method == 'DELETE':
        _own_record(user, s)
        if s.role in LEADERSHIP and not user.is_superuser and user.role not in ('organisation_admin', 'school_admin'):
            raise PermissionDenied('Only an organisation or school administrator can delete a leader')
        with transaction.atomic():
            from core.models import SalaryRecord, SalaryStructure, SalaryAdjustment, StaffAttendance, TeachingAssignment, ClassTeacherAssignment, RoleAssignment, StaffEvent
            SalaryAdjustment.objects.filter(staff=s).delete()
            SalaryRecord.objects.filter(staff=s).delete()
            SalaryStructure.objects.filter(staff=s).delete()
            StaffAttendance.objects.filter(staff=s).delete()
            StaffEvent.objects.filter(staff=s).delete()
            linked_user = s.user
            if linked_user:
                TeachingAssignment.objects.filter(teacher=linked_user).delete()
                ClassTeacherAssignment.objects.filter(teacher=linked_user).delete()
                RoleAssignment.objects.filter(user=linked_user).delete()
                linked_user.is_active = False
                linked_user.save(update_fields=['is_active'])
            s.delete()
            if linked_user:
                try:
                    linked_user.delete()
                except Exception:
                    pass
        return Response({'success': True, 'detail': 'Staff member deleted.'})
    if request.method == 'PATCH':
        _own_record(user, s)
        changed = []
        for key, maxlen in (('first_name', 100), ('last_name', 100), ('email', 254), ('phone', 40), ('position', 120)):
            if key in request.data:
                setattr(s, key, _text(request.data, key, key in ('first_name', 'last_name', 'position'), maxlen))
                changed.append(key)
        if 'role' in request.data:
            role = str(request.data['role']).strip()
            _check_role(user, role)
            s.role = role
            changed.append('role')
            _sync_login(s, role)
        if 'hired_on' in request.data and request.data['hired_on']:
            try:
                s.hired_on = date.fromisoformat(request.data['hired_on'])
                changed.append('hired_on')
            except ValueError:
                pass
        if changed:
            s.save(update_fields=changed)
            _log(s, 'updated', user, note='Updated: ' + ', '.join(changed))

        if 'password' in request.data and str(request.data.get('password') or '').strip():
            new_pwd = str(request.data['password']).strip()
            send_email_flag = request.data.get('send_email', True)
            if len(new_pwd) < 8:
                raise ValidationError({'password': 'Password must be at least 8 characters.'})
            from django.contrib.auth.password_validation import validate_password
            from django.core.exceptions import ValidationError as DjangoValidationError
            try:
                validate_password(new_pwd)
            except DjangoValidationError as ve:
                raise ValidationError({'password': ' '.join(ve.messages)})

            link = s.user
            if not link:
                uname = s.email or f"{s.first_name.lower()}_{s.last_name.lower()}_{s.school_id}"
                suffix = 1
                orig = uname
                while User.objects.filter(username=uname).exists():
                    uname = f"{orig}_{suffix}"
                    suffix += 1
                link = User.objects.create(
                    username=uname,
                    email=s.email or '',
                    first_name=s.first_name,
                    last_name=s.last_name,
                    role=s.role if s.role in LOGIN_ROLES else 'teacher',
                    school=s.school,
                    organisation=s.school.organisation,
                    is_active=True
                )
                s.user = link
                s.save(update_fields=['user'])

            link.set_password(new_pwd)
            if s.email and link.email != s.email:
                link.email = s.email
                link.username = s.email
            link.save()
            _log(s, 'password_reset', user, note='Password was reset')
            record_event(actor=user, action='reset_password', obj=link)

            recipient = link.email or s.email
            if send_email_flag and recipient:
                try:
                    from django.core.mail import send_mail
                    from django.conf import settings
                    _raw_fe = getattr(settings, 'FRONTEND_URL', '') or 'https://optimusorien.com'
                    base_fe = ('https://optimusorien.com' if 'optimus-orien.vercel.app' in _raw_fe else _raw_fe).rstrip('/')
                    subject = f"Your Password Has Been Updated - {s.school.name}"
                    message = (
                        f"Hello {s.full_name},\n\n"
                        f"Your portal password for {s.school.name} has been updated.\n\n"
                        f"Sign-in Email / Username: {recipient}\n"
                        f"New Password: {new_pwd}\n"
                        f"Portal Link: {base_fe}/login\n\n"
                        f"Please sign in with your new credentials.\n\n"
                        f"Best regards,\n"
                        f"{s.school.name} Administration"
                    )
                    send_mail(
                        subject,
                        message,
                        getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@optimus-orien.com'),
                        [recipient],
                        fail_silently=True,
                    )
                except Exception as mail_err:
                    logger.warning(f"Failed sending password reset email: {mail_err}")

    return Response({**_row(s), 'history': [_event_row(e) for e in s.events.select_related('actor')]})


def _require_active(s):
    if s.status != 'active':
        raise ValidationError({'detail': 'This staff member is terminated. Reinstate them first.'})


@api_view(['POST'])
def staff_promote(request, pk):
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if user.role == 'principal':
        from core.models import OrganisationRolePolicy
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.promote_terminate', True):
            raise PermissionDenied('Principals are not authorized to promote or terminate staff.')
    _own_record(user, s)
    _require_active(s)
    new_pos = _text(request.data, 'new_position', True)
    new_role = (request.data.get('new_role') or '').strip()
    with transaction.atomic():
        old = s.position
        s.position = new_pos
        fields = ['position']
        if new_role and new_role != s.role:
            _check_role(user, new_role)
            old_role, s.role = s.role, new_role
            fields.append('role')
            _log(s, 'role_changed', user, old_role, new_role, 'Changed with promotion')
            _sync_login(s, new_role)
        s.save(update_fields=fields)
        _log(s, 'promoted', user, old, new_pos, _text(request.data, 'note', maxlen=255))
        record_event(actor=user, action='promote', obj=s)
    return Response(_row(s))


@api_view(['POST'])
def staff_assign_role(request, pk):
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if user.role == 'principal':
        from core.models import OrganisationRolePolicy
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.promote_terminate', True):
            raise PermissionDenied('Principals are not authorized to assign staff roles.')
    _own_record(user, s)
    _require_active(s)
    role = (request.data.get('role') or '').strip()
    _check_role(user, role)
    if s.role in LEADERSHIP and not user.is_superuser and user.role not in ('organisation_admin', 'school_admin'):
        raise PermissionDenied('Only an organisation or school administrator can change a leadership role')
    if role == s.role:
        raise ValidationError({'role': 'That is already their role.'})
    with transaction.atomic():
        old, s.role = s.role, role
        s.save(update_fields=['role'])
        _sync_login(s, role)
        _log(s, 'role_changed', user, old, role, _text(request.data, 'note', maxlen=255))
        record_event(actor=user, action='assign_role', obj=s)
    return Response(_row(s))


@api_view(['POST'])
def staff_terminate(request, pk):
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if user.role == 'principal':
        from core.models import OrganisationRolePolicy
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.promote_terminate', True):
            raise PermissionDenied('Principals are not authorized to promote or terminate staff.')
    _own_record(user, s)
    _require_active(s)
    if s.role in LEADERSHIP and not user.is_superuser and user.role not in ('organisation_admin', 'school_admin'):
        raise PermissionDenied('Only an organisation or school administrator can terminate a leader')
    with transaction.atomic():
        s.status, s.terminated_on = 'terminated', date.today()
        s.save(update_fields=['status', 'terminated_on'])
        if s.user_id:                                  # access is switched off immediately
            s.user.is_active = False
            s.user.save(update_fields=['is_active'])
        _log(s, 'terminated', user, 'active', 'terminated', _text(request.data, 'reason', maxlen=255))
        record_event(actor=user, action='terminate', obj=s)
    return Response(_row(s))


@api_view(['POST'])
def staff_reinstate(request, pk):
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if user.role == 'principal':
        from core.models import OrganisationRolePolicy
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.promote_terminate', True):
            raise PermissionDenied('Principals are not authorized to promote or terminate staff.')
    _own_record(user, s)
    if s.status != 'terminated':
        raise ValidationError({'detail': 'Only terminated staff can be reinstated.'})
    with transaction.atomic():
        s.status, s.terminated_on = 'active', None
        s.save(update_fields=['status', 'terminated_on'])
        if s.user_id:
            s.user.is_active = True
            s.user.save(update_fields=['is_active'])
        _log(s, 'reinstated', user, 'terminated', 'active', _text(request.data, 'note', maxlen=255))
        record_event(actor=user, action='reinstate', obj=s)
    return Response(_row(s))


@api_view(['GET'])
def staff_history(request):
    """Newest employment events across the actor's campuses."""
    user = request.user
    _require_manager(user)
    events = StaffEvent.objects.filter(staff__in=_scope(user)).select_related('staff', 'staff__school', 'actor')
    kind = request.query_params.get('kind')
    if kind in dict(StaffEvent.KINDS):
        events = events.filter(kind=kind)
    return Response({'results': [{**_event_row(e), 'staff_id': e.staff_id, 'staff_name': e.staff.full_name,
                                   'school_name': e.staff.school.name} for e in events[:300]]})


@api_view(['GET', 'POST'])
def staff_attendance(request):
    """Staff attendance register: view or record daily attendance for campus staff."""
    user = request.user
    _require_manager(user)

    school_val = request.query_params.get('school') or request.data.get('school')
    if not school_val and user.role != 'organisation_admin' and not user.is_superuser:
        school_val = user.school_id

    school = schools_scope(user).filter(pk=school_val or 0).first()
    if not school:
        raise NotFound('Campus not found.')

    date_raw = request.query_params.get('date') or request.data.get('date') or date.today().isoformat()
    try:
        att_date = date.fromisoformat(str(date_raw)[:10])
    except ValueError:
        raise ValidationError({'date': 'Use YYYY-MM-DD.'})

    if request.method == 'GET':
        staff_qs = list(StaffMember.objects.filter(school=school, status='active').order_by('last_name', 'first_name'))
        existing_recs = {
            a.staff_id: a for a in StaffAttendance.objects.filter(school=school, date=att_date).select_related('marked_by')
        }

        conducted_by_user = None
        conducted_at = None
        for a in existing_recs.values():
            if a.marked_by:
                conducted_by_user = (a.marked_by.get_full_name() or a.marked_by.username).strip()
            if a.updated_at:
                conducted_at = a.updated_at.isoformat()
            if conducted_by_user:
                break

        records = []
        for s in staff_qs:
            rec = existing_recs.get(s.id)
            records.append({
                'staff_id': s.id,
                'staff_name': s.full_name,
                'position': s.position,
                'role': s.role,
                'email': s.email,
                'status': rec.status if rec else 'not_taken',
                'is_recorded': bool(rec),
                'note': rec.note if rec else '',
            })

        total = len(records)
        present = sum(1 for r in records if r['status'] == 'present')
        absent = sum(1 for r in records if r['status'] == 'absent')
        late = sum(1 for r in records if r['status'] == 'late')
        excused = sum(1 for r in records if r['status'] == 'excused')
        not_taken = sum(1 for r in records if r['status'] == 'not_taken')

        return Response({
            'date': att_date.isoformat(),
            'school': school.id,
            'school_name': school.name,
            'is_conducted': bool(existing_recs),
            'conducted_by': conducted_by_user,
            'conducted_at': conducted_at,
            'records': records,
            'summary': {
                'total': total,
                'present': present,
                'absent': absent,
                'late': late,
                'excused': excused,
                'not_taken': not_taken,
                'recorded_count': len(existing_recs),
            }
        })

    # POST: Save bulk attendance records
    records_data = request.data.get('records')
    if not isinstance(records_data, list):
        raise ValidationError({'records': 'List of staff attendance records required.'})

    valid_statuses = {'present', 'absent', 'late', 'excused'}
    campus_staff_ids = set(StaffMember.objects.filter(school=school, status='active').values_list('id', flat=True))

    updated_count = 0
    with transaction.atomic():
        for item in records_data:
            s_id = item.get('staff_id')
            if not s_id or s_id not in campus_staff_ids:
                continue
            status = str(item.get('status') or 'present').lower()
            if status not in valid_statuses:
                continue
            note = str(item.get('note') or '').strip()[:255]

            StaffAttendance.objects.update_or_create(
                staff_id=s_id,
                date=att_date,
                defaults={
                    'school': school,
                    'status': status,
                    'note': note,
                    'marked_by': user,
                }
            )
            updated_count += 1

        record_event(
            actor=user,
            action='mark_staff_attendance',
            obj=school
        )

    actor_name = (user.get_full_name() or user.username).strip()
    return Response({
        'success': True,
        'message': f'Attendance saved for {updated_count} staff member(s).',
        'date': att_date.isoformat(),
        'updated_count': updated_count,
        'conducted_by': actor_name,
        'is_conducted': True,
    })




@api_view(['GET', 'POST'])
def staff_assignments(request, pk):
    """View active/historical assignments or add new teaching assignments."""
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if user.role == 'principal':
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.manage_assignments', True):
            raise PermissionDenied('Principals are not permitted to manage assignments.')

    if request.method == 'GET':
        if not s.user_id:
            return Response({'teacher_type': '', 'active_class_assignments': [], 'active_subject_assignments': [], 'historical_class_assignments': [], 'historical_subject_assignments': [], 'available_classes': [], 'available_subjects': []})
        active_cta = ClassTeacherAssignment.objects.filter(teacher=s.user, end_date__isnull=True).select_related('school_class__academic_year')
        hist_cta = ClassTeacherAssignment.objects.filter(teacher=s.user, end_date__isnull=False).select_related('school_class__academic_year')
        active_ta = TeachingAssignment.objects.filter(teacher=s.user, end_date__isnull=True).select_related('school_class', 'subject')
        hist_ta = TeachingAssignment.objects.filter(teacher=s.user, end_date__isnull=False).select_related('school_class', 'subject')

        classes = SchoolClass.objects.filter(school=s.school).order_by('grade_level', 'name')
        subjects = Subject.objects.filter(school=s.school).order_by('name')

        return Response({
            'teacher_type': s.teacher_type or s.compute_teacher_type(),
            'active_class_assignments': [{
                'id': a.id, 'class_id': a.school_class_id, 'class_name': a.school_class.display_name,
                'start_date': a.start_date.isoformat(), 'end_date': None
            } for a in active_cta],
            'active_subject_assignments': [{
                'id': a.id, 'class_id': a.school_class_id, 'class_name': a.school_class.display_name,
                'subject_id': a.subject_id, 'subject_name': a.subject.name,
                'start_date': a.start_date.isoformat(), 'end_date': None
            } for a in active_ta],
            'historical_class_assignments': [{
                'id': a.id, 'class_id': a.school_class_id, 'class_name': a.school_class.display_name,
                'start_date': a.start_date.isoformat(), 'end_date': a.end_date.isoformat() if a.end_date else None
            } for a in hist_cta],
            'historical_subject_assignments': [{
                'id': a.id, 'class_id': a.school_class_id, 'class_name': a.school_class.display_name,
                'subject_id': a.subject_id, 'subject_name': a.subject.name,
                'start_date': a.start_date.isoformat(), 'end_date': a.end_date.isoformat() if a.end_date else None
            } for a in hist_ta],
            'available_classes': [{'id': c.id, 'name': c.display_name, 'current_teacher': c.teacher.get_full_name() if c.teacher else None} for c in classes],
            'available_subjects': [{'id': sub.id, 'name': sub.name, 'code': sub.code} for sub in subjects]
        })

    # POST: Add an assignment
    if not s.user_id:
        raise ValidationError({'detail': 'Staff member does not have a linked login user account.'})
    kind = request.data.get('kind')  # 'class_teacher' or 'subject'
    start_date_raw = request.data.get('start_date') or timezone.localdate().isoformat()
    try:
        start_date = date.fromisoformat(str(start_date_raw)[:10])
    except ValueError:
        raise ValidationError({'start_date': 'Use YYYY-MM-DD format.'})

    with transaction.atomic():
        if kind == 'class_teacher':
            cid = request.data.get('class_id')
            if not cid:
                raise ValidationError({'class_id': 'Class is required.'})
            target_class = SchoolClass.objects.filter(pk=cid, school=s.school).first()
            if not target_class:
                raise ValidationError({'class_id': 'Class not found on this campus.'})

            max_classes = getattr(s.school.organisation, 'max_classes_per_class_teacher', 1)
            current_count = ClassTeacherAssignment.objects.filter(teacher=s.user, end_date__isnull=True).exclude(school_class=target_class).count()
            if current_count >= max_classes:
                raise ValidationError({'class_id': f'Teacher already has maximum permitted class teacher assignments ({max_classes}).'})

            active_cta = ClassTeacherAssignment.objects.filter(school_class=target_class, end_date__isnull=True).first()
            if active_cta:
                if active_cta.teacher_id == s.user_id:
                    raise ValidationError({'class_id': 'Teacher is already the active class teacher of this class.'})
                replace = request.data.get('replace_existing')
                if not replace:
                    curr_name = active_cta.teacher.get_full_name() or active_cta.teacher.username
                    return Response({'conflict': True, 'current_teacher': curr_name, 'class_id': target_class.id, 'detail': f"Class already has an active class teacher: {curr_name}."}, status=409)
                active_cta.end_date = start_date
                active_cta.save(update_fields=['end_date'])
                old_s = StaffMember.objects.filter(user=active_cta.teacher).first()
                if old_s:
                    old_s.sync_teacher_type()
                    _log(old_s, 'role_changed', user, note=f'Replaced as class teacher of {target_class.display_name}')

            ClassTeacherAssignment.objects.create(school_class=target_class, teacher=s.user, start_date=start_date, created_by=user)
            target_class.teacher = s.user
            target_class.save(update_fields=['teacher'])
            _log(s, 'role_changed', user, to=f'Class teacher – {target_class.display_name}')
        elif kind == 'subject':
            cid = request.data.get('class_id')
            sid = request.data.get('subject_id')
            if not cid or not sid:
                raise ValidationError({'detail': 'Both class_id and subject_id are required.'})
            target_class = SchoolClass.objects.filter(pk=cid, school=s.school).first()
            target_sub = Subject.objects.filter(pk=sid, school=s.school).first()
            if not target_class or not target_sub:
                raise ValidationError({'detail': 'Class and subject must belong to the teacher campus.'})
            if TeachingAssignment.objects.filter(teacher=s.user, school_class=target_class, subject=target_sub, end_date__isnull=True).exists():
                raise ValidationError({'detail': 'Active teaching assignment already exists for this class and subject.'})
            TeachingAssignment.objects.create(school=s.school, teacher=s.user, school_class=target_class, subject=target_sub, start_date=start_date, created_by=user)
            _log(s, 'role_changed', user, to=f'Subject teacher – {target_sub.name}, {target_class.display_name}')
        else:
            raise ValidationError({'kind': "Must be 'class_teacher' or 'subject'."})

        s.sync_teacher_type()
        record_event(actor=user, action='modify_assignments', obj=s)

    return Response({'ok': True, 'teacher_type': s.teacher_type})


@api_view(['POST'])
def staff_end_assignment(request, pk, assignment_id):
    """End a class-teacher or subject assignment with effective date."""
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    if user.role == 'principal':
        policy = OrganisationRolePolicy.get_effective_policy(user.organisation_id, 'principal')
        if not policy.get('staff.manage_assignments', True):
            raise PermissionDenied('Principals are not permitted to manage assignments.')
    kind = request.data.get('kind')
    end_date_raw = request.data.get('end_date') or timezone.localdate().isoformat()
    try:
        end_date = date.fromisoformat(str(end_date_raw)[:10])
    except ValueError:
        raise ValidationError({'end_date': 'Use YYYY-MM-DD format.'})

    with transaction.atomic():
        if kind == 'class_teacher':
            cta = ClassTeacherAssignment.objects.filter(pk=assignment_id, teacher=s.user, end_date__isnull=True).first()
            if not cta:
                raise NotFound('Active class teacher assignment not found.')
            cta.end_date = end_date
            cta.save(update_fields=['end_date'])
            if cta.school_class.teacher_id == s.user_id:
                cta.school_class.teacher = None
                cta.school_class.save(update_fields=['teacher'])
            _log(s, 'role_changed', user, note=f'Ended class teacher assignment for {cta.school_class.display_name}')
        elif kind == 'subject':
            ta = TeachingAssignment.objects.filter(pk=assignment_id, teacher=s.user, end_date__isnull=True).first()
            if not ta:
                raise NotFound('Active teaching assignment not found.')
            ta.end_date = end_date
            ta.save(update_fields=['end_date'])
            _log(s, 'role_changed', user, note=f'Ended subject assignment for {ta.subject.name} ({ta.school_class.display_name})')
        else:
            raise ValidationError({'kind': "Must be 'class_teacher' or 'subject'."})

        s.sync_teacher_type()
        record_event(actor=user, action='end_assignment', obj=s)

    return Response({'ok': True, 'teacher_type': s.teacher_type})


@api_view(['POST'])
def staff_transfer_class(request, pk):
    """Shortcut: Move teacher to another class."""
    user = request.user
    _require_manager(user)
    s = _get(user, pk)
    old_class_id = request.data.get('old_class_id')
    new_class_id = request.data.get('new_class_id')
    eff_date_raw = request.data.get('effective_date') or timezone.localdate().isoformat()
    try:
        eff_date = date.fromisoformat(str(eff_date_raw)[:10])
    except ValueError:
        raise ValidationError({'effective_date': 'Use YYYY-MM-DD format.'})

    new_class = SchoolClass.objects.filter(pk=new_class_id, school=s.school).first()
    if not new_class:
        raise ValidationError({'new_class_id': 'Target class not found.'})

    with transaction.atomic():
        if old_class_id:
            old_cta = ClassTeacherAssignment.objects.filter(school_class_id=old_class_id, teacher=s.user, end_date__isnull=True).first()
            if old_cta:
                old_cta.end_date = eff_date
                old_cta.save(update_fields=['end_date'])
                if old_cta.school_class.teacher_id == s.user_id:
                    old_cta.school_class.teacher = None
                    old_cta.school_class.save(update_fields=['teacher'])

        active_cta = ClassTeacherAssignment.objects.filter(school_class=new_class, end_date__isnull=True).first()
        if active_cta:
            if not request.data.get('replace_existing'):
                curr_name = active_cta.teacher.get_full_name() or active_cta.teacher.username
                return Response({'conflict': True, 'current_teacher': curr_name, 'class_id': new_class.id, 'detail': f"Class already has an active class teacher: {curr_name}."}, status=409)
            active_cta.end_date = eff_date
            active_cta.save(update_fields=['end_date'])
            old_s = StaffMember.objects.filter(user=active_cta.teacher).first()
            if old_s:
                old_s.sync_teacher_type()

        ClassTeacherAssignment.objects.create(school_class=new_class, teacher=s.user, start_date=eff_date, created_by=user)
        new_class.teacher = s.user
        new_class.save(update_fields=['teacher'])

        s.sync_teacher_type()
        _log(s, 'role_changed', user, to=f'Moved to class teacher of {new_class.display_name}')
        record_event(actor=user, action='transfer_class', obj=s)

    return Response({'ok': True, 'teacher_type': s.teacher_type})
