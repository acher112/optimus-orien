"""
Paddle Billing (v2) Payment Provider Adapter.
Implements the Merchant of Record (MoR) hosted/overlay checkout (POST /transactions),
server-side transaction verification (GET /transactions/{id}), cryptographic webhook
signature verification (Paddle-Signature HMAC-SHA256), and refunds (POST /adjustments).

Documentation reference: https://developer.paddle.com/
Zero external dependencies: uses Python standard library urllib, hmac, hashlib.
Card numbers, CVV, and expiry NEVER touch this server.
"""
import hmac
import hashlib
import json
import logging
import time
from decimal import Decimal, InvalidOperation
from typing import Dict, Any, Optional, Iterable
from urllib import request as url_request
from urllib.error import HTTPError, URLError

try:
    from django.conf import settings
except ImportError:
    settings = None

from .base import (
    PaymentProvider,
    CheckoutResult,
    WebhookEvent,
    RefundResult,
    PaymentVerificationResult,
    PaymentProviderError,
    WebhookSignatureVerificationError,
)

logger = logging.getLogger('core.payments.paddle')


class PaddleProvider(PaymentProvider):
    """
    Paddle Billing (v2) Merchant of Record adapter for OPTIMUS ORIEN.
    Supports global cards (Visa, Mastercard, Amex), Apple Pay, Google Pay, PayPal,
    and automated global sales tax / VAT compliance.
    """
    provider_name = 'paddle'

    SANDBOX_API_URL = 'https://sandbox-api.paddle.com'
    LIVE_API_URL = 'https://api.paddle.com'

    # Documented Paddle Billing v2 ISO 4217 transaction currencies (PKR is not supported by Paddle)
    SUPPORTED_CURRENCIES = frozenset({
        'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'JPY', 'CHF', 'SGD', 'INR',
        'AED', 'SAR', 'SEK', 'NOK', 'DKK', 'NZD', 'HKD', 'ZAR', 'BRL',
        'MXN', 'PLN', 'TRY', 'CZK', 'HUF', 'ILS', 'KRW', 'THB', 'TWD',
    })
    ZERO_DECIMAL_CURRENCIES = frozenset({'JPY', 'KRW'})

    def __init__(
        self,
        api_key: Optional[str] = None,
        webhook_secret: Optional[str] = None,
        sandbox: Optional[bool] = None,
        allowed_currencies: Optional[Iterable[str]] = None,
        timeout: int = 15,
    ):
        self.api_key = (
            api_key if api_key is not None else getattr(settings, 'PADDLE_API_KEY', '')
        ).strip()
        self.webhook_secret = (
            webhook_secret if webhook_secret is not None else getattr(settings, 'PADDLE_WEBHOOK_SECRET', '')
        ).strip()
        if sandbox is not None:
            self.sandbox = bool(sandbox)
        else:
            self.sandbox = bool(getattr(settings, 'PADDLE_SANDBOX', True))

        if allowed_currencies is not None:
            raw_currencies = allowed_currencies
        else:
            raw_currencies = getattr(settings, 'PADDLE_ALLOWED_CURRENCIES', ['USD', 'EUR', 'GBP', 'AUD', 'CAD'])

        if isinstance(raw_currencies, str):
            raw_currencies = [c.strip() for c in raw_currencies.split(',') if c.strip()]
        self.allowed_currencies = frozenset(
            c.upper() for c in raw_currencies if c and c.upper() in self.SUPPORTED_CURRENCIES
        ) or frozenset({'USD'})

        self.timeout = timeout
        self.environment = 'sandbox' if self.sandbox else 'production'
        self.base_url = self.SANDBOX_API_URL if self.sandbox else self.LIVE_API_URL

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _require_api_key(self) -> None:
        if not self.api_key:
            raise PaymentProviderError(
                "Paddle API key is not configured. Please set PADDLE_API_KEY in environment variables."
            )

    def _api_request(self, method: str, path: str, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        self._require_api_key()
        url = f"{self.base_url}{path}"
        body_bytes = json.dumps(payload).encode('utf-8') if payload is not None else None

        req = url_request.Request(
            url,
            data=body_bytes,
            headers={
                'Authorization': f"Bearer {self.api_key}",
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'OptimusOrien-Paddle/2.0',
            },
            method=method.upper(),
        )
        try:
            with url_request.urlopen(req, timeout=self.timeout) as resp:
                raw = resp.read().decode('utf-8')
                return json.loads(raw) if raw else {}
        except HTTPError as err:
            detail = f"HTTP {err.code}"
            try:
                err_json = json.loads(err.read().decode('utf-8', errors='ignore'))
                err_obj = err_json.get('error') or {}
                detail = err_obj.get('detail') or err_obj.get('code') or err_json.get('message') or detail
            except Exception:
                pass
            logger.error("Paddle API HTTP error on %s %s: status=%s detail=%s", method, path, err.code, detail)
            raise PaymentProviderError(f"Paddle gateway error ({err.code}): {detail}")
        except URLError as err:
            logger.error("Paddle API connection error on %s %s: %s", method, path, str(err.reason))
            raise PaymentProviderError("Unable to reach Paddle Billing gateway. Please try again.")
        except Exception as err:
            logger.error("Unexpected Paddle API error on %s %s: %s", method, path, str(err))
            raise PaymentProviderError("Unexpected error communicating with Paddle Billing.")

    @classmethod
    def to_minor_units(cls, amount: Any, currency: str = 'USD') -> int:
        curr = str(currency or 'USD').upper().strip()
        try:
            dec = Decimal(str(amount))
        except (InvalidOperation, ValueError, TypeError) as exc:
            raise PaymentProviderError(f"Invalid payment amount: {amount}") from exc
        if dec <= Decimal('0.00'):
            raise PaymentProviderError("Payment amount must be greater than zero.")
        if curr in cls.ZERO_DECIMAL_CURRENCIES:
            return int(dec.quantize(Decimal('1')))
        return int((dec.quantize(Decimal('0.01')) * Decimal('100')).to_integral_value())

    @classmethod
    def from_minor_units(cls, minor_val: Any, currency: str = 'USD') -> Decimal:
        curr = str(currency or 'USD').upper().strip()
        try:
            val_str = str(minor_val)
            if '.' in val_str:
                return Decimal(val_str).quantize(Decimal('0.01'))
            if curr in cls.ZERO_DECIMAL_CURRENCIES:
                return Decimal(val_str).quantize(Decimal('0.01'))
            return (Decimal(val_str) / Decimal('100')).quantize(Decimal('0.01'))
        except (InvalidOperation, ValueError, TypeError):
            return Decimal('0.00')

    @staticmethod
    def _extract_payment_details(txn_data: Dict[str, Any]) -> Dict[str, str]:
        """Extracts strictly masked card/method details and payment attempt reference."""
        payments = txn_data.get('payments') or []
        chosen = None
        if isinstance(payments, list) and payments:
            for p in reversed(payments):
                if isinstance(p, dict):
                    chosen = p
                    if p.get('status') in ('captured', 'paid', 'completed'):
                        break

        if not isinstance(chosen, dict):
            return {
                'payment_method': 'card',
                'card_brand': '',
                'card_last4': '',
                'gateway_reference': str(txn_data.get('invoice_id') or txn_data.get('id') or ''),
                'failure_reason': '',
            }

        method_details = chosen.get('method_details') or {}
        method_type = str(method_details.get('type') or 'card').strip().lower()
        card_obj = method_details.get('card') or {}
        brand_raw = str(card_obj.get('type') or '').strip()
        brand = brand_raw.capitalize() if brand_raw else ''
        if brand.lower() == 'mastercard':
            brand = 'Mastercard'
        elif brand.lower() == 'visa':
            brand = 'Visa'
        last4 = str(card_obj.get('last4') or '').strip()[-4:]

        payment_id = str(
            chosen.get('payment_attempt_id')
            or chosen.get('id')
            or txn_data.get('invoice_id')
            or txn_data.get('id')
            or ''
        ).strip()
        error_code = str(chosen.get('error_code') or '').strip()

        return {
            'payment_method': method_type or 'card',
            'card_brand': brand[:30],
            'card_last4': last4[:4],
            'gateway_reference': payment_id[:180],
            'failure_reason': error_code.replace('_', ' ').title() if error_code else '',
        }

    # ------------------------------------------------------------------
    # PaymentProvider Interface Implementation
    # ------------------------------------------------------------------

    def create_checkout(self, order, return_url: str, cancel_url: str) -> CheckoutResult:
        """
        Creates a Paddle Billing v2 Transaction (POST /transactions) using inline
        non-catalog SaaS pricing (or configured catalog product ID) so exact discounted
        order totals match server calculations.
        """
        self._require_api_key()

        currency = str(getattr(order, 'currency', 'USD') or 'USD').upper().strip()
        if currency not in self.SUPPORTED_CURRENCIES:
            raise PaymentProviderError(
                f"Currency '{currency}' is not supported by Paddle Billing. "
                f"Please select USD or another Paddle-supported currency."
            )
        if currency not in self.allowed_currencies:
            raise PaymentProviderError(
                f"Currency '{currency}' is not enabled for this merchant configuration. "
                f"Enabled currencies: {', '.join(sorted(self.allowed_currencies))}."
            )

        minor_amount = self.to_minor_units(order.amount, currency)
        plan_code = getattr(order.plan, 'code', 'standard')
        plan_name = getattr(order.plan, 'name', 'Subscription Plan')

        # Allow optional pre-configured Paddle catalog product IDs, else use documented inline SaaS product
        catalog_product_id = ''
        if plan_code == 'standard':
            catalog_product_id = str(getattr(settings, 'PADDLE_PRODUCT_ID_STANDARD', '') or '').strip()
        elif plan_code == 'premium':
            catalog_product_id = str(getattr(settings, 'PADDLE_PRODUCT_ID_PREMIUM', '') or '').strip()

        price_obj: Dict[str, Any] = {
            'description': f"{plan_name} ({order.billing_months} Months · {order.student_count} Active Students)",
            'name': f"{plan_name} - {order.billing_months} Mo",
            'tax_mode': 'account_setting',
            'unit_price': {
                'amount': str(minor_amount),
                'currency_code': currency,
            },
        }
        if catalog_product_id:
            price_obj['product_id'] = catalog_product_id
        else:
            price_obj['product'] = {
                'name': f"Optimus Orien {plan_name}",
                'tax_category': 'saas',
                'description': f"Educational SaaS subscription for {order.student_count} students ({order.billing_months} months)",
            }

        payload: Dict[str, Any] = {
            'collection_mode': 'automatic',
            'currency_code': currency,
            'items': [
                {
                    'quantity': 1,
                    'price': price_obj,
                }
            ],
            'custom_data': {
                'order_number': order.order_number,
                'school_id': str(order.school_id),
                'billing_months': str(order.billing_months),
                'student_count': str(order.student_count),
                'plan_code': plan_code,
            },
        }
        has_client_token = bool(str(getattr(settings, 'PADDLE_CLIENT_TOKEN', '') or '').strip())
        is_local_return = any(
            host in (return_url or '').lower()
            for host in ('://localhost', '://127.0.0.1')
        )
        if return_url and not (self.sandbox and has_client_token and is_local_return):
            payload['checkout'] = {'url': return_url}

        try:
            resp = self._api_request('POST', '/transactions', payload)
        except PaymentProviderError as exc:
            err_lower = str(exc).lower()
            if (
                'checkout' in payload
                and has_client_token
                and ('approved by paddle' in err_lower or 'domain' in err_lower)
            ):
                payload.pop('checkout', None)
                resp = self._api_request('POST', '/transactions', payload)
            else:
                raise
        txn_data = resp.get('data') or {}
        txn_id = str(txn_data.get('id') or '').strip()
        if not txn_id:
            raise PaymentProviderError("Paddle did not return a transaction ID.")

        checkout_url = str((txn_data.get('checkout') or {}).get('url') or '').strip()

        return CheckoutResult(
            checkout_url=checkout_url,
            provider_reference=txn_id,
            metadata={
                'environment': self.environment,
                'transaction_id': txn_id,
                'status': txn_data.get('status', 'ready'),
                'currency': currency,
                'minor_unit_amount': minor_amount,
                'customer_id': str(txn_data.get('customer_id') or ''),
            },
        )

    def get_monthly_recurring_price(self, price_id: str) -> Dict[str, Any]:
        """Return a Paddle price only when it is active, USD, and billed monthly."""
        price_id = str(price_id or '').strip()
        if not price_id:
            raise PaymentProviderError("Paddle recurring price ID is not configured.")

        data = (self._api_request('GET', f'/prices/{price_id}').get('data') or {})
        unit_price = data.get('unit_price') or {}
        currency = str(unit_price.get('currency_code') or '').upper()
        billing_cycle = data.get('billing_cycle') or {}
        if data.get('status') not in ('active', None):
            raise PaymentProviderError("The configured Paddle teacher plan price is not active.")
        if currency != 'USD':
            raise PaymentProviderError("Independent teacher Paddle subscriptions currently require a USD price.")
        if billing_cycle.get('interval') != 'month' or int(billing_cycle.get('frequency') or 0) != 1:
            raise PaymentProviderError("The configured Paddle teacher plan price must renew monthly.")

        amount = self.from_minor_units(unit_price.get('amount') or '0', currency)
        if amount <= Decimal('0.00'):
            raise PaymentProviderError("The configured Paddle recurring price has no valid amount.")
        return {'price_id': price_id, 'amount': amount, 'currency': currency}

    def create_independent_teacher_checkout(
        self,
        *,
        price_id: str,
        checkout_reference: str,
        teacher_id: int,
        plan_code: str,
    ) -> CheckoutResult:
        """Create a recurring Paddle checkout linked to an independent teacher purchase."""
        self._require_api_key()
        payload = {
            'collection_mode': 'automatic',
            'items': [{'price_id': price_id, 'quantity': 1}],
            'custom_data': {
                'purchase_type': 'independent_teacher_plan',
                'checkout_reference': checkout_reference,
                'teacher_id': str(teacher_id),
                'plan_code': plan_code,
            },
        }
        txn_data = (self._api_request('POST', '/transactions', payload).get('data') or {})
        txn_id = str(txn_data.get('id') or '').strip()
        if not txn_id:
            raise PaymentProviderError("Paddle did not return a teacher subscription transaction ID.")
        return CheckoutResult(
            checkout_url=str((txn_data.get('checkout') or {}).get('url') or '').strip(),
            provider_reference=txn_id,
            metadata={
                'environment': self.environment,
                'transaction_id': txn_id,
                'status': txn_data.get('status', 'ready'),
            },
        )

    def cancel_independent_teacher_subscription(self, subscription_id: str) -> None:
        subscription_id = str(subscription_id or '').strip()
        if not subscription_id:
            raise PaymentProviderError("Paddle subscription ID is missing.")
        self._api_request(
            'POST',
            f'/subscriptions/{subscription_id}/cancel',
            {'effective_from': 'next_billing_period'},
        )

    def verify_payment(self, tracker_token: str) -> PaymentVerificationResult:
        """
        Authoritative server-side verification via Paddle Billing API:
        GET /transactions/{transaction_id}
        Validates status and pre-tax net amount (accounting for Paddle MoR VAT/sales tax).
        """
        txn_id = str(tracker_token or '').strip()
        if not txn_id:
            raise PaymentProviderError("Paddle transaction ID is required for verification.")

        resp = self._api_request('GET', f"/transactions/{txn_id}")
        txn_data = resp.get('data') or {}

        status_raw = str(txn_data.get('status') or '').strip().lower()
        resolved_txn_id = str(txn_data.get('id') or txn_id).strip()
        custom_data = txn_data.get('custom_data') or {}
        order_ref = str(custom_data.get('order_number') or '').strip()

        details = txn_data.get('details') or {}
        totals = details.get('totals') or {}
        currency = str(totals.get('currency_code') or txn_data.get('currency_code') or 'USD').upper().strip()

        total_raw = totals.get('total') or totals.get('grand_total') or '0'
        tax_raw = totals.get('tax') or '0'
        total_minor = int(Decimal(str(total_raw))) if '.' not in str(total_raw) else self.to_minor_units(total_raw, currency)
        tax_minor = int(Decimal(str(tax_raw))) if '.' not in str(tax_raw) else self.to_minor_units(tax_raw, currency)

        # Paddle MoR may add sales tax/VAT on top of net order amount; compare net pre-tax total
        net_minor = max(0, total_minor - tax_minor)
        net_amount = self.from_minor_units(net_minor, currency)
        tax_amount = self.from_minor_units(tax_minor, currency)

        pm = self._extract_payment_details(txn_data)

        if status_raw in ('completed', 'paid'):
            mapped_status = 'paid'
            verified = True
            failure_reason = ''
        elif status_raw == 'canceled':
            mapped_status = 'cancelled'
            verified = False
            failure_reason = 'Checkout was cancelled on Paddle.'
        elif status_raw == 'past_due':
            mapped_status = 'failed'
            verified = False
            failure_reason = pm['failure_reason'] or 'Payment failed or past due at Paddle.'
        else:
            mapped_status = 'pending'
            verified = False
            failure_reason = pm['failure_reason']

        summary = {
            'transaction_id': resolved_txn_id,
            'environment': self.environment,
            'status': status_raw,
            'currency_code': currency,
            'net_minor_amount': net_minor,
            'total_minor_amount': total_minor,
            'tax_minor_amount': tax_minor,
            'invoice_id': str(txn_data.get('invoice_id') or ''),
            'customer_id': str(txn_data.get('customer_id') or ''),
            'order_number': order_ref,
            'subscription_id': str(txn_data.get('subscription_id') or ''),
            'current_billing_period': txn_data.get('current_billing_period') or {},
        }

        return PaymentVerificationResult(
            verified=verified,
            status=mapped_status,
            tracker_token=resolved_txn_id,
            gateway_state=status_raw,
            amount=net_amount,
            minor_unit_amount=net_minor,
            currency=currency,
            tax_amount=tax_amount,
            order_reference=order_ref,
            gateway_reference=pm['gateway_reference'] or resolved_txn_id,
            customer_id=str(txn_data.get('customer_id') or ''),
            payment_method=pm['payment_method'],
            card_brand=pm['card_brand'],
            card_last4=pm['card_last4'],
            failure_reason=failure_reason,
            raw_summary=summary,
        )

    def verify_webhook(self, payload_bytes: bytes, headers: Dict[str, str]) -> bool:
        """
        Paddle Billing webhook signature verification using 'Paddle-Signature' header.
        Format: ts=1671542109;h1=a9829f0412b5fb...
        Signature is HMAC-SHA256 of f"{ts}:{raw_payload}".
        """
        sig_header = ''
        for key in ('Paddle-Signature', 'paddle-signature', 'HTTP_PADDLE_SIGNATURE'):
            val = headers.get(key)
            if val:
                sig_header = str(val).strip()
                break
        if not sig_header:
            for k, v in headers.items():
                if str(k).lower() in ('paddle-signature', 'http_paddle_signature') and v:
                    sig_header = str(v).strip()
                    break

        if not sig_header or not self.webhook_secret:
            return False

        if 'ts=' not in sig_header or 'h1=' not in sig_header:
            return False

        parts = dict(part.split('=', 1) for part in sig_header.split(';') if '=' in part)
        ts_str = parts.get('ts', '').strip()
        received_hash = parts.get('h1', '').strip().lower()
        if not ts_str or not received_hash:
            return False

        # Replay protection check (reject webhooks older than 10 minutes)
        try:
            ts_int = int(ts_str)
            if abs(time.time() - ts_int) > 600:
                logger.warning("Paddle webhook rejected due to timestamp drift: %s", ts_str)
                return False
        except ValueError:
            return False

        signed_payload = ts_str.encode('utf-8') + b':' + payload_bytes
        expected_hash = hmac.new(
            self.webhook_secret.encode('utf-8'),
            signed_payload,
            hashlib.sha256,
        ).hexdigest().lower()
        return hmac.compare_digest(received_hash, expected_hash)

    def parse_event(self, payload_bytes: bytes, headers: Dict[str, str]) -> WebhookEvent:
        """
        Parses Paddle Billing v2 event and maps to normalized WebhookEvent.
        """
        if not self.verify_webhook(payload_bytes, headers):
            raise WebhookSignatureVerificationError("Invalid or forged Paddle webhook signature.")

        try:
            raw = json.loads(payload_bytes.decode('utf-8'))
        except (ValueError, UnicodeDecodeError) as exc:
            raise ValueError(f"Invalid JSON payload: {exc}") from exc

        event_id = str(raw.get('event_id') or raw.get('id') or '').strip()
        event_type_raw = str(raw.get('event_type') or raw.get('type') or '').strip()
        data = raw.get('data') or {}
        if not isinstance(data, dict):
            raise ValueError("Malformed Paddle webhook data object.")

        custom_data = data.get('custom_data') or {}
        txn_id = str(data.get('transaction_id') or data.get('id') or '').strip()
        order_ref = str(
            custom_data.get('order_number')
            or data.get('order_number')
            or txn_id
        ).strip()

        details = data.get('details') or {}
        totals = details.get('totals') or data.get('totals') or {}
        currency = str(data.get('currency_code') or totals.get('currency_code') or 'USD').upper().strip()

        tax_val = totals.get('tax') or '0'
        tax_amount = self.from_minor_units(tax_val, currency)

        if 'amount' in data and data.get('amount') is not None:
            net_amount = self.from_minor_units(data.get('amount'), currency)
        elif 'total' in totals and totals.get('total') is not None:
            gross_amount = self.from_minor_units(totals.get('total'), currency)
            net_amount = max(Decimal('0.00'), gross_amount - tax_amount)
        elif 'payments' in data and data['payments']:
            gross_amount = self.from_minor_units(data['payments'][0].get('amount', '0'), currency)
            net_amount = max(Decimal('0.00'), gross_amount - tax_amount)
        else:
            net_amount = Decimal('0.00')

        pm = self._extract_payment_details(data)
        status_raw = str(data.get('status') or '').strip().lower()

        if event_type_raw in ('transaction.completed', 'transaction.paid', 'order.paid'):
            event_type = 'order.paid'
        elif event_type_raw in ('transaction.payment_failed', 'transaction.past_due', 'order.failed'):
            event_type = 'order.failed'
        elif event_type_raw in ('transaction.canceled',):
            event_type = 'order.cancelled'
        elif event_type_raw in ('adjustment.created', 'adjustment.updated', 'order.refunded'):
            action = str(data.get('action') or '').strip().lower()
            if event_type_raw == 'adjustment.created' or action in ('refund', 'chargeback', 'credit', ''):
                event_type = 'order.refunded'
            else:
                event_type = event_type_raw
        else:
            event_type = event_type_raw

        return WebhookEvent(
            event_type=event_type,
            event_id=event_id,
            order_reference=order_ref,
            amount=net_amount,
            currency=currency,
            raw_data=raw,
            provider=self.provider_name,
            tracker_token=txn_id,
            gateway_state=status_raw or event_type_raw,
            gateway_reference=pm['gateway_reference'] or txn_id,
            tax_amount=tax_amount,
            card_brand=pm['card_brand'],
            card_last4=pm['card_last4'],
            payment_method=pm['payment_method'],
            failure_reason=pm['failure_reason'],
        )

    def refund(self, order, reason: str = '') -> RefundResult:
        """
        Creates a full refund adjustment on Paddle Billing (POST /adjustments).
        """
        txn_id = str(getattr(order, 'provider_reference', '') or '').strip()
        if not txn_id:
            return RefundResult(
                success=False,
                provider_refund_id='',
                message='Order has no Paddle transaction reference.',
            )

        payload = {
            'action': 'refund',
            'transaction_id': txn_id,
            'reason': reason or 'Customer requested refund',
            'type': 'full',
        }
        try:
            resp = self._api_request('POST', '/adjustments', payload)
            adj_data = resp.get('data') or {}
            adj_id = str(adj_data.get('id') or 'adj_created').strip()
            return RefundResult(
                success=True,
                provider_refund_id=adj_id,
                message=f"Paddle refund adjustment {adj_id} created.",
                raw_data=resp,
            )
        except PaymentProviderError as err:
            logger.error("Paddle refund failed for order %s: %s", order.order_number, str(err))
            return RefundResult(success=False, provider_refund_id='', message=str(err))
