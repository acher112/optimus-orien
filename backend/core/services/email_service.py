"""
Transactional Email Service supporting free-tier providers:
1. Resend HTTP API (RESEND_API_KEY — 3,000 free emails/month, works on all cloud hosts)
2. Standard SMTP (EMAIL_HOST / EMAIL_HOST_USER / EMAIL_HOST_PASSWORD — Brevo, Gmail, Mailtrap)
3. Console fallback for local development and automated tests
"""
import json
import logging
import urllib.request
import urllib.error
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger('core')


def send_transactional_email(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str = '',
) -> dict:
    to_email = (to_email or '').strip()
    if not to_email:
        return {'ok': False, 'provider': 'none', 'error': 'Recipient email is required.'}

    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'Optimus Orien <noreply@optimusorien.com>')
    provider = getattr(settings, 'EMAIL_PROVIDER', 'auto').lower()
    resend_key = getattr(settings, 'RESEND_API_KEY', '').strip()
    email_host = getattr(settings, 'EMAIL_HOST', '').strip()

    # 1. Resend HTTP API (recommended free tier: 3,000 emails/mo)
    if (provider == 'resend' or (provider == 'auto' and resend_key)) and resend_key:
        payload = {
            'from': from_email,
            'to': [to_email],
            'subject': subject,
            'text': text_body,
        }
        if html_body:
            payload['html'] = html_body
        req = urllib.request.Request(
            'https://api.resend.com/emails',
            data=json.dumps(payload).encode('utf-8'),
            headers={
                'Authorization': f'Bearer {resend_key}',
                'Content-Type': 'application/json',
                'User-Agent': 'OptimusOrien/1.0',
            },
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                body = json.loads(resp.read().decode('utf-8') or '{}')
                return {'ok': True, 'provider': 'resend', 'id': body.get('id', '')}
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode('utf-8', errors='replace')
            logger.error('Resend email delivery failed to %s: HTTP %s %s', to_email, exc.code, err_body)
            return {'ok': False, 'provider': 'resend', 'error': f'HTTP {exc.code}: {err_body}'}
        except Exception as exc:
            logger.error('Resend email delivery failed to %s: %s', to_email, exc)
            return {'ok': False, 'provider': 'resend', 'error': str(exc)}

    # 2. SMTP (Brevo 300/day free, Gmail App Password, Mailtrap, etc.)
    if (provider == 'smtp' or (provider == 'auto' and email_host)) and email_host:
        try:
            send_mail(
                subject=subject,
                message=text_body,
                from_email=from_email,
                recipient_list=[to_email],
                html_message=html_body or None,
                fail_silently=False,
            )
            return {'ok': True, 'provider': 'smtp'}
        except Exception as exc:
            logger.error('SMTP email delivery failed to %s: %s', to_email, exc)
            return {'ok': False, 'provider': 'smtp', 'error': str(exc)}

    # 3. Console / dev fallback
    logger.info('[EMAIL-CONSOLE] To: %s | Subject: %s\n%s', to_email, subject, text_body)
    return {'ok': True, 'provider': 'console'}


def send_teacher_verification_email(user, code: str, verify_url: str) -> dict:
    name = (user.get_full_name() or user.username or 'Educator').strip()
    subject = 'Verify your Optimus Orien Teacher account'
    text_body = (
        f"Hello {name},\n\n"
        f"Welcome to Optimus Orien Teacher Studio! Please verify your email address to activate your account.\n\n"
        f"Your 6-digit verification code: {code}\n\n"
        f"Or click this link to verify automatically:\n{verify_url}\n\n"
        f"This code expires in 24 hours.\n"
    )
    html_body = f"""
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #f8fafc; border-radius: 14px; border: 1px solid #e2e8f0;">
      <div style="font-size: 18px; font-weight: 800; color: #0f172a; margin-bottom: 8px;">OPTIMUS <span style="color: #06b6d4;">ORIEN</span></div>
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">Verify your email address</h2>
      <p style="margin: 0 0 16px; font-size: 14px; color: #334155; line-height: 1.6;">
        Hello <strong>{name}</strong>, welcome to Optimus Orien Teacher Studio! Enter the 6-digit code below or click the button to verify your email and activate your account.
      </p>
      <div style="background: #ffffff; border: 1px dashed #06b6d4; border-radius: 10px; padding: 14px; text-align: center; margin-bottom: 18px;">
        <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em;">Verification Code</div>
        <div style="font-size: 28px; font-weight: 900; letter-spacing: 6px; color: #0e7490; margin-top: 4px;">{code}</div>
      </div>
      <div style="text-align: center; margin-bottom: 18px;">
        <a href="{verify_url}" style="display: inline-block; background: #06b6d4; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 14px; padding: 11px 22px; border-radius: 9px;">
          Verify Email Address
        </a>
      </div>
      <p style="margin: 0; font-size: 12px; color: #64748b;">This verification code expires in 24 hours. If you did not register, you can safely ignore this email.</p>
    </div>
    """
    return send_transactional_email(user.email, subject, text_body, html_body)
