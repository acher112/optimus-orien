"""
Payment Provider Factory.
Instantiates the configured payment provider (PaddleProvider or FakeProvider).
"""
try:
    from django.conf import settings
except ImportError:
    settings = None
from typing import Optional

from .base import PaymentProvider
from .fake import FakeProvider
from .paddle import PaddleProvider


def get_payment_provider(provider_name: Optional[str] = None) -> PaymentProvider:
    """
    Returns the appropriate PaymentProvider instance based on name or settings.PAYMENT_PROVIDER.
    Defaults to 'paddle' (Paddle Billing v2 Merchant of Record).
    """
    name = (provider_name or getattr(settings, 'PAYMENT_PROVIDER', 'paddle') or 'paddle').strip().lower()

    if name == 'fake':
        return FakeProvider()

    return PaddleProvider()
