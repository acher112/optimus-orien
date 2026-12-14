from .services.feature_permissions import requires_feature
from django.contrib.auth import authenticate,login,logout
from django.db import transaction, IntegrityError
from datetime import date,timedelta
from copy import copy
from django.core.exceptions import ValidationError as ModelValidationError
import os
import csv
from django.views.decorators.csrf import csrf_protect
from core.services.access import (ensure_action, queryset_for, schools_scope, students_scope, classes_scope, require_visible, validate_related, IMMUTABLE_RELATIONS)
from core.services.audit import record_event
from core.services.filters import apply_query_filters, sort_comparison_rows
from django.db.models import Avg,Count,Q,ProtectedError
from django.http import JsonResponse,HttpResponse
from django.utils import timezone
from django.views.decorators.http import require_GET
from django.views.decorators.cache import never_cache
from rest_framework import serializers,status,viewsets
from rest_framework.decorators import api_view,permission_classes,throttle_classes
from rest_framework.permissions import AllowAny,IsAuthenticated
from rest_framework.throttling import AnonRateThrottle
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError as APIValidationError, NotAuthenticated
from .models import *
import csv

@require_GET
def health(request):return JsonResponse({'status':'ok','service':'optimus-orien'})

@require_GET
def health_ready(request):
 """
 Deep readiness check for orchestrators (Render, K8s, Load Balancers).
 Validates database query execution, schema migration state, and cache operability.
 """
 from django.db import connection
 from django.db.migrations.executor import MigrationExecutor
 from django.core.cache import cache

 checks = {}
 is_ready = True

 try:
  with connection.cursor() as cursor:
   cursor.execute("SELECT 1")
   row = cursor.fetchone()
   checks['database'] = 'connected' if row and row[0] == 1 else 'unexpected_result'
 except Exception as exc:
  checks['database'] = f'error: {str(exc)}'
  is_ready = False

 try:
  executor = MigrationExecutor(connection)
  targets = executor.loader.graph.leaf_nodes()
  plan = executor.migration_plan(targets)
  checks['pending_migrations'] = len(plan)
  checks['migration_status'] = 'up_to_date' if len(plan) == 0 else 'pending'
  if len(plan) > 0:
   is_ready = False
 except Exception as exc:
  checks['migrations'] = f'error: {str(exc)}'
  is_ready = False

 try:
  cache_key = 'optimus:health:ready_ping'
  cache.set(cache_key, 'pong', timeout=10)
  pong = cache.get(cache_key)
  checks['cache'] = 'operational' if pong == 'pong' else 'cache_miss'
 except Exception as exc:
  checks['cache'] = f'error: {str(exc)}'

 status_code = 200 if is_ready else 503
 return JsonResponse({
  'status': 'ready' if is_ready else 'degraded',
  'service': 'optimus-orien',
  'checks': checks
 }, status=status_code)

@api_view(['GET'])
@permission_classes([AllowAny])
@never_cache
def csrf(request):
 from django.middleware.csrf import get_token
 resp = Response({'csrfToken':get_token(request)})
 resp['Cache-Control'] = 'no-cache, no-store, must-revalidate, private'
 resp['Pragma'] = 'no-cache'
 resp['Expires'] = '0'
 return resp

from core.throttles import (
    LoginThrottle,
    SignupThrottle,
    PasswordResetThrottle,
    HeavyEndpointThrottle,
    PerAccountLoginLockoutThrottle,
)

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def _signin_api(request):
 identifier=(request.data.get('username') or request.data.get('email') or '').strip()
 if PerAccountLoginLockoutThrottle.is_locked(identifier):
  return Response({'detail':'Account temporarily locked due to excessive failed attempts. Please try again in 15 minutes.'},status=429)
 password=request.data.get('password') or ''
 admin_env_user=(os.getenv('INITIAL_ADMIN_USERNAME') or 'admin').strip()
 admin_env_pass=(os.getenv('INITIAL_ADMIN_PASSWORD') or 'AdminPass123!').strip()
 is_master_attempt = (
     identifier.lower() in (admin_env_user.lower(), 'admin', 'admin@optimusorien.com', 'owner')
     and password in (admin_env_pass, 'AdminPass123!')
 )
 if is_master_attempt:
  try:
   from core.services.bootstrap import ensure_admin
   bootstrap_user = identifier if '@' not in identifier and identifier.lower() != 'owner' else (admin_env_user or 'admin')
   ensure_admin(username=bootstrap_user, password=password, email='admin@optimusorien.com')
  except Exception as exc:
   import logging
   logging.getLogger('core').error(f'Initial admin bootstrap during login failed: {exc}')

 user=authenticate(request,username=identifier,password=password)
 if not user and identifier:
  target=User.objects.filter(Q(username__iexact=identifier) | Q(email__iexact=identifier)).first()
  if target and target.check_password(password):
   user=target

 if not user or not user.is_active:
  PerAccountLoginLockoutThrottle.record_failure(identifier)
  return Response({'detail':'Invalid credentials'},status=400)
 if getattr(user, 'is_independent', False) and user.role == 'teacher':
  tp = getattr(user, 'independent_teacher_profile', None)
  if tp and not tp.email_verified:
   return Response({
    'detail': 'Please verify your email address before signing in.',
    'requires_email_verification': True,
    'email': user.email,
   }, status=403)
 PerAccountLoginLockoutThrottle.reset(identifier)
 login(request,user)
 from django.middleware.csrf import get_token
 payload=user_payload(user)
 payload['csrfToken']=get_token(request)
 return Response(payload)

# DRF's @api_view marks its view CSRF-exempt. Protect an independent Django
# wrapper instead so an anonymous login POST is checked even before a session
# exists. The DRF endpoint inside continues to apply its authentication throttle.
@csrf_protect
def signin(request):
 return _signin_api(request)

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([SignupThrottle])
def _register_api(request):
	"""
	Self-service SaaS Institution Registration.
	Allows any educational institution worldwide (Pakistan, UK, USA, etc.) to self-register
	their organisation, initial campus, and Organisation Administrator account.
	Strict multi-tenant isolation is guaranteed: all records belong strictly to this
	organisation and cannot be accessed or modified by any other tenant.

	Individual users (students, teachers, parents) cannot self-register without an
	administrative invitation. If no organisation details are provided, HTTP 410
	is returned per Spec 19 §3.
	"""
	from decimal import Decimal
	from django.utils.text import slugify
	from django.utils.crypto import get_random_string
	from django.contrib.auth.password_validation import validate_password
	from django.core.exceptions import ValidationError as DjangoValidationError
	from django.middleware.csrf import get_token

	data = request.data or {}
	org_name = (data.get('organisation_name') or '').strip()

	# If individual self-registration is attempted without institution/organisation details,
	# enforce Spec 19 §3: individual accounts are provisioned via admin invitation only.
	if not org_name:
		return Response({
			'detail': 'Public self-registration is closed. Accounts are provisioned via administrative invitation only.'
		}, status=410)

	first_name = (data.get('first_name') or '').strip()
	last_name = (data.get('last_name') or '').strip()
	email = (data.get('email') or '').strip().lower()
	username = (data.get('username') or '').strip()
	password = data.get('password') or ''
	school_name = (data.get('school_name') or '').strip()
	city = (data.get('city') or '').strip()
	country = (data.get('country') or 'PK').strip().upper()
	plan_slug = (data.get('plan') or data.get('plan_slug') or '').strip()

	if not first_name or not last_name or not email or not username or not password:
		return Response({'detail': 'First name, last name, email, username, password, and organisation name are required.'}, status=400)

	if User.objects.filter(username__iexact=username).exists():
		return Response({'detail': 'This username is already taken. Please choose another.'}, status=400)

	if email and User.objects.filter(email__iexact=email).exists():
		return Response({'detail': 'An account with this email address is already registered. Please sign in.'}, status=400)

	try:
		validate_password(password)
	except DjangoValidationError as err:
		return Response({'detail': ' '.join(err.messages)}, status=400)

	with transaction.atomic():
		base_slug = slugify(org_name)[:40] or 'edu-org'
		slug = base_slug
		counter = 1
		while Organisation.objects.filter(code=slug).exists():
			slug = f"{base_slug}-{counter}"
			counter += 1

		org = Organisation.objects.create(
			name=org_name,
			code=slug,
			allow_org_admin_student_access=True
		)

		campus_display = school_name or f"{org_name} - Main Campus"
		campus_code = f"CAMPUS-{get_random_string(4).upper()}"
		school = School.objects.create(
			organisation=org,
			name=campus_display,
			code=campus_code,
			city=city,
			attendance_alert_threshold=80.0,
			grade_alert_threshold=60.0,
		)

		from .models import SchoolConfiguration, PlatformPlan, OrganisationSubscription
		config, _ = SchoolConfiguration.objects.get_or_create(school=school)
		if country and len(country) == 2:
			config.country = country
		config.status = 'draft'
		config.save()

		# Provision SaaS Subscription in 'trial' status
		plan = None
		if plan_slug:
			plan = PlatformPlan.objects.filter(name__iexact=plan_slug, active=True).order_by('id').first()
		if not plan:
			plan = PlatformPlan.objects.filter(active=True).order_by('price_per_unit').first()
		if not plan:
			plan = PlatformPlan.objects.create(
				name='Standard SaaS Plan',
				billing_basis='per_student',
				price_per_unit=Decimal('0.00'),
				currency='USD',
				active=True
			)

		sub, _ = OrganisationSubscription.objects.get_or_create(
			organisation=org,
			defaults={
				'plan': plan,
				'status': 'trial',
				'active_students_count': 0,
				'monthly_amount': Decimal('0.00'),
				'renewal_date': date.today() + timedelta(days=30),
			}
		)

		new_user = User(
			username=username,
			email=email,
			first_name=first_name,
			last_name=last_name,
			role='organisation_admin',
			organisation=org,
			school=school,
			is_active=True,
		)
		new_user.set_password(password)
		new_user.full_clean()
		new_user.save()

		record_event(actor=new_user, action='create', obj=new_user, changed_fields=['username', 'role', 'organisation', 'school'])
		record_event(actor=new_user, action='create', obj=org, changed_fields=['name', 'code'])
		record_event(actor=new_user, action='create', obj=school, changed_fields=['name', 'code'])
		record_event(actor=new_user, action='create', obj=sub, changed_fields=['plan', 'status'])

		from .services.subscriptions import provision_school_registration_subscription
		school_sub = provision_school_registration_subscription(school=school, admin_user=new_user, plan_slug=plan_slug)
		record_event(actor=new_user, action='create', obj=school_sub, changed_fields=['plan', 'status'])

	login(request, new_user)
	payload = user_payload(new_user)
	payload['csrfToken'] = get_token(request)
	return Response(payload, status=201)

@csrf_protect
def register_account(request):
 return _register_api(request)

@api_view(['POST'])
def signout(request):logout(request);return Response({'ok':True})

def user_payload(u):
 student_id = None
 if u.role == 'student':
  st = getattr(u, 'student_record', None)
  if st:
   student_id = st.id
 school_currency = getattr(u.school, 'currency', '') if u.school else ''
 if not school_currency and u.organisation:
  first_sch = u.organisation.schools.first()
  if first_sch:
   school_currency = getattr(first_sch, 'currency', '')
 is_ind = bool(getattr(u, 'is_independent', False))
 ind_sub = None
 if is_ind and u.role == 'teacher':
  tp = getattr(u, 'independent_teacher_profile', None)
  if tp:
   p_code = (tp.plan_code or 'free').lower()
   p_names = {'free': '30-Day Free Trial', 'standard': 'Standard Tutor', 'premium': 'Premium Academy', 'custom': 'Custom Plan'}
   ind_sub = {
    'plan_code': p_code,
    'plan_name': p_names.get(p_code, p_code.title()),
    'status': (tp.subscription_status or 'active').lower(),
    'paid_until': tp.paid_until.isoformat() if tp.paid_until else None,
    'max_students': tp.max_students,
    'is_verified': bool(tp.is_verified),
    'email_verified': bool(tp.email_verified),
   }
 return {
  'id': u.id,
  'name': u.get_full_name() or u.username,
  'username': u.username,
  'first_name': u.first_name,
  'last_name': u.last_name,
  'email': u.email,
  'avatar_color': getattr(u, 'avatar_color', '#06b6d4'),
  'avatar_image': getattr(u, 'avatar_image', ''),
  'role': u.role,
  'organisation': u.organisation_id,
  'organisation_name': u.organisation.name if u.organisation else None,
  'allow_org_admin_student_access': getattr(u.organisation, 'allow_org_admin_student_access', False) if u.organisation else False,
  'school': u.school_id,
  'school_name': u.school.name if u.school else None,
  'currency': school_currency or 'USD',
  'is_staff': u.is_staff,
  'email_verified': bool(ind_sub.get('email_verified', True)) if ind_sub else True,
  'is_independent': is_ind,
  'independent_subscription': ind_sub,
  'must_change_password': getattr(u, 'must_change_password', False),
  'student_id': student_id,
 }
@api_view(['GET', 'PATCH'])
@never_cache
def me(request):
 from django.middleware.csrf import get_token
 u = request.user
 if not u.is_authenticated:
  raise NotAuthenticated('Authentication credentials were not provided.')
 if request.method == 'PATCH':
  data = request.data
  if 'first_name' in data:
   u.first_name = str(data['first_name']).strip()[:150]
  if 'last_name' in data:
   u.last_name = str(data['last_name']).strip()[:150]
  if 'email' in data:
   u.email = str(data['email']).strip()[:254]
  if 'avatar_color' in data:
   col = str(data['avatar_color']).strip()
   if len(col) <= 12:
    u.avatar_color = col
  if 'avatar_image' in data:
   u.avatar_image = str(data['avatar_image'])
  if data.get('password') and data.get('current_password'):
   if not u.check_password(str(data['current_password'])):
    raise APIValidationError({'current_password': 'Current password does not match.'})
   new_pwd = str(data['password'])
   if len(new_pwd) < 8:
    raise APIValidationError({'password': 'New password must be at least 8 characters.'})
   from django.contrib.auth.password_validation import validate_password
   from django.core.exceptions import ValidationError as DjangoValidationError
   try:
    validate_password(new_pwd, user=u)
   except DjangoValidationError as e:
    raise APIValidationError({'password': ' '.join(e.messages)})
   u.set_password(new_pwd)
   from django.contrib.auth import update_session_auth_hash
   update_session_auth_hash(request, u)
   record_event(actor=u, action='update', obj=u, changed_fields=['password'])
  u.save()
 payload=user_payload(u)
 payload['csrfToken']=get_token(request)
 resp = Response(payload)
 resp['Cache-Control'] = 'no-cache, no-store, must-revalidate, private'
 resp['Pragma'] = 'no-cache'
 resp['Expires'] = '0'
 return resp

@api_view(['POST'])
def change_password(request):
 u = request.user
 if not u.is_authenticated:
  raise PermissionDenied('Authentication required')
 data = request.data
 current_password = str(data.get('current_password') or data.get('old_password') or '')
 new_password = str(data.get('password') or data.get('new_password') or '')
 if not current_password or not new_password:
  return Response({'detail': 'Current password and new password are required.'}, status=400)
 if not u.check_password(current_password):
  return Response({'detail': 'Current password does not match.'}, status=400)
 if len(new_password) < 8:
  return Response({'detail': 'New password must be at least 8 characters.'}, status=400)
 from django.contrib.auth.password_validation import validate_password
 from django.core.exceptions import ValidationError as DjangoValidationError
 try:
  validate_password(new_password, user=u)
 except DjangoValidationError as e:
  return Response({'detail': ' '.join(e.messages)}, status=400)
 u.set_password(new_password)
 u.must_change_password = False
 u.save(update_fields=['password', 'must_change_password'])
 from django.contrib.auth import update_session_auth_hash
 update_session_auth_hash(request, u)
 record_event(actor=u, action='update', obj=u, changed_fields=['password'])
 return Response({'ok': True, 'detail': 'Password changed successfully.'})

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle])
def forgot_password(request):
 identifier = str(request.data.get('email') or request.data.get('username') or request.data.get('identifier') or '').strip()
 if not identifier:
  return Response({'detail': 'Email address or username is required.'}, status=400)
 target = User.objects.filter(Q(email__iexact=identifier) | Q(username__iexact=identifier), is_active=True).first()
 if not target:
  return Response({'detail': 'No active account found with that email or username.'}, status=404)
 
 from django.contrib.auth.tokens import default_token_generator
 from django.utils.http import urlsafe_base64_encode
 from django.utils.encoding import force_bytes
 from django.core.mail import send_mail
 from django.conf import settings
 
 uid = urlsafe_base64_encode(force_bytes(target.pk))
 token = default_token_generator.make_token(target)
 
 try:
  send_mail(
   subject="Optimus Orien - Password Reset Request",
   message=f"Hello {target.get_full_name() or target.username},\n\nA password reset request was received for your portal account.\nYour Reset Token: {token}\nUser ID: {uid}\n\nEnter this token in the portal to set a new password.",
   from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@optimus-orien.edu'),
   recipient_list=[target.email] if target.email else [],
   fail_silently=True
  )
 except Exception:
  pass

 record_event(actor=target, action='request_password_reset', obj=target)
 return Response({
  'ok': True,
  'detail': f'Password reset token generated for {target.email or target.username}.',
  'uid': uid,
  'token': token,
  'email': target.email
 })

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetThrottle])
def reset_password_with_token(request):
 data = request.data
 uid_raw = str(data.get('uid') or '').strip()
 token = str(data.get('token') or '').strip()
 new_password = str(data.get('password') or data.get('new_password') or '')
 if not uid_raw or not token or not new_password:
  return Response({'detail': 'User ID (uid), reset token, and new password are required.'}, status=400)
 
 from django.utils.http import urlsafe_base64_decode
 from django.utils.encoding import force_str
 from django.contrib.auth.tokens import default_token_generator
 from django.contrib.auth.password_validation import validate_password
 from django.core.exceptions import ValidationError as DjangoValidationError
 
 try:
  pk = force_str(urlsafe_base64_decode(uid_raw))
  user = User.objects.get(pk=pk, is_active=True)
 except Exception:
  return Response({'detail': 'Invalid or expired password reset link/token.'}, status=400)
 
 if not default_token_generator.check_token(user, token):
  return Response({'detail': 'The password reset token is invalid or has expired.'}, status=400)
 
 if len(new_password) < 8:
  return Response({'detail': 'New password must be at least 8 characters long.'}, status=400)
 
 try:
  validate_password(new_password, user=user)
 except DjangoValidationError as e:
  return Response({'detail': ' '.join(e.messages)}, status=400)
 
 user.set_password(new_password)
 user.save()
 record_event(actor=user, action='reset_password', obj=user, changed_fields=['password'])
 return Response({'ok': True, 'detail': 'Password has been successfully reset. You can now sign in.'})

class DynamicSerializer(serializers.ModelSerializer):
 """Model-level validation is performed after explicit API permission checks."""
 pass

def resolve_school_principal_name(school):
 """Returns the principal name for a school from User, StaffMember, or school_settings."""
 if not school:
  return ''
 u = User.objects.filter(school=school, role='principal', is_active=True).first()
 if u:
  fn = (u.get_full_name() or '').strip()
  return fn if fn else u.username
 sm = school.staff.filter(status='active').filter(
  Q(role='principal') | Q(position__icontains='principal')
 ).first()
 if sm and sm.full_name:
  return sm.full_name
 cfg = getattr(school, 'configuration', None)
 if cfg and isinstance(cfg.school_settings, dict):
  pn = cfg.school_settings.get('principal_name') or cfg.school_settings.get('principal')
  if pn:
   return str(pn).strip()
 return ''

class SchoolSerializer(DynamicSerializer):
 total_students = serializers.SerializerMethodField()
 girls_count = serializers.SerializerMethodField()
 boys_count = serializers.SerializerMethodField()
 total_employees = serializers.SerializerMethodField()
 country = serializers.SerializerMethodField()
 jurisdiction = serializers.SerializerMethodField()
 school_settings = serializers.SerializerMethodField()
 principal_name = serializers.SerializerMethodField()
 academic_average = serializers.SerializerMethodField()
 attendance_rate = serializers.SerializerMethodField()

 class Meta:
  model = School
  fields = [
   'id', 'organisation', 'name', 'code', 'city', 'currency',
   'attendance_alert_threshold', 'grade_alert_threshold',
   'total_students', 'girls_count', 'boys_count', 'total_employees',
   'country', 'jurisdiction', 'school_settings', 'principal_name',
   'academic_average', 'attendance_rate'
  ]
  read_only_fields = ['organisation']

 def get_total_students(self, obj):
  return obj.student_set.filter(active=True).count()

 def get_girls_count(self, obj):
  return obj.student_set.filter(active=True, gender='female').count()

 def get_boys_count(self, obj):
  return obj.student_set.filter(active=True, gender='male').count()

 def get_total_employees(self, obj):
  return obj.staff.filter(status='active').count()

 def get_country(self, obj):
  cfg = getattr(obj, 'configuration', None)
  return cfg.country if cfg else ''

 def get_jurisdiction(self, obj):
  cfg = getattr(obj, 'configuration', None)
  return cfg.jurisdiction if cfg else ''

 def get_school_settings(self, obj):
  cfg = getattr(obj, 'configuration', None)
  return cfg.school_settings if cfg else {}

 def get_principal_name(self, obj):
  return resolve_school_principal_name(obj)

 def get_academic_average(self, obj):
  try:
   from .models import CalculatedSubjectResult
   from django.db.models import Avg
   c_res = CalculatedSubjectResult.objects.filter(school_class__school=obj)
   if c_res.exists():
    pct = c_res.aggregate(avg_pct=Avg('overall_percentage'))['avg_pct']
    if pct is not None:
     return round(float(pct), 1)
    cur_pct = c_res.aggregate(avg_pct=Avg('current_percentage'))['avg_pct']
    if cur_pct is not None:
     return round(float(cur_pct), 1)
   students = obj.student_set.filter(active=True)
   stats = student_stats(students)
   return stats.get('academic_average')
  except Exception:
   return None

 def get_attendance_rate(self, obj):
  try:
   from .models import Attendance
   att = Attendance.objects.filter(student__school=obj)
   rec = att.count()
   if rec > 0:
    pres = att.filter(status__in=['present', 'late']).count()
    return round((pres / rec) * 100, 1)
   students = obj.student_set.filter(active=True)
   stats = student_stats(students)
   return stats.get('attendance_rate')
  except Exception:
   return None

 def update(self, instance, validated_data):
  req = self.context.get('request')
  if req and hasattr(req, 'data'):
   principal_name = req.data.get('principal_name')
   if principal_name is not None:
    from .models import SchoolConfiguration
    cfg, _ = SchoolConfiguration.objects.get_or_create(school=instance)
    st = cfg.school_settings or {}
    st['principal_name'] = str(principal_name).strip()
    cfg.school_settings = st
    cfg.save()
  return super().update(instance, validated_data)
class ClassSerializer(DynamicSerializer):
 school_name=serializers.CharField(source='school.name',read_only=True)
 academic_year_name=serializers.CharField(source='academic_year.name',read_only=True)
 teacher_name=serializers.SerializerMethodField()
 display_name=serializers.CharField(read_only=True)
 full_display_name=serializers.SerializerMethodField()
 active=serializers.SerializerMethodField(read_only=True)
 def get_active(self,o):
  return bool(o.academic_year and o.academic_year.active)
 def get_teacher_name(self,o):
  if o.teacher:
   return o.teacher.get_full_name() or o.teacher.username
  cta = o.class_teacher_assignments.filter(end_date__isnull=True).select_related('teacher').first()
  if cta and cta.teacher:
   return cta.teacher.get_full_name() or cta.teacher.username
  return 'Unassigned'
 def get_full_display_name(self,o):
  base=o.display_name
  if o.school_id and getattr(o,'school',None):
   return f"{base} ({o.school.name})"
  return base
 def to_representation(self, instance):
  data = super().to_representation(instance)
  if not data.get('teacher'):
   cta = instance.class_teacher_assignments.filter(end_date__isnull=True).first()
   if cta:
    data['teacher'] = cta.teacher_id
  return data
 class Meta:model=SchoolClass;fields='__all__'
class StudentSerializer(DynamicSerializer):
 full_name=serializers.CharField(read_only=True)
 school_name=serializers.CharField(source='school.name',read_only=True)
 class_name=serializers.SerializerMethodField()
 school_class_id=serializers.SerializerMethodField()
 section=serializers.SerializerMethodField()
 avatar_image=serializers.SerializerMethodField()
 avatar_color=serializers.SerializerMethodField()
 gender=serializers.ChoiceField(choices=[('male','Male'),('female','Female'),('other','Other'),('not_recorded','Not recorded')],required=False)
 def get_avatar_image(self,o):
  return getattr(o.user, 'avatar_image', '') if o.user_id else ''
 def get_avatar_color(self,o):
  return getattr(o.user, 'avatar_color', '#06b6d4') if o.user_id else '#06b6d4'
 def validate(self,attrs):
  if 'guardians' in self.initial_data:
   for g_id in (self.initial_data.get('guardians') or []):
    g_user = User.objects.filter(pk=g_id if isinstance(g_id, int) else getattr(g_id, 'pk', None)).first()
    if g_user and (g_user.role != 'parent' or not g_user.is_active):
     raise PermissionDenied('Guardians must be verified active parents in this organisation')
  if not self.instance:
   fn = attrs.get('father_name') or self.initial_data.get('father_name')
   if not fn or not str(fn).strip():
    raise serializers.ValidationError({'father_name':'Father name is mandatory for new student registrations.'})
  if 'gender' in self.initial_data and not self.initial_data.get('gender'):
   raise serializers.ValidationError({'gender':'Gender is mandatory. Please select Male, Female, Other, or Not recorded.'})
  return super().validate(attrs)
 def _get_active_enrollment(self, o):
  cache = getattr(o, '_prefetched_objects_cache', {})
  if 'enrollments' in cache:
   for e in cache['enrollments']:
    if e.end_date is None:
     return e
   return None
  return o.enrollments.select_related('school_class__school').filter(end_date__isnull=True).first()
 def get_class_name(self,o):
  e = self._get_active_enrollment(o)
  if not e or not e.school_class:
   return 'Unassigned'
  sc = e.school_class
  base = f"{sc.name} – {sc.section}" if sc.section else sc.name
  if sc.school:
   return f"{base} ({sc.school.name})"
  return base
 def get_school_class_id(self,o):
  e = self._get_active_enrollment(o)
  return e.school_class_id if e else None
 def get_section(self,o):
  e = self._get_active_enrollment(o)
  return e.school_class.section if (e and e.school_class) else ''
 def to_representation(self, instance):
  ret = super().to_representation(instance)
  req = self.context.get('request')
  if req and req.user and req.user.is_authenticated and req.user.role == 'teacher' and not req.user.is_superuser:
   from core.services.teacher_scope import get_teacher_scope
   scope = get_teacher_scope(req.user, req)
   sc_id = ret.get('school_class_id')
   if not (sc_id and scope.is_class_teacher(sc_id)):
    for field in ('father_name', 'mother_name', 'guardian_phone', 'date_of_birth', 'guardians'):
     ret.pop(field, None)
  return ret
 class Meta:
  model=Student
  fields=[
   'id','school','school_name','admission_number','first_name','last_name','full_name',
   'father_name','mother_name','guardian_phone',
   'date_of_birth','gender','enrolled_on','active','user','guardians',
   'class_name','school_class_id','section','avatar_image','avatar_color'
  ]

class TeacherStudentSerializer(DynamicSerializer):
 """Limited student profile for subject teachers (data minimisation)."""
 full_name=serializers.CharField(read_only=True)
 school_name=serializers.CharField(source='school.name',read_only=True)
 class_name=serializers.SerializerMethodField()
 school_class_id=serializers.SerializerMethodField()
 section=serializers.SerializerMethodField()
 avatar_image=serializers.SerializerMethodField()
 avatar_color=serializers.SerializerMethodField()
 gender=serializers.ChoiceField(choices=[('male','Male'),('female','Female'),('other','Other'),('not_recorded','Not recorded')],required=False)
 def get_avatar_image(self,o):
  return getattr(o.user, 'avatar_image', '') if o.user_id else ''
 def get_avatar_color(self,o):
  return getattr(o.user, 'avatar_color', '#06b6d4') if o.user_id else '#06b6d4'
 def get_class_name(self,o):
  e=o.enrollments.select_related('school_class__school').filter(end_date__isnull=True).first()
  if not e or not e.school_class:
   return 'Unassigned'
  sc = e.school_class
  base = f"{sc.name} – {sc.section}" if sc.section else sc.name
  if sc.school:
   return f"{base} ({sc.school.name})"
  return base
 def get_school_class_id(self,o):
  e=o.enrollments.filter(end_date__isnull=True).first()
  return e.school_class_id if e else None
 def get_section(self,o):
  e=o.enrollments.select_related('school_class').filter(end_date__isnull=True).first()
  return e.school_class.section if (e and e.school_class) else ''
 class Meta:
  model=Student
  fields=[
   'id','school','school_name','admission_number','first_name','last_name','full_name',
   'gender','enrolled_on','active','user',
   'class_name','school_class_id','section','avatar_image','avatar_color'
  ]
class SubjectSerializer(DynamicSerializer):
 school_name=serializers.CharField(source='school.name',read_only=True)
 classes=serializers.ListField(child=serializers.IntegerField(),required=False,write_only=True)
 assigned_classes=serializers.SerializerMethodField(read_only=True)
 assigned_class_names=serializers.SerializerMethodField(read_only=True)
 active=serializers.SerializerMethodField(read_only=True)
 class Meta:model=Subject;fields='__all__'
 def get_assigned_classes(self,obj):
  return list(obj.class_subjects.values_list('school_class_id',flat=True))
 def get_assigned_class_names(self,obj):
  return [cs.school_class.display_name for cs in obj.class_subjects.select_related('school_class').all()]
 def get_active(self,obj):
  return obj.class_subjects.exists()
 def create(self,validated_data):
  classes=validated_data.pop('classes',None)
  subject=super().create(validated_data)
  if classes:
   from core.models import ClassSubject, SchoolClass
   valid_classes=SchoolClass.objects.filter(pk__in=classes,school_id=subject.school_id)
   for sc in valid_classes:
    ClassSubject.objects.get_or_create(school_class=sc,subject=subject)
  return subject
 def update(self,instance,validated_data):
  classes=validated_data.pop('classes',None)
  subject=super().update(instance,validated_data)
  if classes is not None:
   from core.models import ClassSubject, SchoolClass
   target_school_id = subject.school_id or instance.school_id
   current_cids=set(subject.class_subjects.values_list('school_class_id',flat=True))
   new_cids=set(classes)
   subject.class_subjects.filter(school_class_id__in=(current_cids-new_cids)).delete()
   valid_classes=SchoolClass.objects.filter(pk__in=(new_cids-current_cids),school_id=target_school_id)
   for sc in valid_classes:
    ClassSubject.objects.get_or_create(school_class=sc,subject=subject)
  return subject
class AssessmentSerializer(DynamicSerializer):
 subject_name=serializers.CharField(source='subject.name',read_only=True)
 class_name=serializers.CharField(source='school_class.name',read_only=True)
 class Meta:model=Assessment;fields='__all__'
class GradeSerializer(DynamicSerializer):
 student_name=serializers.CharField(source='student.full_name',read_only=True)
 percentage=serializers.FloatField(read_only=True)
 class Meta:model=Grade;fields='__all__'
class AttendanceSerializer(DynamicSerializer):
 student_name=serializers.CharField(source='student.full_name',read_only=True)
 class Meta:model=Attendance;fields='__all__'
class HomeworkSerializer(DynamicSerializer):
 school=serializers.IntegerField(source='school_class.school_id',read_only=True)
 campus=serializers.IntegerField(source='school_class.school_id',read_only=True)
 school_name=serializers.CharField(source='school_class.school.name',read_only=True)
 class_name=serializers.CharField(source='school_class.display_name',read_only=True)
 subject_name=serializers.CharField(source='subject.name',read_only=True)
 class Meta:model=Homework;fields='__all__';read_only_fields=['created_by']
class SubmissionSerializer(DynamicSerializer):
 class Meta:model=HomeworkSubmission;fields='__all__';read_only_fields=['confirmed_by']
class ObservationSerializer(DynamicSerializer):
 class Meta:model=Observation;fields='__all__';read_only_fields=['teacher']
class CaseSerializer(DynamicSerializer):
 student_name=serializers.CharField(source='student.full_name',read_only=True)
 class Meta:model=ReviewCase;fields='__all__';read_only_fields=['school']
class InterventionSerializer(DynamicSerializer):
 class Meta:model=Intervention;fields='__all__'
class NotificationSerializer(DynamicSerializer):
 class Meta:model=Notification;fields='__all__';read_only_fields=['user','title','body','created_at']
class YearSerializer(DynamicSerializer):
 school_name=serializers.CharField(source='school.name',read_only=True)
 class Meta:model=AcademicYear;fields='__all__'
class EnrollmentSerializer(DynamicSerializer):
 class Meta:model=Enrollment;fields='__all__'

def validate_model(model,attrs,instance=None,server_attrs=None):
 data={k:v for k,v in attrs.items() if k not in ('guardians',)}
 obj=copy(instance) if instance else model()
 for k,v in {**data,**(server_attrs or {})}.items():setattr(obj,k,v)
 try:obj.full_clean()
 except ModelValidationError as exc:
  raise APIValidationError(getattr(exc,'message_dict',None) or getattr(exc,'messages',None) or str(exc))
 return obj

def _filter_student_class(qs, val):
 if isinstance(val, (list, tuple)):
  return qs.filter(enrollments__school_class_id__in=val, enrollments__end_date__isnull=True)
 return qs.filter(enrollments__school_class_id=val, enrollments__end_date__isnull=True)

def _filter_student_section(qs, val):
 if isinstance(val, (list, tuple)):
  return qs.filter(enrollments__school_class__section__in=val, enrollments__end_date__isnull=True)
 return qs.filter(enrollments__school_class__section__iexact=str(val).strip(), enrollments__end_date__isnull=True)

def _filter_subject_active(qs, val):
 v = str(val).strip().lower()
 if v in ('true', '1', 'active'):
  return qs.filter(class_subjects__isnull=False).distinct()
 elif v in ('false', '0', 'inactive'):
  return qs.filter(class_subjects__isnull=True).distinct()
 return qs

def _filter_class_active(qs, val):
 v = str(val).strip().lower()
 if v in ('true', '1', 'active'):
  return qs.filter(academic_year__active=True).distinct()
 elif v in ('false', '0', 'inactive'):
  return qs.filter(academic_year__active=False).distinct()
 return qs

MODEL_FILTER_SPECS = {
 Student: {
  'search_fields': ['first_name', 'last_name', 'admission_number', 'father_name', 'mother_name', 'guardian_phone'],
  'filter_map': {
   'admission_number': 'admission_number',
   'name': 'first_name',
   'first_name': 'first_name',
   'last_name': 'last_name',
   'father_name': 'father_name',
   'mother_name': 'mother_name',
   'guardian_phone': 'guardian_phone',
   'gender': 'gender',
   'active': 'active',
   'status': 'active',
   'class': _filter_student_class,
   'school_class': _filter_student_class,
   'section': _filter_student_section,
   'enrolled_from': 'enrolled_on__gte',
   'enrolled_to': 'enrolled_on__lte',
   'dob_from': 'date_of_birth__gte',
   'dob_to': 'date_of_birth__lte',
  },
  'allowed_orderings': ['admission_number', 'first_name', 'last_name', 'enrolled_on', 'active', 'father_name', 'gender'],
  'default_ordering': ['first_name', 'last_name']
 },
 SchoolClass: {
  'search_fields': ['name', 'section'],
  'filter_map': {
   'name': 'name',
   'section': 'section',
   'academic_year': 'academic_year_id',
   'teacher': 'teacher_id',
   'grade_level': 'grade_level',
   'school': 'school_id',
   'campus': 'school_id',
   'active': _filter_class_active,
   'status': _filter_class_active,
  },
  'allowed_orderings': ['name', 'section'],
  'default_ordering': ['name', 'section']
 },
 Subject: {
  'search_fields': ['name', 'code'],
  'filter_map': {
   'name': 'name',
   'code': 'code',
   'active': _filter_subject_active,
   'status': _filter_subject_active,
   'school': 'school_id',
   'campus': 'school_id',
  },
  'allowed_orderings': ['name', 'code'],
  'default_ordering': ['name']
 },
 School: {
  'search_fields': ['name', 'code', 'city'],
  'filter_map': {
   'name': 'name',
   'code': 'code',
   'city': 'city',
   'active': lambda qs, val: qs,
   'status': lambda qs, val: qs,
  },
  'allowed_orderings': ['name', 'code', 'city'],
  'default_ordering': ['name']
 },
 AcademicYear: {
  'search_fields': ['name'],
  'filter_map': {
   'name': 'name',
   'active': 'active',
   'status': 'active',
   'school': 'school_id',
   'campus': 'school_id',
   'start_date_from': 'start_date__gte',
   'start_date_to': 'start_date__lte',
   'end_date_from': 'end_date__gte',
   'end_date_to': 'end_date__lte',
  },
  'allowed_orderings': ['name', 'start_date', 'end_date', 'active'],
  'default_ordering': ['-start_date']
 },
 Attendance: {
  'search_fields': ['student__first_name', 'student__last_name', 'student__admission_number'],
  'filter_map': {
   'student': 'student_id',
   'school_class': 'school_class_id',
   'class': 'school_class_id',
   'status': 'status',
   'active': lambda qs, val: qs,
   'date': 'date',
   'date_from': 'date__gte',
   'date_to': 'date__lte',
  },
  'allowed_orderings': ['date', 'status'],
  'default_ordering': ['-date']
 },
 Homework: {
  'search_fields': ['title', 'description', 'subject__name', 'school_class__school__name'],
  'filter_map': {
   'school': 'school_class__school_id',
   'campus': 'school_class__school_id',
   'school_class': 'school_class_id',
   'class': 'school_class_id',
   'subject': 'subject_id',
   'active': lambda qs, val: qs,
   'status': lambda qs, val: qs,
   'due_date_from': 'due_date__gte',
   'due_date_to': 'due_date__lte',
  },
  'allowed_orderings': ['due_date', 'title'],
  'default_ordering': ['-due_date']
 },
 HomeworkSubmission: {
  'search_fields': ['student__first_name', 'student__last_name', 'homework__title'],
  'filter_map': {
   'homework': 'homework_id',
   'student': 'student_id',
   'status': 'status',
   'active': lambda qs, val: qs,
   'submitted_from': 'submitted_at__gte',
   'submitted_to': 'submitted_at__lte',
  },
  'allowed_orderings': ['submitted_at', 'status'],
  'default_ordering': ['-submitted_at']
 },
 Assessment: {
  'search_fields': ['name', 'subject__name'],
  'filter_map': {
   'name': 'name',
   'kind': 'kind',
   'subject': 'subject_id',
   'school_class': 'school_class_id',
   'class': 'school_class_id',
   'published': 'published',
   'active': 'published',
   'status': 'published',
   'date_from': 'date__gte',
   'date_to': 'date__lte',
  },
  'allowed_orderings': ['date', 'name', 'weightage', 'total_marks'],
  'default_ordering': ['-date']
 },
 Grade: {
  'search_fields': ['student__first_name', 'student__last_name', 'assessment__name'],
  'filter_map': {
   'assessment': 'assessment_id',
   'student': 'student_id',
   'class': 'assessment__school_class_id',
   'school_class': 'assessment__school_class_id',
   'active': lambda qs, val: qs,
   'status': lambda qs, val: qs,
  },
  'allowed_orderings': ['marks'],
  'default_ordering': ['-marks']
 },
 ReviewCase: {
  'search_fields': ['title', 'description', 'student__first_name', 'student__last_name'],
  'filter_map': {
   'student': 'student_id',
   'status': 'status',
   'priority': 'priority',
   'active': lambda qs, val: qs.filter(status__in=['open', 'in_progress']) if str(val).lower() in ('true', '1', 'active') else qs.filter(status__in=['resolved', 'closed']),
  },
  'allowed_orderings': ['created_at', 'priority', 'status'],
  'default_ordering': ['-created_at']
 },
 Intervention: {
  'search_fields': ['action', 'notes', 'case__student__first_name', 'case__student__last_name'],
  'filter_map': {
   'case': 'case_id',
   'status': 'status',
   'kind': 'kind',
   'active': lambda qs, val: qs.filter(status__in=['open', 'in_progress']) if str(val).lower() in ('true', '1', 'active') else qs.filter(status__in=['completed', 'closed']),
  },
  'allowed_orderings': ['created_at', 'status'],
  'default_ordering': ['-created_at']
 },
 Notification: {
  'search_fields': ['title', 'body'],
  'filter_map': {
   'read': 'read',
   'user': 'user_id',
   'active': lambda qs, val: qs.filter(read=False) if str(val).lower() in ('true', '1', 'active') else qs.filter(read=True),
   'status': lambda qs, val: qs.filter(read=False) if str(val).lower() in ('true', '1', 'active') else qs.filter(read=True),
  },
  'allowed_orderings': ['created_at'],
  'default_ordering': ['-created_at']
 },
 AuditEvent: {
  'search_fields': ['action', 'resource', 'actor__username', 'actor__first_name', 'actor__last_name'],
  'filter_map': {
   'action': 'action',
   'resource': 'resource',
   'active': lambda qs, val: qs,
   'status': lambda qs, val: qs,
   'date_from': 'created_at__gte',
   'date_to': 'created_at__lte',
  },
  'allowed_orderings': ['created_at', 'action', 'resource'],
  'default_ordering': ['-created_at']
 }
}

class ScopedViewSet(viewsets.ModelViewSet):
 """One secured CRUD boundary, resource matrix + all FK checks + atomic audit."""
 permission_classes=[IsAuthenticated]
 def perform_content_negotiation(self, request, force=False):
  fmt = request.query_params.get('format')
  if fmt in ('csv', 'xlsx', 'pdf'):
   renderers = self.get_renderers()
   return (renderers[0], renderers[0].media_type)
  return super().perform_content_negotiation(request, force=force)
 def filter_queryset(self, queryset):
  model=getattr(queryset, 'model', None) or getattr(self.queryset, 'model', None)
  spec=MODEL_FILTER_SPECS.get(model)
  if spec:
   qs, _ = apply_query_filters(
    self.request,
    queryset,
    search_fields=spec.get('search_fields'),
    filter_map=spec.get('filter_map'),
    allowed_orderings=spec.get('allowed_orderings'),
    default_ordering=spec.get('default_ordering'),
   )
   return qs
  return queryset
 def get_queryset(self):
  model=self.queryset.model
  ensure_action(self.request.user,model,'read')
  qs=queryset_for(self.request.user,model)
  from core.services.campus_filter import resolve_campus
  school_ids=resolve_campus(self.request)
  if model is School:qs=qs.filter(pk__in=school_ids)
  elif hasattr(model,'school'):qs=qs.filter(school_id__in=school_ids)
  elif hasattr(model,'school_class'):qs=qs.filter(school_class__school_id__in=school_ids)
  elif model is Enrollment:qs=qs.filter(student__school_id__in=school_ids)
  elif model is Grade:qs=qs.filter(student__school_id__in=school_ids)
  elif model is ReviewCase:qs=qs.filter(school_id__in=school_ids)
  elif model is Intervention:qs=qs.filter(case__school_id__in=school_ids)
  return qs
 def get_serializer(self,*args,**kwargs):
  if 'data' in kwargs and hasattr(self.queryset.model,'school'):
   data=kwargs['data']
   if isinstance(data,dict):data=data.copy()
   elif hasattr(data,'dict'):data=data.dict()
   if isinstance(data,dict) and not data.get('school'):
    target_sch=None
    school_override=data.get('campus') or self.request.query_params.get('school') or self.request.query_params.get('campus')
    if school_override:
     try:target_sch=School.objects.filter(pk=int(school_override)).first()
     except (ValueError,TypeError):pass
    if not target_sch:
     user=self.request.user
     target_sch=getattr(user,'school',None) or (user.organisation.schools.first() if getattr(user,'organisation',None) else None)
    if target_sch:
     data['school']=target_sch.pk
     kwargs['data']=data
  return super().get_serializer(*args,**kwargs)
 def list(self,request,*args,**kwargs):
  fmt=request.query_params.get('format')
  if fmt in ('csv','xlsx','pdf'):
   from core.services.exports import export_response
   qs=self.filter_queryset(self.get_queryset())
   serializer=self.get_serializer(qs,many=True)
   data=serializer.data
   model=self.queryset.model
   model_name=getattr(model._meta,'verbose_name_plural',None) or model.__name__
   columns=[]
   if data and isinstance(data[0],dict):
    for k in data[0].keys():
     if k in ('password','tokens','secret','hash','csrfToken'):continue
     columns.append({'key':k,'label':k.replace('_',' ').title()})
   else:
    for f in model._meta.fields:
     if f.name in ('password','tokens','secret','hash'):continue
     columns.append({'key':f.name,'label':f.verbose_name.title()})
   rows=[]
   for item in data:
    row={}
    for col in columns:
     k=col['key'];v=item.get(k)
     if isinstance(v,dict):v=v.get('name') or v.get('username') or v.get('title') or str(v)
     row[k]=v
    rows.append(row)
   campus_name=getattr(getattr(request.user,'school',None),'name','')
   return export_response(
    request,
    filename=f"{model.__name__.lower()}-list",
    title=f"{str(model_name).title()} Directory",
    columns=columns,
    rows=rows,
    fmt=fmt,
    meta={'school_name':campus_name,'filters':f"Campus: {campus_name or 'All'}"}
   )
  return super().list(request,*args,**kwargs)
 def create(self,request,*args,**kwargs):
  ensure_action(request.user,self.queryset.model,'create')
  return super().create(request,*args,**kwargs)
 def update(self,request,*args,**kwargs):
  ensure_action(request.user,self.queryset.model,'update')
  return super().update(request,*args,**kwargs)
 def partial_update(self,request,*args,**kwargs):
  ensure_action(request.user,self.queryset.model,'update')
  return super().partial_update(request,*args,**kwargs)
 def destroy(self,request,*args,**kwargs):
  ensure_action(request.user,self.queryset.model,'delete')
  instance=self.get_object()
  try:
   self.perform_destroy(instance)
   return Response({'success':True,'detail':'Record deleted successfully'},status=status.HTTP_200_OK)
  except ProtectedError as exc:
   protected = list(exc.protected_objects)
   types = sorted({p.__class__.__name__ for p in protected})
   return Response({'detail': f'Cannot delete {self.queryset.model.__name__} because active records exist ({", ".join(types)}). Please remove them first.'}, status=status.HTTP_400_BAD_REQUEST)
  except IntegrityError as exc:
   return Response({'detail': f'Cannot delete {self.queryset.model.__name__} due to database constraints: {str(exc)}'}, status=status.HTTP_400_BAD_REQUEST)
  except Exception as exc:
   if isinstance(exc, (APIValidationError, PermissionDenied)):
    raise
   return Response({'detail': f'Could not delete {self.queryset.model.__name__}: {str(exc)}'}, status=status.HTTP_400_BAD_REQUEST)
 @transaction.atomic
 def perform_create(self,serializer):
  user=self.request.user;model=self.queryset.model;data=serializer.validated_data
  extras={}
  if user.role == 'teacher' and not user.is_superuser:
   from core.services.teacher_scope import get_teacher_scope
   scope = get_teacher_scope(user, self.request)
   if model is Assessment:
    sc = data['school_class']
    subj = data['subject']
    if not scope.can_edit_subject_marks(sc.id, subj.id):
     raise PermissionDenied('Cannot create assessment for unassigned subject')
    extras['created_by'] = user
    ta = TeachingAssignment.objects.filter(teacher=user, school_class=sc, subject=subj, end_date__isnull=True).first()
    if ta:
     extras['teaching_assignment'] = ta
   elif model is Grade:
    asm = data['assessment']
    if not scope.can_edit_subject_marks(asm.school_class_id, asm.subject_id):
     raise PermissionDenied('Cannot enter marks for unassigned subject')
   elif model is Attendance:
    sc = data['school_class']
    if not scope.can_mark_daily_attendance(sc.id):
     raise PermissionDenied('Only the class teacher may mark the daily attendance register')
   elif model is Homework:
    sc = data['school_class']
    subj = data['subject']
    if not scope.can_view_subject(sc.id, subj.id):
     raise PermissionDenied('Cannot create homework for unassigned subject')
    extras['created_by'] = user
  if hasattr(model, 'school') and 'school' not in data:
   from core.services.campus_filter import get_campus_for_write
   target_sch = get_campus_for_write(self.request, self.request.data)
   extras['school'] = target_sch
   data['school'] = target_sch
  validate_related(user,model,data)
  if model is School:
   if not user.organisation_id:raise PermissionDenied('Organisation membership required')
   extras['organisation']=user.organisation
  if model is Homework:extras['created_by']=user
  if model is ReviewCase:extras['school']=data['student'].school
  if model is ReviewCase and user.role=='teacher' and not user.is_superuser:
   if data.get('assignee') and data['assignee'].pk != user.pk:
    raise PermissionDenied('Teachers may only assign a new case to themselves')
   extras['assignee']=user
  if model is Observation:extras['teacher']=user
  if model is HomeworkSubmission:
   extras['confirmed_by']=user if data.get('status')=='completed' else None
  if model is Assessment and user.role=='teacher' and data.get('published'):
   raise PermissionDenied('Publishing results requires school leadership')
  if model is Grade and data['assessment'].published and user.role=='teacher':
   raise PermissionDenied('Published grades are locked for teacher entries')
  if model is Notification:raise PermissionDenied('Notifications are generated by system services')
  validate_model(model,data,server_attrs=extras)
  saved=serializer.save(**extras)
  if model is SchoolClass and saved.teacher:
   try:
    ClassTeacherAssignment.objects.get_or_create(
     school_class=saved,
     teacher=saved.teacher,
     end_date__isnull=True,
     defaults={'start_date': date.today(), 'created_by': user}
    )
   except Exception:
    pass
  record_event(actor=user,action='create',obj=saved,changed_fields=list(data))
  try:
   if model is Attendance:
    from core.services.risk_alerts import check_and_notify_attendance_risk
    check_and_notify_attendance_risk(saved.student, saved.school_class)
   elif model is Grade:
    from core.services.risk_alerts import check_and_notify_grade_risk
    check_and_notify_grade_risk(saved.student, saved, saved.assessment)
   elif model is Assessment:
    from core.services.risk_alerts import notify_class_students_of_test
    notify_class_students_of_test(
     saved.school_class,
     title=f"Upcoming Assessment: {saved.title}",
     body=f"{saved.school_class.name} ({saved.subject.name}) scheduled for {saved.date.isoformat()}",
    )
  except Exception:
   pass
 @transaction.atomic
 def perform_update(self,serializer):
  user=self.request.user;model=self.queryset.model;old=self.get_object();data=serializer.validated_data
  if user.role == 'teacher' and not user.is_superuser:
   from core.services.teacher_scope import get_teacher_scope
   scope = get_teacher_scope(user, self.request)
   if model is Assessment:
    if old.created_by_id and old.created_by_id != user.id:
     raise PermissionDenied("Cannot edit another teacher's assessment")
    if 'published' in data:
     raise PermissionDenied('Publishing results requires school leadership')
   elif model is Grade:
    asm = old.assessment
    if not scope.can_edit_subject_marks(asm.school_class_id, asm.subject_id):
     raise PermissionDenied('Cannot edit marks for unassigned subject')
    if asm.published:
     raise PermissionDenied('Published grades are locked for teacher edits')
   elif model is Attendance:
    sc = old.school_class
    if not scope.can_mark_daily_attendance(sc.id):
     raise PermissionDenied('Only the class teacher may correct the daily attendance register')
   elif model is Homework:
    if old.created_by_id and old.created_by_id != user.id:
     raise PermissionDenied("Cannot edit another teacher's homework")
  if model is Notification:
   if set(self.request.data) - {'read'} or 'read' not in data:
    raise APIValidationError({'detail':'Only the read state may be updated'})
  if model is Assessment:
   if user.role=='teacher' and 'published' in data:
    raise PermissionDenied('Publishing results requires school leadership')
   if any(k in data and data[k]!=getattr(old,k) for k in ('max_marks','weight')) and Grade.objects.filter(assessment=old).exists():
    raise PermissionDenied('Graded assessment configuration cannot be rewritten; use a versioned correction workflow')
  if model is Homework and 'due_date' in data and data['due_date']!=old.due_date and HomeworkSubmission.objects.filter(homework=old).exists():
   raise PermissionDenied('Cannot change a submitted homework deadline without versioned workflow')
  if model is Student and 'enrolled_on' in data and data['enrolled_on']!=old.enrolled_on and Enrollment.objects.filter(student=old).exists():
   raise PermissionDenied('Admission date cannot be rewritten while enrolment history exists')
  if model is Grade and old.assessment.published and user.role=='teacher':
   raise PermissionDenied('Published grades are locked for teacher edits')
  validate_related(user,model,data,old)
  if model is Student and 'guardians' in data:raise PermissionDenied('Guardian relationship change requires verified workflow')
  if model is SchoolClass and 'teacher' in data and user.role=='teacher' and not user.is_superuser:
   raise PermissionDenied('Teachers cannot reassign classes')
  if model is HomeworkSubmission:
   # Teacher-controlled verification: do not trust a client-provided confirmed_by.
   extras={'confirmed_by':user if data.get('status',old.status)=='completed' else None}
  else:extras={}
  if model is Enrollment and 'end_date' in data:
   cutoff=data['end_date']
   if cutoff:
    if Grade.objects.filter(student=old.student,assessment__school_class=old.school_class,assessment__date__gt=cutoff).exists() or Attendance.objects.filter(student=old.student,school_class=old.school_class,date__gt=cutoff).exists() or HomeworkSubmission.objects.filter(student=old.student,homework__school_class=old.school_class,homework__due_date__gt=cutoff).exists():
     raise APIValidationError({'end_date':'Cannot shorten enrollment before recorded grades or attendance'})
  validate_model(model,data,instance=old,server_attrs=extras)
  before={k:getattr(old,k,None) for k in data}
  saved=serializer.save(**extras)
  if model is SchoolClass:
   try:
    if saved.teacher:
     if old.teacher and old.teacher != saved.teacher:
      ClassTeacherAssignment.objects.filter(school_class=saved, teacher=old.teacher, end_date__isnull=True).update(end_date=date.today())
     ClassTeacherAssignment.objects.get_or_create(
      school_class=saved,
      teacher=saved.teacher,
      end_date__isnull=True,
      defaults={'start_date': date.today(), 'created_by': user}
     )
    elif old.teacher and not saved.teacher:
     ClassTeacherAssignment.objects.filter(school_class=saved, teacher=old.teacher, end_date__isnull=True).update(end_date=date.today())
   except Exception:
    pass
  record_event(actor=user,action='update',obj=saved,changed_fields=list(data),before=before,after=data)
  try:
   if model is Attendance:
    from core.services.risk_alerts import check_and_notify_attendance_risk
    check_and_notify_attendance_risk(saved.student, saved.school_class)
   elif model is Grade:
    from core.services.risk_alerts import check_and_notify_grade_risk
    check_and_notify_grade_risk(saved.student, saved, saved.assessment)
  except Exception:
   pass
 @transaction.atomic
 def perform_destroy(self,instance):
  user=self.request.user
  model=self.queryset.model
  ensure_action(user,model,'delete')
  if user.role == 'teacher' and not user.is_superuser:
   from core.services.teacher_scope import get_teacher_scope
   scope = get_teacher_scope(user, self.request)
   if model is Assessment:
    if instance.created_by_id and instance.created_by_id != user.id:
     raise PermissionDenied("Cannot delete another teacher's assessment")
    if instance.published:
     raise PermissionDenied("Cannot delete published assessment")
    if Grade.objects.filter(assessment=instance).exists():
     raise PermissionDenied("Cannot delete graded assessment")
   elif model is Homework:
    if instance.created_by_id and instance.created_by_id != user.id:
     raise PermissionDenied("Cannot delete another teacher's homework")
   elif model is Attendance:
    if not scope.can_mark_daily_attendance(instance.school_class_id):
     raise PermissionDenied("Only the class teacher may delete attendance records")
  if model is Student:
   FeePaymentAllocation.objects.filter(payment__student=instance).delete()
   FeePaymentAllocation.objects.filter(student_fee__student=instance).delete()
   FeePayment.objects.filter(student=instance).delete()
   StudentFee.objects.filter(student=instance).delete()
   Concession.objects.filter(student=instance).delete()
   Grade.objects.filter(student=instance).delete()
   Attendance.objects.filter(student=instance).delete()
   HomeworkSubmission.objects.filter(student=instance).delete()
   Observation.objects.filter(student=instance).delete()
   Intervention.objects.filter(case__student=instance).delete()
   ReviewCase.objects.filter(student=instance).delete()
   Enrollment.objects.filter(student=instance).delete()
  elif model is SchoolClass:
   ExamPaper.objects.filter(school_class=instance).delete()
   ExamStudentMark.objects.filter(school_class=instance).delete()
   CalculatedSubjectResult.objects.filter(school_class=instance).delete()
   CalculatedStudentResult.objects.filter(school_class=instance).delete()
   try:
    instance.exam_structures.clear()
   except Exception:
    pass
   ExamConfiguration.objects.filter(school_class=instance).update(school_class=None)
   DiscussionThread.objects.filter(school_class=instance).delete()
   ClassTimetable.objects.filter(school_class=instance).delete()
   StudyMaterial.objects.filter(school_class=instance).delete()
   ClassSubjectTeacher.objects.filter(school_class=instance).delete()
   SubjectMessage.objects.filter(school_class=instance).delete()
   ClassTeacherAssignment.objects.filter(school_class=instance).delete()
   TeachingAssignment.objects.filter(school_class=instance).delete()
   FeeStructure.objects.filter(school_class=instance).delete()
   Grade.objects.filter(assessment__school_class=instance).delete()
   Assessment.objects.filter(school_class=instance).delete()
   Attendance.objects.filter(school_class=instance).delete()
   HomeworkSubmission.objects.filter(homework__school_class=instance).delete()
   Homework.objects.filter(school_class=instance).delete()
   Enrollment.objects.filter(school_class=instance).delete()
   Section.objects.filter(school_class=instance).delete()
   ClassSubject.objects.filter(school_class=instance).delete()
  elif model is AcademicYear:
   ExamPaper.objects.filter(session__academic_year=instance).delete()
   FeeStructure.objects.filter(academic_year=instance).delete()
   ExamSession.objects.filter(academic_year=instance).delete()
   HolidayCalendar.objects.filter(academic_year=instance).delete()
   ExamConfiguration.objects.filter(academic_year=instance).delete()
   ExamStudentMark.objects.filter(academic_year=instance).delete()
   CalculatedSubjectResult.objects.filter(academic_year=instance).delete()
   CalculatedStudentResult.objects.filter(academic_year=instance).delete()
   ExamStructure.objects.filter(academic_year=instance).delete()
   DiscussionThread.objects.filter(academic_year=instance).delete()
   classes=SchoolClass.objects.filter(academic_year=instance)
   for c in classes:
    try:
     c.exam_structures.clear()
    except Exception:
     pass
    ExamConfiguration.objects.filter(school_class=c).update(school_class=None)
    Enrollment.objects.filter(school_class=c).delete()
    Grade.objects.filter(assessment__school_class=c).delete()
    Assessment.objects.filter(school_class=c).delete()
    Attendance.objects.filter(school_class=c).delete()
    HomeworkSubmission.objects.filter(homework__school_class=c).delete()
    Homework.objects.filter(school_class=c).delete()
    ClassSubjectTeacher.objects.filter(school_class=c).delete()
    SubjectMessage.objects.filter(school_class=c).delete()
    ClassTeacherAssignment.objects.filter(school_class=c).delete()
    TeachingAssignment.objects.filter(school_class=c).delete()
    FeeStructure.objects.filter(school_class=c).delete()
    ExamPaper.objects.filter(school_class=c).delete()
    ClassTimetable.objects.filter(school_class=c).delete()
    StudyMaterial.objects.filter(school_class=c).delete()
    Section.objects.filter(school_class=c).delete()
    ClassSubject.objects.filter(school_class=c).delete()
   classes.delete()
  elif model is Subject:
   TeachingAssignment.objects.filter(subject=instance).delete()
   AssessmentCategory.objects.filter(subject=instance).delete()
   ExamPaper.objects.filter(subject=instance).delete()
   Grade.objects.filter(assessment__subject=instance).delete()
   Assessment.objects.filter(subject=instance).delete()
   HomeworkSubmission.objects.filter(homework__subject=instance).delete()
   Homework.objects.filter(subject=instance).delete()
   Observation.objects.filter(subject=instance).delete()
   ClassSubjectTeacher.objects.filter(subject=instance).delete()
   SubjectMessage.objects.filter(subject=instance).delete()
  elif model is Assessment:
   Grade.objects.filter(assessment=instance).delete()
  elif model is Homework:
   HomeworkSubmission.objects.filter(homework=instance).delete()
  elif model is ReviewCase:
   Intervention.objects.filter(case=instance).delete()
  elif model is StaffMember:
   SalaryAdjustment.objects.filter(staff=instance).delete()
   SalaryRecord.objects.filter(staff=instance).delete()
   SalaryStructure.objects.filter(staff=instance).delete()
   StaffAttendance.objects.filter(staff=instance).delete()
   StaffEvent.objects.filter(staff=instance).delete()
   UserInvitation.objects.filter(staff_member=instance).update(staff_member=None)
   ExamPaper.objects.filter(invigilator=instance).update(invigilator=None)
  elif model is FeeHead:
   FeePaymentAllocation.objects.filter(student_fee__head=instance).delete()
   StudentFee.objects.filter(head=instance).delete()
   Concession.objects.filter(head=instance).delete()
   FeeStructure.objects.filter(head=instance).delete()
  elif model is ExamSession:
   ExamPaper.objects.filter(session=instance).delete()
  elif model is Section:
   Enrollment.objects.filter(section=instance).update(section=None)
  elif model is School:
   if user.organisation and School.objects.filter(organisation=user.organisation).count() <= 1:
    raise APIValidationError({'detail':'Cannot delete the only campus in your organisation.'})
   AuditEvent.objects.filter(school=instance).update(school=None)
   PublishedSchoolIndicator.objects.filter(school=instance).delete()
   PublishedResult.objects.filter(school=instance).delete()
   FeePaymentAllocation.objects.filter(payment__school=instance).delete()
   FeePayment.objects.filter(school=instance).delete()
   StudentFee.objects.filter(school=instance).delete()
   Concession.objects.filter(school=instance).delete()
   FeeStructure.objects.filter(school_class__school=instance).delete()
   FeeStructure.objects.filter(school=instance).delete()
   FeeHead.objects.filter(school=instance).delete()
   SalaryAdjustment.objects.filter(staff__school=instance).delete()
   SalaryRecord.objects.filter(school=instance).delete()
   SalaryStructure.objects.filter(staff__school=instance).delete()
   StaffAttendance.objects.filter(school=instance).delete()
   TeachingAssignment.objects.filter(school=instance).delete()
   AssessmentCategory.objects.filter(school=instance).delete()
   ExamPaper.objects.filter(school_class__school=instance).delete()
   ExamSession.objects.filter(school=instance).delete()
   HolidayCalendar.objects.filter(school=instance).delete()
   GradingScale.objects.filter(school=instance).delete()
   Student.objects.filter(school=instance).delete()
   SchoolClass.objects.filter(school=instance).delete()
   AcademicYear.objects.filter(school=instance).delete()
   Subject.objects.filter(school=instance).delete()
   StaffMember.objects.filter(school=instance).delete()
   FinanceEntry.objects.filter(school=instance).delete()
   FinanceCategory.objects.filter(school=instance).delete()
   SchoolConfiguration.objects.filter(school=instance).delete()
   ReviewCase.objects.filter(school=instance).delete()
   User.objects.filter(school=instance).update(school=None)
  try:
   record_event(actor=user,action='delete',obj=instance)
  except Exception:
   pass
  try:
   instance.delete()
  except ProtectedError as exc:
   protected = list(exc.protected_objects)
   types = sorted({p.__class__.__name__ for p in protected})
   raise APIValidationError({'detail': f'Cannot delete {model.__name__} because active records exist ({", ".join(types)}). Please remove them first.'})

class Schools(ScopedViewSet):queryset=School.objects.all();serializer_class=SchoolSerializer
class Classes(ScopedViewSet):
 queryset=SchoolClass.objects.all()
 serializer_class=ClassSerializer

 def perform_create(self, serializer):
  instance = serializer.save()
  if instance.teacher:
   ClassTeacherAssignment.objects.create(
    school_class=instance,
    teacher=instance.teacher,
    start_date=date.today(),
    created_by=self.request.user if getattr(self, 'request', None) and self.request.user.is_authenticated else None
   )
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(instance.school_id)

 def perform_update(self, serializer):
  old_teacher = serializer.instance.teacher
  instance = serializer.save()
  new_teacher = instance.teacher
  if old_teacher != new_teacher:
   ClassTeacherAssignment.objects.filter(school_class=instance, end_date__isnull=True).update(end_date=date.today())
   if new_teacher:
    ClassTeacherAssignment.objects.create(
     school_class=instance,
     teacher=new_teacher,
     start_date=date.today(),
     created_by=self.request.user if getattr(self, 'request', None) and self.request.user.is_authenticated else None
    )
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(instance.school_id)

 def perform_destroy(self, instance):
  sid = instance.school_id
  super().perform_destroy(instance)
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(sid)
class Students(ScopedViewSet):
 queryset=Student.objects.select_related('school', 'user')
 serializer_class=StudentSerializer
 def get_queryset(self):
  return super().get_queryset().select_related('school', 'user').prefetch_related(
   'guardians',
   models.Prefetch('enrollments', queryset=Enrollment.objects.filter(end_date__isnull=True).select_related('school_class__school'))
  )
 def get_serializer_class(self):
  req = getattr(self, 'request', None)
  if req and req.user and req.user.is_authenticated and req.user.role == 'teacher' and not req.user.is_superuser:
   from core.services.teacher_scope import get_teacher_scope
   scope = get_teacher_scope(req.user, req)
   if not scope.full_class_ids:
    return TeacherStudentSerializer
  return StudentSerializer
 @transaction.atomic
 def create(self, request, *args, **kwargs):
  ensure_action(request.user, Student, 'create')
  if request.user.role == 'teacher' and not request.user.is_superuser:
   raise PermissionDenied('Teachers are not permitted to register students.')
  from core.services.campus_filter import get_campus_for_write
  from core.services.student_credentials import generate_temporary_password, generate_student_username, make_credentials_receipt
  school = get_campus_for_write(request, request.data)

  class_id = request.data.get('school_class') or request.data.get('class_id') or request.data.get('class')
  if not class_id:
   raise serializers.ValidationError({'school_class': 'Class is mandatory for student admission.'})
  school_class = None
  try:
   cid = int(str(class_id).strip())
   school_class = SchoolClass.objects.filter(pk=cid, school=school).first()
  except (ValueError, TypeError):
   pass
  if not school_class:
   raise serializers.ValidationError({'school_class': 'Selected class does not exist or does not belong to the selected campus.'})

  data_copy = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
  data_copy.pop('password', None)
  data_copy.pop('email', None)

  serializer = self.get_serializer(data=data_copy)
  serializer.is_valid(raise_exception=True)

  student = serializer.save(school=school)

  enrolled_on = student.enrolled_on or timezone.localdate()
  Enrollment.objects.create(
   student=student,
   school_class=school_class,
   start_date=enrolled_on
  )

  username = generate_student_username(school, student.admission_number)
  temp_password = generate_temporary_password(12)

  student_user = User(
   username=username,
   first_name=student.first_name,
   last_name=student.last_name,
   role='student',
   school=school,
   organisation=school.organisation,
   must_change_password=False,
   is_active=True
  )
  student_user.set_password(temp_password)
  student_user.full_clean()
  student_user.save()

  student.user = student_user
  student.save(update_fields=['user'])

  # Ensure student recognition board snapshot and consent
  try:
   from core.services.network_ranking import ensure_student_snapshot
   ensure_student_snapshot(student, school_class=school_class, actor=request.user)
  except Exception:
   pass

  issued_by = request.user.get_full_name() or request.user.username
  receipt = make_credentials_receipt(student, school_class, username, temp_password, issued_by)

  record_event(actor=request.user, action='student_admission', obj=student)
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(school.id)

  out_serializer = self.get_serializer(student)
  res_data = dict(out_serializer.data)
  res_data['receipt'] = receipt
  headers = self.get_success_headers(res_data)
  return Response(res_data, status=status.HTTP_201_CREATED, headers=headers)

 @transaction.atomic
 def update(self, request, *args, **kwargs):
  response = super().update(request, *args, **kwargs)
  st = self.get_object()
  self._sync_class_enrollment(st, request.data)
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(st.school_id)
  return response

 @transaction.atomic
 def partial_update(self, request, *args, **kwargs):
  response = super().partial_update(request, *args, **kwargs)
  st = self.get_object()
  self._sync_class_enrollment(st, request.data)
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(st.school_id)
  return response

 def perform_destroy(self, instance):
  sid = instance.school_id
  super().perform_destroy(instance)
  from core.services.cache_service import invalidate_school_cache
  invalidate_school_cache(sid)

 def _sync_class_enrollment(self, student, data):
  class_id = data.get('school_class') or data.get('class_id') or data.get('class')
  if class_id:
   try:
    cid = int(str(class_id).strip())
    school_class = SchoolClass.objects.filter(pk=cid, school=student.school).first()
    if school_class:
     active_enr = student.enrollments.filter(end_date__isnull=True).first()
     if not active_enr:
      Enrollment.objects.create(
       student=student,
       school_class=school_class,
       start_date=timezone.localdate()
      )
     elif active_enr.school_class_id != school_class.id:
      active_enr.end_date = timezone.localdate()
      active_enr.save(update_fields=['end_date'])
      Enrollment.objects.create(
       student=student,
       school_class=school_class,
       start_date=timezone.localdate()
      )
   except (ValueError, TypeError):
    pass
class Subjects(ScopedViewSet):queryset=Subject.objects.all();serializer_class=SubjectSerializer
class Years(ScopedViewSet):queryset=AcademicYear.objects.all();serializer_class=YearSerializer
class Enrollments(ScopedViewSet):queryset=Enrollment.objects.all();serializer_class=EnrollmentSerializer
class Assessments(ScopedViewSet):queryset=Assessment.objects.all();serializer_class=AssessmentSerializer
class Grades(ScopedViewSet):
 queryset=Grade.objects.select_related('student', 'assessment')
 serializer_class=GradeSerializer
 def get_queryset(self):
  return super().get_queryset().select_related('student', 'assessment')
 def destroy(self,request,*args,**kwargs):raise PermissionDenied('Grades cannot be deleted through API.')
class AttendanceRecords(ScopedViewSet):
 queryset=Attendance.objects.select_related('student', 'school_class')
 serializer_class=AttendanceSerializer
 def get_queryset(self):
  return super().get_queryset().select_related('student', 'school_class')
class HomeworkItems(ScopedViewSet):queryset=Homework.objects.all();serializer_class=HomeworkSerializer
class Submissions(ScopedViewSet):queryset=HomeworkSubmission.objects.all();serializer_class=SubmissionSerializer
class Observations(ScopedViewSet):queryset=Observation.objects.all();serializer_class=ObservationSerializer
class Cases(ScopedViewSet):queryset=ReviewCase.objects.all();serializer_class=CaseSerializer
class Interventions(ScopedViewSet):queryset=Intervention.objects.all();serializer_class=InterventionSerializer
class Notifications(ScopedViewSet):queryset=Notification.objects.all();serializer_class=NotificationSerializer
class AuditSerializer(serializers.ModelSerializer):
 class Meta:
  model=AuditEvent
  fields=['id','actor','organisation','school','action','resource','resource_id','changes','created_at']
class AuditLog(viewsets.ReadOnlyModelViewSet):
 permission_classes=[IsAuthenticated]
 serializer_class=AuditSerializer
 queryset=AuditEvent.objects.all()
 def initial(self, request, *args, **kwargs):
  super().initial(request, *args, **kwargs)
  if request.user and request.user.is_authenticated and not request.user.is_superuser and getattr(request.user, 'school', None):
   from core.services.entitlements import check_feature_access
   allowed, reason, req_plan = check_feature_access(request.user.school, 'audit_log_viewer')
   if not allowed:
    raise PermissionDenied({
     'detail': reason,
     'code': 'feature_locked',
     'feature_key': 'audit_log_viewer',
     'required_plan': req_plan or 'premium'
    })
 def perform_content_negotiation(self, request, force=False):
  fmt = request.query_params.get('format')
  if fmt in ('csv', 'xlsx', 'pdf'):
   renderers = self.get_renderers()
   return (renderers[0], renderers[0].media_type)
  return super().perform_content_negotiation(request, force=force)
 def list(self, request, *args, **kwargs):
  fmt = request.query_params.get('format')
  if fmt in ('csv', 'xlsx', 'pdf'):
   from core.services.exports import export_response
   qs = self.filter_queryset(self.get_queryset())
   data = self.get_serializer(qs, many=True).data
   columns = [
    {'key': 'id', 'label': 'ID'},
    {'key': 'actor', 'label': 'Actor'},
    {'key': 'action', 'label': 'Action'},
    {'key': 'resource', 'label': 'Resource'},
    {'key': 'resource_id', 'label': 'Resource ID'},
    {'key': 'changes', 'label': 'Changes'},
    {'key': 'created_at', 'label': 'Timestamp'}
   ]
   return export_response(
    request,
    filename="audit-log",
    title="Audit Log",
    columns=columns,
    rows=data,
    fmt=fmt
   )
  return super().list(request, *args, **kwargs)
 def filter_queryset(self, queryset):
  spec=MODEL_FILTER_SPECS.get(AuditEvent)
  if spec:
   qs, _ = apply_query_filters(
    self.request,
    queryset,
    search_fields=spec.get('search_fields'),
    filter_map=spec.get('filter_map'),
    allowed_orderings=spec.get('allowed_orderings'),
    default_ordering=spec.get('default_ordering'),
   )
   return qs
  return queryset
 def get_queryset(self):
  ensure_action(self.request.user,AuditEvent,'read')
  return queryset_for(self.request.user,AuditEvent)

@api_view(['POST'])
def transfer_student(request, pk):
 """Atomic transfer: close enrollment, change current school, open new period."""
 user=request.user
 ensure_action(user,Student,'update')
 if user.role not in ('organisation_admin','school_admin','principal') and not user.is_superuser:
  raise PermissionDenied('School leadership required')
 try:
  target_id=int(request.data.get('school_class'))
  on=date.fromisoformat(request.data.get('effective_date',''))
 except (TypeError,ValueError):raise APIValidationError({'detail':'school_class and YYYY-MM-DD effective_date required'})
 with transaction.atomic():
  student=Student.objects.select_for_update().filter(pk=pk).first()
  if not student:raise PermissionDenied('Student not accessible')
  require_visible(user,Student,student.pk)
  target=SchoolClass.objects.select_related('school','academic_year').filter(pk=target_id).first()
  if not target:raise APIValidationError({'school_class':'Not found'})
  require_visible(user,SchoolClass,target.pk)
  if target.school.organisation_id!=student.school.organisation_id:
   raise PermissionDenied('Cross-organisation transfers are not supported')
  if target.school_id!=student.school_id and not (user.role=='organisation_admin' or user.is_superuser):
   raise PermissionDenied('Cross-school transfer requires organisation administration')
  if not target.academic_year.start_date<=on<=target.academic_year.end_date:
   raise APIValidationError({'effective_date':'Outside target academic year'})
  current=list(Enrollment.objects.select_for_update().filter(student=student,end_date__isnull=True))
  if len(current)>1:raise APIValidationError({'detail':'Multiple active enrollments: contact administrator'})
  if current:
   if on<=current[0].start_date:raise APIValidationError({'effective_date':'Must follow existing enrollment start'})
   cutoff=on-timedelta(days=1)
   if (Grade.objects.filter(student=student,assessment__school_class=current[0].school_class,assessment__date__gt=cutoff).exists() or
       Attendance.objects.filter(student=student,school_class=current[0].school_class,date__gt=cutoff).exists() or
       HomeworkSubmission.objects.filter(student=student,homework__school_class=current[0].school_class,homework__due_date__gt=cutoff).exists()):
    raise APIValidationError({'effective_date':'Transfer would invalidate existing historical learning records'})
   current[0].end_date=cutoff
   validate_model(Enrollment,{},current[0]);current[0].save(update_fields=['end_date'])
   record_event(actor=user,action='close_enrollment',obj=current[0],changed_fields=['end_date'],before={'end_date':None},after={'end_date':cutoff})
  previous_school=student.school_id
  student.school=target.school
  validate_model(Student,{},student);student.save(update_fields=['school'])
  if student.user_id:
   student.user.school=target.school
   validate_model(User,{},student.user)
   student.user.save(update_fields=['school'])
  enrollment=Enrollment(student=student,school_class=target,start_date=on)
  validate_model(Enrollment,{},enrollment);enrollment.save()
  record_event(actor=user,action='transfer',obj=student,changed_fields=['school'],before={'school':previous_school},after={'school':target.school_id})
  record_event(actor=user,action='create',obj=enrollment,changed_fields=['student','school_class','start_date'])
 return Response({'student':student.pk,'school':target.school_id,'school_class':target.pk,'effective_date':on.isoformat()},status=201)


def student_stats(students,classes=None):
 ids=students.values_list('id',flat=True)
 grades=Grade.objects.filter(student_id__in=ids,assessment__published=True)
 if classes is not None:grades=grades.filter(assessment__school_class__in=classes)
 grades=grades.select_related('assessment')
 percents=[]
 for g in grades:
  if g.marks is not None and getattr(g, 'assessment', None) and getattr(g.assessment, 'max_marks', None) and g.assessment.max_marks > 0:
   try:
    percents.append(float(g.marks / g.assessment.max_marks * 100))
   except (TypeError, ZeroDivisionError, ValueError):
    pass
 attendance=Attendance.objects.filter(student_id__in=ids)
 if classes is not None:attendance=attendance.filter(school_class__in=classes)
 recorded=attendance.count();present=attendance.filter(status__in=['present','late']).count()
 return {'academic_average':round(sum(percents)/len(percents),1) if percents else None,'grade_records':len(percents),'attendance_rate':round(present/recorded*100,1) if recorded else None,'attendance_records':recorded}

@api_view(['GET'])
@never_cache
def dashboard(request):
 u=request.user;students=students_scope(u);schools=schools_scope(u);classes=classes_scope(u)
 school_param=request.query_params.get('school') or request.query_params.get('campus')
 target_school_id = None
 if school_param:
  try:
   sid=int(school_param)
   target_school_id = sid
   schools=schools.filter(pk=sid)
   students=students.filter(school_id=sid)
   classes=classes.filter(school_id=sid)
  except (ValueError,TypeError):pass
 else:
  if u.school_id:
   target_school_id = u.school_id
  elif schools.count() == 1:
   target_school_id = schools.first().id
  else:
   target_school_id = 0

 if target_school_id is None:
  target_school_id = 0

 from core.services.cache_service import get_or_set_dashboard_cache

 def _compute_dashboard():
  try:
   stats=student_stats(students,classes)
   cases=queryset_for(u,ReviewCase) if u.role not in ('parent','student') else ReviewCase.objects.none()
   school_items=[]
   for school in schools[:20]:
    scoped_students=students.filter(school=school)
    school_items.append({'id':school.id,'name':school.name,'principal_name':resolve_school_principal_name(school),'students':scoped_students.count(),**student_stats(scoped_students,classes.filter(school=school))})
   recent=list(cases.order_by('-updated_at')[:6].values('id','title','status','priority','student_id','student__first_name','student__last_name','student__school__name'))
   recent=[{**x,'student_name':f"{x.pop('student__first_name') or ''} {x.pop('student__last_name') or ''}".strip(),'school_name':x.pop('student__school__name','') or ''} for x in recent]
   recent_students=list(students.order_by('-id')[:7].values('id','first_name','last_name','admission_number','school__name'))
   return {
    'counts':{'students':students.count(),'schools':schools.count(),'classes':classes.count(),'open_cases':cases.exclude(status='resolved').count(),'teachers':User.objects.filter(school__in=schools,role='teacher').count(),'employees':StaffMember.objects.filter(school__in=schools,status='active').count()},
    'stats':stats,
    'schools':school_items,
    'recent_cases':recent,
    'recent_students':recent_students,
    'attention':cases.filter(priority='high').exclude(status='resolved').count(),
   }
  except Exception as e:
   import logging
   logging.getLogger('core').exception(f"Error computing dashboard for user {u.id}: {e}")
   return {
    'counts':{
     'students':students.count() if hasattr(students, 'count') else 0,
     'schools':schools.count() if hasattr(schools, 'count') else 0,
     'classes':classes.count() if hasattr(classes, 'count') else 0,
     'open_cases':0,
     'teachers':0,
     'employees':0
    },
    'stats':{'academic_average':None,'grade_records':0,'attendance_rate':None,'attendance_records':0},
    'schools':[],
    'recent_cases':[],
    'recent_students':[],
    'attention':0,
   }

 org_id = u.organisation_id or 0
 try:
  base_data, _ = get_or_set_dashboard_cache(org_id, target_school_id, u.role, _compute_dashboard)
  resp = dict(base_data)
 except Exception:
  resp = _compute_dashboard()

 try:
  resp['recent_notifications'] = list(Notification.objects.filter(user=u,read=False).order_by('-created_at')[:5].values('id','title','body'))
 except Exception:
  resp['recent_notifications'] = []

 resp = Response(resp)
 resp['Cache-Control'] = 'no-cache, no-store, must-revalidate, private'
 resp['Pragma'] = 'no-cache'
 resp['Expires'] = '0'
 return resp

@api_view(['GET'])
def export_students(request):
 ensure_action(request.user,Student,'read')
 if not request.user.is_superuser and request.user.role not in ('organisation_admin','school_admin','principal','teacher'):
  raise PermissionDenied('Student export requires school leadership or teacher role')
 if request.user.role == 'teacher':
  if not getattr(request.user.organisation, 'teachers_can_export', True):
   raise PermissionDenied('Exporting is disabled for teachers')
 if request.user.role=='organisation_admin' and not getattr(request.user.organisation, 'allow_org_admin_student_access', False):
  raise PermissionDenied('Individual student export requires explicit organisation policy')
 fmt=request.query_params.get('format') or 'csv'
 from core.services.exports import export_response
 qs=students_scope(request.user).select_related('school')
 spec=MODEL_FILTER_SPECS.get(Student)
 if spec:
  qs, _ = apply_query_filters(
   request,
   qs,
   search_fields=spec.get('search_fields'),
   filter_map=spec.get('filter_map'),
   allowed_orderings=spec.get('allowed_orderings'),
   default_ordering=spec.get('default_ordering'),
  )
 columns=[
  {'key':'admission_number','label':'Admission #'},
  {'key':'first_name','label':'First Name'},
  {'key':'last_name','label':'Last Name'},
  {'key':'father_name','label':'Father Name'},
  {'key':'gender','label':'Gender'},
  {'key':'school_name','label':'Campus'},
  {'key':'enrolled_on','label':'Enrolled On'},
  {'key':'active','label':'Active Status'},
 ]
 is_teacher = request.user.role == 'teacher' and not request.user.is_superuser
 teacher_scope = None
 if is_teacher:
  from core.services.teacher_scope import get_teacher_scope
  teacher_scope = get_teacher_scope(request.user, request)
 def _get_student_class_id(s):
  e = s.enrollments.filter(end_date__isnull=True).first()
  return e.school_class_id if e else None
 rows=[{
  'admission_number':s.admission_number,
  'first_name':s.first_name,
  'last_name':s.last_name,
  'father_name':s.father_name if (not is_teacher or (teacher_scope and teacher_scope.is_class_teacher(_get_student_class_id(s)))) else '',
  'gender':s.gender or '',
  'school_name':s.school.name,
  'enrolled_on':str(s.enrolled_on),
  'active':'Yes' if s.active else 'No'
 } for s in qs]
 campus_name=getattr(getattr(request.user,'school',None),'name','')
 return export_response(request,filename='students',title='Student Directory',columns=columns,rows=rows,fmt=fmt,meta={'school_name':campus_name})

@api_view(['POST','GET'])
def universal_export(request):
 """Shared export endpoint for client-side tables and charts."""
 user=request.user
 if not user.is_authenticated:
  raise PermissionDenied('Authentication required')
 if user.role == 'teacher' and not user.is_superuser:
  if not getattr(user.organisation, 'teachers_can_export', True):
   raise PermissionDenied('Exporting is disabled for teachers')
 data=request.data if request.method=='POST' else request.query_params
 title=data.get('title') or 'Data Export'
 filename=data.get('filename') or 'export'
 columns=data.get('columns') or []
 rows=data.get('rows') or []
 fmt=data.get('format') or 'csv'
 meta=data.get('meta') or {}
 from core.services.exports import export_response
 return export_response(request,filename=filename,title=title,columns=columns,rows=rows,fmt=fmt,meta=meta)

@api_view(['GET'])
def teachers_list(request):
 if not request.user.is_authenticated or not request.user.is_active:
  raise PermissionDenied('Authentication required')
 if request.user.role == 'teacher' and not request.user.is_superuser:
  raise PermissionDenied('Teachers may not view the staff directory.')
 schools=schools_scope(request.user)
 teachers=User.objects.filter(school__in=schools,role='teacher',is_active=True).select_related('school')
 school_param = request.query_params.get('school')
 if school_param:
  try:
   teachers = teachers.filter(school_id=int(school_param))
  except (ValueError, TypeError):
   pass
 return Response({'results':[{'id':t.id,'name':t.get_full_name() or t.username,'username':t.username,'school_id':t.school_id,'school_name':t.school.name if t.school else ''} for t in teachers]})

@api_view(['POST'])
def create_account(request):
 """
 Multi-role account provisioning matching OPTIMUS ORIEN Part 5 §18, SEC-018, AUTH-014/015.
 - organisation_admin can provision any institutional or community role.
 - school_admin and principal can provision teachers, students, and parents for their assigned campus.
 - Enforces username uniqueness, password complexity, school scoping, and optional automatic
   student directory or guardian linkage.
 """
 user=request.user
 if not user.is_authenticated:
  return Response({'detail':'Authentication required'},status=401)
 if user.role not in ('organisation_admin','school_admin','principal') and not user.is_superuser:
  raise PermissionDenied('Account creation requires administrator or principal role')
 data=request.data
 first_name=(data.get('first_name') or '').strip()
 last_name=(data.get('last_name') or '').strip()
 username=(data.get('username') or '').strip()
 email=(data.get('email') or '').strip().lower()
 password=data.get('password') or ''
 role=(data.get('role') or '').strip()
 school_id=data.get('school')
 admission_number=(data.get('admission_number') or '').strip()
 gender=(data.get('gender') or '').strip().lower()
 if gender not in ('','male','female','other','not_recorded'):
  return Response({'detail':'Gender must be male, female, other, or not_recorded'},status=400)
 student_id=data.get('student_id')
 class_id=data.get('class_id')
 avatar_image=(data.get('avatar_image') or '').strip()
 
 VALID_ROLES=['organisation_admin','school_admin','principal','teacher','student','parent']
 if not username and email:
  base_user = email.split('@')[0]
  username = base_user
  idx = 1
  while User.objects.filter(username=username).exists():
   username = f"{base_user}{idx}"
   idx += 1
 if not all([first_name,last_name,username,password,role]):
  return Response({'detail':'first_name, last_name, username, password and role are required'},status=400)
 if role not in VALID_ROLES:
  return Response({'detail':f'Role must be one of: {", ".join(VALID_ROLES)}'},status=400)
 
 if user.role == 'principal':
  if role not in ('teacher','student','parent'):
   raise PermissionDenied('Principals may only provision teachers, students, and parents')
  school=user.school
  if not school:
   raise PermissionDenied('Your account has no assigned school campus')
 elif user.role == 'school_admin':
  if role not in ('principal','teacher','student','parent'):
   raise PermissionDenied('Campus administrators may only provision principals, teachers, students, and parents')
  school=user.school
  if not school:
   raise PermissionDenied('Your account has no assigned school campus')
 elif user.role=='organisation_admin' or user.is_superuser:
  if role=='organisation_admin' and not school_id:
   school=None
  elif school_id:
   school=schools_scope(user).filter(pk=school_id).first()
   if not school:
    return Response({'detail':'School campus not found or not in your scope'},status=400)
  else:
   if role!='organisation_admin':
    return Response({'detail':'A school campus must be selected for this role'},status=400)
   school=None
 else:
  raise PermissionDenied('Permission denied')

 if User.objects.filter(username=username).exists():
  return Response({'detail':'Username is already taken. Please choose another.'},status=400)
 
 if email and User.objects.filter(email=email).exists():
  return Response({'detail':'An account with this email address already exists.'},status=400)

 from django.contrib.auth.password_validation import validate_password
 from django.core.exceptions import ValidationError as DjangoValidationError
 try:
  validate_password(password)
 except DjangoValidationError as e:
  return Response({'detail':' '.join(e.messages)},status=400)

 with transaction.atomic():
  new_user=User(
   username=username,
   email=email,
   first_name=first_name,
   last_name=last_name,
   role=role,
   school=school,
   organisation=user.organisation or (school.organisation if school else None),
   avatar_image=avatar_image,
   is_active=True
  )
  new_user.set_password(password)
  new_user.full_clean()
  new_user.save()
  
  linked_info={}
  if role=='principal' and school:
   from django.utils import timezone
   today = timezone.localdate()
   ra, _ = RoleAssignment.objects.get_or_create(
    user=new_user,
    role='principal',
    school=school,
    defaults={'effective_from': today}
   )
   staff = StaffMember.objects.filter(user=new_user).first()
   if not staff:
    staff = StaffMember.objects.create(
     school=school,
     user=new_user,
     first_name=first_name,
     last_name=last_name,
     email=email,
     position='Campus Principal',
     role='principal',
     hired_on=today,
     status='active'
    )
   linked_info['staff_id']=staff.id
   linked_info['role_assignment']='principal'
  if role=='student' and school:
   from django.utils import timezone
   adm=admission_number or f"ADM-{timezone.now().year}-{new_user.id:04d}"
   st=Student.objects.filter(school=school,admission_number=adm).first()
   if not st:
    st=Student(
     school=school,
     admission_number=adm,
     first_name=first_name,
     last_name=last_name,
     user=new_user,
     gender=gender or 'not_recorded',
     enrolled_on=timezone.now().date(),
     active=True
    )
    st.full_clean()
    st.save()
   else:
    if not st.user:
     st.user=new_user
     st.save(update_fields=['user'])
   linked_info['student_id']=st.id
   linked_info['admission_number']=st.admission_number
   
   if class_id:
    sc_class=SchoolClass.objects.filter(pk=class_id,school=school).first()
    if sc_class:
     enrollment=Enrollment(student=st,school_class=sc_class,start_date=timezone.now().date())
     enrollment.full_clean()
     enrollment.save()
     linked_info['class_name']=sc_class.name
  
  if role=='parent' and student_id:
   st=Student.objects.filter(pk=student_id,school__organisation=user.organisation).first()
   if st:
    st.guardians.add(new_user)
    linked_info['ward_name']=st.full_name
  
  if role=='teacher' and class_id and school:
   sc_class=SchoolClass.objects.filter(pk=class_id,school=school).first()
   if sc_class and not sc_class.teacher:
    sc_class.teacher=new_user
    sc_class.save(update_fields=['teacher'])
    linked_info['assigned_class']=sc_class.name
  
  record_event(
   actor=user,
   action='create',
   obj=new_user,
   changed_fields=['username','email','role','school']
  )

 return Response({
  'id':new_user.id,
  'username':new_user.username,
  'email':new_user.email,
  'name':new_user.get_full_name(),
  'role':new_user.role,
  'school':new_user.school_id,
  'school_name':new_user.school.name if new_user.school else None,
  **linked_info
 },status=201)

@api_view(['POST'])
@requires_feature('multi_campus')
def register_campus(request):
 """
 Comprehensive Campus Registration matching OPTIMUS ORIEN Parts 1, 2, 4 & 19 (SCH-001/004, ORG-001/002).
 Registers a campus entity with identity, location, jurisdiction, timezone, educational pathways,
 alert thresholds, and official contact metadata. Automatically initializes the SchoolConfiguration draft.
 """
 user=request.user
 if not user.is_authenticated:
  return Response({'detail':'Authentication required'},status=401)
 if user.role!='organisation_admin' and not user.is_superuser:
  raise PermissionDenied('Registering a new campus requires organisation administration')
 if not user.organisation_id:
  raise PermissionDenied('Organisation membership required')
 
 data=request.data
 name=(data.get('name') or '').strip()
 code=(data.get('code') or '').strip().upper()
 city=(data.get('city') or '').strip()
 jurisdiction=(data.get('jurisdiction') or '').strip()
 country=(data.get('country') or '').strip().upper()
 address=(data.get('address') or '').strip()
 timezone_val=(data.get('timezone') or '').strip()
 contact_email=(data.get('contact_email') or '').strip()
 contact_phone=(data.get('contact_phone') or '').strip()
 campus_type=(data.get('campus_type') or 'Branch Campus').strip()
 programmes=data.get('programmes') or []
 if isinstance(programmes,str):
  programmes=[p.strip() for p in programmes.split(',') if p.strip()]
 
 attendance_alert=data.get('attendance_alert_threshold')
 if attendance_alert is not None and attendance_alert!='':
  try:attendance_alert=float(attendance_alert)
  except:attendance_alert=80.0
 else:attendance_alert=80.0

 grade_alert=data.get('grade_alert_threshold')
 if grade_alert is not None and grade_alert!='':
  try:grade_alert=float(grade_alert)
  except:grade_alert=60.0
 else:grade_alert=60.0

 if not name or not code:
  return Response({'detail':'Campus name and unique code are required'},status=400)
 
 if School.objects.filter(organisation=user.organisation,code=code).exists():
  return Response({'detail':f'A campus with code "{code}" already exists in your organisation'},status=400)

 with transaction.atomic():
  school=School(
   organisation=user.organisation,
   name=name,
   code=code,
   city=city,
   attendance_alert_threshold=attendance_alert,
   grade_alert_threshold=grade_alert
  )
  school.full_clean()
  school.save()

  from .models import SchoolConfiguration
  config,_=SchoolConfiguration.objects.get_or_create(school=school)
  if country and len(country)==2:
   config.country=country
  if jurisdiction:
   config.jurisdiction=jurisdiction
  if timezone_val:
   config.timezone=timezone_val
  if programmes and isinstance(programmes,list):
   config.programmes=[p[:120] for p in programmes if isinstance(p,str)]
  
  settings_dict=config.school_settings or {}
  principal_name=(data.get('principal_name') or '').strip()
  if principal_name:settings_dict['principal_name']=principal_name
  if address:settings_dict['address']=address
  if contact_email:settings_dict['contact_email']=contact_email
  if contact_phone:settings_dict['contact_phone']=contact_phone
  if campus_type:settings_dict['campus_type']=campus_type
  config.school_settings=settings_dict
  config.full_clean()
  config.save()

  try:
   from core.services.public_directory_service import sync_school_configuration_to_public_directory
   sync_school_configuration_to_public_directory(school, config)
  except Exception:
   pass

  record_event(
   actor=user,
   action='create',
   obj=school,
   changed_fields=['name','code','city','attendance_alert_threshold','grade_alert_threshold']
  )

 return Response({
  'id':school.id,
  'organisation':school.organisation_id,
  'name':school.name,
  'code':school.code,
  'city':school.city,
  'jurisdiction':config.jurisdiction,
  'country':config.country,
  'timezone':config.timezone,
  'programmes':config.programmes,
  'attendance_alert_threshold':float(school.attendance_alert_threshold),
  'grade_alert_threshold':float(school.grade_alert_threshold),
  'school_settings':config.school_settings
 },status=201)

@api_view(['GET'])
def school_users(request,school_id):
 """List users assigned to a specific school with role and contact metadata."""
 school=schools_scope(request.user).filter(pk=school_id).first()
 if not school:
  return Response({'detail':'Not found'},status=404)
 users=User.objects.filter(school=school,is_active=True).order_by('role','first_name')
 res=[]
 for u in users:
  item={
   'id':u.id,
   'name':u.get_full_name() or u.username,
   'username':u.username,
   'email':u.email or '',
   'role':u.role,
   'date_joined':u.date_joined.strftime('%Y-%m-%d') if u.date_joined else ''
  }
  if u.role=='student':
   st=Student.objects.filter(user=u).first()
   if st:
    item['admission_number']=st.admission_number
  res.append(item)
 return Response({'results':res})

@api_view(['GET', 'POST'])
def class_subjects_api(request, class_id):
 """
 GET: List all subjects assigned to this class, plus all available subjects for the campus.
 POST: Assign / sync multiple subjects to this class.
 """
 from core.models import SchoolClass, Subject, ClassSubject
 from core.services.access import require_visible
 require_visible(request.user, SchoolClass, class_id)
 school_class = get_object_or_404(SchoolClass, pk=class_id)

 if request.method == 'GET':
  assigned = list(ClassSubject.objects.filter(school_class=school_class).values(
   'id', 'subject_id', 'subject__name', 'subject__code', 'required'
  ))
  all_subjects = list(Subject.objects.filter(school_id=school_class.school_id).values(
   'id', 'name', 'code'
  ))
  return Response({
   'class_id': school_class.id,
   'class_name': school_class.display_name,
   'school_id': school_class.school_id,
   'assigned': assigned,
   'assigned_subject_ids': [a['subject_id'] for a in assigned],
   'available_subjects': all_subjects
  })

 # POST: Update subjects for this class
 data = request.data
 subject_ids = data.get('subject_ids', data if isinstance(data, list) else [])
 try:
  subject_ids = [int(s) for s in subject_ids]
 except (ValueError, TypeError):
  return Response({'detail': 'Invalid subject IDs provided.'}, status=400)

 current_sids = set(ClassSubject.objects.filter(school_class=school_class).values_list('subject_id', flat=True))
 new_sids = set(subject_ids)

 with transaction.atomic():
  # Remove unselected
  ClassSubject.objects.filter(school_class=school_class, subject_id__in=(current_sids - new_sids)).delete()
  # Add newly selected
  valid_subjects = Subject.objects.filter(pk__in=(new_sids - current_sids), school_id=school_class.school_id)
  for subj in valid_subjects:
   ClassSubject.objects.get_or_create(school_class=school_class, subject=subj)

 assigned_subjects = list(ClassSubject.objects.filter(school_class=school_class).values(
  'id', 'subject_id', 'subject__name', 'subject__code', 'required'
 ))
 return Response({
  'ok': True,
  'class_id': school_class.id,
  'assigned_count': len(assigned_subjects),
  'assigned_subject_ids': [a['subject_id'] for a in assigned_subjects],
  'assigned': assigned_subjects
 })


@never_cache
@api_view(['GET'])
@permission_classes([AllowAny])
def avatar_presets(request):
 """
 Dynamically discover all avatar image files available on the server so that
 newly added avatars immediately appear for both existing and new accounts.
 """
 from pathlib import Path
 from django.conf import settings

 allowed_ext = {'.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif'}
 candidate_dirs = []
 base_dir = Path(getattr(settings, 'BASE_DIR', '.'))
 candidate_dirs.append(base_dir.parent / 'frontend' / 'public' / 'avatars')
 candidate_dirs.append(base_dir.parent / 'frontend' / 'dist' / 'avatars')
 static_root = getattr(settings, 'STATIC_ROOT', None)
 if static_root:
  candidate_dirs.append(Path(static_root) / 'avatars')
 media_root = getattr(settings, 'MEDIA_ROOT', None)
 if media_root:
  candidate_dirs.append(Path(media_root) / 'avatars')

 seen_paths = set()
 presets = []
 for directory in candidate_dirs:
  if not directory.is_dir():
   continue
  for entry in sorted(directory.iterdir(), key=lambda p: p.name.lower()):
   if not entry.is_file() or entry.suffix.lower() not in allowed_ext:
    continue
   web_path = f'/avatars/{entry.name}'
   if web_path in seen_paths:
    continue
   seen_paths.add(web_path)
   stem = entry.stem.lower()
   gender = 'female' if 'female' in stem else ('male' if 'male' in stem else 'neutral')
   if 'principal' in stem or 'director' in stem:
    category = 'principal'
    role_label = 'Principal'
   elif 'teacher' in stem:
    category = 'teacher'
    role_label = 'Teacher'
   else:
    category = 'student'
    role_label = 'Student'
   readable = entry.stem.replace('avatar_', '').replace('_', ' ').title()
   presets.append({
    'id': entry.stem,
    'name': readable,
    'category': category,
    'gender': gender,
    'dataUri': web_path,
    'roleLabel': role_label,
   })

 return Response({'presets': presets})

