"""
Subscription Order Processing, Manual Offline Bank Verification,
Card Payment Workflows, Billing Engine, and Upgrades/Downgrades.
"""
import calendar
import uuid
from datetime import datetime, timedelta, date
from decimal import Decimal
from django.db import IntegrityError, transaction
from django.utils import timezone
import logging
from core.models import (
    School,
    Student,
    User,
    Plan,
    BillingPeriod,
    FeatureCatalog,
    PlatformBillingSettings,
    SchoolSubscription,
    SubscriptionOrder,
    PaymentTransaction,
    PaymentWebhookEvent,
    SchoolFeatureOverride,
    SubscriptionEvent,
    Notification,
)
from core.services.entitlements import (
    get_active_enrolled_student_count,
    invalidate_school_entitlements_cache,
)
from core.services.payments import (
    get_payment_provider,
    PaymentProviderError,
    WebhookSignatureVerificationError,
)
from django.conf import settings

logger = logging.getLogger('core.subscriptions')


def add_calendar_months(dt, months):
    """
    Adds a number of months to a datetime or date without external dateutil dependencies,
    correctly clamping days at the end of the month (e.g. Jan 31 + 1 month -> Feb 28).
    """
    month = dt.month - 1 + months
    year = dt.year + month // 12
    month = month % 12 + 1
    day = min(dt.day, calendar.monthrange(year, month)[1])
    if isinstance(dt, datetime):
        return dt.replace(year=year, month=month, day=day)
    return date(year, month, day)


def calculate_invoice_estimate(plan, billing_months, student_count, currency='USD', school=None, selected_features=None):
    """
    Computes pricing breakdown for a proposed subscription order.
    Periods, discounts, and prices are dynamic DATA in the database, never hardcoded.
    Supports Standard, Premium, and Custom modular packages.
    Formula:
      subtotal = student_count x unit_price x months
      discount_amount = subtotal x (discount_percentage / 100)
      upgrade_credit = unused value of active Standard subscription (if upgrading to Premium)
      total = subtotal - discount_amount - upgrade_credit
    """
    period = BillingPeriod.objects.filter(months=billing_months, is_active=True).first()
    if not period:
        # Fallback to get_active_periods seeding
        active_periods = BillingPeriod.get_active_periods()
        period = next((p for p in active_periods if p.months == billing_months), None)
        if not period:
            if hasattr(BillingPeriod, 'STANDARD_DEFAULTS') and billing_months in BillingPeriod.STANDARD_DEFAULTS:
                disc, order = BillingPeriod.STANDARD_DEFAULTS[billing_months]
                period, _ = BillingPeriod.objects.get_or_create(
                    months=billing_months,
                    defaults={'discount_percentage': disc, 'is_active': True, 'display_order': order}
                )
            else:
                raise ValueError(f"Invalid billing period: {billing_months} months.")

    currency = (currency or 'USD').upper()
    if currency not in ('USD', 'PKR'):
        raise ValueError("Currency must be USD or PKR.")

    student_count = max(1, int(student_count or 1))

    if plan.code == 'custom':
        # Modular dynamic pricing for Custom Package:
        # Base platform fee: $0.70 USD / Rs 195 PKR per student per month
        base_rate_usd = Decimal(str(getattr(plan, 'price_usd_per_student', '0.70') or '0.70'))
        base_rate_pkr = Decimal(str(getattr(plan, 'price_pkr_per_student', '195.00') or '195.00'))
        addon_usd = Decimal('0.00')
        addon_pkr = Decimal('0.00')

        if selected_features:
            cat_map = {f.key: f for f in FeatureCatalog.objects.filter(key__in=selected_features)}
            for key in selected_features:
                cat = cat_map.get(key)
                if cat:
                    if cat.is_premium_only:
                        addon_usd += Decimal('0.05')
                        addon_pkr += Decimal('15.00')
                    else:
                        addon_usd += Decimal('0.02')
                        addon_pkr += Decimal('5.00')

        unit_price = (base_rate_usd + addon_usd if currency == 'USD' else base_rate_pkr + addon_pkr).quantize(Decimal('0.01'))
    else:
        unit_price = plan.price_usd_per_student if currency == 'USD' else plan.price_pkr_per_student

    subtotal = (Decimal(student_count) * unit_price * Decimal(billing_months)).quantize(Decimal('0.01'))
    discount_percentage = period.discount_percentage
    discount_amount = (subtotal * (discount_percentage / Decimal('100.00'))).quantize(Decimal('0.01'))

    # Package charges are calculated on full payable price.
    # Package changes / refunds are handled via the 2-day plan adjustment policy.
    upgrade_credit_amount = Decimal('0.00')
    tax_amount = Decimal('0.00')
    payable_amount = max(Decimal('0.00'), subtotal - discount_amount).quantize(Decimal('0.01'))

    return {
        'plan_code': plan.code,
        'plan_name': plan.name,
        'billing_months': billing_months,
        'student_count': student_count,
        'currency': currency,
        'unit_price': unit_price,
        'subtotal': subtotal,
        'discount_percentage': discount_percentage,
        'discount_amount': discount_amount,
        'upgrade_credit_amount': upgrade_credit_amount,
        'tax_amount': tax_amount,
        'payable_amount': payable_amount,
        'selected_features': selected_features or [],
        'selected_features_count': len(selected_features) if selected_features else 0,
    }


def provision_school_registration_subscription(school, admin_user, plan_slug=None):
    """
    Initializes a new school's subscription upon institution registration.
    If a plan is selected (e.g. standard or premium), provisions a 30-day trial period
    for that plan; otherwise defaults to a 30-Day Free Trial.
    """
    now = timezone.now()
    trial_period_end = now + timedelta(days=30)

    target_plan = None
    plan_code = (plan_slug or '').strip().lower()
    if plan_code in ('standard', 'premium', 'custom'):
        target_plan = Plan.objects.filter(code=plan_code).first()

    status = 'active' if target_plan else 'trial'
    plan_display = target_plan.name if target_plan else '30-Day Free Trial'

    sub, _ = SchoolSubscription.objects.update_or_create(
        school=school,
        defaults={
            'plan': target_plan,
            'status': status,
            'current_period_start': now,
            'paid_until': trial_period_end,
            'grace_until': None,
            'student_count_at_last_invoice': get_active_enrolled_student_count(school),
        }
    )

    admin_name = (admin_user.get_full_name() or admin_user.username) if admin_user else 'Administrator'
    admin_email = admin_user.email if admin_user else ''

    SubscriptionEvent.objects.create(
        school=school,
        event_type='status_changed',
        from_status='',
        to_status=status,
        from_plan='',
        to_plan=plan_display,
        actor=admin_user,
        notes=f"Institution registered by {admin_name} ({admin_email}) on {plan_display}.",
        metadata={
            'admin_id': admin_user.id if admin_user else None,
            'admin_username': admin_user.username if admin_user else '',
            'admin_email': admin_email,
            'plan_code': target_plan.code if target_plan else 'trial',
            'plan_name': plan_display,
            'trial_days': 30,
        }
    )
    invalidate_school_entitlements_cache(school.id)
    return sub



def check_duplicate_subscription(school, plan, billing_months, student_count):
    """
    Prevents purchasing the exact same plan, billing period, and student count
    if the institution already has an active subscription with those identical terms.
    Allows seat expansions (different student count), term upgrades (different months),
    or tier changes (different plan).
    """
    sub = SchoolSubscription.objects.filter(school=school).first()
    if not sub or sub.status not in ('active', 'past_due'):
        return

    # Check if active plan matches requested plan
    active_plan_code = getattr(sub.plan, 'code', None)
    requested_plan_code = getattr(plan, 'code', None)
    if active_plan_code != requested_plan_code:
        return

    # Find the most recent active/approved/paid order for this school
    last_order = SubscriptionOrder.objects.filter(
        school=school,
        status__in=['paid', 'approved']
    ).order_by('-created_at').first()

    current_students = sub.student_count_at_last_invoice
    current_months = None
    if last_order:
        current_students = last_order.student_count or current_students
        current_months = last_order.billing_months

    # If months is known, check if it matches; if last_order not recorded, match on students
    same_months = (current_months is None) or (current_months == billing_months)
    same_students = (current_students == student_count)

    if same_months and same_students:
        school_label = f" ({school.name})" if getattr(school, 'name', None) else ""
        raise ValueError(
            f"You already bought this plan for your this school{school_label}. "
            f"Choose a different student count, billing period, or tier to modify your subscription."
        )


def create_subscription_order(school, plan, billing_months, payment_reference, paid_on,
                              amount, currency='USD', notes='', submitted_by=None,
                              selected_features=None, custom_student_count=None):
    """
    Submits an offline payment verification order.
    """
    now = timezone.now()
    if custom_student_count:
        active_students = int(custom_student_count)
    else:
        active_students = get_active_enrolled_student_count(school)

    check_duplicate_subscription(school, plan, billing_months, active_students)

    if isinstance(paid_on, str):
        try:
            paid_on = date.fromisoformat(paid_on.strip()[:10])
        except (ValueError, TypeError):
            paid_on = now.date()
    elif isinstance(paid_on, datetime):
        paid_on = paid_on.date()
    elif not isinstance(paid_on, date):
        paid_on = now.date()

    estimate = calculate_invoice_estimate(
        plan=plan,
        billing_months=billing_months,
        student_count=active_students,
        currency=currency,
        school=school,
        selected_features=selected_features
    )

    order_number = f"ORD-{now.strftime('%Y%m')}-{uuid.uuid4().hex[:6].upper()}"
    period_start = now.date()
    period_end = add_calendar_months(now, billing_months).date()

    order = SubscriptionOrder.objects.create(
        order_number=order_number,
        school=school,
        plan=plan,
        billing_months=billing_months,
        student_count=active_students,
        unit_price=estimate['unit_price'],
        subtotal=estimate['subtotal'],
        discount_percentage=estimate['discount_percentage'],
        discount_amount=estimate['discount_amount'],
        upgrade_credit_amount=estimate['upgrade_credit_amount'],
        tax_amount=estimate['tax_amount'],
        amount=Decimal(str(amount)).quantize(Decimal('0.01')),
        currency=currency.upper(),
        period_start=period_start,
        period_end=period_end,
        payment_reference=str(payment_reference).strip(),
        paid_on=paid_on,
        payment_notes=str(notes).strip(),
        metadata={
            'custom_features': selected_features or [],
            'is_custom': plan.code == 'custom',
        },
        status='pending',
        submitted_by=submitted_by,
    )

    SubscriptionEvent.objects.create(
        school=school,
        event_type='order_submitted',
        from_status=getattr(getattr(school, 'subscription', None), 'status', 'no_plan'),
        to_status='pending',
        to_plan=plan.code,
        actor=submitted_by,
        notes=f"Order #{order.order_number} submitted. Payment ref: {order.payment_reference}. Amount: {order.amount} {order.currency}.",
        metadata={
            'order_id': order.id,
            'order_number': order.order_number,
            'billing_months': billing_months,
            'expected_amount': str(estimate['payable_amount']),
            'submitted_amount': str(order.amount),
        }
    )

    invalidate_school_entitlements_cache(school.id)
    return order


def approve_subscription_order(order, reviewer, review_note=''):
    """
    Platform Administrator action: confirms bank receipt and activates/extends the subscription.
    """
    if order.status == 'approved':
        raise ValueError("Order is already approved.")

    now = timezone.now()
    order.status = 'approved'
    order.reviewed_by = reviewer
    order.reviewed_at = now
    order.paid_at = now
    order.paid_on = now.date()
    order.review_note = str(review_note).strip()
    order.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'paid_at', 'paid_on', 'review_note', 'updated_at'])

    school = order.school
    sub = getattr(school, 'subscription', None)
    if not sub:
        sub = SchoolSubscription.objects.create(school=school, plan=order.plan, status='active')

    old_status = sub.status
    old_plan = sub.plan.code if sub.plan else 'none'

    if sub.paid_until and sub.paid_until > now:
        start_date = sub.paid_until
    else:
        start_date = now

    new_paid_until = add_calendar_months(start_date, order.billing_months)

    sub.plan = order.plan
    sub.status = 'active'
    sub.current_period_start = start_date
    sub.paid_until = new_paid_until
    sub.grace_until = None
    sub.pending_downgrade_to_plan = None
    sub.student_count_at_last_invoice = order.student_count
    sub.save()

    # Synchronize feature overrides for custom packages or clear for standard/premium
    if order.plan.code == 'custom' or (order.metadata and order.metadata.get('custom_features')):
        chosen_features = set(order.metadata.get('custom_features') or [])
        all_catalog = FeatureCatalog.objects.all()
        for feat in all_catalog:
            is_granted = feat.key in chosen_features
            SchoolFeatureOverride.objects.update_or_create(
                school=school,
                feature_key=feat.key,
                defaults={'is_granted': is_granted, 'expires_at': new_paid_until}
            )
    else:
        SchoolFeatureOverride.objects.filter(school=school).delete()

    event_type = 'upgraded' if old_plan == 'standard' and order.plan.code == 'premium' else 'order_approved'
    SubscriptionEvent.objects.create(
        school=school,
        event_type=event_type,
        from_status=old_status,
        to_status='active',
        from_plan=old_plan,
        to_plan=order.plan.code,
        actor=reviewer,
        notes=f"Order #{order.order_number} approved. Paid term active until {new_paid_until.date()}. {review_note}".strip(),
        metadata={
            'order_id': order.id,
            'order_number': order.order_number,
            'paid_until': str(new_paid_until),
            'student_count': order.student_count,
        }
    )

    # Also synchronize organisation-level subscription if present
    if getattr(school, 'organisation', None):
        try:
            from core.models import OrganisationSubscription, PlatformPlan
            org_sub = OrganisationSubscription.objects.filter(organisation=school.organisation).first()
            if org_sub:
                org_sub.status = 'active'
                plat_plan = PlatformPlan.objects.filter(name__icontains=order.plan.code).first()
                if plat_plan:
                    org_sub.plan = plat_plan
                org_sub.renewal_date = new_paid_until.date()
                org_sub.save()
        except Exception:
            pass

    admins = User.objects.filter(
        school=school,
        role__in=['owner', 'organisation_admin', 'school_admin'],
        is_active=True
    )
    for admin in admins:
        Notification.objects.create(
            user=admin,
            title=f"Payment Approved — {order.plan.name} Activated",
            body=f"Your payment for order #{order.order_number} has been verified. Your subscription is active until {new_paid_until.date()}."
        )

    invalidate_school_entitlements_cache(school.id)
    return order


def reject_subscription_order(order, reviewer, review_note):
    """
    Platform Administrator action: rejects an invalid or unverified offline deposit order.
    """
    if order.status != 'pending':
        raise ValueError("Only pending orders can be rejected.")
    if not review_note or not review_note.strip():
        raise ValueError("A rejection reason/note is required.")

    now = timezone.now()
    order.status = 'rejected'
    order.reviewed_by = reviewer
    order.reviewed_at = now
    order.review_note = str(review_note).strip()
    order.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'review_note', 'updated_at'])

    school = order.school
    SubscriptionEvent.objects.create(
        school=school,
        event_type='order_rejected',
        actor=reviewer,
        notes=f"Order #{order.order_number} rejected. Reason: {review_note.strip()}",
        metadata={'order_id': order.id, 'order_number': order.order_number}
    )

    admins = User.objects.filter(
        school=school,
        role__in=['owner', 'organisation_admin', 'school_admin'],
        is_active=True
    )
    for admin in admins:
        Notification.objects.create(
            user=admin,
            title="Subscription Payment Not Approved",
            body=f"Your payment order #{order.order_number} could not be verified. Note: {review_note.strip()}"
        )

    invalidate_school_entitlements_cache(school.id)
    return order


def schedule_subscription_downgrade(school, target_plan, actor=None, reason=''):
    """
    Schedules a downgrade from Premium to Standard taking effect at the end of the paid period.
    Full Premium access remains intact until paid_until.
    No data is ever deleted.
    """
    sub = getattr(school, 'subscription', None)
    if not sub or sub.status != 'active':
        raise ValueError("An active subscription is required to schedule a downgrade.")

    if not target_plan or target_plan.code != 'standard':
        raise ValueError("Downgrades can only be scheduled to the Standard plan.")

    sub.pending_downgrade_to_plan = target_plan
    sub.save(update_fields=['pending_downgrade_to_plan', 'updated_at'])

    SubscriptionEvent.objects.create(
        school=school,
        event_type='downgrade_scheduled',
        from_plan=sub.plan.code if sub.plan else 'premium',
        to_plan=target_plan.code,
        actor=actor,
        notes=f"Downgrade to {target_plan.name} scheduled for end of paid period ({sub.paid_until.date() if sub.paid_until else 'N/A'}). {reason}".strip(),
        metadata={
            'target_plan': target_plan.code,
            'effective_date': str(sub.paid_until.date() if sub.paid_until else None),
        }
    )

    invalidate_school_entitlements_cache(school.id)
    return sub


def _sanitize_gateway_summary(raw_summary):
    """Strips any potentially sensitive keys before storing gateway metadata."""
    if not isinstance(raw_summary, dict):
        return {}
    forbidden = {'card_number', 'pan', 'cvv', 'cvc', 'secret', 'secret_key', 'api_key', 'authorization'}
    cleaned = {}
    for k, v in raw_summary.items():
        if str(k).lower() in forbidden:
            continue
        cleaned[k] = _sanitize_gateway_summary(v) if isinstance(v, dict) else v
    return cleaned


def _sync_custom_feature_overrides(order, new_paid_until):
    school = order.school
    if order.plan.code == 'custom' or (order.metadata and order.metadata.get('custom_features')):
        chosen_features = set(order.metadata.get('custom_features') or [])
        for feat in FeatureCatalog.objects.all():
            SchoolFeatureOverride.objects.update_or_create(
                school=school,
                feature_key=feat.key,
                defaults={'is_granted': feat.key in chosen_features, 'expires_at': new_paid_until}
            )
    else:
        SchoolFeatureOverride.objects.filter(school=school).delete()


def _activate_paid_order(
    order,
    *,
    event_id='',
    card_brand='',
    card_last4='',
    payment_method='card',
    gateway_ref='',
    gateway_state='completed',
    gateway_summary=None,
    tax_amount=None,
    customer_id='',
    source='webhook',
):
    """
    Atomically marks a SubscriptionOrder and its PaymentTransaction as paid and
    activates/extends the SchoolSubscription. Strictly idempotent: if the order
    is already paid/approved, it backfills missing audit metadata without
    extending the subscription period a second time.
    """
    now = timezone.now()
    school = order.school

    sub = SchoolSubscription.objects.select_for_update().filter(school=school).first()
    if not sub:
        sub = SchoolSubscription.objects.create(school=school, plan=order.plan, status='no_plan')

    tx = PaymentTransaction.objects.select_for_update().filter(order=order).order_by('-created_at').first()
    if not tx:
        tx = PaymentTransaction.objects.create(
            order=order,
            school=school,
            customer=order.submitted_by,
            provider=order.provider,
            provider_transaction_id=order.provider_reference,
            paddle_customer_id=customer_id,
            idempotency_key=order.idempotency_key,
            amount=order.amount,
            tax_amount=tax_amount if tax_amount is not None else order.tax_amount,
            minor_unit_amount=int((Decimal(order.amount) * Decimal('100')).to_integral_value()),
            currency=order.currency,
            payment_method=payment_method or 'card',
            status='pending',
        )

    if order.status in ('paid', 'approved'):
        order_changed = []
        if event_id and not order.provider_event_id:
            order.provider_event_id = event_id
            order_changed.append('provider_event_id')
        if gateway_ref and not order.gateway_response_reference:
            order.gateway_response_reference = gateway_ref
            order_changed.append('gateway_response_reference')
        if tax_amount is not None and tax_amount > Decimal('0.00') and order.tax_amount == Decimal('0.00'):
            order.tax_amount = tax_amount
            order_changed.append('tax_amount')
        if card_brand and not order.card_brand:
            order.card_brand = card_brand[:30]
            order_changed.append('card_brand')
        if card_last4 and not order.card_last4:
            order.card_last4 = card_last4[-4:]
            order_changed.append('card_last4')
        if order_changed:
            order.save(update_fields=order_changed + ['updated_at'])

        tx_changed = []
        if tx.status != 'paid':
            tx.status = 'paid'
            tx.completed_at = tx.completed_at or order.paid_at or now
            tx_changed.extend(['status', 'completed_at'])
        if gateway_ref and not tx.gateway_response_reference:
            tx.gateway_response_reference = gateway_ref
            tx_changed.append('gateway_response_reference')
        if customer_id and not tx.paddle_customer_id:
            tx.paddle_customer_id = customer_id
            tx_changed.append('paddle_customer_id')
        if tax_amount is not None and tax_amount > Decimal('0.00') and tx.tax_amount == Decimal('0.00'):
            tx.tax_amount = tax_amount
            tx_changed.append('tax_amount')
        if gateway_state and tx.gateway_state != gateway_state:
            tx.gateway_state = gateway_state
            tx_changed.append('gateway_state')
        if card_brand and not tx.card_brand:
            tx.card_brand = card_brand[:30]
            tx_changed.append('card_brand')
        if card_last4 and not tx.card_last4:
            tx.card_last4 = card_last4[-4:]
            tx_changed.append('card_last4')
        if gateway_summary:
            tx.gateway_response = _sanitize_gateway_summary(gateway_summary)
            tx_changed.append('gateway_response')
        if tx_changed:
            tx.save(update_fields=tx_changed + ['updated_at'])

        return {
            'status': 'paid',
            'already_activated': True,
            'order_number': order.order_number,
            'paid_until': sub.paid_until.isoformat() if sub.paid_until else None,
            'plan': order.plan.code,
        }

    if order.status == 'refunded':
        raise ValueError(f"Order {order.order_number} has already been refunded and cannot be activated.")

    # Mark order paid and record masked card metadata (never PAN/CVV)
    order.status = 'paid'
    order.paid_at = now
    order.paid_on = now.date()
    if event_id:
        order.provider_event_id = event_id
    if gateway_ref:
        order.gateway_response_reference = gateway_ref
    if tax_amount is not None and tax_amount >= Decimal('0.00'):
        order.tax_amount = tax_amount
    if not order.payment_reference:
        order.payment_reference = gateway_ref or order.provider_reference or order.order_number
    order.failure_reason = ''
    if card_brand:
        order.card_brand = card_brand[:30]
    elif not order.card_brand and order.provider == 'fake':
        order.card_brand = 'Visa'
    if card_last4:
        order.card_last4 = card_last4[-4:]
    elif not order.card_last4 and order.provider == 'fake':
        order.card_last4 = '4242'

    old_status = sub.status
    old_plan = sub.plan.code if sub.plan else 'none'
    base_start = sub.paid_until if (sub.paid_until and sub.paid_until > now) else now
    new_paid_until = add_calendar_months(base_start, order.billing_months)

    order.period_start = base_start.date()
    order.period_end = new_paid_until.date()
    order.save(update_fields=[
        'status', 'paid_at', 'paid_on', 'provider_event_id', 'gateway_response_reference',
        'tax_amount', 'payment_reference', 'failure_reason', 'card_brand', 'card_last4',
        'period_start', 'period_end', 'updated_at'
    ])

    tx.status = 'paid'
    tx.completed_at = now
    tx.payment_method = payment_method or tx.payment_method or 'card'
    tx.card_brand = order.card_brand
    tx.card_last4 = order.card_last4
    tx.tax_amount = order.tax_amount
    if customer_id:
        tx.paddle_customer_id = customer_id
    tx.gateway_state = gateway_state or 'completed'
    if gateway_ref:
        tx.gateway_response_reference = gateway_ref
    if gateway_summary:
        tx.gateway_response = _sanitize_gateway_summary(gateway_summary)
    tx.failure_reason = ''
    tx.save(update_fields=[
        'status', 'completed_at', 'payment_method', 'card_brand', 'card_last4',
        'tax_amount', 'paddle_customer_id', 'gateway_state', 'gateway_response_reference',
        'gateway_response', 'failure_reason', 'updated_at'
    ])

    sub.plan = order.plan
    sub.status = 'active'
    sub.current_period_start = base_start
    sub.paid_until = new_paid_until
    sub.grace_until = None
    sub.pending_downgrade_to_plan = None
    sub.student_count_at_last_invoice = order.student_count
    sub.save(update_fields=[
        'plan', 'status', 'current_period_start', 'paid_until', 'grace_until',
        'pending_downgrade_to_plan', 'student_count_at_last_invoice', 'updated_at'
    ])

    _sync_custom_feature_overrides(order, new_paid_until)

    event_type = 'upgraded' if old_plan == 'standard' and order.plan.code == 'premium' else 'order_approved'
    SubscriptionEvent.objects.create(
        school=school,
        event_type=event_type,
        from_status=old_status,
        to_status='active',
        from_plan=old_plan,
        to_plan=order.plan.code,
        notes=f"Subscription activated via verified {order.provider} payment ({source}) — {order.plan.name}, {order.billing_months} months.",
        metadata={
            'order_number': order.order_number,
            'provider': order.provider,
            'transaction_id': order.provider_reference,
            'gateway_response_reference': order.gateway_response_reference,
            'paid_until': str(new_paid_until),
            'amount': str(order.amount),
            'tax_amount': str(order.tax_amount),
            'currency': order.currency,
            'event_id': event_id,
            'verification_source': source,
        }
    )

    invalidate_school_entitlements_cache(school.id)

    return {
        'status': 'paid',
        'already_activated': False,
        'order_number': order.order_number,
        'paid_until': new_paid_until.isoformat(),
        'plan': order.plan.code,
    }


def create_card_subscription_order(school, plan, billing_months, return_url='', cancel_url='',
                                   currency='USD', submitted_by=None, provider_name=None,
                                   selected_features=None, custom_student_count=None,
                                   idempotency_key=''):
    """
    Initiates a Paddle Billing (v2) checkout transaction.
    Amounts are computed strictly on the server from the database, never taken from the browser.
    Card details NEVER touch our frontend, backend, database or logs.
    """
    now = timezone.now()
    idem_key = str(idempotency_key or '').strip()[:100]

    if custom_student_count:
        active_students = int(custom_student_count)
    else:
        active_students = get_active_enrolled_student_count(school)

    if idem_key:
        existing_idem = SubscriptionOrder.objects.filter(
            school=school,
            idempotency_key=idem_key,
        ).order_by('-created_at').first()
        if existing_idem:
            if existing_idem.status in ('paid', 'approved'):
                raise ValueError(f"Order #{existing_idem.order_number} for this payment request has already been paid.")
            if existing_idem.status == 'pending' and (existing_idem.provider_reference or existing_idem.checkout_url):
                return existing_idem

    check_duplicate_subscription(school, plan, billing_months, active_students)

    estimate = calculate_invoice_estimate(
        plan=plan,
        billing_months=billing_months,
        student_count=active_students,
        currency=currency,
        school=school,
        selected_features=selected_features
    )

    provider = get_payment_provider(provider_name)
    resolved_provider_name = getattr(provider, 'provider_name', provider_name or getattr(settings, 'PAYMENT_PROVIDER', 'paddle'))

    upper_curr = (currency or 'USD').upper().strip()
    if resolved_provider_name == 'paddle':
        supported = getattr(provider, 'SUPPORTED_CURRENCIES', {'USD'})
        allowed = getattr(provider, 'allowed_currencies', {'USD'})
        if upper_curr not in supported:
            raise ValueError(
                f"Currency '{upper_curr}' is not supported by Paddle Billing. "
                f"Please select USD or another Paddle-supported currency."
            )
        if upper_curr not in allowed:
            raise ValueError(
                f"Currency '{upper_curr}' is not enabled for this merchant configuration. "
                f"Enabled currencies: {', '.join(sorted(allowed))}."
            )

    with transaction.atomic():
        order_number = f"ORD-{now.strftime('%Y%m')}-{uuid.uuid4().hex[:6].upper()}"
        period_start = now.date()
        period_end = add_calendar_months(now, billing_months).date()

        base_frontend = getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:5173').rstrip('/')
        resolved_return_url = (
            return_url.replace('{order_number}', order_number)
            if return_url else f"{base_frontend}/billing/success?order={order_number}"
        )
        resolved_cancel_url = (
            cancel_url.replace('{order_number}', order_number)
            if cancel_url else f"{base_frontend}/billing/cancel?order={order_number}"
        )

        order = SubscriptionOrder.objects.create(
            order_number=order_number,
            school=school,
            plan=plan,
            billing_months=billing_months,
            student_count=active_students,
            unit_price=estimate['unit_price'],
            subtotal=estimate['subtotal'],
            discount_percentage=estimate['discount_percentage'],
            discount_amount=estimate['discount_amount'],
            upgrade_credit_amount=estimate['upgrade_credit_amount'],
            tax_amount=estimate['tax_amount'],
            amount=estimate['payable_amount'],
            currency=currency.upper(),
            period_start=period_start,
            period_end=period_end,
            provider=resolved_provider_name,
            idempotency_key=idem_key,
            metadata={
                'custom_features': selected_features or [],
                'is_custom': plan.code == 'custom',
            },
            status='pending',
            submitted_by=submitted_by,
        )

        if resolved_provider_name == 'direct':
            return order

        checkout_res = provider.create_checkout(
            order,
            return_url=resolved_return_url,
            cancel_url=resolved_cancel_url,
        )
        order.checkout_url = checkout_res.checkout_url
        order.provider_reference = checkout_res.provider_reference
        order.payment_reference = checkout_res.provider_reference
        order.save(update_fields=['checkout_url', 'provider_reference', 'payment_reference', 'updated_at'])

        meta = checkout_res.metadata or {}
        PaymentTransaction.objects.create(
            order=order,
            school=school,
            customer=submitted_by,
            provider=resolved_provider_name,
            provider_transaction_id=checkout_res.provider_reference,
            paddle_customer_id=str(meta.get('customer_id') or ''),
            idempotency_key=idem_key,
            amount=order.amount,
            minor_unit_amount=int((Decimal(order.amount) * Decimal('100')).to_integral_value()),
            currency=order.currency,
            payment_method='card',
            status='pending',
            gateway_state=str(meta.get('status') or 'ready'),
            checkout_url=checkout_res.checkout_url,
            gateway_response=_sanitize_gateway_summary(meta),
        )

        SubscriptionEvent.objects.create(
            school=school,
            event_type='order_submitted',
            from_status=getattr(getattr(school, 'subscription', None), 'status', 'no_plan'),
            to_status='pending',
            actor=submitted_by,
            notes=f"Paddle checkout initiated for {order.plan.name} ({order.billing_months} mo, {order.amount} {order.currency}).",
            metadata={
                'order_number': order.order_number,
                'provider': resolved_provider_name,
                'transaction_id': checkout_res.provider_reference,
                'amount': str(order.amount),
                'currency': order.currency,
            }
        )

    return order


def verify_order_payment(order, transaction_id='', tracker_token=''):
    """
    Performs authoritative server-side verification against Paddle Billing API
    (GET /transactions/{id}) and activates the subscription only upon verified payment
    and exact net amount/currency match. Never trusts frontend redirects alone.
    """
    mismatch_error = None
    with transaction.atomic():
        locked_order = SubscriptionOrder.objects.select_for_update().select_related('school', 'plan').get(pk=order.pk)
        provider = get_payment_provider(locked_order.provider)

        requested_txn_id = str(transaction_id or tracker_token or '').strip()
        stored_txn_id = str(locked_order.provider_reference or '').strip()

        if requested_txn_id and stored_txn_id and requested_txn_id != stored_txn_id:
            raise ValueError("Transaction reference does not match this order.")

        effective_txn_id = stored_txn_id or requested_txn_id
        if not effective_txn_id:
            raise ValueError("Order has no gateway transaction reference to verify.")

        if locked_order.status in ('paid', 'approved'):
            tx = PaymentTransaction.objects.filter(order=locked_order).order_by('-created_at').first()
            return {
                'verified': True,
                'status': 'paid',
                'order_number': locked_order.order_number,
                'order_id': locked_order.id,
                'transaction_id': effective_txn_id,
                'amount': str(locked_order.amount),
                'tax_amount': str(locked_order.tax_amount),
                'currency': locked_order.currency,
                'payment_method': tx.payment_method if tx else 'card',
                'card_brand': locked_order.card_brand,
                'card_last4': locked_order.card_last4,
                'gateway_response_reference': locked_order.gateway_response_reference,
                'completed_at': (tx.completed_at or locked_order.paid_at).isoformat() if (tx and tx.completed_at) or locked_order.paid_at else None,
                'failure_reason': '',
            }

        ver = provider.verify_payment(effective_txn_id)

        if ver.order_reference and ver.order_reference != locked_order.order_number:
            raise ValueError(
                f"Gateway order reference mismatch: expected {locked_order.order_number}, got {ver.order_reference}."
            )

        tx = PaymentTransaction.objects.select_for_update().filter(order=locked_order).order_by('-created_at').first()

        if ver.verified:
            expected_minor = int((Decimal(locked_order.amount) * Decimal('100')).to_integral_value())
            if ver.minor_unit_amount != expected_minor or ver.currency != locked_order.currency.upper():
                locked_order.status = 'failed'
                locked_order.failure_reason = (
                    f"Amount/currency mismatch during verification. Expected {locked_order.amount} {locked_order.currency}, "
                    f"gateway reported {ver.amount} {ver.currency}."
                )
                locked_order.save(update_fields=['status', 'failure_reason', 'updated_at'])
                if tx:
                    tx.status = 'failed'
                    tx.gateway_state = ver.gateway_state
                    tx.failure_reason = locked_order.failure_reason
                    tx.gateway_response = _sanitize_gateway_summary(ver.raw_summary or {})
                    tx.save(update_fields=['status', 'gateway_state', 'failure_reason', 'gateway_response', 'updated_at'])
                SubscriptionEvent.objects.create(
                    school=locked_order.school,
                    event_type='payment_mismatch_alert',
                    notes=f"CRITICAL: Verification amount mismatch on order {locked_order.order_number}.",
                    metadata={
                        'expected_amount': str(locked_order.amount),
                        'gateway_amount': str(ver.amount),
                        'expected_currency': locked_order.currency,
                        'gateway_currency': ver.currency,
                        'transaction_id': effective_txn_id,
                    }
                )
                mismatch_error = locked_order.failure_reason
            else:
                activation = _activate_paid_order(
                    locked_order,
                    card_brand=ver.card_brand,
                    card_last4=ver.card_last4,
                    payment_method=ver.payment_method,
                    gateway_ref=ver.gateway_reference,
                    gateway_state=ver.gateway_state,
                    gateway_summary=ver.raw_summary,
                    tax_amount=ver.tax_amount,
                    customer_id=ver.customer_id,
                    source='api_verify',
                )
                locked_order.refresh_from_db()
                if tx:
                    tx.refresh_from_db()
                return {
                    'verified': True,
                    'status': 'paid',
                    'order_number': locked_order.order_number,
                    'order_id': locked_order.id,
                    'transaction_id': effective_txn_id,
                    'amount': str(locked_order.amount),
                    'tax_amount': str(locked_order.tax_amount),
                    'currency': locked_order.currency,
                    'payment_method': tx.payment_method if tx else ver.payment_method,
                    'card_brand': locked_order.card_brand,
                    'card_last4': locked_order.card_last4,
                    'gateway_response_reference': locked_order.gateway_response_reference,
                    'completed_at': locked_order.paid_at.isoformat() if locked_order.paid_at else None,
                    'paid_until': activation.get('paid_until'),
                    'failure_reason': '',
                }

        if not mismatch_error:
            if ver.status in ('cancelled', 'expired', 'failed') and locked_order.status == 'pending':
                new_order_status = 'cancelled' if ver.status == 'cancelled' else 'failed'
                locked_order.status = new_order_status
                locked_order.failure_reason = ver.failure_reason or f"Payment {ver.status}."
                locked_order.save(update_fields=['status', 'failure_reason', 'updated_at'])
                if tx:
                    tx.status = ver.status
                    tx.gateway_state = ver.gateway_state
                    tx.failure_reason = locked_order.failure_reason
                    tx.gateway_response = _sanitize_gateway_summary(ver.raw_summary or {})
                    tx.completed_at = timezone.now()
                    tx.save(update_fields=['status', 'gateway_state', 'failure_reason', 'gateway_response', 'completed_at', 'updated_at'])
            elif tx and ver.gateway_state:
                tx.gateway_state = ver.gateway_state
                tx.gateway_response = _sanitize_gateway_summary(ver.raw_summary or {})
                tx.save(update_fields=['gateway_state', 'gateway_response', 'updated_at'])

            return {
                'verified': False,
                'status': ver.status if locked_order.status == 'pending' else locked_order.status,
                'order_number': locked_order.order_number,
                'order_id': locked_order.id,
                'transaction_id': effective_txn_id,
                'amount': str(locked_order.amount),
                'tax_amount': str(locked_order.tax_amount),
                'currency': locked_order.currency,
                'payment_method': ver.payment_method,
                'card_brand': locked_order.card_brand,
                'card_last4': locked_order.card_last4,
                'gateway_response_reference': locked_order.gateway_response_reference,
                'completed_at': None,
                'failure_reason': locked_order.failure_reason or ver.failure_reason,
            }

    if mismatch_error:
        raise ValueError(mismatch_error)


def cancel_pending_order(order, actor=None, reason=''):
    """
    Marks a pending order as cancelled after checking Paddle (if applicable)
    so a completed payment is never accidentally marked cancelled.
    """
    with transaction.atomic():
        locked_order = SubscriptionOrder.objects.select_for_update().select_related('school', 'plan').get(pk=order.pk)
        if locked_order.status in ('paid', 'approved'):
            return {
                'status': locked_order.status,
                'order_number': locked_order.order_number,
                'message': 'Order has already been paid and cannot be cancelled.',
            }

        if (
            locked_order.provider == 'paddle'
            and locked_order.provider_reference
            and getattr(settings, 'PADDLE_API_KEY', '')
        ):
            try:
                provider = get_payment_provider('paddle')
                ver = provider.verify_payment(locked_order.provider_reference)
                if ver.verified:
                    expected_minor = int((Decimal(locked_order.amount) * Decimal('100')).to_integral_value())
                    if ver.minor_unit_amount == expected_minor and ver.currency == locked_order.currency.upper():
                        _activate_paid_order(
                            locked_order,
                            card_brand=ver.card_brand,
                            card_last4=ver.card_last4,
                            payment_method=ver.payment_method,
                            gateway_ref=ver.gateway_reference,
                            gateway_state=ver.gateway_state,
                            gateway_summary=ver.raw_summary,
                            tax_amount=ver.tax_amount,
                            customer_id=ver.customer_id,
                            source='cancel_recheck',
                        )
                        return {
                            'status': 'paid',
                            'order_number': locked_order.order_number,
                            'message': 'Payment was already completed on Paddle and has been verified.',
                        }
            except Exception:
                pass

        now = timezone.now()
        cancel_msg = str(reason or 'Checkout cancelled by customer.').strip()
        if locked_order.status == 'pending':
            locked_order.status = 'cancelled'
            locked_order.failure_reason = cancel_msg
            locked_order.save(update_fields=['status', 'failure_reason', 'updated_at'])

            tx = PaymentTransaction.objects.select_for_update().filter(order=locked_order).order_by('-created_at').first()
            if tx and tx.status in ('initiated', 'pending', 'authorized'):
                tx.status = 'cancelled'
                tx.failure_reason = cancel_msg
                tx.completed_at = now
                tx.save(update_fields=['status', 'failure_reason', 'completed_at', 'updated_at'])

            SubscriptionEvent.objects.create(
                school=locked_order.school,
                event_type='order_cancelled',
                from_status='pending',
                to_status='cancelled',
                actor=actor,
                notes=f"Order #{locked_order.order_number} cancelled: {cancel_msg}",
                metadata={'order_number': locked_order.order_number, 'transaction_id': locked_order.provider_reference},
            )

        return {
            'status': locked_order.status,
            'order_number': locked_order.order_number,
            'message': 'Payment session cancelled.',
        }


def get_order_payment_status(order):
    """Returns serialized status and transaction details for an order."""
    tx = PaymentTransaction.objects.filter(order=order).order_by('-created_at').first()
    return {
        'order_id': order.id,
        'order_number': order.order_number,
        'status': order.status,
        'provider': order.provider,
        'transaction_id': order.provider_reference,
        'amount': str(order.amount),
        'tax_amount': str(order.tax_amount),
        'currency': order.currency,
        'plan_code': order.plan.code if order.plan else 'custom',
        'plan_name': order.plan.name if order.plan else 'Custom Package',
        'billing_months': order.billing_months,
        'student_count': order.student_count,
        'payment_method': tx.payment_method if tx else ('card' if order.provider in ('paddle', 'fake') else 'bank'),
        'card_brand': order.card_brand,
        'card_last4': order.card_last4,
        'gateway_response_reference': order.gateway_response_reference or (tx.gateway_response_reference if tx else ''),
        'gateway_state': tx.gateway_state if tx else '',
        'failure_reason': order.failure_reason,
        'created_at': order.created_at.isoformat(),
        'completed_at': (
            tx.completed_at.isoformat() if (tx and tx.completed_at)
            else (order.paid_at.isoformat() if order.paid_at else None)
        ),
        'receipt_available': order.status in ('paid', 'approved', 'refunded'),
    }


def _detect_webhook_provider(headers, explicit_provider=None):
    if explicit_provider:
        return explicit_provider
    lower_keys = {str(k).lower() for k in headers.keys()}
    if 'paddle-signature' in lower_keys or 'http_paddle_signature' in lower_keys:
        return 'paddle'
    return getattr(settings, 'PAYMENT_PROVIDER', 'paddle')


def process_payment_webhook(payload_bytes, headers, provider_name=None):
    """
    Signature-verified, idempotent processing of provider payment webhooks.
    Non-negotiable rules:
    - Rejects invalid signatures with 400.
    - Idempotent: duplicate delivery returns 200 without double-activation.
    - Validates amount, currency, and tracker reference against database order.
    - Activates school subscription only upon verified payment.
    - Handles refunds/chargebacks/cancellations safely.
    """
    resolved_provider_name = _detect_webhook_provider(headers, provider_name)
    provider = get_payment_provider(resolved_provider_name)
    provider_id = getattr(provider, 'provider_name', resolved_provider_name)

    # 1. Cryptographic signature check
    if not provider.verify_webhook(payload_bytes, headers):
        try:
            PaymentWebhookEvent.objects.create(
                provider=provider_id,
                event_id='',
                event_type='unknown',
                signature_valid=False,
                processing_status='rejected_signature',
                error_message='Invalid or missing webhook signature.',
            )
        except Exception:
            pass
        raise WebhookSignatureVerificationError("Invalid or forged webhook signature.")

    # 2. Parse event DTO
    event = provider.parse_event(payload_bytes, headers)
    sanitized_payload = _sanitize_gateway_summary(event.raw_data)

    from core.services.independent_teacher_payments import process_independent_teacher_webhook
    independent_result = process_independent_teacher_webhook(event)
    if independent_result is not None:
        return independent_result

    error_to_raise = None
    result_payload = None

    with transaction.atomic():
        # 3. Atomic Idempotency / Replay protection check
        if event.event_id:
            if PaymentWebhookEvent.objects.filter(provider=event.provider, event_id=event.event_id).exists():
                existing_wh = PaymentWebhookEvent.objects.filter(provider=event.provider, event_id=event.event_id).first()
                logger.info("Webhook event %s already processed (idempotent noop)", event.event_id)
                return {
                    'status': 'idempotent',
                    'order_number': existing_wh.order.order_number if existing_wh and existing_wh.order else event.order_reference,
                    'message': 'Event already processed',
                }

            existing_order = SubscriptionOrder.objects.filter(provider_event_id=event.event_id).first()
            if existing_order:
                logger.info("Webhook event %s already recorded on order %s (idempotent noop)", event.event_id, existing_order.order_number)
                return {
                    'status': 'idempotent',
                    'order_number': existing_order.order_number,
                    'message': 'Event already processed',
                }

            try:
                wh_log = PaymentWebhookEvent.objects.create(
                    provider=event.provider,
                    event_id=event.event_id,
                    event_type=event.event_type,
                    transaction_id=event.tracker_token,
                    signature_valid=True,
                    processing_status='received',
                    payload=sanitized_payload,
                )
            except IntegrityError:
                return {
                    'status': 'idempotent',
                    'order_number': event.order_reference,
                    'message': 'Event already processed',
                }
        else:
            wh_log = PaymentWebhookEvent.objects.create(
                provider=event.provider,
                event_id='',
                event_type=event.event_type,
                transaction_id=event.tracker_token,
                signature_valid=True,
                processing_status='received',
                payload=sanitized_payload,
            )

        # 4. Lookup order by order_number or transaction_id / provider_reference
        order = None
        if event.order_reference:
            order = SubscriptionOrder.objects.select_for_update().select_related('school', 'plan').filter(
                order_number=event.order_reference
            ).first()
        if not order and event.tracker_token:
            order = SubscriptionOrder.objects.select_for_update().select_related('school', 'plan').filter(
                provider_reference=event.tracker_token
            ).first()
        if not order and event.order_reference:
            order = SubscriptionOrder.objects.select_for_update().select_related('school', 'plan').filter(
                provider_reference=event.order_reference
            ).first()

        if not order:
            wh_log.processing_status = 'failed'
            wh_log.error_message = f"Subscription order not found for reference: {event.order_reference or event.tracker_token}"
            wh_log.processed_at = timezone.now()
            wh_log.save(update_fields=['processing_status', 'error_message', 'processed_at'])
            error_to_raise = wh_log.error_message
        else:
            wh_log.order = order
            wh_log.save(update_fields=['order'])

            if event.tracker_token and order.provider_reference and event.tracker_token != order.provider_reference:
                wh_log.processing_status = 'failed'
                wh_log.error_message = 'Transaction ID mismatch between webhook and order.'
                wh_log.processed_at = timezone.now()
                wh_log.save(update_fields=['processing_status', 'error_message', 'processed_at'])
                error_to_raise = wh_log.error_message
            else:
                school = order.school
                sub = SchoolSubscription.objects.select_for_update().filter(school=school).first()
                if not sub:
                    sub = SchoolSubscription.objects.create(school=school, plan=order.plan, status='no_plan')

                now = timezone.now()

                # 5. Handle Event Types
                if event.event_type in ('order.paid', 'transaction.completed'):
                    verified_card_brand = event.card_brand
                    verified_card_last4 = event.card_last4
                    verified_gateway_ref = event.gateway_reference
                    verified_state = event.gateway_state or 'completed'
                    verified_tax_amount = event.tax_amount
                    raw_data_obj = event.raw_data.get('data') if isinstance(event.raw_data, dict) else {}
                    verified_customer_id = str((raw_data_obj or {}).get('customer_id') or '')[:120]
                    verified_summary = sanitized_payload

                    # For Paddle, optionally cross-verify against GET /transactions/{id} when enabled
                    if (
                        event.provider == 'paddle'
                        and getattr(settings, 'PADDLE_VERIFY_WEBHOOK_WITH_API', False)
                        and getattr(settings, 'PADDLE_API_KEY', '')
                        and (event.tracker_token or order.provider_reference)
                    ):
                        ver = provider.verify_payment(event.tracker_token or order.provider_reference)
                        if not ver.verified:
                            wh_log.processing_status = 'failed'
                            wh_log.error_message = f"Paddle API cross-check returned non-completed state: {ver.gateway_state}"
                            wh_log.processed_at = now
                            wh_log.save(update_fields=['processing_status', 'error_message', 'processed_at'])
                            error_to_raise = wh_log.error_message
                        else:
                            if ver.amount != order.amount or ver.currency != order.currency.upper():
                                event.amount = ver.amount
                                event.currency = ver.currency
                            verified_card_brand = ver.card_brand or verified_card_brand
                            verified_card_last4 = ver.card_last4 or verified_card_last4
                            verified_gateway_ref = ver.gateway_reference or verified_gateway_ref
                            verified_state = ver.gateway_state or verified_state
                            if ver.tax_amount is not None:
                                verified_tax_amount = ver.tax_amount
                            if ver.customer_id:
                                verified_customer_id = ver.customer_id
                            if ver.raw_summary:
                                verified_summary = ver.raw_summary

                    if not error_to_raise:
                        if event.amount != order.amount or event.currency.upper() != order.currency.upper():
                            order.status = 'failed'
                            order.failure_reason = (
                                f"Amount/currency mismatch. Expected {order.amount} {order.currency}, "
                                f"received {event.amount} {event.currency}."
                            )
                            if event.event_id:
                                order.provider_event_id = event.event_id
                            order.save(update_fields=['status', 'failure_reason', 'provider_event_id', 'updated_at'])

                            tx = PaymentTransaction.objects.select_for_update().filter(order=order).order_by('-created_at').first()
                            if tx and tx.status not in ('paid',):
                                tx.status = 'failed'
                                tx.failure_reason = order.failure_reason
                                tx.completed_at = now
                                tx.save(update_fields=['status', 'failure_reason', 'completed_at', 'updated_at'])

                            SubscriptionEvent.objects.create(
                                school=school,
                                event_type='payment_mismatch_alert',
                                from_status=sub.status,
                                to_status=sub.status,
                                notes=f"CRITICAL: Webhook amount mismatch for order {order.order_number}!",
                                metadata={
                                    'order_amount': str(order.amount),
                                    'event_amount': str(event.amount),
                                    'order_currency': order.currency,
                                    'event_currency': event.currency,
                                    'event_id': event.event_id,
                                }
                            )
                            wh_log.processing_status = 'failed'
                            wh_log.error_message = order.failure_reason
                            wh_log.processed_at = now
                            wh_log.save(update_fields=['processing_status', 'error_message', 'processed_at'])
                            error_to_raise = f"Amount or currency mismatch: {order.amount} {order.currency} != {event.amount} {event.currency}"
                        else:
                            result_payload = _activate_paid_order(
                                order,
                                event_id=event.event_id,
                                card_brand=verified_card_brand,
                                card_last4=verified_card_last4,
                                payment_method=event.payment_method or 'card',
                                gateway_ref=verified_gateway_ref,
                                gateway_state=verified_state,
                                gateway_summary=verified_summary,
                                tax_amount=verified_tax_amount,
                                customer_id=verified_customer_id,
                                source='webhook',
                            )
                            wh_log.processing_status = 'processed'
                            wh_log.processed_at = now
                            wh_log.save(update_fields=['processing_status', 'processed_at'])

                elif event.event_type in ('order.failed', 'transaction.canceled'):
                    if order.status not in ('paid', 'approved', 'refunded'):
                        order.status = 'failed'
                        order.failure_reason = event.failure_reason or 'Transaction declined or failed at payment gateway.'
                        if event.event_id:
                            order.provider_event_id = event.event_id
                        order.save(update_fields=['status', 'failure_reason', 'provider_event_id', 'updated_at'])

                        tx = PaymentTransaction.objects.select_for_update().filter(order=order).order_by('-created_at').first()
                        if tx and tx.status not in ('paid', 'refunded'):
                            tx.status = 'failed'
                            tx.gateway_state = event.gateway_state or 'failed'
                            tx.failure_reason = order.failure_reason
                            tx.completed_at = now
                            tx.save(update_fields=['status', 'gateway_state', 'failure_reason', 'completed_at', 'updated_at'])

                        SubscriptionEvent.objects.create(
                            school=school,
                            event_type='order_rejected',
                            from_status=sub.status,
                            to_status=sub.status,
                            notes=f"Payment failed for order {order.order_number}: {order.failure_reason}",
                            metadata={'event_id': event.event_id, 'transaction_id': event.tracker_token},
                        )

                    wh_log.processing_status = 'processed'
                    wh_log.processed_at = now
                    wh_log.save(update_fields=['processing_status', 'processed_at'])
                    result_payload = {
                        'status': 'failed',
                        'order_number': order.order_number,
                        'message': 'Order marked failed',
                    }

                elif event.event_type == 'order.cancelled':
                    if order.status not in ('paid', 'approved', 'refunded'):
                        order.status = 'cancelled'
                        order.failure_reason = event.failure_reason or 'Transaction voided or canceled at gateway.'
                        if event.event_id:
                            order.provider_event_id = event.event_id
                        order.save(update_fields=['status', 'failure_reason', 'provider_event_id', 'updated_at'])

                        tx = PaymentTransaction.objects.select_for_update().filter(order=order).order_by('-created_at').first()
                        if tx and tx.status not in ('paid', 'refunded'):
                            tx.status = 'cancelled'
                            tx.gateway_state = event.gateway_state or 'canceled'
                            tx.failure_reason = order.failure_reason
                            tx.completed_at = now
                            tx.save(update_fields=['status', 'gateway_state', 'failure_reason', 'completed_at', 'updated_at'])

                        SubscriptionEvent.objects.create(
                            school=school,
                            event_type='order_cancelled',
                            from_status=sub.status,
                            to_status=sub.status,
                            notes=f"Payment canceled for order {order.order_number}.",
                            metadata={'event_id': event.event_id, 'transaction_id': event.tracker_token},
                        )

                    wh_log.processing_status = 'processed'
                    wh_log.processed_at = now
                    wh_log.save(update_fields=['processing_status', 'processed_at'])
                    result_payload = {
                        'status': 'cancelled',
                        'order_number': order.order_number,
                        'message': 'Order marked cancelled',
                    }

                elif event.event_type in ('order.refunded', 'adjustment.created'):
                    order.status = 'refunded'
                    order.refunded_at = now
                    if event.event_id:
                        order.provider_event_id = event.event_id
                    order.save(update_fields=['status', 'refunded_at', 'provider_event_id', 'updated_at'])

                    tx = PaymentTransaction.objects.select_for_update().filter(order=order).order_by('-created_at').first()
                    if tx:
                        tx.status = 'refunded'
                        tx.gateway_state = event.gateway_state or 'refunded'
                        tx.completed_at = tx.completed_at or now
                        tx.save(update_fields=['status', 'gateway_state', 'completed_at', 'updated_at'])

                    old_status = sub.status
                    sub.status = 'no_plan'
                    sub.paid_until = now
                    sub.save(update_fields=['status', 'paid_until', 'updated_at'])

                    SubscriptionEvent.objects.create(
                        school=school,
                        event_type='downgraded',
                        from_status=old_status,
                        to_status='no_plan',
                        notes=f"Order {order.order_number} was refunded. Subscription returned to no_plan mode.",
                        metadata={'event_id': event.event_id, 'transaction_id': event.tracker_token},
                    )

                    invalidate_school_entitlements_cache(school.id)
                    wh_log.processing_status = 'processed'
                    wh_log.processed_at = now
                    wh_log.save(update_fields=['processing_status', 'processed_at'])
                    result_payload = {
                        'status': 'refunded',
                        'order_number': order.order_number,
                        'message': 'Order refunded and subscription set to no_plan',
                    }

                else:
                    wh_log.processing_status = 'ignored'
                    wh_log.processed_at = now
                    wh_log.save(update_fields=['processing_status', 'processed_at'])
                    result_payload = {
                        'status': 'unhandled',
                        'event_type': event.event_type,
                        'order_number': order.order_number,
                    }

    if error_to_raise:
        raise ValueError(error_to_raise)
    return result_payload
