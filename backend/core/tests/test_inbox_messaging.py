"""
Test suite for Inbox & Direct Messaging system (WhatsApp/Instagram messenger style).
Verifies:
- Connection prerequisite enforcement
- Conversation initiation and listing
- Message sending, size limits, and nonces
- Read/delivery receipts (delivered_at)
- Accurate message counting & 'who messaged first' tracking
- Unread count badge API
- Active block denial
"""
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from django.utils import timezone

from core.models import User, School, Organisation, Connection, ConnectionRequest, Block, Conversation, EncryptedMessage


class InboxMessagingTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.org = Organisation.objects.create(name="Beaconhouse System")
        self.school = School.objects.create(organisation=self.org, name="Beaconhouse Model School", city="Lahore")

        self.user_a = User.objects.create_user(
            username="teacher_ali",
            password="password123",
            role="teacher",
            first_name="Ali",
            last_name="Raza",
            school=self.school
        )

        self.user_b = User.objects.create_user(
            username="student_hamza",
            password="password123",
            role="student",
            first_name="Hamza",
            last_name="Tariq",
            school=self.school
        )

        self.user_c = User.objects.create_user(
            username="stranger_zain",
            password="password123",
            role="student",
            first_name="Zain",
            last_name="Malik",
            school=self.school
        )

    def test_unconnected_users_cannot_start_conversation(self):
        """Unconnected stranger cannot open a conversation or message."""
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post('/api/v1/communication/inbox/conversations/', {
            'peer_id': self.user_c.id
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("accepted connections", res.data['detail'])

    def test_cannot_message_yourself(self):
        """User cannot open a conversation with themselves."""
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post('/api/v1/communication/inbox/conversations/', {
            'peer_id': self.user_a.id
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_connected_users_can_open_conversation_and_chat(self):
        """Accepted connection enables conversation and E2EE message exchange."""
        # Establish mutual connection
        u_a, u_b = (self.user_a, self.user_b) if self.user_a.id < self.user_b.id else (self.user_b, self.user_a)
        Connection.objects.create(user_a=u_a, user_b=u_b, status='active')

        self.client.force_authenticate(user=self.user_a)

        # 1. Open conversation
        res = self.client.post('/api/v1/communication/inbox/conversations/', {
            'peer_id': self.user_b.id
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        conv_id = res.data['conversation_id']
        self.assertIsNotNone(conv_id)

        # 2. Send message from User A
        res = self.client.post(f'/api/v1/communication/inbox/conversations/{conv_id}/messages/', {
            'ciphertext': 'enc_payload_hello_hamza',
            'nonce': 'random_nonce_12345'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIn('message_id', res.data)

        # 3. Check conversations list for User B
        self.client.force_authenticate(user=self.user_b)
        res = self.client.get('/api/v1/communication/inbox/conversations/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        convs = res.data['conversations']
        self.assertTrue(len(convs) >= 1)

        conv_entry = next(c for c in convs if c['conversation_id'] == conv_id)
        self.assertEqual(conv_entry['total_messages'], 1)
        self.assertEqual(conv_entry['unread_count'], 1)
        self.assertEqual(conv_entry['who_msg_first'], 'peer')
        self.assertIn('Ali', conv_entry['who_msg_first_label'])

        # 4. Check unread count endpoint
        res = self.client.get('/api/v1/communication/inbox/unread-count/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['unread_count'], 1)

        # 5. Fetch messages as User B (marks message as delivered)
        res = self.client.get(f'/api/v1/communication/inbox/conversations/{conv_id}/messages/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        msgs = res.data['messages']
        self.assertEqual(len(msgs), 1)
        self.assertFalse(msgs[0]['is_mine'])
        self.assertIsNotNone(msgs[0]['delivered_at'])

        # 6. Unread count is now 0
        res = self.client.get('/api/v1/communication/inbox/unread-count/')
        self.assertEqual(res.data['unread_count'], 0)

        # 7. Reply from User B
        res = self.client.post(f'/api/v1/communication/inbox/conversations/{conv_id}/messages/', {
            'ciphertext': 'enc_payload_hi_sir',
            'nonce': 'random_nonce_67890'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        # 8. User A checks conversation: who_msg_first should say 'you'
        self.client.force_authenticate(user=self.user_a)
        res = self.client.get('/api/v1/communication/inbox/conversations/')
        conv_entry = next(c for c in res.data['conversations'] if c['conversation_id'] == conv_id)
        self.assertEqual(conv_entry['total_messages'], 2)
        self.assertEqual(conv_entry['who_msg_first'], 'you')
        self.assertEqual(conv_entry['who_msg_first_label'], 'You initiated this chat')

    def test_active_block_denies_messaging(self):
        """If a user blocks another, messaging is denied."""
        u_a, u_b = (self.user_a, self.user_b) if self.user_a.id < self.user_b.id else (self.user_b, self.user_a)
        Connection.objects.create(user_a=u_a, user_b=u_b, status='active')
        conv = Conversation.objects.create(participant_a=u_a, participant_b=u_b, status='active')

        # User B blocks User A
        Block.objects.create(blocker=self.user_b, blocked=self.user_a, reason="Harassment")

        self.client.force_authenticate(user=self.user_a)
        res = self.client.post(f'/api/v1/communication/inbox/conversations/{conv.id}/messages/', {
            'ciphertext': 'hello',
            'nonce': 'nonce123'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("active block", res.data['detail'])

    def test_backend_side_e2ee_and_last_message_sender_recipient_preview(self):
        """Plaintext message sent is encrypted at rest in DB and decrypted with sender_name in preview."""
        u_a, u_b = (self.user_a, self.user_b) if self.user_a.id < self.user_b.id else (self.user_b, self.user_a)
        Connection.objects.create(user_a=u_a, user_b=u_b, status='active')

        self.client.force_authenticate(user=self.user_a)
        res = self.client.post('/api/v1/communication/inbox/conversations/', {'peer_id': self.user_b.id}, format='json')
        conv_id = res.data['conversation_id']

        # User A sends plain text "kese ho"
        res = self.client.post(f'/api/v1/communication/inbox/conversations/{conv_id}/messages/', {
            'message': 'kese ho'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        # Verify DB does NOT store "kese ho" in plaintext!
        msg_db = EncryptedMessage.objects.get(id=res.data['message_id'])
        self.assertNotEqual(msg_db.ciphertext, 'kese ho')
        self.assertNotIn('kese ho', msg_db.ciphertext)

        # Verify conversation list returns decrypted last_message with sender_name
        res = self.client.get('/api/v1/communication/inbox/conversations/')
        conv_entry = next(c for c in res.data['conversations'] if c['conversation_id'] == conv_id)
        self.assertEqual(conv_entry['last_message']['text'], 'kese ho')
        self.assertEqual(conv_entry['last_message']['sender_name'], 'You')
        self.assertTrue(conv_entry['last_message']['is_mine'])

        # User B reads: should see sender_name as Ali and text as 'kese ho'
        self.client.force_authenticate(user=self.user_b)
        res = self.client.get('/api/v1/communication/inbox/conversations/')
        conv_entry = next(c for c in res.data['conversations'] if c['conversation_id'] == conv_id)
        self.assertEqual(conv_entry['last_message']['text'], 'kese ho')
        self.assertEqual(conv_entry['last_message']['sender_name'], 'Ali')
        self.assertFalse(conv_entry['last_message']['is_mine'])

    def test_tutor_inquiry_creates_inbox_conversation_and_message(self):
        """
        Authenticated user booking a tutor inquiry creates an inquiry conversation
        in both users' inboxes without requiring a prior Connection.
        """
        tutor = User.objects.create_user(
            username='tutor_inq_1',
            password='pw',
            role='teacher',
            is_independent=True,
            first_name='Dr.',
            last_name='Khan',
        )
        # user_c has NO Connection with tutor
        self.client.force_authenticate(user=self.user_c)
        resp = self.client.post(f'/api/v1/independent/tutors/{tutor.id}/inquire/', {
            'name': 'Sara Parent',
            'contact': '+923001112233',
            'subject': 'Physics',
            'preferred_mode': 'online',
            'message': 'Need weekend trial.',
        }, format='json')
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(resp.data['in_inbox'])
        conv_id = resp.data['conversation_id']

        # Inquirer sees conversation marked is_inquiry=True with the inquiry message
        res_inquirer = self.client.get('/api/v1/communication/inbox/conversations/')
        entry_i = next(c for c in res_inquirer.data['conversations'] if c['conversation_id'] == conv_id)
        self.assertTrue(entry_i['is_inquiry'])
        self.assertIn('Physics', entry_i['last_message']['text'])

        # Tutor sees conversation marked is_inquiry=True and can reply directly
        self.client.force_authenticate(user=tutor)
        res_tutor = self.client.get('/api/v1/communication/inbox/conversations/')
        entry_t = next(c for c in res_tutor.data['conversations'] if c['conversation_id'] == conv_id)
        self.assertTrue(entry_t['is_inquiry'])

        reply_resp = self.client.post(
            f'/api/v1/communication/inbox/conversations/{conv_id}/messages/',
            {'message': 'Happy to schedule Saturday at 5 PM!'},
            format='json',
        )
        self.assertEqual(reply_resp.status_code, 201)

    def test_all_class_behaviours_filter_and_dynamic_teacher_leaderboard(self):
        """
        1. /api/v1/independent/behaviours/ lists records across all teacher classrooms and filters by class/student.
        2. LeaderboardTeachersView returns 0.0% / 0.0 when no performance exists, and real averages when graded.
        """
        from datetime import date
        from decimal import Decimal
        from core.models import (
            IndependentClassroom, IndependentEnrollment,
            IndependentBehaviourRecord, IndependentAssessment, IndependentGrade
        )

        teacher = User.objects.create_user(
            username='teach_perf_1',
            password='pw',
            role='teacher',
            is_independent=True,
            first_name='Prof',
            last_name='Zaid',
        )
        c1 = IndependentClassroom.objects.create(teacher=teacher, name='Class 6', subject='Physics', code='PHY-T101')
        c2 = IndependentClassroom.objects.create(teacher=teacher, name='Class 7', subject='Math', code='MTH-T102')
        IndependentEnrollment.objects.create(classroom=c1, student_user=self.user_a, status='active')
        IndependentEnrollment.objects.create(classroom=c2, student_user=self.user_c, status='active')

        IndependentBehaviourRecord.objects.create(
            classroom=c1, student_user=self.user_a, category='Punctuality', type='punctuality', note='On time'
        )
        IndependentBehaviourRecord.objects.create(
            classroom=c2, student_user=self.user_c, category='Classroom Behaviour', type='warning', note='Talkative'
        )

        self.client.force_authenticate(user=teacher)
        all_resp = self.client.get('/api/v1/independent/behaviours/')
        self.assertEqual(all_resp.status_code, 200)
        self.assertEqual(len(all_resp.data['records']), 2)
        self.assertEqual(len(all_resp.data['students']), 2)

        c1_resp = self.client.get(f'/api/v1/independent/behaviours/?classroom_id={c1.id}')
        self.assertEqual(c1_resp.status_code, 200)
        self.assertEqual(len(c1_resp.data['records']), 1)
        self.assertEqual(c1_resp.data['records'][0]['student_user_id'], self.user_a.id)

        # Leaderboard before any grades: 0.0% / 0.0
        lb_before = self.client.get('/api/v1/communication/leaderboard/teachers/')
        self.assertEqual(lb_before.status_code, 200)
        t_row_before = next(r for r in lb_before.data['results'] if r['id'] == teacher.id)
        self.assertEqual(t_row_before['pass_rate'], '0.0%')
        self.assertEqual(t_row_before['class_average'], 0.0)

        # Add graded assessment: 80/100 and 40/100 => avg 60.0%, pass_rate 50.0%
        assess = IndependentAssessment.objects.create(
            classroom=c1, title='Midterm', date=date.today(), max_marks=Decimal('100.00')
        )
        IndependentGrade.objects.create(assessment=assess, student_user=self.user_a, score=Decimal('80.00'), status='recorded')
        IndependentGrade.objects.create(assessment=assess, student_user=self.user_c, score=Decimal('40.00'), status='recorded')

        lb_after = self.client.get('/api/v1/communication/leaderboard/teachers/')
        self.assertEqual(lb_after.status_code, 200)
        t_row_after = next(r for r in lb_after.data['results'] if r['id'] == teacher.id)
        self.assertEqual(t_row_after['pass_rate'], '50.0%')
        self.assertEqual(t_row_after['class_average'], 60.0)

    def test_independent_teacher_email_verification_flow(self):
        """
        First-time independent teacher signup requires email verification:
        - register returns requires_email_verification=True, email_verified=False
        - login is blocked with 403 until verified
        - verify-email with 6-digit code marks email_verified=True and allows login
        """
        from core.models import IndependentTeacherProfile

        self.client.logout()
        reg = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Nadia',
            'last_name': 'Malik',
            'email': 'nadia.verify@example.com',
            'password': 'StrongPassword123!',
        }, format='json')
        self.assertEqual(reg.status_code, 201)
        self.assertTrue(reg.data['requires_email_verification'])
        self.assertFalse(reg.data['email_verified'])
        self.assertTrue(reg.data['isNewTeacher'])

        profile = IndependentTeacherProfile.objects.get(user_id=reg.data['id'])
        self.assertFalse(profile.email_verified)
        self.assertEqual(len(profile.email_verification_code), 6)

        # Login before verification must be blocked (403)
        self.client.logout()
        login_blocked = self.client.post('/api/v1/auth/login/', {
            'username': 'nadia.verify@example.com',
            'password': 'StrongPassword123!',
        }, format='json')
        self.assertEqual(login_blocked.status_code, 403)
        self.assertTrue(login_blocked.data['requires_email_verification'])

        # Wrong code is rejected
        bad_verify = self.client.post('/api/v1/independent/verify-email/', {
            'email': 'nadia.verify@example.com',
            'code': '000000',
        }, format='json')
        self.assertEqual(bad_verify.status_code, 400)

        # Valid 6-digit code verifies and logs in
        good_verify = self.client.post('/api/v1/independent/verify-email/', {
            'email': 'nadia.verify@example.com',
            'code': profile.email_verification_code,
        }, format='json')
        self.assertEqual(good_verify.status_code, 200)
        self.assertTrue(good_verify.data['email_verified'])
        self.assertNotIn('isNewTeacher', good_verify.data)

        profile.refresh_from_db()
        self.assertTrue(profile.email_verified)

        # Login now succeeds
        self.client.logout()
        login_ok = self.client.post('/api/v1/auth/login/', {
            'username': 'nadia.verify@example.com',
            'password': 'StrongPassword123!',
        }, format='json')
        self.assertEqual(login_ok.status_code, 200)
        self.assertTrue(login_ok.data['email_verified'])
