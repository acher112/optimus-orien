import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  Crown,
  ArrowRight,
  X,
  Lock,
  RefreshCw,
  Users,
  Info,
  ExternalLink,
} from 'lucide-react';
import { request } from './api';
import { PaddleTrustStrip } from './components/CardNetworkLogos';
import { openPaddleOverlayCheckout } from './paddleClient';

export interface BillingPeriodOption {
  months: number;
  discount_percentage: string;
}

export interface PlanPricingInfo {
  code: string;
  name: string;
  price_usd_per_student: string;
  price_pkr_per_student: string;
}

export interface UpgradeCheckoutModalProps {
  isOpen: boolean;
  planCode: 'standard' | 'premium';
  initialStudents?: number;
  initialCurrency?: 'USD' | 'PKR';
  schoolId?: number | null;
  schoolName?: string;
  supportedCurrencies?: string[];
  billingPeriods?: BillingPeriodOption[];
  planPricing?: PlanPricingInfo | null;
  isSandbox?: boolean;
  clientToken?: string;
  onSuccess: (orderNumber: string, planCode: 'standard' | 'premium') => void;
  onClose: () => void;
}

interface InvoiceEstimateResponse {
  plan_code: string;
  plan_name: string;
  billing_months: number;
  student_count: number;
  currency: string;
  unit_price: string;
  subtotal: string;
  discount_percentage: string;
  discount_amount: string;
  upgrade_credit_amount: string;
  tax_amount: string;
  payable_amount: string;
}

const DEFAULT_SUPPORTED_CURRENCIES = ['USD'];
const DEFAULT_BILLING_PERIODS: BillingPeriodOption[] = [
  { months: 1, discount_percentage: '0.00' },
  { months: 6, discount_percentage: '5.00' },
  { months: 12, discount_percentage: '10.00' },
];

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pdl_${crypto.randomUUID()}`;
  }
  return `pdl_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const UpgradeCheckoutModal: React.FC<UpgradeCheckoutModalProps> = ({
  isOpen,
  planCode,
  initialStudents = 200,
  initialCurrency = 'USD',
  schoolId,
  schoolName,
  supportedCurrencies,
  billingPeriods,
  planPricing,
  isSandbox,
  clientToken = '',
  onSuccess,
  onClose,
}) => {
  const [gatewayMeta, setGatewayMeta] = useState<{
    clientToken: string;
    sandbox: boolean;
    supportedCurrencies: string[];
    billingPeriods: BillingPeriodOption[];
  } | null>(null);

  const effectiveSupported = supportedCurrencies ?? gatewayMeta?.supportedCurrencies ?? DEFAULT_SUPPORTED_CURRENCIES;
  const effectiveSandbox = isSandbox ?? gatewayMeta?.sandbox ?? true;
  const effectiveClientToken = clientToken || gatewayMeta?.clientToken || '';

  const allowedCurrencies = useMemo(() => {
    const normalized = effectiveSupported
      .map((c) => c.toUpperCase())
      .filter((c): c is 'USD' | 'PKR' => c === 'USD');
    return normalized.length > 0 ? normalized : (['USD'] as ('USD' | 'PKR')[]);
  }, [effectiveSupported]);

  const [currency, setCurrency] = useState<'USD' | 'PKR'>(() =>
    allowedCurrencies.includes(initialCurrency) ? initialCurrency : allowedCurrencies[0]
  );
  const initialCount = Math.max(1, initialStudents || 200);
  const [students, setStudents] = useState<number>(initialCount);
  const [studentInput, setStudentInput] = useState<string>(String(initialCount));

  const availablePeriods = useMemo<BillingPeriodOption[]>(() => {
    const src = billingPeriods && billingPeriods.length > 0
      ? billingPeriods
      : (gatewayMeta?.billingPeriods && gatewayMeta.billingPeriods.length > 0
          ? gatewayMeta.billingPeriods
          : DEFAULT_BILLING_PERIODS);
    return [...src].sort((a, b) => a.months - b.months);
  }, [billingPeriods, gatewayMeta?.billingPeriods]);

  const [billingMonths, setBillingMonths] = useState<number>(6);
  const [estimate, setEstimate] = useState<InvoiceEstimateResponse | null>(null);
  const [loadingEstimate, setLoadingEstimate] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());

  // Reset form ONLY when modal opens or selected plan changes
  useEffect(() => {
    if (!isOpen) return;
    const count = Math.max(1, initialStudents || 200);
    setErrorMessage('');
    setIsInitializing(false);
    setStudents(count);
    setStudentInput(String(count));
    setCurrency(initialCurrency === 'USD' ? 'USD' : 'USD');
    setBillingMonths(6);
    setIdempotencyKey(generateIdempotencyKey());
  }, [isOpen, planCode, initialStudents, initialCurrency]);

  // Auto-load Paddle gateway config when opened from surfaces without pricing props (e.g. RegistrationPlanSelection)
  useEffect(() => {
    if (!isOpen || clientToken) return;
    let cancelled = false;
    request<{
      billing_periods?: BillingPeriodOption[];
      payment_gateway?: {
        sandbox?: boolean;
        client_token?: string;
        supported_currencies?: string[];
      };
    }>('public/pricing/')
      .then((res) => {
        if (cancelled || !res) return;
        setGatewayMeta({
          clientToken: res.payment_gateway?.client_token || '',
          sandbox: res.payment_gateway?.sandbox ?? true,
          supportedCurrencies: res.payment_gateway?.supported_currencies || DEFAULT_SUPPORTED_CURRENCIES,
          billingPeriods: res.billing_periods || DEFAULT_BILLING_PERIODS,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, clientToken]);

  // Regenerate idempotency key when order terms change so modified terms create a fresh session
  useEffect(() => {
    setIdempotencyKey(generateIdempotencyKey());
  }, [planCode, billingMonths, students, currency]);

  // Fetch authoritative server-side invoice estimate whenever parameters change
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setLoadingEstimate(true);
        const qs = new URLSearchParams({
          plan: planCode,
          months: String(billingMonths),
          currency,
          student_count: String(Math.max(1, students)),
        });
        if (schoolId) qs.set('school', String(schoolId));
        const res = await request<InvoiceEstimateResponse>(`subscription/invoice-estimate/?${qs.toString()}`);
        if (!cancelled) {
          setEstimate(res);
        }
      } catch {
        // Fallback to local preview calculation below if estimate endpoint fails transiently
      } finally {
        if (!cancelled) setLoadingEstimate(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, planCode, billingMonths, currency, students, schoolId]);

  if (!isOpen) return null;

  const rateUSD = planPricing
    ? parseFloat(planPricing.price_usd_per_student || '3.60')
    : planCode === 'premium'
      ? 7.2
      : 3.6;
  const ratePKR = planPricing
    ? parseFloat(planPricing.price_pkr_per_student || '1000')
    : planCode === 'premium'
      ? 2000
      : 1000;
  const localUnitRate = currency === 'USD' ? rateUSD : ratePKR;
  const matchedPeriod = availablePeriods.find((p) => p.months === billingMonths);
  const localDiscountPct = matchedPeriod ? parseFloat(matchedPeriod.discount_percentage || '0') : 0;
  const localSubtotal = students * localUnitRate * billingMonths;
  const localDiscountAmt = localSubtotal * (localDiscountPct / 100);
  const localTotal = Math.max(0, localSubtotal - localDiscountAmt);

  const displaySubtotal = estimate && estimate.currency === currency ? parseFloat(estimate.subtotal) : localSubtotal;
  const displayDiscountPct =
    estimate && estimate.currency === currency ? parseFloat(estimate.discount_percentage) : localDiscountPct;
  const displayDiscountAmt =
    estimate && estimate.currency === currency ? parseFloat(estimate.discount_amount) : localDiscountAmt;
  const displayTotal =
    estimate && estimate.currency === currency ? parseFloat(estimate.payable_amount) : localTotal;
  const displayUnitRate = estimate && estimate.currency === currency ? parseFloat(estimate.unit_price) : localUnitRate;

  const formatMoney = (val: number, curr: 'USD' | 'PKR') =>
    curr === 'USD'
      ? `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : `PKR ${val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  const planTitle = planPricing?.name || (planCode === 'premium' ? 'Premium Plan' : 'Standard Plan');

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInitializing) return; // Prevent duplicate submissions

    if (students < 1) {
      setErrorMessage('Please enter at least 1 student.');
      return;
    }

    setErrorMessage('');
    setIsInitializing(true);

    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const payload = {
        plan_code: planCode,
        billing_months: billingMonths,
        payment_method: 'card',
        currency,
        student_count: students,
        custom_student_count: students,
        school_id: schoolId || undefined,
        idempotency_key: idempotencyKey,
        return_url: origin ? `${origin}/billing/success?order={order_number}` : undefined,
        cancel_url: origin ? `${origin}/billing/cancel?order={order_number}` : undefined,
      };

      const res = await request<{
        message?: string;
        activated?: boolean;
        order?: {
          id: number;
          order_number: string;
          status: string;
          amount: string;
          currency: string;
          provider?: string;
          provider_reference?: string;
          checkout_url?: string;
        };
      }>('subscription/orders/', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const checkoutUrl = res?.order?.checkout_url;
      const orderNumber = res?.order?.order_number || '';
      const transactionId = res?.order?.provider_reference || '';

      if (res?.activated && orderNumber) {
        onSuccess(orderNumber, planCode);
        return;
      }

      // Prefer Paddle.js overlay when a Paddle client-side token and txn_... ID exist
      if (effectiveClientToken && transactionId) {
        try {
          const successRedirect = origin
            ? `${origin}/billing/success?order=${encodeURIComponent(orderNumber)}`
            : `/billing/success?order=${encodeURIComponent(orderNumber)}`;
          const opened = await openPaddleOverlayCheckout({
            clientToken: effectiveClientToken,
            transactionId,
            sandbox: effectiveSandbox,
            successUrl: successRedirect,
            onCompleted: (completedTxnId) => {
              const finalUrl = `${successRedirect}&_ptxn=${encodeURIComponent(completedTxnId || transactionId)}`;
              window.location.assign(finalUrl);
            },
            onClosed: () => {
              setIsInitializing(false);
            },
          });
          if (opened) {
            return;
          }
        } catch {
          // Fall back gracefully to hosted checkout URL below
        }
      }

      if (!checkoutUrl) {
        throw new Error('Paddle did not return a hosted checkout URL. Please check Paddle API configuration.');
      }

      // Safely validate redirect URL before navigating
      const parsed = new URL(checkoutUrl, window.location.origin);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Invalid checkout redirect protocol returned by server.');
      }

      window.location.assign(parsed.toString());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to initialize Paddle checkout session.';
      setErrorMessage(msg);
      setIsInitializing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paddle-checkout-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(5px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 20,
          width: '100%',
          maxWidth: 600,
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.35)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '94vh',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background:
              planCode === 'premium'
                ? 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)'
                : 'linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: planCode === 'premium' ? '#7c3aed' : '#2563eb',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Crown size={21} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 id="paddle-checkout-title" style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                  {planTitle} Checkout
                </h3>
                {effectiveSandbox && (
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 12,
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      textTransform: 'uppercase',
                    }}
                  >
                    Sandbox
                  </span>
                )}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>
                {schoolName ? `${schoolName} · ` : ''}
                {formatMoney(displayUnitRate, currency)} / student / month
              </p>
            </div>
          </div>

          {!isInitializing && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Body + Sticky Actions Footer */}
        <form onSubmit={handlePayNow} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          {errorMessage && (
            <div
              role="alert"
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                padding: '12px 14px',
                borderRadius: 10,
                fontSize: 13,
                marginBottom: 16,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Currency Selector */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 18,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>Payment Currency:</span>
            <div style={{ display: 'flex', backgroundColor: '#f1f5f9', borderRadius: 8, padding: 3 }}>
              {allowedCurrencies.map((curr) => (
                <button
                  key={curr}
                  type="button"
                  disabled={isInitializing}
                  onClick={() => setCurrency(curr)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 6,
                    border: 'none',
                    fontSize: 12,
                    fontWeight: 700,
                    backgroundColor: currency === curr ? '#ffffff' : 'transparent',
                    color: currency === curr ? '#2563eb' : '#64748b',
                    cursor: isInitializing ? 'not-allowed' : 'pointer',
                    boxShadow: currency === curr ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  }}
                >
                  {curr === 'PKR' ? 'PKR (Rs)' : 'USD ($)'}
                </button>
              ))}
            </div>
          </div>

          {/* Student Count */}
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label htmlFor="checkout-student-count" style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                Active Students
              </label>
              <span style={{ fontSize: 11, color: '#64748b' }}>
                {formatMoney(displayUnitRate, currency)} / student / mo
              </span>
            </div>

            <div style={{ position: 'relative' }}>
              <input
                id="checkout-student-count"
                type="number"
                min={1}
                max={50000}
                disabled={isInitializing}
                value={studentInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setStudentInput(val);
                  const parsed = parseInt(val, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1) {
                    setStudents(Math.min(50000, parsed));
                  }
                }}
                onBlur={() => {
                  const clamped = Math.max(1, Math.min(50000, parseInt(studentInput, 10) || 1));
                  setStudents(clamped);
                  setStudentInput(String(clamped));
                }}
                style={{
                  width: '100%',
                  padding: '11px 14px 11px 38px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 15,
                  fontWeight: 800,
                  color: '#0f172a',
                  boxSizing: 'border-box',
                }}
              />
              <Users
                size={17}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              {[50, 100, 200, 500, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isInitializing}
                  onClick={() => {
                    setStudents(preset);
                    setStudentInput(String(preset));
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: `1px solid ${students === preset ? '#2563eb' : '#e2e8f0'}`,
                    backgroundColor: students === preset ? '#eff6ff' : '#ffffff',
                    color: students === preset ? '#1d4ed8' : '#475569',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: isInitializing ? 'not-allowed' : 'pointer',
                  }}
                >
                  {preset} students
                </button>
              ))}
            </div>
          </div>

          {/* Billing Period */}
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
              Billing Duration
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
              {availablePeriods.map((bp) => {
                const disc = parseFloat(bp.discount_percentage || '0');
                const selected = billingMonths === bp.months;
                return (
                  <button
                    key={bp.months}
                    type="button"
                    disabled={isInitializing}
                    onClick={() => setBillingMonths(bp.months)}
                    style={{
                      border: `2px solid ${selected ? '#2563eb' : '#e2e8f0'}`,
                      borderRadius: 12,
                      padding: '12px 10px',
                      textAlign: 'center',
                      cursor: isInitializing ? 'not-allowed' : 'pointer',
                      backgroundColor: selected ? '#eff6ff' : '#ffffff',
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
                      {bp.months === 12 ? '1 Year' : `${bp.months} Month${bp.months > 1 ? 's' : ''}`}
                    </div>
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: 5,
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: 4,
                        backgroundColor: disc > 0 ? '#dcfce7' : '#f1f5f9',
                        color: disc > 0 ? '#15803d' : '#64748b',
                      }}
                    >
                      {disc > 0 ? `${disc}% OFF` : 'Standard'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Order Summary Box */}
          <div
            style={{
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '14px 16px',
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 6 }}>
              <span>Calculation</span>
              <span>
                {students} × {formatMoney(displayUnitRate, currency)} × {billingMonths} mo
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#334155', marginBottom: 4 }}>
              <span>Subtotal</span>
              <span>{formatMoney(displaySubtotal, currency)}</span>
            </div>
            {displayDiscountPct > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#16a34a', fontWeight: 700, marginBottom: 4 }}>
                <span>Term Discount ({displayDiscountPct}%)</span>
                <span>-{formatMoney(displayDiscountAmt, currency)}</span>
              </div>
            )}
            <div
              style={{
                borderTop: '1px dashed #cbd5e1',
                marginTop: 8,
                paddingTop: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Total Due ({currency})</span>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#0f172a' }}>
                {loadingEstimate ? '...' : formatMoney(displayTotal, currency)}
              </div>
            </div>
          </div>

          {/* Paddle Billing Checkout & Accepted Payment Methods */}
          <div style={{ marginBottom: 4 }}>
            <PaddleTrustStrip sandbox={effectiveSandbox} />
            <p style={{ margin: '8px 0 0', fontSize: 11.5, color: '#64748b', lineHeight: 1.45 }}>
              You will complete payment securely via <strong>Paddle</strong> (our Merchant of Record) using Visa,
              Mastercard, American Express, Apple Pay, or PayPal. Applicable local taxes are calculated by Paddle at checkout.
            </p>
          </div>
          </div>

          {/* Sticky Footer Actions */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
              padding: '14px 22px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              disabled={isInitializing}
              onClick={onClose}
              style={{
                flex: '1 1 110px',
                padding: '12px 16px',
                borderRadius: 12,
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontSize: 14,
                fontWeight: 700,
                cursor: isInitializing ? 'not-allowed' : 'pointer',
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isInitializing || loadingEstimate}
              style={{
                flex: '2 1 220px',
                padding: '13px 18px',
                borderRadius: 12,
                border: 'none',
                backgroundColor: isInitializing ? '#475569' : '#059669',
                color: '#ffffff',
                fontSize: 15,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: isInitializing || loadingEstimate ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 14px rgba(5, 150, 105, 0.35)',
              }}
            >
              {isInitializing ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Opening Paddle Checkout...</span>
                </>
              ) : (
                <>
                  <Lock size={16} />
                  <span>Pay Now · {formatMoney(displayTotal, currency)}</span>
                  <ExternalLink size={15} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UpgradeCheckoutModal;
