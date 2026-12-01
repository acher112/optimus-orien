from decimal import Decimal
from django.test import TestCase, Client
from django.utils import timezone
from core.models import (
    User, IndependentClassroom, IndependentEnrollment, IndependentAssessment,
    IndependentGrade, IndependentAttendance, IndependentHomework,
    IndependentHomeworkSubmission, IndependentFeeInvoice
)


class IndependentEcosystemTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_complete_independent_classroom_workflow(self):
        # 1. Independent teacher registers
        reg_resp = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Eleanor',
            'last_name': 'Vance',
            'email': 'eleanor.vance@tutoring.org',
            'username': 'eleanor_vance',
            'password': 'StrongPassword!2026',
            'headline': 'Specialist AP Physics & Calculus Tutor',
            'qualification': 'M.Sc. Theoretical Physics',
            'phone': '+15551234567'
        }, content_type='application/json')
        self.assertEqual(reg_resp.status_code, 201)
        self.assertTrue(reg_resp.json().get('is_independent'))

        # Teacher is now authenticated in session
        # 2. Teacher creates an independent classroom
        cls_resp = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Grade 11 Honors Physics',
            'subject': 'Physics',
            'grade': 'Grade 11',
            'curriculum': 'AP Physics 1',
            'schedule': 'Tue, Thu 5:00 PM - 6:30 PM',
            'capacity': 25,
            'color': '#4f46e5'
        }, content_type='application/json')
        self.assertEqual(cls_resp.status_code, 201)
        classroom_id = cls_resp.json()['id']
        classroom_code = cls_resp.json()['code']
        self.assertTrue(classroom_code.startswith('PHY-'))

        # 3. Teacher enrols student into classroom
        enr_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/students/', {
            'student_name': 'Lucas Montgomery',
            'guardian_name': 'Sarah Montgomery',
            'guardian_phone': '15559876543',
            'guardian_email': 'sarah.m@example.com',
            'monthly_fee': '150.00'
        }, content_type='application/json')
        self.assertEqual(enr_resp.status_code, 201)
        enr_data = enr_resp.json()
        self.assertTrue(enr_data.get('ok'))
        enrollment_id = enr_data['enrollment_id']
        receipt = enr_data['receipt']

        # 4. Verify credentials receipt, temporary password, and WhatsApp link
        self.assertTrue(receipt['username'].startswith('OO-STU-'))
        self.assertTrue(len(receipt['temporary_password']) >= 12)
        self.assertEqual(receipt['class_name'], 'Grade 11 Honors Physics')
        self.assertEqual(receipt['class_teacher_name'], 'Eleanor Vance')
        self.assertIn('whatsapp_url', receipt)
        self.assertIn('wa.me', receipt['whatsapp_url'])
        self.assertIn(receipt['username'], receipt['whatsapp_url'])

        # 5. Verify PDF slip endpoint returns valid application/pdf
        pdf_resp = self.client.get(f'/api/v1/independent/enrollments/{enrollment_id}/credentials-pdf/')
        self.assertEqual(pdf_resp.status_code, 200)
        self.assertEqual(pdf_resp['Content-Type'], 'application/pdf')
        self.assertTrue(len(pdf_resp.content) > 1000)

        # 6. Record attendance
        att_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/attendance/', {
            'date': timezone.localdate().isoformat(),
            'records': [{
                'student_user_id': enr_data['student_user_id'],
                'status': 'present',
                'remarks': 'Punctual and prepared'
            }]
        }, content_type='application/json')
        self.assertEqual(att_resp.status_code, 200)

        # 7. Create Assessment & enter marks
        asmt_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/assessments/', {
            'title': 'Kinematics & Motion Vectors',
            'assessment_type': 'Quiz',
            'max_marks': '100.00',
            'weight': '1.00',
            'published': True
        }, content_type='application/json')
        self.assertEqual(asmt_resp.status_code, 201)
        assessment_id = asmt_resp.json()['id']

        grades_resp = self.client.post(f'/api/v1/independent/assessments/{assessment_id}/grades/', {
            'grades': [{
                'student_user_id': enr_data['student_user_id'],
                'score': '92.50',
                'status': 'recorded',
                'feedback': 'Excellent mathematical derivation!'
            }],
            'publish': True
        }, content_type='application/json')
        self.assertEqual(grades_resp.status_code, 200)

        # 8. Check class analytics
        analytics_resp = self.client.get(f'/api/v1/independent/classrooms/{classroom_id}/analytics/')
        self.assertEqual(analytics_resp.status_code, 200)
        self.assertEqual(analytics_resp.json()['class_average'], 92.5)

        # 9. Student logs in with generated credentials
        student_client = Client()
        login_success = student_client.login(
            username=receipt['username'],
            password=receipt['temporary_password']
        )
        self.assertTrue(login_success, "Student should authenticate successfully with generated credentials")

        # 10. Student accesses dedicated Student Portal Dashboard
        stu_dash_resp = student_client.get('/api/v1/independent/student/dashboard/')
        self.assertEqual(stu_dash_resp.status_code, 200)
        stu_data = stu_dash_resp.json()
        self.assertEqual(len(stu_data['classrooms']), 1)
        self.assertEqual(stu_data['classrooms'][0]['name'], 'Grade 11 Honors Physics')
        self.assertEqual(len(stu_data['recent_grades']), 1)
        self.assertEqual(stu_data['recent_grades'][0]['score'], '92.50')

        # 11. Parent accesses Parent Portal Dashboard
        parent_user = User.objects.get(email='sarah.m@example.com')
        parent_client = Client()
        parent_client.force_login(parent_user)

        parent_dash_resp = parent_client.get('/api/v1/independent/parent/dashboard/')
        self.assertEqual(parent_dash_resp.status_code, 200)
        p_data = parent_dash_resp.json()
        self.assertEqual(len(p_data['children']), 1)
        self.assertEqual(p_data['children'][0]['name'], 'Lucas Montgomery')
        self.assertEqual(len(p_data['recent_grades']), 1)
