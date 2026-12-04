import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  FileText,
  ArrowLeft,
  ShieldCheck,
  Printer,
} from 'lucide-react';
import { request } from './api';
import { ReceiptModal, type ReceiptData } from './ReceiptModal';
import { PaddleTrustStrip } from './components/CardNetworkLogos';

export type PaymentResultMode = 'success' | 'failed' | 'cancel';

interface PaymentResultPageProps {
  mode: PaymentResultMode;
  onGoToBilling: () => void;
  onGoToDashboard: () => void;
  onPlanChanged?: () => void;
}

interface OrderVerifyResponse {
  verified: boolean;
  status: string;
  order_number: string;
  order_id?: number;
  transaction_id?: string;
  amount?: string;
  tax_amount?: string;
  currency?: string;
  payment_method?: string;
  card_brand?: string;
  card_last4?: string;
  gateway_response_reference?: string;
  completed_at?: string | null;
  paid_until?: string | null;
  failure_reason?: string;
}

interface OrderStatusResponse {
  order_id: number;
  order_number: string;
  status: string;
  provider: string;
  transaction_id: string;
  amount: string;
  tax_amount?: string;
  currency: string;
  plan_name: string;
  billing_months: number;
  student_count: number;
  payment_method: string;
  card_brand: string;
  card_last4: string;
  gateway_response_reference: string;
  failure_reason: string;
  created_at: string;
  completed_at: string | null;
  receipt_available: boolean;
}

export const PaymentResultPage: React.FC<PaymentResultPageProps> = ({
  mode,
  onGoToBilling,
  onGoToDashboard,
  onPlanChanged,
}) => {
  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const orderNumber = (params.get('order') || params.get('order_id') || '').trim();
  const transactionId = (
    params.get('_ptxn')
    || params.get('transaction_id')
    || params.get('ptxn')
    || ''
  ).trim();

  const [state, setState] = useState<'verifying' | 'paid' | 'pending' | 'failed' | 'cancelled'>(() => {
    if (mode === 'cancel') return 'verifying';
    if (mode === 'failed') return 'verifying';
    return 'verifying';
  });
  const [statusData, setStatusData] = useState<OrderStatusResponse | null>(null);
  const [verifyData, setVerifyData] = useState<OrderVerifyResponse | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pollCount, setPollCount] = useState(0);

  const loadReceipt = useCallback(async (orderId: number) => {
    try {
      const rec = await request<ReceiptData>(`subscription/orders/${orderId}/receipt/`);
      setReceipt(rec);
    } catch {
      // Non-blocking
    }
  }, []);

  const runVerification = useCallback(async () => {
    if (!orderNumber) {
      setState(mode === 'cancel' ? 'cancelled' : 'failed');
      setErrorMsg('No order reference was found in the return URL.');
      return;
    }

    try {
      if (mode === 'cancel') {
        const cancelRes = await request<{ status: string; message?: string }>(
          `subscription/orders/${encodeURIComponent(orderNumber)}/cancel/`,
          {
            method: 'POST',
            body: JSON.stringify({ reason: 'Customer cancelled on Paddle checkout.' }),
          }
        );
        const st = await request<OrderStatusResponse>(
          `subscription/orders/${encodeURIComponent(orderNumber)}/status/`
        );
        setStatusData(st);
        if (cancelRes.status === 'paid' || st.status === 'paid' || st.status === 'approved') {
          setState('paid');
          await loadReceipt(st.order_id);
          if (onPlanChanged) onPlanChanged();
        } else {
          setState('cancelled');
        }
        return;
      }

      if (mode === 'failed') {
        if (transactionId) {
          const v = await request<OrderVerifyResponse>(
            `subscription/orders/${encodeURIComponent(orderNumber)}/verify/`,
            { method: 'POST', body: JSON.stringify({ transaction_id: transactionId }) }
          ).catch(() => null);
          if (v) setVerifyData(v);
        }
        const st = await request<OrderStatusResponse>(
          `subscription/orders/${encodeURIComponent(orderNumber)}/status/`
        );
        setStatusData(st);
        if (st.status === 'paid' || st.status === 'approved') {
          setState('paid');
          await loadReceipt(st.order_id);
          if (onPlanChanged) onPlanChanged();
        } else if (st.status === 'cancelled') {
          setState('cancelled');
        } else {
          setState('failed');
          setErrorMsg(st.failure_reason || 'The payment could not be completed.');
        }
        return;
      }

      // mode === 'success': NEVER trust redirect URL — verify server-side with Paddle Billing API
      const ver = await request<OrderVerifyResponse>(
        `subscription/orders/${encodeURIComponent(orderNumber)}/verify/`,
        {
          method: 'POST',
          body: JSON.stringify({ transaction_id: transactionId }),
        }
      );
      setVerifyData(ver);

      const st = await request<OrderStatusResponse>(
        `subscription/orders/${encodeURIComponent(orderNumber)}/status/`
      );
      setStatusData(st);

      if (ver.verified || st.status === 'paid' || st.status === 'approved') {
        setState('paid');
        if (st.order_id) await loadReceipt(st.order_id);
        if (onPlanChanged) onPlanChanged();
      } else if (ver.status === 'cancelled' || st.status === 'cancelled') {
        setState('cancelled');
      } else if (ver.status === 'failed' || ver.status === 'expired' || st.status === 'failed') {
        setState('failed');
        setErrorMsg(ver.failure_reason || st.failure_reason || 'Payment could not be verified.');
      } else {
        setState('pending');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to verify payment status with server.';
      setErrorMsg(msg);
      setState(mode === 'cancel' ? 'cancelled' : 'failed');
    }
  }, [orderNumber, transactionId, mode, loadReceipt, onPlanChanged]);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  // Poll briefly if gateway capture/webhook is still propagating
  useEffect(() => {
    if (state !== 'pending' || pollCount >= 4) return;
    const timer = window.setTimeout(() => {
      setPollCount((c) => c + 1);
      runVerification();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [state, pollCount, runVerification]);

  const cardLabel =
    (statusData?.card_brand || verifyData?.card_brand) && (statusData?.card_last4 || verifyData?.card_last4)
      ? `${statusData?.card_brand || verifyData?.card_brand} •••• ${statusData?.card_last4 || verifyData?.card_last4}`
      : statusData?.payment_method || verifyData?.payment_method || 'Card / Paddle Checkout';

  const displayAmount = statusData?.amount || verifyData?.amount || '';
  const displayTaxAmount = statusData?.tax_amount || verifyData?.tax_amount || '';
  const displayCurrency = statusData?.currency || verifyData?.currency || '';
  const displayTransactionId = statusData?.transaction_id || verifyData?.transaction_id || transactionId;
  const displayGatewayRef =
    statusData?.gateway_response_reference || verifyData?.gateway_response_reference || '';
  const displayCompletedAt = statusData?.completed_at || verifyData?.completed_at || null;

  return (
    <div style={{ maxWidth: 680, margin: '32px auto', padding: '0 16px' }}>
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 20,
          border: '1px solid #e2e8f0',
          boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.12)',
          overflow: 'hidden',
        }}
      >
        {/* Top Banner */}
        <div
          style={{
            padding: '28px 24px 22px',
            textAlign: 'center',
            background:
              state === 'paid'
                ? 'linear-gradient(135deg, #ecfdf5 0%, #dcfce7 100%)'
                : state === 'verifying' || state === 'pending'
                  ? 'linear-gradient(135deg, #eff6ff 0%, #e0f2fe 100%)'
                  : state === 'cancelled'
                    ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                    : 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          {state === 'verifying' || state === 'pending' ? (
            <>
              <RefreshCw size={44} color="#2563eb" className="animate-spin" style={{ margin: '0 auto 14px' }} />
              <h1 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: '#0f172a' }}>
                {state === 'verifying' ? 'Verifying Payment with Paddle...' : 'Confirming Payment Status...'}
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: '#475569' }}>
                Please wait while we confirm your transaction directly with Paddle Billing. Do not refresh or pay twice.
              </p>
            </>
          ) : state === 'paid' ? (
            <>
              <CheckCircle2 size={48} color="#16a34a" style={{ margin: '0 auto 12px' }} />
              <h1 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 900, color: '#14532d' }}>
                Payment Verified &amp; Successful!
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: '#166534' }}>
                Your Paddle transaction has been verified on our server and your subscription is now active.
              </p>
            </>
          ) : state === 'cancelled' ? (
            <>
              <AlertTriangle size={46} color="#d97706" style={{ margin: '0 auto 12px' }} />
              <h1 style={{ margin: '0 0 6px', fontSize: 23, fontWeight: 900, color: '#78350f' }}>
                Payment Cancelled
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: '#92400e' }}>
                You cancelled the checkout session on Paddle. No charges were made to your account.
              </p>
            </>
          ) : (
            <>
              <XCircle size={46} color="#dc2626" style={{ margin: '0 auto 12px' }} />
              <h1 style={{ margin: '0 0 6px', fontSize: 23, fontWeight: 900, color: '#7f1d1d' }}>
                Payment Failed or Unverified
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: '#991b1b' }}>
                {errorMsg || 'Your card payment could not be completed. Please try again or use another card.'}
              </p>
            </>
          )}
        </div>

        {/* Details Body */}
        <div style={{ padding: '22px 24px' }}>
          {(orderNumber || statusData) && (
            <div
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: '14px 16px',
                marginBottom: 18,
                fontSize: 13,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Order Number
                </div>
                <div style={{ fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{orderNumber || '—'}</div>
              </div>
              {displayAmount && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Amount
                  </div>
                  <div style={{ fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                    {displayAmount} {displayCurrency}
                    {displayTaxAmount && parseFloat(displayTaxAmount) > 0
                      ? ` (+ ${displayTaxAmount} ${displayCurrency} tax)`
                      : ''}
                  </div>
                </div>
              )}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Payment Method
                </div>
                <div style={{ fontWeight: 700, color: '#334155', marginTop: 2 }}>{cardLabel}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Status
                </div>
                <div style={{ fontWeight: 800, color: '#0f172a', marginTop: 2, textTransform: 'uppercase' }}>
                  {state}
                </div>
              </div>
              {displayTransactionId && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Paddle Transaction ID
                  </div>
                  <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#334155', marginTop: 2, wordBreak: 'break-all' }}>
                    {displayTransactionId}
                    {displayGatewayRef ? ` · Invoice/Attempt: ${displayGatewayRef}` : ''}
                  </div>
                </div>
              )}
              {displayCompletedAt && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Completed At
                  </div>
                  <div style={{ color: '#334155', marginTop: 2 }}>
                    {new Date(displayCompletedAt).toLocaleString()}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: 18 }}>
            <PaddleTrustStrip compact />
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
            {state === 'paid' && receipt && (
              <button
                type="button"
                onClick={() => setShowReceiptModal(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '11px 18px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                <FileText size={16} />
                <span>View &amp; Print Official Receipt</span>
                <Printer size={14} />
              </button>
            )}

            {state === 'pending' && (
              <button
                type="button"
                onClick={() => runVerification()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '11px 18px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <ShieldCheck size={16} />
                <span>Verify Status Now</span>
              </button>
            )}

            <button
              type="button"
              onClick={onGoToBilling}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '11px 18px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={16} />
              <span>{state === 'failed' || state === 'cancelled' ? 'Try Again in Plans & Billing' : 'Back to Plans & Billing'}</span>
            </button>

            <button
              type="button"
              onClick={onGoToDashboard}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '11px 18px',
                borderRadius: 10,
                border: 'none',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <span>Go to Dashboard</span>
            </button>
          </div>
        </div>
      </div>

      {showReceiptModal && receipt && (
        <ReceiptModal receipt={receipt} onClose={() => setShowReceiptModal(false)} />
      )}
    </div>
  );
};

export default PaymentResultPage;
