import React from 'react';
import VortexAnimation from './VortexAnimation';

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
      </div>
    </section>
  );
}
