from datetime import timedelta
from decimal import Decimal
from django.test import Client, TestCase
from django.utils import timezone

from core.models import (
    IndependentClassroom,
    IndependentEnrollment,
    IndependentFeeInvoice,
    IndependentTeacherPayment,
    IndependentTeacherProfile,
    IndependentTeacherSubscription,
    Organisation,
    School,
    SupportAccessGrant,
    TeacherPerformanceNote,
    User,
)


class PlatformAdminIndependentTeacherTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='platform_owner_test',
            email='owner_test@optimusorien.com',
            password='OwnerPassword!2026',
            role='platform_admin',
        )
        self.admin_client = Client()
        self.admin_client.force_login(self.admin)

        self.teacher_client = Client()
        reg_resp = self.teacher_client.post('/api/v1/independent/register/', {
            'first_name': 'Amina',
            'last_name': 'Tariq',
            'email': 'amina.tariq@tutors.org',
            'username': 'amina_tariq',
            'password': 'TutorPassword!2026',
            'headline': 'O-Level Mathematics Specialist',
            'qualification': 'M.Phil Mathematics',
            'phone': '+923001112233',
        }, content_type='application/json')
        self.assertEqual(reg_resp.status_code, 201)
        self.teacher_id = reg_resp.json()['id']
        self.teacher = User.objects.get(id=self.teacher_id)
        self.assertIsNotNone(reg_resp.json().get('independent_subscription'))

        cls_resp = self.teacher_client.post('/api/v1/independent/classrooms/', {
            'name': 'O-Level Maths Batch A',
            'subject': 'Mathematics',
            'grade': 'Grade 10',
            'capacity': 30,
        }, content_type='application/json')
        self.assertEqual(cls_resp.status_code, 201)
        self.classroom_id = cls_resp.json()['id']

        enr_resp = self.teacher_client.post(f'/api/v1/independent/classrooms/{self.classroom_id}/students/', {
            'student_name': 'Zain Ali',
            'guardian_name': 'Tariq Ali',
            'guardian_phone': '923009998877',
            'monthly_fee': '120.00',
        }, content_type='application/json')
        self.assertEqual(enr_resp.status_code, 201)
        self.enrollment_id = enr_resp.json()['enrollment_id']
        self.student_user_id = enr_resp.json()['student_user_id']

        IndependentFeeInvoice.objects.create(
            classroom_id=self.classroom_id,
            student_user_id=self.student_user_id,
            invoice_number='INV-TEST-001',
            title='Monthly Tuition',
            amount=Decimal('120.00'),
            currency='USD',
            due_date=timezone.localdate(),
            status='paid',
        )

    def test_non_platform_admin_cannot_access_teacher_admin_endpoints(self):
        res = self.teacher_client.get('/api/v1/platform-admin/independent-teachers/')
        self.assertEqual(res.status_code, 403)

    def test_list_and_detail_independent_teacher(self):
        list_res = self.admin_client.get('/api/v1/platform-admin/independent-teachers/')
        self.assertEqual(list_res.status_code, 200)
        data = list_res.json()
        self.assertEqual(data['kpis']['total_teachers'], 1)
        self.assertEqual(data['kpis']['total_classrooms'], 1)
        self.assertEqual(data['kpis']['total_unique_students'], 1)
        self.assertEqual(Decimal(data['kpis']['total_tuition_collected']), Decimal('120.00'))
        self.assertEqual(data['results'][0]['username'], 'amina_tariq')

        det_res = self.admin_client.get(f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/')
        self.assertEqual(det_res.status_code, 200)
        det = det_res.json()
        self.assertEqual(len(det['classrooms']), 1)
        self.assertEqual(len(det['students']), 1)
        self.assertEqual(det['students'][0]['student_name'], 'Zain Ali')
        self.assertEqual(len(det['invoices']), 1)

    def test_teacher_with_multiple_classrooms_can_be_deleted(self):
        IndependentClassroom.objects.create(
            teacher=self.teacher,
            name='O-Level Physics Batch',
            code='DELETE-MULTI-CLASS-TEST',
            subject='Physics',
        )

        detail = self.admin_client.get(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/'
        )
        self.assertEqual(detail.status_code, 200, detail.json())

        deletion = self.admin_client.delete(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/delete/'
        )
        self.assertEqual(deletion.status_code, 200, deletion.json())
        self.assertFalse(User.objects.filter(id=self.teacher_id).exists())

    def test_update_plan_enforces_limited_suspended_and_student_cap(self):
        # 1. Set max_students=1 and plan=standard
        upd = self.admin_client.post(f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/update/', {
            'plan_code': 'standard',
            'status': 'active',
            'max_students': 1,
            'is_verified': True,
            'is_publicly_discoverable': True,
            'admin_notes': 'Verified via admin portal',
        }, content_type='application/json')
        self.assertEqual(upd.status_code, 200)

        # Student cap of 1 already reached -> second enrollment should be blocked
        cap_resp = self.teacher_client.post(f'/api/v1/independent/classrooms/{self.classroom_id}/students/', {
            'student_name': 'Second Student',
        }, content_type='application/json')
        self.assertEqual(cap_resp.status_code, 400)

        # 2. Switch teacher to limited (read-only) -> GET works, POST blocked
        self.admin_client.post(f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/update/', {
            'status': 'limited',
        }, content_type='application/json')
        self.assertEqual(self.teacher_client.get('/api/v1/independent/classrooms/').status_code, 200)
        blocked_write = self.teacher_client.post('/api/v1/independent/classrooms/', {
            'name': 'Blocked Classroom',
            'subject': 'Physics',
        }, content_type='application/json')
        self.assertEqual(blocked_write.status_code, 403)
        self.assertEqual(blocked_write.json().get('code'), 'limited_read_only')

        # 3. Switch teacher to suspended -> GET also blocked
        self.admin_client.post(f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/update/', {
            'status': 'suspended',
        }, content_type='application/json')
        blocked_read = self.teacher_client.get('/api/v1/independent/classrooms/')
        self.assertEqual(blocked_read.status_code, 403)
        self.assertEqual(blocked_read.json().get('code'), 'account_suspended')

    def test_student_classroom_and_teacher_delete_actions(self):
        # Reset student password
        pwd_res = self.admin_client.post(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/students/{self.enrollment_id}/action/',
            {'action': 'reset_password'},
            content_type='application/json',
        )
        self.assertEqual(pwd_res.status_code, 200)
        self.assertTrue(len(pwd_res.json()['receipt']['temporary_password']) >= 12)

        # Suspend student enrollment
        sus_res = self.admin_client.post(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/students/{self.enrollment_id}/action/',
            {'action': 'set_status', 'status': 'suspended'},
            content_type='application/json',
        )
        self.assertEqual(sus_res.status_code, 200)
        self.assertEqual(sus_res.json()['status'], 'suspended')

        # Archive classroom
        arch_res = self.admin_client.post(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/classrooms/{self.classroom_id}/action/',
            {'action': 'archive'},
            content_type='application/json',
        )
        self.assertEqual(arch_res.status_code, 200)
        self.assertTrue(IndependentClassroom.objects.get(id=self.classroom_id).archived)

        # Delete entire teacher safely
        del_res = self.admin_client.delete(f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/delete/')
        self.assertEqual(del_res.status_code, 200)
        self.assertFalse(User.objects.filter(id=self.teacher_id).exists())
        self.assertFalse(User.objects.filter(id=self.student_user_id).exists())
        self.assertFalse(IndependentTeacherProfile.objects.filter(user_id=self.teacher_id).exists())
        self.assertFalse(IndependentEnrollment.objects.filter(id=self.enrollment_id).exists())
        self.assertFalse(IndependentClassroom.objects.filter(id=self.classroom_id).exists())
        self.assertFalse(IndependentFeeInvoice.objects.filter(classroom_id=self.classroom_id).exists())

        reg_resp = Client().post('/api/v1/independent/register/', {
            'first_name': 'Amina',
            'last_name': 'Tariq',
            'email': 'amina.tariq@tutors.org',
            'username': 'amina_tariq',
            'password': 'TutorPassword!2026',
        }, content_type='application/json')
        self.assertEqual(reg_resp.status_code, 201)
        self.assertTrue(User.objects.filter(email='amina.tariq@tutors.org').exists())

    def test_delete_teacher_cleans_support_grants_that_protect_user(self):
        organisation = Organisation.objects.create(
            name='Deletion Test Organisation',
            code='deletion-test-org',
        )
        grant = SupportAccessGrant.objects.create(
            organisation=organisation,
            granted_by=self.admin,
            granted_to=self.teacher,
            reason='Deletion regression test',
            starts_at=timezone.now(),
            expires_at=timezone.now() + timedelta(days=1),
        )

        response = self.admin_client.delete(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/delete/'
        )

        self.assertEqual(response.status_code, 200, response.json())
        self.assertFalse(User.objects.filter(id=self.teacher_id).exists())
        self.assertFalse(SupportAccessGrant.objects.filter(id=grant.id).exists())

    def test_verified_teacher_revenue_remains_in_kpi_after_account_deletion(self):
        subscription = IndependentTeacherSubscription.objects.create(
            teacher=self.teacher,
            profile=self.teacher.independent_teacher_profile,
            plan_code='basic',
            status='active',
            checkout_reference='ITP-DELETE-REVENUE',
            idempotency_key='delete-revenue',
            paddle_price_id='pri_basic',
            amount=Decimal('1.45'),
            currency='USD',
        )
        IndependentTeacherPayment.objects.create(
            subscription=subscription,
            teacher=self.teacher,
            provider_transaction_id='txn-delete-revenue',
            amount=Decimal('1.45'),
            currency='USD',
            status='paid',
        )

        deletion = self.admin_client.delete(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/delete/'
        )
        self.assertEqual(deletion.status_code, 200, deletion.json())

        report = self.admin_client.get('/api/v1/platform-admin/independent-teachers/')
        self.assertEqual(report.status_code, 200)
        self.assertEqual(
            Decimal(report.json()['kpis']['total_teacher_plan_revenue_usd']),
            Decimal('1.45'),
        )
        self.assertTrue(IndependentTeacherPayment.objects.filter(
            provider_transaction_id='txn-delete-revenue',
            teacher__isnull=True,
        ).exists())

    def test_delete_teacher_reports_protected_school_records(self):
        organisation = Organisation.objects.create(
            name='Protected Record Organisation',
            code='protected-record-org',
        )
        school = School.objects.create(
            organisation=organisation,
            name='Protected Record School',
            code='protected',
        )
        note = TeacherPerformanceNote.objects.create(
            school=school,
            teacher=self.teacher,
            author=self.admin,
            content='Retain this school record.',
        )

        response = self.admin_client.delete(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/delete/'
        )

        self.assertEqual(response.status_code, 409)
        self.assertIn('teacher performance note', response.json()['detail'].lower())
        self.assertTrue(User.objects.filter(id=self.teacher_id).exists())
        self.assertTrue(TeacherPerformanceNote.objects.filter(id=note.id).exists())

    def test_protected_student_history_does_not_block_teacher_deletion(self):
        organisation = Organisation.objects.create(
            name='Student History Organisation',
            code='student-history-org',
        )
        school = School.objects.create(
            organisation=organisation,
            name='Student History School',
            code='student-history',
        )
        student = User.objects.get(id=self.student_user_id)
        note = TeacherPerformanceNote.objects.create(
            school=school,
            teacher=student,
            author=self.admin,
            content='Retain unrelated protected student history.',
        )

        response = self.admin_client.delete(
            f'/api/v1/platform-admin/independent-teachers/{self.teacher_id}/delete/'
        )

        self.assertEqual(response.status_code, 200, response.json())
        self.assertFalse(User.objects.filter(id=self.teacher_id).exists())
        self.assertFalse(IndependentClassroom.objects.filter(id=self.classroom_id).exists())
        self.assertTrue(User.objects.filter(id=self.student_user_id).exists())
        self.assertTrue(TeacherPerformanceNote.objects.filter(id=note.id).exists())
        self.assertTrue(response.json()['warnings'])
