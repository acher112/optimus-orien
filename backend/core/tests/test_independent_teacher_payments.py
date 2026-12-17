import hashlib
import hmac
import json
import time
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from core.models import (
    IndependentTeacherPayment,
    IndependentTeacherProfile,
    IndependentTeacherSubscription,
    User,
)
from core.services.payments.base import PaymentVerificationResult
from core.services.payments.paddle import PaddleProvider
from core.services.subscriptions import process_payment_webhook


WEBHOOK_SECRET = 'pdl_ntfset_teacher_test_secret'


@override_settings(
    PAYMENT_PROVIDER='paddle',
    PADDLE_API_KEY='pdl_sdbx_teacher_test_key',
    PADDLE_WEBHOOK_SECRET=WEBHOOK_SECRET,
    PADDLE_SANDBOX=True,
    PADDLE_CLIENT_TOKEN='test_teacher_client_token',
    PADDLE_ALLOWED_CURRENCIES=['USD'],
    PADDLE_PRICE_ID_INDEPENDENT_BASIC='pri_teacher_basic',
    PADDLE_PRICE_ID_INDEPENDENT_PREMIUM='pri_teacher_premium',
    ALL_FEATURES_FREE=False,
)
class IndependentTeacherPaymentTests(TestCase):
    def setUp(self):
        self.teacher = User.objects.create_user(
            username='independent_teacher',
            email='teacher@example.test',
            password='TeacherPassword!2026',
            role='teacher',
            is_independent=True,
        )
        self.profile = IndependentTeacherProfile.objects.create(
            user=self.teacher,
            plan_code='free',
            subscription_status='trial',
            paid_until=timezone.now() + timedelta(days=30),
        )
        self.client = APIClient()
        self.client.force_authenticate(self.teacher)

    @staticmethod
    def _paddle_price(amount='145'):
        return {
            'data': {
                'id': 'pri_teacher_basic',
                'status': 'active',
                'unit_price': {'amount': amount, 'currency_code': 'USD'},
                'billing_cycle': {'interval': 'month', 'frequency': 1},
            }
        }

    def _create_checkout(self):
        def fake_api(_provider, method, path, payload=None):
            if method == 'GET' and path == '/prices/pri_teacher_basic':
                return self._paddle_price()
            if method == 'POST' and path == '/transactions':
                self.assertEqual(payload['items'], [{'price_id': 'pri_teacher_basic', 'quantity': 1}])
                self.assertEqual(payload['custom_data']['purchase_type'], 'independent_teacher_plan')
                return {'data': {'id': 'txn_teacher_first', 'checkout': {'url': 'https://checkout.paddle.test/first'}}}
            self.fail(f'Unexpected Paddle request: {method} {path}')

        with patch.object(PaddleProvider, '_api_request', autospec=True, side_effect=fake_api):
            response = self.client.post(
                '/api/v1/independent/teacher/plan-subscription/',
                {'plan_code': 'basic', 'idempotency_key': 'teacher-checkout-1'},
                format='json',
            )
        return response

    @override_settings(ALL_FEATURES_FREE=True)
    def test_free_mode_blocks_new_teacher_plan_checkouts(self):
        response = self.client.post(
            '/api/v1/independent/teacher/plan-subscription/',
            {'plan_code': 'basic', 'idempotency_key': 'teacher-checkout-free-mode'},
            format='json',
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(IndependentTeacherSubscription.objects.filter(teacher=self.teacher).exists())

    def test_checkout_and_verified_paddle_transaction_update_revenue_and_access(self):
        checkout = self._create_checkout()
        self.assertEqual(checkout.status_code, 201, checkout.data)
        subscription = IndependentTeacherSubscription.objects.get(teacher=self.teacher)
        self.assertEqual(subscription.checkout_transaction_id, 'txn_teacher_first')
        self.assertEqual(subscription.amount, Decimal('1.45'))
        self.assertEqual(self.profile.subscription_status, 'trial')

        verification = PaymentVerificationResult(
            verified=True,
            status='paid',
            tracker_token='txn_teacher_first',
            gateway_state='completed',
            amount=Decimal('1.45'),
            minor_unit_amount=145,
            currency='USD',
            tax_amount=Decimal('0.00'),
            raw_summary={
                'subscription_id': 'sub_teacher_001',
                'current_billing_period': {},
            },
        )
        with patch.object(PaddleProvider, 'verify_payment', return_value=verification):
            verified = self.client.post(
                '/api/v1/independent/teacher/plan-subscription/verify/',
                {'transaction_id': 'txn_teacher_first'},
                format='json',
            )

        self.assertEqual(verified.status_code, 200, verified.data)
        self.assertTrue(verified.data['verified'])
        self.profile.refresh_from_db()
        subscription.refresh_from_db()
        self.assertEqual(self.profile.plan_code, 'standard')
        self.assertEqual(self.profile.subscription_status, 'active')
        self.assertEqual(subscription.paddle_subscription_id, 'sub_teacher_001')
        self.assertEqual(
            IndependentTeacherPayment.objects.filter(status='paid').count(),
            1,
        )

    def test_past_due_teacher_can_start_plan_checkout(self):
        self.profile.subscription_status = 'past_due'
        self.profile.save(update_fields=['subscription_status'])

        response = self._create_checkout()

        self.assertEqual(response.status_code, 201, response.data)

    def test_signed_paddle_webhooks_record_initial_and_renewal_payments_once(self):
        checkout = self._create_checkout()
        self.assertEqual(checkout.status_code, 201, checkout.data)
        reference = checkout.data['checkout_reference']

        def deliver(event_id, txn_id, *, subscription_id=None, checkout_reference=None):
            custom_data = {}
            if checkout_reference:
                custom_data.update({
                    'purchase_type': 'independent_teacher_plan',
                    'checkout_reference': checkout_reference,
                })
            data = {
                'id': txn_id,
                'status': 'completed',
                'subscription_id': subscription_id,
                'custom_data': custom_data,
                'currency_code': 'USD',
                'details': {'totals': {'currency_code': 'USD', 'total': '145', 'tax': '0'}},
                'payments': [{'status': 'captured', 'amount': '145'}],
            }
            raw = json.dumps({
                'event_id': event_id,
                'event_type': 'transaction.completed',
                'data': data,
            }).encode()
            timestamp = str(int(time.time()))
            signature = hmac.new(
                WEBHOOK_SECRET.encode(),
                timestamp.encode() + b':' + raw,
                hashlib.sha256,
            ).hexdigest()
            return process_payment_webhook(
                raw,
                {'Paddle-Signature': f'ts={timestamp};h1={signature}'},
                provider_name='paddle',
            )

        first = deliver(
            'evt_teacher_first',
            'txn_teacher_first',
            subscription_id='sub_teacher_001',
            checkout_reference=reference,
        )
        duplicate = deliver(
            'evt_teacher_first',
            'txn_teacher_first',
            subscription_id='sub_teacher_001',
            checkout_reference=reference,
        )
        renewal = deliver(
            'evt_teacher_renewal',
            'txn_teacher_renewal',
            subscription_id='sub_teacher_001',
        )

        self.assertEqual(first['status'], 'processed')
        self.assertEqual(duplicate['status'], 'idempotent')
        self.assertEqual(renewal['status'], 'processed')
        self.assertEqual(
            IndependentTeacherPayment.objects.filter(status='paid').count(),
            2,
        )
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.subscription_status, 'active')
