import React from 'react';
import VortexAnimation from './VortexAnimation';
import { ArrowRight } from 'lucide-react';
import { navigate } from '../navigation';

interface HeroSectionProps {
  authenticated: boolean;
  locale?: string;
  headline?: string;
  subtitle?: string;
  primaryColor?: string;
  bgColor?: string;
  textColor?: string;
}

export default function HeroSection({
  headline,
  primaryColor = '#80FFFF',
  bgColor = '#ffffff',
  textColor = '#000000',
}: HeroSectionProps) {
  const defaultHeadline = 'OPTIMUS ORIEN';

  return (
    <section id="masthead" className="hero-section" style={{ backgroundColor: bgColor }}>
      <VortexAnimation primaryColor={primaryColor} />
      <div className="hero-center-content">
        <h1 className="brand-logo-text" style={{ color: textColor, margin: 0 }}>
          {headline || defaultHeadline}
        </h1>

        {/* Independent Teacher button — directly below the hero wordmark */}
        <button
          onClick={() => navigate('/for-teachers')}
          style={{
            marginTop: 22,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: primaryColor,
            color: '#0f172a',
            border: 'none',
            borderRadius: 999,
            padding: '11px 24px',
            fontSize: 13.5,
            fontWeight: 800,
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(0,0,0,0.12)',
            transition: 'transform 0.15s ease',
            zIndex: 2,
            position: 'relative',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)'; }}
        >
          For Independent Teachers
          <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}
