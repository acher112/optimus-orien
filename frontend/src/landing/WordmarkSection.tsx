import React from 'react';
import { ArrowRight } from 'lucide-react';
import { navigate } from '../navigation';

export default function WordmarkSection() {
  return (
    <section className="wordmark-section" aria-label="Brand Wordmark">
      <h1 className="giant-wordmark">OPTIMUS ORIEN</h1>

      {/* Independent Teacher CTA — appears below the giant wordmark */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        marginTop: 32,
        paddingBottom: 16,
      }}>
        <p style={{
          margin: 0,
          fontSize: 14,
          fontWeight: 600,
          color: '#94a3b8',
          letterSpacing: '0.3px',
        }}>
          Are you a private tutor or independent teacher?
        </p>
        <button
          onClick={() => navigate('/for-teachers')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--brand-primary, #80FFFF)',
            color: '#0f172a',
            border: 'none',
            borderRadius: 999,
            padding: '12px 28px',
            fontSize: 14.5,
            fontWeight: 800,
            cursor: 'pointer',
            boxShadow: '0 6px 20px var(--brand-primary-shadow, rgba(128,255,255,0.4))',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            letterSpacing: '-0.1px',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
          }}
        >
          Optimus Orien for Independent Teachers
          <ArrowRight size={16} />
        </button>
        <p style={{
          margin: 0,
          fontSize: 12,
          color: '#94a3b8',
          fontWeight: 500,
        }}>
          Manage your own classes, students &amp; analytics — no school required
        </p>
      </div>
    </section>
  );
}
