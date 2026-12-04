import hashlib
import hmac
import json
import time
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from core.models import (
    BillingPeriod,
    Organisation,
    PaymentTransaction,
    PaymentWebhookEvent,
    Plan,
    School,
    SchoolSubscription,
    SubscriptionEvent,
    SubscriptionOrder,
    User,
)
from core.services.payments.paddle import PaddleProvider

TEST_WEBHOOK_SECRET = 'pdl_ntfset_test_secret_1234567890'
TEST_API_KEY = 'pdl_sdbx_apikey_test_1234567890'


def sign_paddle_webhook(payload_bytes: bytes, secret: str = TEST_WEBHOOK_SECRET, ts: int = None) -> str:
    timestamp = ts if ts is not None else int(time.time())
    signed_payload = f"{timestamp}:".encode('utf-8') + payload_bytes
    sig = hmac.new(secret.encode('utf-8'), signed_payload, hashlib.sha256).hexdigest()
    return f"ts={timestamp};h1={sig}"


@override_settings(
    PAYMENT_PROVIDER='paddle',
    PADDLE_API_KEY=TEST_API_KEY,
    PADDLE_WEBHOOK_SECRET=TEST_WEBHOOK_SECRET,
    PADDLE_SANDBOX=True,
    PADDLE_CLIENT_TOKEN='test_client_tok_123',
    PADDLE_ALLOWED_CURRENCIES=['USD'],
    PADDLE_VERIFY_WEBHOOK_WITH_API=True,
    PADDLE_PRODUCT_ID_STANDARD='',
    PADDLE_PRODUCT_ID_PREMIUM='',
)
class PaddlePaymentIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.plan_standard, _ = Plan.objects.get_or_create(
            code='standard',
            defaults={
                'name': 'Standard Plan',
                'price_usd_per_student': Decimal('3.60'),
                'price_pkr_per_student': Decimal('1000.00'),
                'is_active': True,
            },
        )
        self.plan_premium, _ = Plan.objects.get_or_create(
            code='premium',
            defaults={
                'name': 'Premium Plan',
                'price_usd_per_student': Decimal('7.20'),
                'price_pkr_per_student': Decimal('2000.00'),
                'is_active': True,
            },
        )
        BillingPeriod.objects.get_or_create(months=1, defaults={'discount_percentage': Decimal('0.00'), 'display_order': 1})
        BillingPeriod.objects.get_or_create(months=6, defaults={'discount_percentage': Decimal('5.00'), 'display_order': 2})
        BillingPeriod.objects.get_or_create(months=12, defaults={'discount_percentage': Decimal('10.00'), 'display_order': 3})

        self.org_a = Organisation.objects.create(name='Alpha Trust', code='alpha-pdl', allow_org_admin_student_access=True)
        self.school_a = School.objects.create(
            name='Alpha Academy',
            code='ALPHA01',
            organisation=self.org_a,
        )
        self.org_b = Organisation.objects.create(name='Beta Trust', code='beta-pdl', allow_org_admin_student_access=True)
        self.school_b = School.objects.create(
            name='Beta Academy',
            code='BETA01',
            organisation=self.org_b,
        )

        # Ensure SchoolSubscription exists in no_plan state so auto-provisioning does not block checkouts
        self.sub_a = SchoolSubscription.objects.create(
            school=self.school_a,
            plan=self.plan_standard,
            status='no_plan',
        )
        self.sub_b = SchoolSubscription.objects.create(
            school=self.school_b,
            plan=self.plan_standard,
            status='no_plan',
        )

        self.admin_a = User.objects.create_user(
            username='admin_a',
            email='admin_a@example.com',
            password='Password123!',
            role='school_admin',
            organisation=self.org_a,
            school=self.school_a,
        )
        self.admin_b = User.objects.create_user(
            username='admin_b',
            email='admin_b@example.com',
            password='Password123!',
            role='school_admin',
            organisation=self.org_b,
            school=self.school_b,
        )
        self.student_a = User.objects.create_user(
            username='student_a',
            email='student_a@example.com',
            password='Password123!',
            role='student',
            organisation=self.org_a,
            school=self.school_a,
        )

    def _create_order_via_api(
        self,
        idempotency_key='idem_001',
        txn_id='txn_01paddle_create',
        return_url='https://optimusorien.com/billing/success?order={order_number}',
    ):
        captured_requests = []

        def fake_api(provider_self, method, path, payload=None):
            captured_requests.append((method, path, payload))
            return {
                'data': {
                    'id': txn_id,
                    'status': 'ready',
                    'checkout': {
                        'url': f'https://sandbox-pay.paddle.io/checkout/{txn_id}',
                    },
                }
            }

        self.client.force_authenticate(user=self.admin_a)
        with patch.object(PaddleProvider, '_api_request', autospec=True, side_effect=fake_api):
            res = self.client.post(
                '/api/v1/subscription/orders/',
                {
                    'plan_code': 'standard',
                    'billing_months': 6,
                    'student_count': 10,
                    'currency': 'USD',
                    'amount': '0.01',  # Client tampering attempt must be ignored
                    'payment_method': 'card',
                    'idempotency_key': idempotency_key,
                    'return_url': return_url,
                    'cancel_url': 'https://optimusorien.com/billing/cancel?order={order_number}',
                },
                format='json',
            )
        return res, captured_requests

    def test_public_pricing_exposes_paddle_gateway(self):
        res = self.client.get('/api/v1/public/pricing/')
        self.assertEqual(res.status_code, 200)
        gw = res.data.get('payment_gateway', {})
        self.assertEqual(gw.get('provider'), 'paddle')
        self.assertTrue(gw.get('sandbox'))
        self.assertEqual(gw.get('client_token'), 'test_client_tok_123')
        self.assertEqual(gw.get('supported_currencies'), ['USD'])
        self.assertEqual(gw.get('merchant_of_record'), 'Paddle')

    def test_create_paddle_transaction_and_server_calculated_amount(self):
        res, captured = self._create_order_via_api(idempotency_key='idem_create_1', txn_id='txn_01create')
        self.assertEqual(res.status_code, 201, res.content)
        order_data = res.data['order']
        self.assertEqual(order_data['provider'], 'paddle')
        self.assertEqual(order_data['provider_reference'], 'txn_01create')
        self.assertEqual(order_data['amount'], '205.20')  # 10 * 3.60 * 6 * 0.95 = 205.20
        self.assertEqual(order_data['currency'], 'USD')
        self.assertIn('txn_01create', order_data['checkout_url'])

        # Inspect Paddle POST /transactions payload
        self.assertEqual(len(captured), 1)
        method, path, payload = captured[0]
        self.assertEqual(method, 'POST')
        self.assertEqual(path, '/transactions')
        self.assertEqual(payload['currency_code'], 'USD')
        self.assertEqual(payload['items'][0]['quantity'], 1)
        self.assertEqual(payload['items'][0]['price']['unit_price']['amount'], '20520')
        self.assertEqual(payload['items'][0]['price']['product']['tax_category'], 'saas')
        self.assertEqual(payload['custom_data']['order_number'], order_data['order_number'])
        self.assertIn(order_data['order_number'], payload['checkout']['url'])

        # PaymentTransaction row exists cleanly without card data
        tx = PaymentTransaction.objects.get(order__order_number=order_data['order_number'])
        self.assertEqual(tx.provider, 'paddle')
        self.assertEqual(tx.provider_transaction_id, 'txn_01create')
        self.assertEqual(tx.minor_unit_amount, 20520)
        self.assertEqual(tx.status, 'pending')

    def test_localhost_return_url_skips_checkout_url_for_overlay(self):
        res, captured = self._create_order_via_api(
            idempotency_key='idem_local_1',
            txn_id='txn_01local',
            return_url='http://localhost:5173/billing/success?order={order_number}',
        )
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(len(captured), 1)
        _, _, payload = captured[0]
        self.assertNotIn('checkout', payload)

    def test_pkr_currency_rejected_for_paddle(self):
        self.client.force_authenticate(user=self.admin_a)
        res = self.client.post(
            '/api/v1/subscription/orders/',
            {
                'plan_code': 'standard',
                'billing_months': 1,
                'student_count': 10,
                'currency': 'PKR',
                'payment_method': 'card',
            },
            format='json',
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn('not supported', str(res.data.get('detail', '')).lower())

    def test_idempotency_key_prevents_duplicate_orders(self):
        res1, cap1 = self._create_order_via_api(idempotency_key='idem_dup_99', txn_id='txn_01dup')
        self.assertEqual(res1.status_code, 201)

        res2, cap2 = self._create_order_via_api(idempotency_key='idem_dup_99', txn_id='txn_01should_not_create')
        self.assertEqual(res2.status_code, 201)
        self.assertEqual(res1.data['order']['order_number'], res2.data['order']['order_number'])
        self.assertEqual(res2.data['order']['provider_reference'], 'txn_01dup')
        self.assertEqual(len(cap1), 1)
        self.assertEqual(len(cap2), 0)
        self.assertEqual(SubscriptionOrder.objects.filter(school=self.school_a).count(), 1)
        self.assertEqual(PaymentTransaction.objects.filter(school=self.school_a).count(), 1)

    def test_server_side_verify_with_mor_tax_and_receipt(self):
        res, _ = self._create_order_via_api(idempotency_key='idem_ver_1', txn_id='txn_01ver')
        order_number = res.data['order']['order_number']
        order = SubscriptionOrder.objects.get(order_number=order_number)

        def fake_verify_get(provider_self, method, path, payload=None):
            self.assertEqual(method, 'GET')
            self.assertEqual(path, '/transactions/txn_01ver')
            return {
                'data': {
                    'id': 'txn_01ver',
                    'status': 'completed',
                    'currency_code': 'USD',
                    'customer_id': 'ctm_01alpha',
                    'invoice_id': 'inv_01alpha',
                    'custom_data': {'order_number': order_number},
                    'details': {
                        'totals': {
                            'subtotal': '20520',
                            'tax': '4104',     # 20% VAT added by Paddle MoR
                            'total': '24624',   # Gross = 246.24, Net = 205.20!
                            'currency_code': 'USD',
                        }
                    },
                    'payments': [
                        {
                            'payment_attempt_id': 'payatt_01',
                            'status': 'captured',
                            'amount': '24624',
                            'method_details': {
                                'type': 'card',
                                'card': {'type': 'visa', 'last4': '4242'},
                            },
                        }
                    ],
                }
            }

        with patch.object(PaddleProvider, '_api_request', autospec=True, side_effect=fake_verify_get):
            ver_res = self.client.post(
                f'/api/v1/subscription/orders/{order_number}/verify/',
                {'transaction_id': 'txn_01ver'},
                format='json',
            )

        self.assertEqual(ver_res.status_code, 200, ver_res.content)
        self.assertTrue(ver_res.data['verified'])
        self.assertEqual(ver_res.data['status'], 'paid')
        self.assertEqual(ver_res.data['tax_amount'], '41.04')
        self.assertEqual(ver_res.data['card_brand'], 'Visa')
        self.assertEqual(ver_res.data['card_last4'], '4242')

        order.refresh_from_db()
        tx = PaymentTransaction.objects.get(order=order)
        self.sub_a.refresh_from_db()
        self.assertEqual(order.status, 'paid')
        self.assertEqual(order.tax_amount, Decimal('41.04'))
        self.assertEqual(tx.paddle_customer_id, 'ctm_01alpha')
        self.assertEqual(tx.tax_amount, Decimal('41.04'))
        self.assertEqual(self.sub_a.status, 'active')
        self.assertEqual(self.sub_a.plan.code, 'standard')

        # Receipt check
        rec_res = self.client.get(f'/api/v1/subscription/orders/{order.id}/receipt/')
        self.assertEqual(rec_res.status_code, 200)
        self.assertEqual(rec_res.data['provider'], 'paddle')
        self.assertEqual(rec_res.data['tax_amount'], '41.04')
        self.assertEqual(rec_res.data['total_paid'], '205.20')
        self.assertIn('Paddle.com', rec_res.data['platform_merchant']['tax_note'])

    def test_verify_rejects_tampered_net_amount(self):
        res, _ = self._create_order_via_api(idempotency_key='idem_tamper', txn_id='txn_01tamper')
        order_number = res.data['order']['order_number']

        def fake_tampered_get(provider_self, method, path, payload=None):
            return {
                'data': {
                    'id': 'txn_01tamper',
                    'status': 'completed',
                    'currency_code': 'USD',
                    'custom_data': {'order_number': order_number},
                    'details': {
                        'totals': {
                            'tax': '0',
                            'total': '100',  # $1.00 instead of $205.20
                            'currency_code': 'USD',
                        }
                    },
                    'payments': [],
                }
            }

        with patch.object(PaddleProvider, '_api_request', autospec=True, side_effect=fake_tampered_get):
            ver_res = self.client.post(
                f'/api/v1/subscription/orders/{order_number}/verify/',
                {'transaction_id': 'txn_01tamper'},
                format='json',
            )

        self.assertEqual(ver_res.status_code, 400)
        order = SubscriptionOrder.objects.get(order_number=order_number)
        self.sub_a.refresh_from_db()
        self.assertEqual(order.status, 'failed')
        self.assertEqual(self.sub_a.status, 'no_plan')
        self.assertTrue(SubscriptionEvent.objects.filter(school=self.school_a, event_type='payment_mismatch_alert').exists())

    def test_webhook_hmac_verification_replay_and_idempotency(self):
        res, _ = self._create_order_via_api(idempotency_key='idem_wh_1', txn_id='txn_01wh')
        order_number = res.data['order']['order_number']

        payload_obj = {
            'event_id': 'evt_01completed',
            'event_type': 'transaction.completed',
            'data': {
                'id': 'txn_01wh',
                'status': 'completed',
                'currency_code': 'USD',
                'customer_id': 'ctm_01wh',
                'custom_data': {'order_number': order_number},
                'details': {
                    'totals': {
                        'tax': '0',
                        'total': '20520',
                        'currency_code': 'USD',
                    }
                },
                'payments': [
                    {
                        'payment_attempt_id': 'payatt_wh_1',
                        'method_details': {
                            'type': 'card',
                            'card': {'type': 'mastercard', 'last4': '5555'},
                        },
                    }
                ],
            },
        }
        body = json.dumps(payload_obj).encode('utf-8')

        # 1. Invalid signature rejected with 400
        bad_res = self.client.post(
            '/api/v1/subscription/webhook/paddle/',
            data=body,
            content_type='application/json',
            HTTP_PADDLE_SIGNATURE='ts=1700000000;h1=deadbeef',
        )
        self.assertEqual(bad_res.status_code, 400)
        self.assertEqual(PaymentWebhookEvent.objects.filter(processing_status='rejected_signature').count(), 1)

        # 2. Stale timestamp (>600s old) rejected for replay protection
        stale_sig = sign_paddle_webhook(body, ts=int(time.time()) - 900)
        stale_res = self.client.post(
            '/api/v1/subscription/webhook/paddle/',
            data=body,
            content_type='application/json',
            HTTP_PADDLE_SIGNATURE=stale_sig,
        )
        self.assertEqual(stale_res.status_code, 400)

        # 3. Valid signature processes transaction.completed with API cross-check
        valid_sig = sign_paddle_webhook(body)

        def fake_api_crosscheck(provider_self, method, path, payload=None):
            return {
                'data': {
                    'id': 'txn_01wh',
                    'status': 'completed',
                    'currency_code': 'USD',
                    'customer_id': 'ctm_01wh',
                    'custom_data': {'order_number': order_number},
                    'details': {'totals': {'tax': '0', 'total': '20520', 'currency_code': 'USD'}},
                    'payments': payload_obj['data']['payments'],
                }
            }

        with patch.object(PaddleProvider, '_api_request', autospec=True, side_effect=fake_api_crosscheck):
            ok_res = self.client.post(
                '/api/v1/subscription/webhook/paddle/',
                data=body,
                content_type='application/json',
                HTTP_PADDLE_SIGNATURE=valid_sig,
            )
        self.assertEqual(ok_res.status_code, 200, ok_res.content)
        self.sub_a.refresh_from_db()
        first_paid_until = self.sub_a.paid_until
        self.assertEqual(self.sub_a.status, 'active')
        self.assertEqual(PaymentWebhookEvent.objects.filter(event_id='evt_01completed', processing_status='processed').count(), 1)

        # 4. Duplicate webhook delivery is idempotent and does not double-extend subscription
        dup_res = self.client.post(
            '/api/v1/subscription/webhook/paddle/',
            data=body,
            content_type='application/json',
            HTTP_PADDLE_SIGNATURE=sign_paddle_webhook(body),
        )
        self.assertEqual(dup_res.status_code, 200)
        self.assertEqual(dup_res.data['status'], 'idempotent')
        self.sub_a.refresh_from_db()
        self.assertEqual(self.sub_a.paid_until, first_paid_until)

    def test_webhook_failure_cancellation_and_refund_lifecycle(self):
        # Failed payment webhook
        res_fail, _ = self._create_order_via_api(idempotency_key='idem_fail', txn_id='txn_01fail')
        ord_fail = res_fail.data['order']['order_number']
        fail_body = json.dumps({
            'event_id': 'evt_01fail',
            'event_type': 'transaction.payment_failed',
            'data': {
                'id': 'txn_01fail',
                'status': 'past_due',
                'currency_code': 'USD',
                'custom_data': {'order_number': ord_fail},
                'details': {'totals': {'tax': '0', 'total': '20520', 'currency_code': 'USD'}},
                'payments': [{'error_code': 'insufficient_funds', 'method_details': {'type': 'card'}}],
            },
        }).encode('utf-8')
        r1 = self.client.post(
            '/api/v1/subscription/webhook/paddle/',
            data=fail_body,
            content_type='application/json',
            HTTP_PADDLE_SIGNATURE=sign_paddle_webhook(fail_body),
        )
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(SubscriptionOrder.objects.get(order_number=ord_fail).status, 'failed')

        # Canceled payment webhook
        res_can, _ = self._create_order_via_api(idempotency_key='idem_can', txn_id='txn_01can')
        ord_can = res_can.data['order']['order_number']
        can_body = json.dumps({
            'event_id': 'evt_01can',
            'event_type': 'transaction.canceled',
            'data': {
                'id': 'txn_01can',
                'status': 'canceled',
                'currency_code': 'USD',
                'custom_data': {'order_number': ord_can},
                'details': {'totals': {'tax': '0', 'total': '20520', 'currency_code': 'USD'}},
                'payments': [],
            },
        }).encode('utf-8')
        r2 = self.client.post(
            '/api/v1/subscription/webhook/paddle/',
            data=can_body,
            content_type='application/json',
            HTTP_PADDLE_SIGNATURE=sign_paddle_webhook(can_body),
        )
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(SubscriptionOrder.objects.get(order_number=ord_can).status, 'cancelled')

        # Paid -> Adjustment Refund webhook downgrades back to no_plan
        res_ref, _ = self._create_order_via_api(idempotency_key='idem_ref', txn_id='txn_01ref')
        ord_ref = res_ref.data['order']['order_number']
        paid_body = json.dumps({
            'event_id': 'evt_01paid_before_ref',
            'event_type': 'transaction.completed',
            'data': {
                'id': 'txn_01ref',
                'status': 'completed',
                'currency_code': 'USD',
                'custom_data': {'order_number': ord_ref},
                'details': {'totals': {'tax': '0', 'total': '20520', 'currency_code': 'USD'}},
                'payments': [{'method_details': {'type': 'card', 'card': {'type': 'visa', 'last4': '1111'}}}],
            },
        }).encode('utf-8')
        with patch.object(PaddleProvider, '_api_request', autospec=True, return_value=json.loads(paid_body)):
            r3 = self.client.post(
                '/api/v1/subscription/webhook/paddle/',
                data=paid_body,
                content_type='application/json',
                HTTP_PADDLE_SIGNATURE=sign_paddle_webhook(paid_body),
            )
        self.assertEqual(r3.status_code, 200)
        self.sub_a.refresh_from_db()
        self.assertEqual(self.sub_a.status, 'active')

        refund_body = json.dumps({
            'event_id': 'evt_01adj_refund',
            'event_type': 'adjustment.created',
            'data': {
                'id': 'adj_01ref',
                'transaction_id': 'txn_01ref',
                'action': 'refund',
                'status': 'approved',
                'currency_code': 'USD',
                'totals': {'total': '20520', 'tax': '0', 'currency_code': 'USD'},
            },
        }).encode('utf-8')
        r4 = self.client.post(
            '/api/v1/subscription/webhook/paddle/',
            data=refund_body,
            content_type='application/json',
            HTTP_PADDLE_SIGNATURE=sign_paddle_webhook(refund_body),
        )
        self.assertEqual(r4.status_code, 200, r4.content)
        self.sub_a.refresh_from_db()
        self.assertEqual(SubscriptionOrder.objects.get(order_number=ord_ref).status, 'refunded')
        self.assertEqual(self.sub_a.status, 'no_plan')

    def test_role_and_cross_tenant_access_controls(self):
        res, _ = self._create_order_via_api(idempotency_key='idem_sec', txn_id='txn_01sec')
        order_number = res.data['order']['order_number']
        order = SubscriptionOrder.objects.get(order_number=order_number)

        # Student cannot create or verify order
        self.client.force_authenticate(user=self.student_a)
        s_create = self.client.post('/api/v1/subscription/orders/', {'plan_code': 'standard', 'billing_months': 1}, format='json')
        self.assertEqual(s_create.status_code, 403)
        s_verify = self.client.post(f'/api/v1/subscription/orders/{order_number}/verify/', {}, format='json')
        self.assertEqual(s_verify.status_code, 403)

        # School B admin cannot inspect, verify, cancel, or view receipt for School A's order
        self.client.force_authenticate(user=self.admin_b)
        self.assertEqual(self.client.get(f'/api/v1/subscription/orders/{order_number}/status/').status_code, 404)
        self.assertEqual(self.client.post(f'/api/v1/subscription/orders/{order_number}/verify/', {}, format='json').status_code, 404)
        self.assertEqual(self.client.post(f'/api/v1/subscription/orders/{order_number}/cancel/', {}, format='json').status_code, 404)
        self.assertEqual(self.client.get(f'/api/v1/subscription/orders/{order.id}/receipt/').status_code, 404)

    def test_communication_and_network_require_standard_or_premium(self):
        from datetime import timedelta
        from django.utils import timezone
        from core.services.entitlements import invalidate_school_entitlements_cache

        endpoints = [
            '/api/v1/communication/leaderboard/schools/',
            '/api/v1/communication/community/directory/',
            '/api/v1/communication/inbox/conversations/',
            '/api/v1/communication/discussions/',
            '/api/v1/network/profile/me/',
            '/api/v1/badges/my/',
        ]

        # 1. Free / no_plan school is blocked with 403 feature_locked (required_plan='standard')
        invalidate_school_entitlements_cache(self.school_a.id)
        self.client.force_authenticate(user=self.admin_a)
        for ep in endpoints:
            resp = self.client.get(ep)
            self.assertEqual(resp.status_code, 403, f"Expected 403 on {ep} for no_plan, got {resp.status_code}")

        # 2. Active Standard plan unlocks all Communication & Network endpoints
        self.sub_a.plan = self.plan_standard
        self.sub_a.status = 'active'
        self.sub_a.paid_until = timezone.now() + timedelta(days=30)
        self.sub_a.save()
        invalidate_school_entitlements_cache(self.school_a.id)
        for ep in endpoints:
            resp = self.client.get(ep)
            self.assertNotEqual(resp.status_code, 403, f"Standard plan should unlock {ep}")

        # 3. Active Premium plan also unlocks all Communication & Network endpoints
        self.sub_a.plan = self.plan_premium
        self.sub_a.save()
        invalidate_school_entitlements_cache(self.school_a.id)
        for ep in endpoints:
            resp = self.client.get(ep)
            self.assertNotEqual(resp.status_code, 403, f"Premium plan should unlock {ep}")

        # 4. Public pricing feature catalog exposes Communication & Networking as Standard-tier
        pricing_res = self.client.get('/api/v1/public/pricing/')
        self.assertEqual(pricing_res.status_code, 200)
        feature_map = {f['key']: f for f in pricing_res.data.get('features', [])}
        self.assertIn('communication_network', feature_map)
        self.assertFalse(feature_map['communication_network']['is_premium_only'])
        self.assertIn('community', feature_map)
        self.assertIn('leaderboard', feature_map)

