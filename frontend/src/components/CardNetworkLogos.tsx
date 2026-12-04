import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const VisaLogo: React.FC<{ height?: number }> = ({ height = 22 }) => (
  <span
    aria-label="Visa"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      height,
      padding: '0 8px',
      borderRadius: 6,
      backgroundColor: '#ffffff',
      border: '1px solid #cbd5e1',
      boxSizing: 'border-box',
    }}
  >
    <svg viewBox="0 0 60 20" height={Math.max(10, height - 10)} role="img" aria-label="VISA">
      <text
        x="30"
        y="15"
        textAnchor="middle"
        fill="#1a1f71"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight="900"
        fontStyle="italic"
        fontSize="15"
        letterSpacing="0.8"
      >
        VISA
      </text>
    </svg>
  </span>
);

export const MastercardLogo: React.FC<{ height?: number }> = ({ height = 22 }) => (
  <span
    aria-label="Mastercard"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      height,
      padding: '0 7px',
      borderRadius: 6,
      backgroundColor: '#ffffff',
      border: '1px solid #cbd5e1',
      boxSizing: 'border-box',
    }}
  >
    <svg viewBox="0 0 32 20" height={Math.max(12, height - 8)} role="img" aria-label="Mastercard">
      <circle cx="11" cy="10" r="8" fill="#eb001b" />
      <circle cx="21" cy="10" r="8" fill="#f79e1b" fillOpacity="0.88" />
    </svg>
    <span style={{ fontSize: 10, fontWeight: 700, color: '#0f172a', letterSpacing: '-0.02em' }}>
      Mastercard
    </span>
  </span>
);

export const WalletBadge: React.FC<{ label: string; height?: number }> = ({ label, height = 22 }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      height,
      padding: '0 7px',
      borderRadius: 6,
      backgroundColor: '#ffffff',
      border: '1px solid #cbd5e1',
      fontSize: 10,
      fontWeight: 700,
      color: '#334155',
      boxSizing: 'border-box',
    }}
  >
    {label}
  </span>
);

export const PaddleTrustStrip: React.FC<{ sandbox?: boolean; compact?: boolean }> = ({
  sandbox = false,
  compact = false,
}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 8,
      padding: compact ? '8px 10px' : '10px 14px',
      borderRadius: 10,
      backgroundColor: '#f8fafc',
      border: '1px solid #e2e8f0',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#334155', fontWeight: 600 }}>
      <ShieldCheck size={16} color="#059669" />
      <span>
        Merchant of Record: <strong>Paddle</strong> {sandbox ? '(Sandbox)' : ''} · Global Tax &amp; 3DS
      </span>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
      <VisaLogo height={22} />
      <MastercardLogo height={22} />
      <WalletBadge label="Apple Pay" height={22} />
      <WalletBadge label="PayPal" height={22} />
    </div>
  </div>
);
