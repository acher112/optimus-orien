# Optimus Orien — Keys & Environment Configuration

**Document Version:** 1.0  
**Milestone:** Subscription Plans, 3-Day Trial, Entitlements Engine, and Feature Locking  
**Secrets Policy:** Offline Bank Payment Model — **No New External Secrets Required**

---

## 1. Secrets Overview & Third-Party Gateways
For this milestone, payment gateways (Stripe, PayPal, JazzCash, EasyPaisa API keys) are **explicitly not integrated**.
- School subscriptions are activated via offline bank deposits verified manually by platform administrators.
- Platform bank credentials (bank name, account title, account number, IBAN) are entered and updated exclusively as database records via `PlatformBillingSettings` by authorized platform administrators.
- **No API keys, webhooks, or third-party payment secrets are introduced or required.**

---

## 2. Standard Platform Environment Variables

| Variable Name | Required? | Default / Example | Purpose / Description |
| :--- | :--- | :--- | :--- |
| `DJANGO_SECRET_KEY` | Yes | `(Random 50+ char string)` | Cryptographic signing key for Django sessions and CSRF tokens. Minimum 32 chars required when `DEBUG=false`. |
| `DJANGO_DEBUG` | Optional | `false` | Enables debug mode in local development. Must be `false` in production. |
| `ALL_FEATURES_FREE` | Optional | `true` | Unlocks all available school and independent-teacher features and disables new teacher-plan checkouts. Existing subscriptions remain active until canceled. |
| `DJANGO_ALLOWED_HOSTS` | Optional | `localhost,127.0.0.1` | Comma-separated list of valid Host header hostnames. |
| `CORS_ALLOWED_ORIGINS` | Optional | `http://localhost:5173,...` | Allowed Cross-Origin Resource Sharing (CORS) origins for browser API access. |
| `CSRF_TRUSTED_ORIGINS` | Optional | `https://optimus-orien.vercel.app,...` | Trusted origins for CSRF validation on mutating requests. |

---

## 3. Database Configuration (PostgreSQL / SQLite)

| Variable Name | Required? | Default / Example | Purpose / Description |
| :--- | :--- | :--- | :--- |
| `POSTGRES_DB` | Optional | `postgres` / `optimus_dev` | PostgreSQL database name. If omitted, falls back to local SQLite `db.sqlite3`. |
| `POSTGRES_USER` | Optional | `postgres` | PostgreSQL connection username. |
| `POSTGRES_PASSWORD` | Optional | `admin` | PostgreSQL connection password. |
| `POSTGRES_HOST` | Optional | `localhost` | PostgreSQL host. |
| `POSTGRES_PORT` | Optional | `5432` | PostgreSQL port. |
| `DATABASE_URL` | Optional | `postgres://user:pass@host:5432/db` | Alternative 12-factor standard database URL. |

---

## 4. Subscriptions & Billing Runtime Settings
All commercial parameters are configured dynamically in the database via `PlatformBillingSettings` and `Plan` models (editable in the Platform Admin Console), eliminating the need for environment variable deployments to alter pricing:
- `default_trial_days`: Configurable in `PlatformBillingSettings` (default: 3 days).
- `pending_grace_days`: Configurable in `PlatformBillingSettings` (default: 3 days).
- `past_due_grace_days`: Configurable in `PlatformBillingSettings` (default: 7 days).
- `yearly_discount_percentage`: Configurable in `PlatformBillingSettings` (default: 0.00%).
- `Standard Plan`: USD \$3.60 / student / month; PKR 1,000 / student / month (data model in `Plan`).
- `Premium Plan`: USD \$7.20 / student / month; PKR 2,000 / student / month (data model in `Plan`).

---

## 5. Paddle Billing v2 Payment Gateway & Webhook Settings (Sandbox First)

The platform uses **Paddle Billing (v2)** as the primary payment gateway and Merchant of Record (`PaddleProvider`), with `FakeProvider` available for offline automated unit testing.
Card and wallet credentials (card numbers, CVV, expiry, PayPal/Apple Pay tokens) **never touch frontend application state, backend code, database, or logs** — all payment entry happens inside Paddle's hosted checkout or Paddle.js v2 PCI-DSS Level 1 overlay.

| Variable Name | Required? | Default / Example | Purpose / Description |
| :--- | :--- | :--- | :--- |
| `PAYMENT_PROVIDER` | Yes | `paddle` | Active payment gateway adapter (`paddle` or `fake`). |
| `PADDLE_API_KEY` | Yes (for Paddle) | `pdl_sdbx_apikey_...` | Secret Bearer API key from Paddle Dashboard (`Developer Tools > Authentication`). Never expose to frontend JS. |
| `PADDLE_WEBHOOK_SECRET` | Yes (for webhooks) | `pdl_ntfset_...` | Notification endpoint signing secret (`Developer Tools > Notifications`) used to verify `Paddle-Signature` (`ts=...;h1=...` HMAC-SHA256) with replay protection. |
| `PADDLE_SANDBOX` | Yes | `true` | `true` targets `https://sandbox-api.paddle.com` and initializes `Paddle.Environment.set('sandbox')`; set `false` only after live account approval to use `https://api.paddle.com`. |
| `PADDLE_CLIENT_TOKEN` | Optional (Recommended) | `test_...` / `live_...` | Public client-side token for Paddle.js v2 overlay checkout. When omitted, checkout automatically falls back to Paddle's hosted `checkout.url` redirect. |
| `PADDLE_ALLOWED_CURRENCIES` | Optional | `USD` | Comma-separated billing currencies permitted by server checkout creation. |
| `PADDLE_VERIFY_WEBHOOK_WITH_API` | Optional | `true` | Cross-verifies `transaction.completed` / `transaction.paid` webhooks against `GET /transactions/{id}` before activating the subscription. |
| `PADDLE_PRODUCT_ID_STANDARD` | Optional | `pro_...` | Optional catalog product ID for the Standard Plan (if empty, inline `tax_category: "saas"` product is sent automatically). |
| `PADDLE_PRODUCT_ID_PREMIUM` | Optional | `pro_...` | Optional catalog product ID for the Premium Plan (if empty, inline `tax_category: "saas"` product is sent automatically). |
| `PADDLE_PRICE_ID_INDEPENDENT_BASIC` | Required for independent teacher subscriptions | `pri_...` | Active USD monthly recurring Paddle price for the independent Basic plan. Its amount must match the independent Basic USD price in the platform landing settings. |
| `PADDLE_PRICE_ID_INDEPENDENT_PREMIUM` | Required for independent teacher subscriptions | `pri_...` | Active USD monthly recurring Paddle price for the independent Premium plan. Its amount must match the independent Premium USD price in the platform landing settings. |
| `FRONTEND_BASE_URL` | Yes | `http://localhost:5173` | Public frontend base URL used to build `/billing/success` and `/billing/cancel` return URLs. |

Independent teacher plan checkouts use recurring Paddle prices and currently support USD only. Create one monthly recurring Paddle price for each teacher plan, configure both `PADDLE_PRICE_ID_INDEPENDENT_*` values in the backend environment, and configure Paddle notifications to include transaction completion/failure/refund and subscription lifecycle events at `/api/v1/subscription/webhook/paddle/`. The backend validates the live Paddle price currency, billing interval, and amount before opening checkout. Independent teacher plan revenue is counted only after a Paddle-confirmed payment.
