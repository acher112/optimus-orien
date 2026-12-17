import calendar
import uuid
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from core.models import (
    IndependentTeacherPayment,
    IndependentTeacherProfile,
    IndependentTeacherSubscription,
    LandingSiteSetting,
    PaymentWebhookEvent,
)
from core.services.payments.base import PaymentProviderError
from core.services.payments.paddle import PaddleProvider


PLAN_PRICE_KEYS = {
    'basic': ('independent_basic_price_usd', 'PADDLE_PRICE_ID_INDEPENDENT_BASIC'),
    'premium': ('independent_premium_price_usd', 'PADDLE_PRICE_ID_INDEPENDENT_PREMIUM'),
}

PLAN_PROFILE_CODES = {'basic': 'standard', 'premium': 'premium'}


def _configured_plan_price(plan_code):
    price_key, paddle_price_setting = PLAN_PRICE_KEYS[plan_code]
    from core.landing_views import INDEPENDENT_PLAN_PRICE_DEFAULTS

    price_value = LandingSiteSetting.objects.filter(key=price_key).values_list('value', flat=True).first()
    amount = Decimal(str(price_value or INDEPENDENT_PLAN_PRICE_DEFAULTS[price_key]))
    paddle_price_id = str(getattr(settings, paddle_price_setting, '') or '').strip()
    return amount, paddle_price_id


def teacher_plan_prices():
    return {
        plan_code: str(_configured_plan_price(plan_code)[0])
        for plan_code in PLAN_PRICE_KEYS
    }


def _checkout_response(subscription):
    return {
        'checkout_reference': subscription.checkout_reference,
        'transaction_id': subscription.checkout_transaction_id,
        'checkout_url': subscription.checkout_url,
        'plan_code': subscription.plan_code,
        'amount': str(subscription.amount),
        'currency': subscription.currency,
        'status': subscription.status,
        'paddle_client_token': getattr(settings, 'PADDLE_CLIENT_TOKEN', ''),
        'paddle_sandbox': bool(getattr(settings, 'PADDLE_SANDBOX', True)),
    }


def create_teacher_plan_checkout(*, teacher, plan_code, idempotency_key):
    if settings.ALL_FEATURES_FREE:
        raise ValueError('Teacher plan purchases are disabled because all platform features are free.')

    plan_code = str(plan_code or '').strip().lower()
    if plan_code not in PLAN_PRICE_KEYS:
        raise ValueError('Choose the Basic or Premium monthly plan.')
    idempotency_key = str(idempotency_key or '').strip()
    if not idempotency_key or len(idempotency_key) > 100:
        raise ValueError('A valid checkout idempotency key is required.')

    existing = IndependentTeacherSubscription.objects.filter(
        teacher=teacher,
        idempotency_key=idempotency_key,
    ).first()
    if existing:
        if existing.checkout_transaction_id:
            return _checkout_response(existing)
        raise PaymentProviderError('This checkout attempt is already being processed. Start a new checkout.')

    pending = IndependentTeacherSubscription.objects.filter(
        teacher=teacher,
        status='pending',
    ).order_by('-created_at').first()
    if pending and pending.plan_code == plan_code and pending.checkout_transaction_id:
        return _checkout_response(pending)
    if pending or IndependentTeacherSubscription.objects.filter(
        teacher=teacher,
        status__in=('active', 'past_due', 'paused'),
    ).exists():
        raise ValueError('A teacher subscription is already pending or active. Manage that subscription before starting another.')

    amount, price_id = _configured_plan_price(plan_code)
    if amount <= Decimal('0.00'):
        raise ValueError('The selected teacher plan has no valid monthly price.')
    if not price_id:
        raise PaymentProviderError(
            f"Paddle recurring price ID is missing for the {plan_code} teacher plan."
        )

    from core.services.payments.factory import get_payment_provider

    provider = get_payment_provider('paddle')
    if not isinstance(provider, PaddleProvider):
        raise PaymentProviderError('Paddle is not available for teacher plan checkout.')

    price = provider.get_monthly_recurring_price(price_id)
    if price['amount'] != amount:
        raise PaymentProviderError(
            f"The configured Paddle price is {price['amount']} USD/month, but the platform plan is "
            f"{amount} USD/month. Align the Paddle price and platform settings before checkout."
        )

    profile, _ = IndependentTeacherProfile.objects.get_or_create(user=teacher)
    subscription = IndependentTeacherSubscription.objects.create(
        teacher=teacher,
        profile=profile,
        plan_code=plan_code,
        checkout_reference=f"ITP-{uuid.uuid4().hex.upper()}",
        idempotency_key=idempotency_key,
        paddle_price_id=price_id,
        amount=amount,
        currency='USD',
    )
    try:
        result = provider.create_independent_teacher_checkout(
            price_id=price_id,
            checkout_reference=subscription.checkout_reference,
            teacher_id=teacher.id,
            plan_code=plan_code,
        )
    except PaymentProviderError:
        subscription.status = 'failed'
        subscription.save(update_fields=['status', 'updated_at'])
        raise

    subscription.checkout_transaction_id = result.provider_reference
    subscription.checkout_url = result.checkout_url
    subscription.save(update_fields=['checkout_transaction_id', 'checkout_url', 'updated_at'])
    response = _checkout_response(subscription)
    response['checkout_url'] = result.checkout_url
    return response


def _parse_period(data):
    period = data.get('current_billing_period') or data.get('billing_period') or {}
    starts_at = parse_datetime(str(period.get('starts_at') or '')) if period.get('starts_at') else None
    ends_at = parse_datetime(str(period.get('ends_at') or '')) if period.get('ends_at') else None
    return starts_at, ends_at


def _add_one_month(value):
    month = value.month + 1
    year = value.year + (month - 1) // 12
    month = (month - 1) % 12 + 1
    return value.replace(year=year, month=month, day=min(value.day, calendar.monthrange(year, month)[1]))


def _sync_profile(subscription, *, paid=False):
    profile = subscription.profile
    if not profile and subscription.teacher_id:
        profile = getattr(subscription.teacher, 'independent_teacher_profile', None)
    if not profile:
        return

    now = timezone.now()
    profile.plan_code = PLAN_PROFILE_CODES[subscription.plan_code]
    profile.paid_until = subscription.current_period_end
    if paid:
        profile.subscription_status = 'active'
        profile.max_students = 50 if subscription.plan_code == 'basic' else None
    elif subscription.status == 'past_due':
        if subscription.payments.filter(status='paid').exists():
            profile.subscription_status = 'past_due'
    elif subscription.status in ('paused', 'canceled', 'failed'):
        if subscription.current_period_end and subscription.current_period_end > now:
            profile.subscription_status = 'active'
        else:
            profile.subscription_status = 'suspended'
    profile.save(update_fields=['plan_code', 'paid_until', 'subscription_status', 'max_students', 'updated_at'])


def _record_paid_transaction(subscription, *, transaction_id, amount, currency, tax_amount=Decimal('0.00'),
                             payment_method='card', card_brand='', card_last4='', period_start=None,
                             period_end=None, paddle_subscription_id=''):
    if amount != subscription.amount or currency.upper() != subscription.currency:
        raise ValueError(
            f"Teacher plan payment mismatch for {subscription.checkout_reference}: "
            f"expected {subscription.amount} {subscription.currency}, received {amount} {currency}."
        )
    now = timezone.now()
    if not period_start:
        period_start = subscription.current_period_end if (
            subscription.current_period_end and subscription.current_period_end > now
        ) else now
    if not period_end:
        period_end = _add_one_month(period_start)

    with transaction.atomic():
        payment, _ = IndependentTeacherPayment.objects.get_or_create(
            provider_transaction_id=transaction_id,
            defaults={
                'subscription': subscription,
                'teacher': subscription.teacher,
                'amount': amount,
                'tax_amount': tax_amount,
                'currency': currency.upper(),
            },
        )
        if payment.subscription_id not in (None, subscription.id):
            raise ValueError('This Paddle transaction is already linked to another teacher subscription.')
        payment.subscription = subscription
        payment.teacher = subscription.teacher
        payment.amount = amount
        payment.tax_amount = tax_amount
        payment.currency = currency.upper()
        payment.status = 'paid'
        payment.payment_method = payment_method or 'card'
        payment.card_brand = card_brand[:30]
        payment.card_last4 = card_last4[-4:]
        payment.paid_at = payment.paid_at or now
        payment.save()

        subscription.status = 'active'
        subscription.current_period_start = period_start
        subscription.current_period_end = period_end
        if paddle_subscription_id:
            subscription.paddle_subscription_id = paddle_subscription_id
        subscription.save(update_fields=[
            'status', 'current_period_start', 'current_period_end',
            'paddle_subscription_id', 'updated_at',
        ])
        _sync_profile(subscription, paid=True)
    return payment


def verify_teacher_plan_payment(*, teacher, transaction_id):
    subscription = IndependentTeacherSubscription.objects.filter(
        teacher=teacher,
        checkout_transaction_id=transaction_id,
    ).order_by('-created_at').first()
    if not subscription:
        raise ValueError('Teacher plan checkout was not found for this account.')

    from core.services.payments.factory import get_payment_provider

    provider = get_payment_provider('paddle')
    if not isinstance(provider, PaddleProvider):
        raise PaymentProviderError('Paddle is not available for teacher plan verification.')
    result = provider.verify_payment(transaction_id)
    if result.tracker_token != transaction_id:
        raise ValueError('Paddle returned a different transaction than the requested checkout.')
    if not result.verified:
        return {'verified': False, 'status': result.status}

    summary = result.raw_summary or {}
    paddle_subscription_id = str(summary.get('subscription_id') or '').strip()
    if not paddle_subscription_id:
        raise ValueError('Paddle has not attached a recurring subscription to this transaction yet.')
    period_start, period_end = _parse_period(summary)
    _record_paid_transaction(
        subscription,
        transaction_id=result.tracker_token,
        amount=result.amount,
        currency=result.currency,
        tax_amount=result.tax_amount,
        payment_method=result.payment_method,
        card_brand=result.card_brand,
        card_last4=result.card_last4,
        period_start=period_start,
        period_end=period_end,
        paddle_subscription_id=paddle_subscription_id,
    )
    return {'verified': True, 'status': 'active', 'paid_until': period_end.isoformat() if period_end else None}


def cancel_teacher_plan_subscription(*, teacher):
    subscription = IndependentTeacherSubscription.objects.filter(
        teacher=teacher,
        status='active',
    ).order_by('-created_at').first()
    if not subscription or not subscription.paddle_subscription_id:
        raise ValueError('No active Paddle teacher subscription can be canceled.')
    if subscription.cancel_at_period_end:
        return {'status': subscription.status, 'cancel_at_period_end': True}

    from core.services.payments.factory import get_payment_provider

    provider = get_payment_provider('paddle')
    if not isinstance(provider, PaddleProvider):
        raise PaymentProviderError('Paddle is not available for teacher plan management.')
    provider.cancel_independent_teacher_subscription(subscription.paddle_subscription_id)
    subscription.cancel_at_period_end = True
    subscription.save(update_fields=['cancel_at_period_end', 'updated_at'])
    return {'status': subscription.status, 'cancel_at_period_end': True}


def process_independent_teacher_webhook(event):
    data = (event.raw_data or {}).get('data') or {}
    custom_data = data.get('custom_data') or {}
    event_type = str((event.raw_data or {}).get('event_type') or (event.raw_data or {}).get('type') or '')
    checkout_reference = str(custom_data.get('checkout_reference') or '').strip()
    paddle_subscription_id = str(
        data.get('subscription_id') or (
            data.get('id') if event_type.startswith('subscription.') else ''
        ) or ''
    ).strip()

    subscription = None
    if checkout_reference:
        subscription = IndependentTeacherSubscription.objects.filter(
            checkout_reference=checkout_reference
        ).first()
    if not subscription and paddle_subscription_id:
        subscription = IndependentTeacherSubscription.objects.filter(
            paddle_subscription_id=paddle_subscription_id
        ).first()
    if not subscription:
        return None

    if event.event_id and PaymentWebhookEvent.objects.filter(
        provider=event.provider, event_id=event.event_id
    ).exists():
        return {'status': 'idempotent', 'message': 'Event already processed'}

    with transaction.atomic():
        try:
            webhook = PaymentWebhookEvent.objects.create(
                provider=event.provider,
                event_id=event.event_id,
                event_type=event_type,
                transaction_id=event.tracker_token,
                signature_valid=True,
                processing_status='received',
                payload={
                    'event_type': event_type,
                    'subscription_id': paddle_subscription_id,
                    'transaction_id': event.tracker_token,
                    'checkout_reference': checkout_reference,
                },
            )
        except IntegrityError:
            return {'status': 'idempotent', 'message': 'Event already processed'}

        period_start, period_end = _parse_period(data)
        if paddle_subscription_id and not subscription.paddle_subscription_id:
            subscription.paddle_subscription_id = paddle_subscription_id

        if event.event_type == 'order.paid':
            try:
                _record_paid_transaction(
                    subscription,
                    transaction_id=event.tracker_token,
                    amount=event.amount,
                    currency=event.currency,
                    tax_amount=event.tax_amount,
                    payment_method=event.payment_method,
                    card_brand=event.card_brand,
                    card_last4=event.card_last4,
                    period_start=period_start,
                    period_end=period_end,
                    paddle_subscription_id=paddle_subscription_id,
                )
            except ValueError as exc:
                webhook.processing_status = 'failed'
                webhook.error_message = str(exc)
                webhook.processed_at = timezone.now()
                webhook.save(update_fields=['processing_status', 'error_message', 'processed_at'])
                return {'status': 'failed', 'message': 'Teacher plan payment did not match its configured price.'}
        elif event.event_type in ('order.failed', 'order.cancelled'):
            if event.tracker_token:
                payment, _ = IndependentTeacherPayment.objects.get_or_create(
                    provider_transaction_id=event.tracker_token,
                    defaults={
                        'subscription': subscription,
                        'teacher': subscription.teacher,
                        'amount': event.amount,
                        'currency': event.currency,
                    },
                )
                payment.status = 'failed' if event.event_type == 'order.failed' else 'pending'
                payment.save(update_fields=['status', 'updated_at'])
            if event.event_type == 'order.failed':
                subscription.status = 'past_due'
                subscription.save(update_fields=['status', 'paddle_subscription_id', 'updated_at'])
                _sync_profile(subscription)
        elif event_type.startswith('subscription.'):
            raw_status = str(data.get('status') or '').lower()
            scheduled_change = data.get('scheduled_change') or {}
            status_map = {
                'active': 'active',
                'past_due': 'past_due',
                'paused': 'paused',
                'canceled': 'canceled',
                'cancelled': 'canceled',
            }
            if raw_status in status_map:
                subscription.status = status_map[raw_status]
            subscription.cancel_at_period_end = (
                scheduled_change.get('action') == 'cancel'
                or raw_status in ('canceled', 'cancelled')
            )
            if period_start:
                subscription.current_period_start = period_start
            if period_end:
                subscription.current_period_end = period_end
            subscription.save(update_fields=[
                'status', 'current_period_start', 'current_period_end',
                'paddle_subscription_id', 'updated_at',
            ])
            has_paid_transaction = subscription.payments.filter(status='paid').exists()
            _sync_profile(subscription, paid=has_paid_transaction and subscription.status == 'active')
        elif event.event_type == 'order.refunded':
            payment = IndependentTeacherPayment.objects.filter(
                provider_transaction_id=event.tracker_token,
                subscription=subscription,
            ).first()
            if payment:
                payment.status = 'refunded'
                payment.save(update_fields=['status', 'updated_at'])
            subscription.status = 'canceled'
            subscription.current_period_end = timezone.now()
            subscription.save(update_fields=['status', 'current_period_end', 'updated_at'])
            _sync_profile(subscription)

        webhook.processing_status = 'processed'
        webhook.processed_at = timezone.now()
        webhook.save(update_fields=['processing_status', 'processed_at'])

    return {
        'status': 'processed',
        'checkout_reference': subscription.checkout_reference,
        'plan_code': subscription.plan_code,
    }
