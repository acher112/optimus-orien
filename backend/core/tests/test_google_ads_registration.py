from django.test import Client, TestCase

from core.models import User


class GoogleAdsRegistrationSignalTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_new_teacher_registration_returns_explicit_success_signal(self):
        response = self.client.post('/api/v1/independent/register/', {
            'first_name': 'Nadia',
            'last_name': 'Khan',
            'email': 'nadia.ads@example.com',
            'password': 'StrongPassword123!',
        }, content_type='application/json')

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()['isNewTeacher'])
        self.assertEqual(response.json()['id'], User.objects.get(email='nadia.ads@example.com').id)

    def test_existing_teacher_login_does_not_return_registration_signal(self):
        user = User.objects.create_user(
            username='existing_teacher',
            email='existing.ads@example.com',
            password='StrongPassword123!',
            role='teacher',
            is_independent=True,
        )

        response = self.client.post('/api/v1/auth/login/', {
            'username': user.email,
            'password': 'StrongPassword123!',
        }, content_type='application/json')

        self.assertEqual(response.status_code, 200)
        self.assertNotIn('isNewTeacher', response.json())

    def test_failed_and_duplicate_teacher_registrations_do_not_return_signal(self):
        valid = {
            'first_name': 'Nadia',
            'last_name': 'Khan',
            'email': 'duplicate.ads@example.com',
            'password': 'StrongPassword123!',
        }
        first = self.client.post('/api/v1/independent/register/', valid, content_type='application/json')
        duplicate = self.client.post('/api/v1/independent/register/', valid, content_type='application/json')
        invalid = self.client.post('/api/v1/independent/register/', {
            **valid,
            'email': 'invalid.ads@example.com',
            'password': 'short',
        }, content_type='application/json')

        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 400)
        self.assertNotIn('isNewTeacher', duplicate.json())
        self.assertEqual(invalid.status_code, 400)
        self.assertNotIn('isNewTeacher', invalid.json())

    def test_non_teacher_registration_does_not_return_teacher_signal(self):
        response = self.client.post('/api/v1/auth/register/', {
            'first_name': 'Amina',
            'last_name': 'Khan',
            'email': 'admin.ads@example.com',
            'username': 'admin_ads',
            'password': 'StrongPassword123!',
            'organisation_name': 'Ads Test School',
            'school_name': 'Ads Test Campus',
            'city': 'Lahore',
        }, content_type='application/json')

        self.assertEqual(response.status_code, 201)
        self.assertNotIn('isNewTeacher', response.json())
