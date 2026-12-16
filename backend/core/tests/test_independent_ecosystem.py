from decimal import Decimal
from django.test import TestCase, Client
from django.utils import timezone
from core.models import (
    User, Notification, IndependentClassroom, IndependentEnrollment, IndependentAssessment,
    IndependentGrade, IndependentAttendance, IndependentHomework,
    IndependentHomeworkSubmission, IndependentFeeInvoice, IndependentTeacherProfile
)


class IndependentEcosystemTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_independent_directories_show_all_registered_teachers_and_students(self):
        teacher = User.objects.create_user(
            username='directory_teacher',
            password='StrongPassword!2026',
            first_name='Amina',
            last_name='Khan',
            role='teacher',
            is_independent=True,
        )
        IndependentTeacherProfile.objects.create(
            user=teacher,
            headline='Independent Mathematics Tutor',
            is_publicly_discoverable=False,
        )
        classroom = IndependentClassroom.objects.create(
            teacher=teacher,
            name='Mathematics Cohort',
            code='DIR-MATH',
            grade='Grade 9',
            subject='Mathematics',
        )
        student_user = User.objects.create_user(
            username='directory_student',
            password='StrongPassword!2026',
            first_name='Sara',
            last_name='Ali',
            role='student',
            is_independent=True,
        )
        IndependentEnrollment.objects.create(
            classroom=classroom,
            student_user=student_user,
            student_name='Sara Ali',
        )

        tutors_response = self.client.get('/api/v1/independent/tutors/')
        self.assertEqual(tutors_response.status_code, 200)
        tutors = tutors_response.json()
        self.assertEqual(len(tutors), 1)
        self.assertEqual(tutors[0]['name'], 'Amina Khan')
        self.assertFalse(tutors[0]['is_verified'])

        self.client.force_login(teacher)
        community_response = self.client.get('/api/v1/communication/community/directory/?category=students')
        self.assertEqual(community_response.status_code, 200)
        students = community_response.json()['results']
        self.assertEqual(len(students), 1)
        self.assertEqual(students[0]['name'], 'Sara Ali')
        self.assertEqual(students[0]['teacher_name'], 'Amina Khan')
        self.assertEqual(students[0]['school'], 'Independent Tutoring')

        profile_response = self.client.get(
            f'/api/v1/communication/community/profile/student/{student_user.id}/'
        )
        self.assertEqual(profile_response.status_code, 200)
        self.assertEqual(profile_response.json()['teacher_name'], 'Amina Khan')
        self.assertEqual(profile_response.json()['profile_label'], 'Independent Learner')

    def test_teacher_performance_overview_counts_enrolled_students(self):
        teacher = User.objects.create_user(
            username='performance_teacher',
            password='StrongPassword!2026',
            first_name='Mariam',
            last_name='Iqbal',
            role='teacher',
            is_independent=True,
        )
        classroom = IndependentClassroom.objects.create(
            teacher=teacher,
            name='Grade 7 Science',
            code='PERF-SCI',
            grade='Grade 7',
            subject='Science',
        )
        student_user = User.objects.create_user(
            username='performance_student',
            password='StrongPassword!2026',
            first_name='Ali',
            last_name='Khan',
            role='student',
            is_independent=True,
        )
        IndependentEnrollment.objects.create(
            classroom=classroom,
            student_user=student_user,
            student_name='Ali Khan',
        )
        self.client.force_login(teacher)

        response = self.client.get('/api/v1/independent/teacher/performance/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['total_students'], 1)
        self.assertEqual(response.json()['classes'][0]['student_count'], 1)
        self.assertEqual(response.json()['classes'][0]['grade_level'], 'Grade 7')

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
        self.assertTrue(reg_resp.json().get('isNewTeacher'))
        self.assertEqual(reg_resp.json().get('id'), User.objects.get(email='eleanor.vance@tutoring.org').id)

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

        # 12. Teacher Studio "All Enrolled Students" directory returns 200 with student data
        all_stu_resp = self.client.get('/api/v1/independent/teacher/enrolled-students/')
        self.assertEqual(all_stu_resp.status_code, 200)
        all_stu_data = all_stu_resp.json()
        self.assertEqual(all_stu_data['unique_students'], 1)
        self.assertEqual(all_stu_data['total_enrollments'], 1)
        self.assertEqual(all_stu_data['students'][0]['student_name'], 'Lucas Montgomery')

    def test_teacher_pro_eight_features_and_privacy(self):
        # Register independent teacher and create classroom + student
        self.client.post('/api/v1/independent/register/', {
            'first_name': 'Omar',
            'last_name': 'Farooq',
            'email': 'omar.farooq@tutor.org',
            'username': 'omar_farooq',
            'password': 'StrongPassword!2026',
        }, content_type='application/json')

        cls_resp = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'O-Level Mathematics',
            'subject': 'Mathematics',
            'grade': 'Grade 10',
        }, content_type='application/json')
        classroom_id = cls_resp.json()['id']

        enr_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/students/', {
            'student_name': 'Zain Ali',
            'guardian_name': 'Tariq Ali',
            'guardian_phone': '923001112233',
            'guardian_email': 'tariq.ali@example.com',
        }, content_type='application/json')
        student_user_id = enr_resp.json()['student_user_id']
        student_creds = enr_resp.json()['receipt']

        # 1. Homework Manager: create, auto-detect unsubmitted, mark graded
        hw_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/homework/', {
            'title': 'Matrices Worksheet',
            'instructions': 'Solve Q1 to Q10',
            'due_date': '2026-12-10',
            'total_points': '50',
        }, content_type='application/json')
        self.assertEqual(hw_resp.status_code, 201)
        hw_id = hw_resp.json()['id']

        hub_resp = self.client.get('/api/v1/independent/teacher/homework-dashboard/')
        self.assertEqual(hub_resp.status_code, 200)
        self.assertEqual(hub_resp.json()['summary']['total_pending'], 1)

        subs_resp = self.client.get(f'/api/v1/independent/homework/{hw_id}/submissions/')
        self.assertEqual(subs_resp.status_code, 200)
        self.assertEqual(len(subs_resp.json()['unsubmitted_students']), 1)

        grade_hw = self.client.post(f'/api/v1/independent/homework/{hw_id}/submissions/', {
            'submissions': [{'student_user_id': student_user_id, 'status': 'graded', 'grade': '46', 'teacher_feedback': 'Neat steps'}]
        }, content_type='application/json')
        self.assertEqual(grade_hw.status_code, 200)

        # 2. Test Scheduler & Same-Day Clash Guard
        test_date = '2026-12-15'
        t1 = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/assessments/', {
            'title': 'Algebra Test 1',
            'assessment_type': 'Test',
            'chapter': 'Ch 2',
            'syllabus_coverage': 'Linear inequalities',
            'date': test_date,
        }, content_type='application/json')
        self.assertEqual(t1.status_code, 201)

        t2_clash = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/assessments/', {
            'title': 'Geometry Test',
            'date': test_date,
        }, content_type='application/json')
        self.assertEqual(t2_clash.status_code, 400)

        sched_resp = self.client.get('/api/v1/independent/teacher/test-scheduler/')
        self.assertEqual(sched_resp.status_code, 200)
        self.assertEqual(len(sched_resp.json()['upcoming']), 1)

        # 3. Behaviour Observations: custom category + private note hidden from student
        cat_resp = self.client.post('/api/v1/independent/teacher/behaviour-categories/', {
            'category': 'Lab Safety',
            'action': 'add',
        }, content_type='application/json')
        self.assertEqual(cat_resp.status_code, 200)
        self.assertIn('Lab Safety', cat_resp.json()['custom_categories'])

        self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/behaviours/', {
            'student_user_id': student_user_id,
            'category': 'Lab Safety',
            'type': 'improvement_area',
            'note': 'Sensitive private teacher note',
            'is_private': True,
        }, content_type='application/json')
        self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/behaviours/', {
            'student_user_id': student_user_id,
            'category': 'Participation',
            'type': 'positive',
            'note': 'Great class participation',
            'is_private': False,
        }, content_type='application/json')

        # 4. Parent Meeting Manager & Parent Slot Booking
        ptm_resp = self.client.post('/api/v1/independent/meetings/', {
            'title': 'Mid-Month PTM',
            'classroom_id': classroom_id,
            'date': '2026-12-20',
            'slots': [{'start_time': '16:00', 'end_time': '16:20'}],
        }, content_type='application/json')
        self.assertEqual(ptm_resp.status_code, 201)
        slot_id = ptm_resp.json()['created'][0]['id']

        parent_user = User.objects.get(email='tariq.ali@example.com')
        parent_client = Client()
        parent_client.force_login(parent_user)
        book_resp = parent_client.post(f'/api/v1/independent/parent/meetings/{slot_id}/book/', {}, content_type='application/json')
        self.assertEqual(book_resp.status_code, 200)

        upd_ptm = self.client.patch(f'/api/v1/independent/meetings/{slot_id}/', {
            'status': 'completed',
            'attendance_status': 'attended',
            'meeting_notes': 'Reviewed algebra progress',
            'improvement_targets': 'Practice 5 word problems daily',
        }, content_type='application/json')
        self.assertEqual(upd_ptm.status_code, 200)

        # 5. Classroom Resource Library & Reuse
        folder_resp = self.client.post('/api/v1/independent/resources/folders/', {
            'name': 'Past Papers',
            'classroom_id': classroom_id,
        }, content_type='application/json')
        self.assertEqual(folder_resp.status_code, 201)
        res_resp = self.client.post('/api/v1/independent/resources/', {
            'title': 'Matrices Notes PDF',
            'resource_type': 'notes',
            'classroom_id': classroom_id,
            'folder_id': folder_resp.json()['id'],
            'is_shared': True,
        }, content_type='application/json')
        self.assertEqual(res_resp.status_code, 201)
        clone_resp = self.client.post(f"/api/v1/independent/resources/{res_resp.json()['id']}/clone/", {
            'academic_year': '2026-2027',
        }, content_type='application/json')
        self.assertEqual(clone_resp.status_code, 201)

        # 6. Class Announcements & Student View Tracking
        ann_resp = self.client.post('/api/v1/independent/announcements/', {
            'title': 'Bring Graph Paper Tomorrow',
            'content': 'We will plot linear graphs.',
            'classroom_id': classroom_id,
            'expires_at': '2026-12-30',
        }, content_type='application/json')
        self.assertEqual(ann_resp.status_code, 201)
        ann_id = ann_resp.json()['id']

        student_client = Client()
        student_client.login(username=student_creds['username'], password=student_creds['temporary_password'])
        stu_dash = student_client.get('/api/v1/independent/student/dashboard/').json()
        # Verify private note is excluded from student dashboard
        self.assertEqual(len(stu_dash['stickers']), 1)
        self.assertEqual(stu_dash['stickers'][0]['note'], 'Great class participation')
        self.assertEqual(len(stu_dash['announcements']), 1)
        self.assertEqual(len(stu_dash['shared_resources']), 1)

        mark_resp = student_client.post(f'/api/v1/independent/announcements/{ann_id}/mark-viewed/', {}, content_type='application/json')
        self.assertEqual(mark_resp.status_code, 200)
        teacher_anns = self.client.get('/api/v1/independent/announcements/').json()
        self.assertEqual(teacher_anns[0]['viewed_count'], 1)

        # 7. Seating Arrangement Manager
        seat_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/seating-plans/', {
            'name': 'Morning Math Plan',
            'lesson_topic': 'Algebra',
            'rows': 3,
            'cols': 4,
            'layout_json': [{'row': 0, 'col': 0, 'student_user_id': student_user_id, 'student_name': 'Zain Ali'}],
        }, content_type='application/json')
        self.assertEqual(seat_resp.status_code, 201)

        # 8. Group & Project Manager
        grp_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/groups/', {
            'name': 'Team Gauss',
            'leader_user_id': student_user_id,
            'member_ids': [student_user_id],
        }, content_type='application/json')
        self.assertEqual(grp_resp.status_code, 201)
        proj_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/projects/', {
            'group_id': grp_resp.json()['id'],
            'title': 'Probability Poster',
            'progress_percent': 40,
            'status': 'in_progress',
        }, content_type='application/json')
        self.assertEqual(proj_resp.status_code, 201)

    def test_student_portal_todos_study_routine_and_dashboard_metrics(self):
        self.client.post('/api/v1/independent/register/', {
            'first_name': 'Hina',
            'last_name': 'Khan',
            'email': 'hina.khan@tutor.org',
            'username': 'hina_khan',
            'password': 'StrongPassword!2026',
        }, content_type='application/json')

        cls_resp = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Physics 101',
            'subject': 'Physics',
            'grade': 'Grade 11',
            'schedule': 'Mon Wed 09:30 - 11:00',
        }, content_type='application/json')
        classroom_id = cls_resp.json()['id']

        enr_resp = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/students/', {
            'student_name': 'Edyta Nowak',
            'guardian_name': 'Marek Nowak',
            'guardian_phone': '923009998877',
            'guardian_email': 'marek.nowak@example.com',
        }, content_type='application/json')
        student_user_id = enr_resp.json()['student_user_id']
        student_creds = enr_resp.json()['receipt']

        # Create homework & publish a graded assessment so dashboard average/GPA populates
        self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/homework/', {
            'title': 'Kinematics Problems',
            'due_date': '2026-12-18',
            'total_points': '20',
        }, content_type='application/json')

        asmt = self.client.post(f'/api/v1/independent/classrooms/{classroom_id}/assessments/', {
            'title': 'Vectors Quiz',
            'assessment_type': 'Quiz',
            'max_marks': '100',
            'date': '2026-12-01',
            'published': True,
        }, content_type='application/json')
        self.assertEqual(asmt.status_code, 201)
        asmt_id = asmt.json()['id']
        grades_resp = self.client.post(f'/api/v1/independent/assessments/{asmt_id}/grades/', {
            'grades': [{'student_user_id': student_user_id, 'score': '88', 'status': 'recorded', 'feedback': 'Solid vectors work'}],
            'publish': True,
        }, content_type='application/json')
        self.assertEqual(grades_resp.status_code, 200)

        # Log in as the student
        student_client = Client()
        logged_in = student_client.login(username=student_creds['username'], password=student_creds['temporary_password'])
        self.assertTrue(logged_in)

        # To-do CRUD
        t1 = student_client.post('/api/v1/independent/student/todos/', {
            'title': 'Revise kinematics equations',
            'notes': 'Chapter 3 notes',
            'due_label': 'by Tomorrow',
            'color_tag': 'rose',
        }, content_type='application/json')
        self.assertEqual(t1.status_code, 201)
        todo_id = t1.json()['id']

        t_patch = student_client.patch(f'/api/v1/independent/student/todos/{todo_id}/', {
            'kanban_status': 'in_progress',
        }, content_type='application/json')
        self.assertEqual(t_patch.status_code, 200)
        self.assertEqual(t_patch.json()['kanban_status'], 'in_progress')

        t2 = student_client.post('/api/v1/independent/student/todos/', {
            'title': 'Temp task to delete',
        }, content_type='application/json')
        self.assertEqual(student_client.delete(f"/api/v1/independent/student/todos/{t2.json()['id']}/").status_code, 200)

        # Study Routine: Goal + Session auto-progress
        g_resp = student_client.post('/api/v1/independent/student/study-routine/', {
            'kind': 'goal',
            'subject': 'Physics',
            'title': 'Master Motion Graphs',
            'target_minutes': 120,
        }, content_type='application/json')
        self.assertEqual(g_resp.status_code, 201)
        goal_id = g_resp.json()['id']

        s_resp = student_client.post('/api/v1/independent/student/study-routine/', {
            'kind': 'session',
            'subject': 'Physics',
            'title': 'Pomodoro Sprint',
            'session_type': 'pomodoro',
            'duration_minutes': 60,
        }, content_type='application/json')
        self.assertEqual(s_resp.status_code, 201)

        g_patch = student_client.patch(f'/api/v1/independent/student/study-goals/{goal_id}/', {
            'is_completed': True,
            'progress_percent': 100,
        }, content_type='application/json')
        self.assertEqual(g_patch.status_code, 200)

        # Enriched Student Dashboard verification
        dash = student_client.get('/api/v1/independent/student/dashboard/')
        self.assertEqual(dash.status_code, 200)
        d = dash.json()
        self.assertEqual(d['overall_average'], 88.0)
        self.assertIsNotNone(d['gpa_scale'])
        self.assertEqual(len(d['subject_grades']), 1)
        self.assertEqual(d['subject_grades'][0]['letter_grade'], 'B+')
        self.assertEqual(len(d['all_homework']), 1)
        self.assertEqual(len(d['todos']), 1)
        self.assertEqual(d['study_routine']['sessions_count'], 1)
        self.assertEqual(d['study_routine']['goals_count'], 1)
        self.assertEqual(d['study_routine']['total_study_hours'], 1.0)
        self.assertEqual(d['study_routine']['weekly_goal_pct'], 100)
        self.assertEqual(len(d['study_routine']['consistency_series']), 7)

    def test_empty_analytics_zero_values_meetings_clash_tutor_directory_and_exam_criteria(self):
        from core.models import Notification

        # 1. Register teacher
        reg = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Tariq',
            'last_name': 'Mehmood',
            'email': 'tariq.m@tutor.org',
            'username': 'tariq_tutor',
            'password': 'StrongPassword!2026',
            'headline': 'O-Level Mathematics Tutor',
        }, content_type='application/json')
        self.assertEqual(reg.status_code, 201)

        # 2. Create empty classroom -> verify ALL analytics metrics are 0 (no dummy 100% / 65% data)
        cls_resp = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Grade 10 Math',
            'subject': 'Mathematics',
            'grade': 'Grade 10',
            'schedule': 'Mon 16:30–18:00 (Online) | Wed 16:30–18:00 (Online)',
        }, content_type='application/json')
        self.assertEqual(cls_resp.status_code, 201)
        cid = cls_resp.json()['id']

        empty_an = self.client.get(f'/api/v1/independent/classrooms/{cid}/analytics/')
        self.assertEqual(empty_an.status_code, 200)
        an_data = empty_an.json()
        self.assertEqual(an_data['attendance_rate_overall'], 0.0)
        self.assertEqual(an_data['homework_insights']['avg_correctness'], 0)
        for bar in an_data['wellbeing_bars']:
            self.assertEqual(bar['high'], 0)
            self.assertEqual(bar['between'], 0)
            self.assertEqual(bar['checkin'], 0)

        # 3. Enrol two students
        s1 = self.client.post(f'/api/v1/independent/classrooms/{cid}/students/', {
            'student_name': 'Ayesha Khan',
            'guardian_name': 'Imran Khan',
            'guardian_phone': '923001112233',
        }, content_type='application/json').json()
        s2 = self.client.post(f'/api/v1/independent/classrooms/{cid}/students/', {
            'student_name': 'Bilal Ahmed',
            'guardian_name': 'Naveed Ahmed',
            'guardian_phone': '923004445566',
        }, content_type='application/json').json()

        # 4. Parent Meeting: student selection + notification + clash detection
        meet_date = (timezone.localdate() + timezone.timedelta(days=2)).isoformat()
        m1 = self.client.post('/api/v1/independent/meetings/', {
            'title': 'Progress Check-in',
            'classroom_id': cid,
            'student_user_id': s1['student_user_id'],
            'date': meet_date,
            'slots': [{'start_time': '16:00', 'end_time': '16:20'}],
        }, content_type='application/json')
        self.assertEqual(m1.status_code, 201)
        self.assertTrue(
            Notification.objects.filter(user_id=s1['student_user_id'], title__icontains='Parent-Teacher Meeting').exists()
        )

        # Overlapping slot for student 2 must return 400 time_clash
        m_clash = self.client.post('/api/v1/independent/meetings/', {
            'title': 'Progress Check-in 2',
            'classroom_id': cid,
            'student_user_id': s2['student_user_id'],
            'date': meet_date,
            'slots': [{'start_time': '16:10', 'end_time': '16:30'}],
        }, content_type='application/json')
        self.assertEqual(m_clash.status_code, 400)
        self.assertIn('Ayesha Khan', str(m_clash.json()))

        # Non-overlapping slot succeeds
        m2 = self.client.post('/api/v1/independent/meetings/', {
            'title': 'Progress Check-in 2',
            'classroom_id': cid,
            'student_user_id': s2['student_user_id'],
            'date': meet_date,
            'slots': [{'start_time': '16:30', 'end_time': '16:50'}],
        }, content_type='application/json')
        self.assertEqual(m2.status_code, 201)

        # 5. Tutor Directory: enable public discoverability & test trial inquiry
        prof = self.client.patch('/api/v1/independent/teacher/profile/', {
            'is_publicly_discoverable': True,
            'subjects_offered': ['Mathematics'],
            'monthly_rate': '120.00',
        }, content_type='application/json')
        self.assertEqual(prof.status_code, 200)

        dir_resp = self.client.get('/api/v1/independent/tutors/?q=Tariq')
        self.assertEqual(dir_resp.status_code, 200)
        tutors = dir_resp.json()
        self.assertEqual(len(tutors), 1)
        t_uid = tutors[0]['teacher_user_id']

        inq_resp = self.client.post(f'/api/v1/independent/tutors/{t_uid}/inquire/', {
            'name': 'Parent Visitor',
            'contact': '+923009998877',
            'subject': 'Mathematics',
            'message': 'Looking for O-Level math tuition.',
        }, content_type='application/json')
        self.assertEqual(inq_resp.status_code, 201)
        self.assertTrue(
            Notification.objects.filter(user_id=t_uid, title__icontains='Trial Inquiry').exists()
        )

        # 6. Exam Criteria CRUD + Composite Evaluation + Analytics integration
        crit_create = self.client.post('/api/v1/independent/exam-criteria/', {
            'name': 'Exam Focused (70/20/10/0)',
            'is_default': True,
            'passing_percentage': 50,
            'exam_weight': 70,
            'homework_weight': 20,
            'classwork_weight': 10,
            'attendance_weight': 0,
        }, content_type='application/json')
        self.assertEqual(crit_create.status_code, 201)

        an_after = self.client.get(f'/api/v1/independent/classrooms/{cid}/analytics/').json()
        self.assertEqual(an_after['active_criteria']['name'], 'Exam Focused (70/20/10/0)')
        self.assertEqual(float(an_after['active_criteria']['passing_percentage']), 50.0)

        comp = self.client.get(f"/api/v1/independent/exam-criteria/composite-evaluation/?student={s1['student_user_id']}")
        self.assertEqual(comp.status_code, 200)
        self.assertEqual(len(comp.json()['results']), 1)
        self.assertEqual(comp.json()['results'][0]['scale_name'], 'Exam Focused (70/20/10/0)')

    def test_import_existing_students_domain_url_and_student_profile_password_change(self):
        # 1. Register an independent teacher
        reg_resp = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Nadia',
            'last_name': 'Khan',
            'email': 'nadia.khan@example.com',
            'password': 'TeacherPassword99!',
        }, content_type='application/json')
        self.assertEqual(reg_resp.status_code, 201)

        # Create two classrooms for two different subjects
        c1 = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Grade 9 Biology',
            'subject': 'Biology',
            'grade': 'Grade 9',
        }, content_type='application/json').json()
        c2 = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Grade 9 Chemistry',
            'subject': 'Chemistry',
            'grade': 'Grade 9',
        }, content_type='application/json').json()

        # Enrol two students in Biology
        s1 = self.client.post(f"/api/v1/independent/classrooms/{c1['id']}/students/", {
            'student_name': 'Ayesha Malik',
            'guardian_name': 'Tariq Malik',
            'guardian_phone': '03001112233',
        }, content_type='application/json').json()
        s2 = self.client.post(f"/api/v1/independent/classrooms/{c1['id']}/students/", {
            'student_name': 'Bilal Ahmed',
            'guardian_name': 'Rashid Ahmed',
        }, content_type='application/json').json()

        # Verify receipt URL uses optimusorien.com (never vercel.app) and security notice
        import urllib.parse
        decoded_wa = urllib.parse.unquote(s1['receipt']['whatsapp_url'])
        self.assertIn('https://optimusorien.com/login', decoded_wa)
        self.assertNotIn('vercel.app', decoded_wa)
        self.assertIn('change it later in your profile', s1['receipt']['warning'].lower())

        # Verify PDF endpoint generates PDF cleanly and contains domain URL + notice
        pdf_resp = self.client.get(f"/api/v1/independent/enrollments/{s1['enrollment_id']}/credentials-pdf/")
        self.assertEqual(pdf_resp.status_code, 200)
        self.assertEqual(pdf_resp['Content-Type'], 'application/pdf')

        # 2. List importable students for Chemistry (c2) without asking for username/code
        imp_resp = self.client.get(f"/api/v1/independent/classrooms/{c2['id']}/importable-students/")
        self.assertEqual(imp_resp.status_code, 200)
        imp_students = imp_resp.json()['students']
        self.assertEqual(len(imp_students), 2)
        for st in imp_students:
            self.assertFalse(st['already_in_classroom'])
            self.assertIn('avatar_image', st)
            self.assertEqual(st['enrolled_classrooms'][0]['subject'], 'Biology')

        # 3. Batch click-to-import both students into Chemistry
        batch_resp = self.client.post(f"/api/v1/independent/classrooms/{c2['id']}/students/", {
            'student_user_ids': [s1['student_user_id'], s2['student_user_id']],
        }, content_type='application/json')
        self.assertEqual(batch_resp.status_code, 201)
        self.assertEqual(batch_resp.json()['enrolled_count'], 2)

        # Now importable list marks both as already_in_classroom
        imp_after = self.client.get(f"/api/v1/independent/classrooms/{c2['id']}/importable-students/").json()['students']
        self.assertTrue(all(st['already_in_classroom'] for st in imp_after))

        # 4. Log in as student Ayesha and verify /student/profile/ & /auth/password/ work
        self.client.logout()
        stu_login = self.client.post('/api/v1/auth/login/', {
            'username': s1['username'],
            'password': s1['receipt']['temporary_password'],
        }, content_type='application/json')
        self.assertEqual(stu_login.status_code, 200)

        prof_resp = self.client.get('/api/v1/student/profile/')
        self.assertEqual(prof_resp.status_code, 200)
        self.assertTrue(prof_resp.json()['is_independent'])
        self.assertEqual(prof_resp.json()['username'], s1['username'])

        pwd_change = self.client.post('/api/v1/auth/password/', {
            'current_password': s1['receipt']['temporary_password'],
            'new_password': 'MyNewStrongPassword2026!',
        }, content_type='application/json')
        self.assertEqual(pwd_change.status_code, 200)
        self.assertTrue(pwd_change.json()['ok'])

    def test_class_group_subjects_and_no_new_credentials_portal_update(self):
        # 1. Register teacher
        reg_resp = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Sana',
            'last_name': 'Tariq',
            'email': 'sana.tariq@example.com',
            'password': 'TeacherPassword99!',
        }, content_type='application/json')
        self.assertEqual(reg_resp.status_code, 201)

        # 2. Step 1: Create Class 6 with Biology
        cg_resp = self.client.post('/api/v1/independent/class-groups/', {
            'name': 'Class 6',
            'subjects': ['Biology'],
        }, content_type='application/json')
        self.assertEqual(cg_resp.status_code, 201)
        cg = cg_resp.json()
        self.assertEqual(cg['name'], 'Class 6')
        self.assertEqual(len(cg['subjects']), 1)
        bio_id = cg['subjects'][0]['id']

        # 3. Step 2: Add Math subject inside Class 6
        math_resp = self.client.post(f"/api/v1/independent/class-groups/{cg['id']}/subjects/", {
            'subject': 'Mathematics',
        }, content_type='application/json')
        self.assertEqual(math_resp.status_code, 201)
        math_id = math_resp.json()['subject']['id']

        # 4. Step 3: Enrol a new student in Biology -> issues credentials ONCE
        enrol_bio = self.client.post(f"/api/v1/independent/class-groups/{cg['id']}/enroll-student/", {
            'student_name': 'Zara Khan',
            'classroom_ids': [bio_id],
        }, content_type='application/json')
        self.assertEqual(enrol_bio.status_code, 201)
        enrol_bio_data = enrol_bio.json()
        self.assertTrue(enrol_bio_data['is_new_account'])
        self.assertTrue(enrol_bio_data['credentials_issued'])
        self.assertIsNotNone(enrol_bio_data['receipt'])
        orig_username = enrol_bio_data['username']
        orig_password = enrol_bio_data['receipt']['temporary_password']

        # 5. Enrol same existing student (from Biology) into Mathematics -> NO new credentials issued!
        enrol_math = self.client.post(f"/api/v1/independent/class-groups/{cg['id']}/enroll-student/", {
            'student_user_id': enrol_bio_data['student_user_id'],
            'classroom_ids': [math_id],
        }, content_type='application/json')
        self.assertEqual(enrol_math.status_code, 201)
        enrol_math_data = enrol_math.json()
        self.assertFalse(enrol_math_data['is_new_account'])
        self.assertFalse(enrol_math_data['credentials_issued'])
        self.assertTrue(enrol_math_data['updated_student_portal'])
        self.assertIsNone(enrol_math_data['receipt'])

        # 6. Verify student logs in with ORIGINAL credentials and sees BOTH Biology and Mathematics
        self.client.logout()
        login_res = self.client.post('/api/v1/auth/login/', {
            'username': orig_username,
            'password': orig_password,
        }, content_type='application/json')
        self.assertEqual(login_res.status_code, 200)

        dash = self.client.get('/api/v1/independent/student/dashboard/')
        self.assertEqual(dash.status_code, 200)
        subjects_on_portal = {c['subject'] for c in dash.json()['classrooms']}
        self.assertEqual(subjects_on_portal, {'Biology', 'Mathematics'})

    def test_schedule_and_open_parent_meeting_send_notifications_to_students_and_parents(self):
        # Register teacher
        reg = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Hina',
            'last_name': 'Malik',
            'email': 'hina.malik@example.com',
            'password': 'TeacherPassword99!',
        }, content_type='application/json')
        self.assertEqual(reg.status_code, 201)

        # Create classroom and enrol student with guardian
        cls_resp = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Physics 9A',
            'subject': 'Physics',
            'grade': 'Grade 9',
        }, content_type='application/json')
        self.assertEqual(cls_resp.status_code, 201)
        cid = cls_resp.json()['id']

        s_resp = self.client.post(f'/api/v1/independent/classrooms/{cid}/students/', {
            'student_name': 'Omar Farooq',
            'guardian_name': 'Farooq Ahmed',
            'guardian_phone': '923009998877',
            'guardian_email': 'farooq.parent@example.com',
        }, content_type='application/json')
        self.assertEqual(s_resp.status_code, 201)
        s_data = s_resp.json()
        student_uid = s_data['student_user_id']
        parent_user = User.objects.get(username='parent_923009998877')

        # 1. Schedule a test with long syllabus coverage -> student gets notification (<=400 body)
        test_date = (timezone.localdate() + timezone.timedelta(days=5)).isoformat()
        long_syllabus = 'Chapters 1 to 6 ' + ('waves and optics ' * 30)
        sched_resp = self.client.post(f'/api/v1/independent/classrooms/{cid}/assessments/', {
            'title': 'Midterm Physics Test',
            'assessment_type': 'Test',
            'subject': 'Physics',
            'chapter': 'Ch 1-6',
            'syllabus_coverage': long_syllabus,
            'date': test_date,
            'start_time': '09:30',
        }, content_type='application/json')
        self.assertEqual(sched_resp.status_code, 201)
        self.assertEqual(sched_resp.json()['notified_students_count'], 1)

        test_notif = Notification.objects.filter(
            user_id=student_uid,
            title__icontains='Midterm Physics Test',
        ).first()
        self.assertIsNotNone(test_notif)
        self.assertLessEqual(len(test_notif.body), 400)
        self.assertIn(test_date, test_notif.body)

        # 2. Create an open Parent Meeting slot (no student_user_id specified) -> notifies student AND parent
        ptm_date = (timezone.localdate() + timezone.timedelta(days=3)).isoformat()
        ptm_resp = self.client.post('/api/v1/independent/meetings/', {
            'title': 'Term Progress PTM',
            'classroom_id': cid,
            'date': ptm_date,
            'meeting_mode': 'online',
            'location_or_link': 'https://meet.example.com/ptm-9a',
            'slots': [{'start_time': '15:00', 'end_time': '15:20'}],
        }, content_type='application/json')
        self.assertEqual(ptm_resp.status_code, 201)
        self.assertEqual(ptm_resp.json()['notified_students_count'], 1)
        self.assertEqual(ptm_resp.json()['notified_parents_count'], 1)

        self.assertTrue(
            Notification.objects.filter(
                user_id=student_uid,
                title__icontains='Term Progress PTM',
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=parent_user,
                title__icontains='Term Progress PTM',
            ).exists()
        )

        # 3. Verify student dashboard exposes notifications and unread count
        self.client.logout()
        stu_login = self.client.post('/api/v1/auth/login/', {
            'username': s_data['username'],
            'password': s_data['receipt']['temporary_password'],
        }, content_type='application/json')
        self.assertEqual(stu_login.status_code, 200)

        dash = self.client.get('/api/v1/independent/student/dashboard/')
        self.assertEqual(dash.status_code, 200)
        dash_json = dash.json()
        self.assertGreaterEqual(dash_json['unread_notifications_count'], 2)
        titles = [n['title'] for n in dash_json['notifications']]
        self.assertTrue(any('Midterm Physics Test' in t for t in titles))
        self.assertTrue(any('Term Progress PTM' in t for t in titles))

        # 4. Verify parent booking open slot also notifies student
        slot_id = ptm_resp.json()['created'][0]['id']
        self.client.force_login(parent_user)
        book_resp = self.client.post(f'/api/v1/independent/parent/meetings/{slot_id}/book/', {}, content_type='application/json')
        self.assertEqual(book_resp.status_code, 200)
        self.assertTrue(
            Notification.objects.filter(
                user_id=student_uid,
                title__icontains='Parent-Teacher Meeting Booked',
            ).exists()
        )

    def test_school_exam_paper_and_assessment_notify_students(self):
        from core.models import Organisation, School, AcademicYear, SchoolClass, Subject, Student, Enrollment
        org = Organisation.objects.create(name='Notif Academy Org')
        school = School.objects.create(organisation=org, name='Main Campus', code='MC01')
        ay = AcademicYear.objects.create(
            school=school,
            name='2026-2027',
            start_date=timezone.localdate() - timezone.timedelta(days=30),
            end_date=timezone.localdate() + timezone.timedelta(days=300),
            active=True,
        )
        sc = SchoolClass.objects.create(school=school, academic_year=ay, name='Grade 8-A')
        subj = Subject.objects.create(school=school, name='Mathematics', code='MATH8')

        admin_user = User.objects.create_user(
            username='notif_admin',
            password='AdminPassword99!',
            role='school_admin',
            organisation=org,
            school=school,
            is_active=True,
        )
        stu_user = User.objects.create_user(
            username='school_stu1',
            password='StudentPassword99!',
            role='student',
            organisation=org,
            school=school,
            is_active=True,
        )
        student = Student.objects.create(
            school=school,
            user=stu_user,
            first_name='Ali',
            last_name='Raza',
            admission_number='ADM-801',
            enrolled_on=timezone.localdate() - timezone.timedelta(days=10),
        )
        Enrollment.objects.create(
            student=student,
            school_class=sc,
            start_date=timezone.localdate() - timezone.timedelta(days=10),
        )

        self.client.force_login(admin_user)
        exam_date = (timezone.localdate() + timezone.timedelta(days=10)).isoformat()
        paper_resp = self.client.post('/api/v1/exams/papers/', {
            'school_class': sc.id,
            'subject': subj.id,
            'date': exam_date,
            'start_time': '09:00',
            'duration_min': 90,
            'max_marks': '100',
            'room': 'Hall A',
        }, content_type='application/json')
        self.assertEqual(paper_resp.status_code, 201)
        self.assertTrue(
            Notification.objects.filter(
                user=stu_user,
                title__icontains='Exam Scheduled: Mathematics',
            ).exists()
        )

        asmt_date = (timezone.localdate() + timezone.timedelta(days=14)).isoformat()
        asmt_resp = self.client.post('/api/v1/assessments/', {
            'school_class': sc.id,
            'subject': subj.id,
            'title': 'Weekly Algebra Quiz',
            'date': asmt_date,
            'max_marks': '25.00',
        }, content_type='application/json')
        self.assertEqual(asmt_resp.status_code, 201)
        self.assertTrue(
            Notification.objects.filter(
                user=stu_user,
                title__icontains='Upcoming Assessment: Weekly Algebra Quiz',
            ).exists()
        )

    def test_existing_username_enroll_no_dummy_health_and_student_profile_meetings(self):
        # Register teacher
        reg = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Bilal',
            'last_name': 'Saeed',
            'email': 'bilal.saeed@example.com',
            'password': 'TeacherPassword99!',
        }, content_type='application/json')
        self.assertEqual(reg.status_code, 201)

        # Create Class 6 with Biology and Chemistry
        cg = self.client.post('/api/v1/independent/class-groups/', {
            'name': 'Class 6',
            'subjects': ['Biology', 'Chemistry'],
        }, content_type='application/json').json()
        bio_id = cg['subjects'][0]['id']
        chem_id = cg['subjects'][1]['id']

        # Create student in Biology
        s_res = self.client.post(f'/api/v1/independent/classrooms/{bio_id}/students/', {
            'student_name': 'Zainab Ali',
            'guardian_name': 'Ali Akbar',
            'guardian_phone': '923001234567',
        }, content_type='application/json')
        self.assertEqual(s_res.status_code, 201)
        s_data = s_res.json()

        # Link existing student by username into Chemistry with monthly_fee=None
        link_res = self.client.post(f'/api/v1/independent/classrooms/{chem_id}/students/', {
            'existing_username': s_data['username'],
            'monthly_fee': None,
        }, content_type='application/json')
        self.assertEqual(link_res.status_code, 201)
        self.assertFalse(link_res.json()['credentials_issued'])

        # Assign future homework with 0 submissions -> Classroom Health wellbeing_bars must still be all 0
        future_due = (timezone.localdate() + timezone.timedelta(days=4)).isoformat()
        hw_res = self.client.post(f'/api/v1/independent/classrooms/{bio_id}/homework/', {
            'title': 'Cell Structure Notes',
            'due_date': future_due,
        }, content_type='application/json')
        self.assertEqual(hw_res.status_code, 201)

        an_res = self.client.get(f'/api/v1/independent/classrooms/{bio_id}/analytics/')
        self.assertEqual(an_res.status_code, 200)
        for bar in an_res.json()['wellbeing_bars']:
            self.assertEqual(bar['high'], 0)
            self.assertEqual(bar['between'], 0)
            self.assertEqual(bar['checkin'], 0)

        # Create both an open PTM slot and a targeted PTM slot for Zainab
        ptm_date = (timezone.localdate() + timezone.timedelta(days=2)).isoformat()
        self.client.post('/api/v1/independent/meetings/', {
            'title': 'Open PTM Window',
            'classroom_id': bio_id,
            'date': ptm_date,
            'slots': [{'start_time': '14:00', 'end_time': '14:20'}],
        }, content_type='application/json')
        self.client.post('/api/v1/independent/meetings/', {
            'title': 'Zainab Progress Review',
            'classroom_id': bio_id,
            'student_user_id': s_data['student_user_id'],
            'date': ptm_date,
            'slots': [{'start_time': '15:00', 'end_time': '15:20'}],
        }, content_type='application/json')

        # Verify Student Profile AND Student Dashboard include parent_meetings and available slots
        self.client.logout()
        self.client.post('/api/v1/auth/login/', {
            'username': s_data['username'],
            'password': s_data['receipt']['temporary_password'],
        }, content_type='application/json')

        prof = self.client.get('/api/v1/student/profile/')
        self.assertEqual(prof.status_code, 200)
        prof_json = prof.json()
        self.assertEqual(len(prof_json['parent_meetings']), 1)
        self.assertEqual(prof_json['parent_meetings'][0]['title'], 'Zainab Progress Review')
        self.assertEqual(len(prof_json['available_meeting_slots']), 1)
        self.assertEqual(prof_json['available_meeting_slots'][0]['title'], 'Open PTM Window')

        dash = self.client.get('/api/v1/independent/student/dashboard/')
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(len(dash.json()['open_parent_meetings']), 1)

    def test_homework_file_upload_notification_and_all_delete_endpoints(self):
        # Register teacher
        reg = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Nadia',
            'last_name': 'Karim',
            'email': 'nadia.karim@example.com',
            'password': 'TeacherPassword99!',
        }, content_type='application/json')
        self.assertEqual(reg.status_code, 201)
        teacher_user = User.objects.get(email='nadia.karim@example.com')

        cls = self.client.post('/api/v1/independent/classrooms/', {
            'name': 'Bio 10',
            'subject': 'Biology',
            'grade': 'Grade 10',
        }, content_type='application/json').json()
        cid = cls['id']

        stu = self.client.post(f'/api/v1/independent/classrooms/{cid}/students/', {
            'student_name': 'Hamza Tariq',
        }, content_type='application/json').json()
        stu_user = User.objects.get(pk=stu['student_user_id'])

        # Create homework, assessment, worksheet, invoice, and teacher discussion
        hw = self.client.post(f'/api/v1/independent/classrooms/{cid}/homework/', {
            'title': 'Label Heart Diagram',
            'due_date': (timezone.localdate() + timezone.timedelta(days=3)).isoformat(),
        }, content_type='application/json').json()
        asmt = self.client.post(f'/api/v1/independent/classrooms/{cid}/assessments/', {
            'title': 'Unit Quiz 1',
            'date': (timezone.localdate() + timezone.timedelta(days=4)).isoformat(),
        }, content_type='application/json').json()
        ws = self.client.post(f'/api/v1/independent/classrooms/{cid}/remedial-worksheets/', {
            'student_user_id': stu['student_user_id'],
            'topic': 'Cell Division',
        }, content_type='application/json').json()
        inv = self.client.post('/api/v1/independent/billing/invoices/', {
            'classroom_id': cid,
            'student_user_id': stu['student_user_id'],
            'title': 'Monthly Tuition',
            'amount': '120.00',
        }, content_type='application/json').json()
        disc = self.client.post(f'/api/v1/independent/classrooms/{cid}/discussions/', {
            'content': 'Welcome to Biology Q&A',
            'is_doubt': False,
        }, content_type='application/json').json()

        # Student submits homework with file_url attachment only -> teacher notified & file_url visible
        self.client.force_login(stu_user)
        sub_res = self.client.post(f"/api/v1/independent/homework/{hw['id']}/submit/", {
            'content': '',
            'file_url': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        }, content_type='application/json')
        self.assertEqual(sub_res.status_code, 200)
        self.assertEqual(sub_res.json()['status'], 'submitted')
        self.assertTrue(
            Notification.objects.filter(user=teacher_user, title__icontains='Homework Submitted: Label Heart Diagram').exists()
        )

        # Student creates & deletes todo, study goal, and study session
        todo = self.client.post('/api/v1/independent/student/todos/', {'title': 'Read Ch 1'}, content_type='application/json').json()
        self.assertEqual(self.client.delete(f"/api/v1/independent/student/todos/{todo['id']}/").status_code, 200)
        goal = self.client.post('/api/v1/independent/student/study-routine/', {'kind': 'goal', 'title': 'Bio Goal', 'subject': 'Biology', 'target_minutes': 60}, content_type='application/json').json()
        self.assertEqual(self.client.delete(f"/api/v1/independent/student/study-goals/{goal['id']}/").status_code, 200)
        sess = self.client.post('/api/v1/independent/student/study-routine/', {'kind': 'session', 'title': 'Bio Focus', 'subject': 'Biology', 'duration_minutes': 25}, content_type='application/json').json()
        self.assertEqual(self.client.delete(f"/api/v1/independent/student/study-sessions/{sess['id']}/").status_code, 200)

        # Teacher views submission file_url and deletes all created items
        self.client.force_login(teacher_user)
        subs_view = self.client.get(f"/api/v1/independent/homework/{hw['id']}/submissions/").json()
        self.assertTrue(subs_view['rows'][0]['file_url'].startswith('data:image/png;base64,'))

        self.assertEqual(self.client.delete(f"/api/v1/independent/homework/{hw['id']}/").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/independent/assessments/{asmt['id']}/").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/independent/remedial-worksheets/{ws['id']}/").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/independent/billing/invoices/{inv['id']}/").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/independent/discussions/{disc['id']}/").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/independent/enrollments/{stu['enrollment_id']}/").status_code, 200)







