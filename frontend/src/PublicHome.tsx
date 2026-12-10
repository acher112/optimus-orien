import React, { useEffect, useState } from 'react';
import { Search, Award, ArrowRight } from 'lucide-react';
import { request } from './api';
import { navigate } from './navigation';
import './landing/landing.css';

import LandingNavbar from './landing/LandingNavbar';
import HeroSection from './landing/HeroSection';
import FeaturesSection, { CoreFeatureItem } from './landing/FeaturesSection';
import RolesSection from './landing/RolesSection';
import PricingCarouselSection, { PlanItem } from './landing/PricingCarouselSection';
import PricingCalculatorSection from './landing/PricingCalculatorSection';
import FaqSection, { FaqItem } from './landing/FaqSection';
import WordmarkSection from './landing/WordmarkSection';
import FooterSection from './landing/FooterSection';
import ContactModal from './landing/ContactModal';

interface PublicHomeProps {
  authenticated: boolean;
}

interface LandingApiResponse {
  locale?: string;
  is_rtl: boolean;
  hero_slides: Array<{
    id: number;
    title: string;
    subtitle: string;
    image_url: string;
    mobile_image_url: string;
    cta_text: string;
    cta_link: string;
    sort_order: number;
  }>;
  core_features: CoreFeatureItem[];
  faqs: FaqItem[];
  plans: PlanItem[];
  settings: Record<string, string>;
}

const LANDING_THEME_STORAGE_KEY = 'optimus_landing_theme_v1';

// Read the last-known colors from localStorage. This is used as the initial render
// state so the page shows immediately with the correct colors — no blank loading screen.
// The cache is always written after a successful API fetch, so it reflects the latest
// admin-saved colors on every device that has visited before.
function readCachedLandingTheme(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(LANDING_THEME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.landing_primary_color) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

// Write all keys so the index.html inline script and future React renders
// both have the full picture.
function writeCachedLandingTheme(settings: Record<string, string>) {
  try {
    const payload = {
      landing_primary_color:            settings.landing_primary_color            || '#80FFFF',
      landing_secondary_color:          settings.landing_secondary_color          || '#0891b2',
      landing_bg_color:                 settings.landing_bg_color                 || '#ffffff',
      landing_text_color:               settings.landing_text_color               || '#1a1a2e',
      landing_navbar_accent_color:      settings.landing_navbar_accent_color      || '',
      landing_role_pill_color:          settings.landing_role_pill_color          || '',
      landing_pricing_badge_color:      settings.landing_pricing_badge_color      || '',
      landing_cta_button_color:         settings.landing_cta_button_color         || '',
      landing_cta_button_premium_color: settings.landing_cta_button_premium_color || '',
      landing_leaderboard_badge_color:  settings.landing_leaderboard_badge_color  || '',
    };
    localStorage.setItem(LANDING_THEME_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '').trim().replace('#', '');
  let r = 128;
  let g = 255;
  let b = 255;
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function PublicHome({ authenticated }: PublicHomeProps) {
  const locale = 'en';

  // Use cached colors as initial state so the page renders immediately on first paint
  // with the last-known admin colors — no blank loading screen, no cyan flash.
  // The cache is always overwritten by the API response, so it self-corrects every visit.
  const [cachedSettings] = useState<Record<string, string> | null>(() => readCachedLandingTheme());
  const [landingReady, setLandingReady] = useState<boolean>(() => readCachedLandingTheme() !== null);
  const [landingData, setLandingData] = useState<LandingApiResponse | null>(null);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Sync document direction and title
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
    document.documentElement.classList.remove('dark');
    document.title = 'Optimus Orien - School Performance Intelligence & Early Intervention';

    localStorage.setItem('optimus_landing_locale', 'en');

    let cancelled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setLandingReady(true);
    }, 2500);

    // Fetch dynamic content from platform API without HTTP caching so admin theme changes apply everywhere
    request<LandingApiResponse>('public/landing/?locale=en', {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    })
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setLandingData(data);
          if (data.settings) {
            writeCachedLandingTheme(data.settings);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch landing CMS content, using fallbacks:', err);
      })
      .finally(() => {
        window.clearTimeout(fallbackTimer);
        if (!cancelled) setLandingReady(true);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  const toggleLocale = () => {};

  const handleSelectPlan = (planSlug: string) => {
    try {
      localStorage.setItem('optimus_trial_plan', planSlug);
    } catch (e) {
      // ignore
    }
    navigate(`/login?tab=register&plan=${encodeURIComponent(planSlug)}`);
  };

  const heroSlide = landingData?.hero_slides?.[0];
  const features = landingData?.core_features || [];
  const faqs = landingData?.faqs || [];
  const plans = landingData?.plans || [];
  // Use API data when available, fall back to localStorage cache, then hard defaults.
  // This means the page always renders with real colors — no waiting, no flash.
  const settings = landingData?.settings || cachedSettings || {};

  const primaryColor = settings.landing_primary_color || '#80FFFF';
  const secondaryColor = settings.landing_secondary_color || '#0891b2';
  const bgColor = settings.landing_bg_color || '#ffffff';
  const textColor = settings.landing_text_color || '#1a1a2e';

  // Granular element overrides — empty means "follow primary"
  const navbarAccentColor = settings.landing_navbar_accent_color || primaryColor;
  const rolePillColor = settings.landing_role_pill_color || primaryColor;
  const pricingBadgeColor = settings.landing_pricing_badge_color || primaryColor;
  const ctaButtonColor = settings.landing_cta_button_color || primaryColor;
  const ctaButtonPremiumColor = settings.landing_cta_button_premium_color || '#fb923c';
  const leaderboardBadgeColor = settings.landing_leaderboard_badge_color || primaryColor;

  const landingThemeVars = {
    '--brand-primary': primaryColor,
    '--brand-purple-primary': primaryColor,
    '--brand-accent-light': primaryColor,
    '--brand-blue': primaryColor,
    '--brand-purple-dark': secondaryColor,
    '--brand-purple-deep': secondaryColor,
    '--brand-purple-subtle': hexToRgba(primaryColor, 0.16),
    '--brand-primary-tint': hexToRgba(primaryColor, 0.22),
    '--brand-primary-shadow': hexToRgba(primaryColor, 0.45),
    '--brand-primary-shadow-sm': hexToRgba(primaryColor, 0.35),
    '--brand-primary-shadow-strong': hexToRgba(primaryColor, 0.55),
    '--shadow-active-purple': `0 10px 20px ${hexToRgba(primaryColor, 0.35)}`,
    '--bg-color': bgColor,
    '--text-primary': textColor,
    // Granular element overrides
    '--landing-navbar-accent': navbarAccentColor,
    '--landing-role-pill': rolePillColor,
    '--landing-pricing-badge': pricingBadgeColor,
    '--landing-pricing-badge-bg': hexToRgba(pricingBadgeColor, 0.15),
    '--landing-pricing-badge-text': secondaryColor,
    '--landing-cta-button': ctaButtonColor,
    '--landing-cta-button-hover': hexToRgba(ctaButtonColor, 0.82),
    '--landing-cta-button-premium': ctaButtonPremiumColor,
    '--landing-cta-button-premium-hover': hexToRgba(ctaButtonPremiumColor, 0.85),
    '--landing-leaderboard-badge': leaderboardBadgeColor,
    '--landing-leaderboard-badge-bg': hexToRgba(leaderboardBadgeColor, 0.22),
  } as React.CSSProperties;

  if (!landingReady) {
    // True first visit: no cache exists. Show a white shell matching CSS defaults.
    // The API will respond quickly and replace this with the full page.
    // On any return visit landingReady starts true so this branch is never reached.
    return (
      <div
        className="landing-root"
        dir="ltr"
        style={{ minHeight: '100vh', backgroundColor: '#ffffff' }}
      >
        <LandingNavbar
          authenticated={authenticated}
          locale={locale}
          onToggleLocale={toggleLocale}
          onOpenContact={() => setContactModalOpen(true)}
        />
      </div>
    );
  }

  return (
    <div className="landing-root" dir="ltr" style={landingThemeVars}>
      {/* Navigation Bar */}
      <LandingNavbar
        authenticated={authenticated}
        locale={locale}
        onToggleLocale={toggleLocale}
        onOpenContact={() => setContactModalOpen(true)}
      />

      <main>
        {/* Section 1: Hero Masthead */}
        <HeroSection
          authenticated={authenticated}
          locale={locale}
          headline={heroSlide?.title}
          subtitle={heroSlide?.subtitle}
          primaryColor={primaryColor}
          bgColor={bgColor}
          textColor={textColor}
        />

        {/* Section 2: Core Features (6 features dark card) */}
        <FeaturesSection features={features} locale={locale} />

        {/* Section 4: Role-Based Experiences (CtaSection tabs) */}
        <RolesSection />

        {/* Section 6: Student-Based Pricing Carousel */}
        <PricingCarouselSection
          plans={plans}
          locale={locale}
          onSelectPlan={handleSelectPlan}
        />

        {/* Section 5: Interactive Pricing Calculator */}
        <PricingCalculatorSection
          plans={plans}
          locale={locale}
          onSelectPlan={handleSelectPlan}
          onOpenContact={() => setContactModalOpen(true)}
        />

        {/* "Find a School" Leaderboard Teaser (Pure white bg, no card box) */}
        <section
          id="find-school-teaser"
          style={{
            width: 'calc(100% - 32px)',
            maxWidth: '1200px',
            margin: '40px auto 40px auto',
            padding: 0,
            position: 'relative',
            zIndex: 10,
            boxSizing: 'border-box'
          }}
        >
          <div style={{
            background: '#ffffff',
            padding: '24px 0',
            color: '#0f172a',
            boxSizing: 'border-box'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px', marginBottom: '22px' }}>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--landing-leaderboard-badge-bg)', border: `1px solid var(--landing-leaderboard-badge)`, color: '#0f172a', padding: '4px 12px', borderRadius: '100px', fontSize: '0.8rem', fontWeight: 700, marginBottom: '10px' }}>
                  <Award size={15} />
                  <span>PUBLIC CAMPUS LEADERBOARD</span>
                </div>
                <h2 style={{ margin: '0 0 8px', fontSize: 'clamp(1.5rem, 2.8vw, 2.2rem)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2, color: '#000000' }}>
                  Find Top Performing Campuses on Optimus Orien
                </h2>
                <p style={{ margin: 0, color: '#64748b', fontSize: 'clamp(0.9rem, 1.1vw, 1rem)', maxWidth: '750px', lineHeight: 1.5 }}>
                  Parents and prospective families can discover registered institutions ranked by verified Academic Quality Index (AQI), curriculum boards, and facilities.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => navigate('/tutors')}
                  style={{
                    background: '#ffffff',
                    color: '#0f172a',
                    border: `1.5px solid ${primaryColor}`,
                    padding: '10px 18px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>Browse Tutor Directory</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  onClick={() => navigate('/schools')}
                  style={{
                    background: primaryColor,
                    color: '#0f172a',
                    border: 'none',
                    padding: '10px 20px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: `0 4px 14px ${hexToRgba(primaryColor, 0.45)}`
                  }}
                >
                  <span>Explore Full Leaderboard</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>

            {/* Compact Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/schools?search=${encodeURIComponent(searchQuery)}`);
              }}
              style={{
                display: 'flex',
                gap: '8px',
                background: '#ffffff',
                padding: '6px 8px',
                borderRadius: '12px',
                border: '1.5px solid #cbd5e1',
                marginBottom: '16px',
                alignItems: 'center'
              }}
            >
              <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                <Search size={18} color="#64748b" style={{ position: 'absolute', left: '12px' }} />
                <input
                  type="text"
                  placeholder="Search by school name, city (e.g. Lahore, Islamabad), or curriculum board..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#0f172a',
                    padding: '6px 12px 6px 38px',
                    fontSize: '0.92rem',
                    height: '34px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <button
                type="submit"
                style={{
                  background: primaryColor,
                  color: '#0f172a',
                  border: 'none',
                  padding: '0 20px',
                  height: '34px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                Search
              </button>
            </form>

            {/* Popular City Filter Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.85rem' }}>
              <span style={{ color: '#64748b', fontWeight: 500 }}>Popular locations:</span>
              {['Lahore', 'Islamabad', 'Karachi', 'Rawalpindi', 'Faisalabad'].map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => navigate(`/schools?city=${city}`)}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#475569',
                    padding: '4px 12px',
                    borderRadius: '100px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 500
                  }}
                >
                  {city}
                </button>
              ))}
              <a
                href="/schools/methodology"
                onClick={(e) => { e.preventDefault(); navigate('/schools/methodology'); }}
                style={{ marginLeft: 'auto', color: secondaryColor, textDecoration: 'underline', fontSize: '0.84rem', fontWeight: 600 }}
              >
                How We Compute Rankings
              </a>
            </div>
          </div>
        </section>

        {/* Section 6: Frequently Asked Questions */}
        <FaqSection faqs={faqs} locale={locale} />

        {/* Section 7: Giant Wordmark */}
        <WordmarkSection />
      </main>

      {/* Section 8: Footer */}
      <FooterSection
        authenticated={authenticated}
        locale={locale}
        onOpenContact={() => setContactModalOpen(true)}
      />

      {/* Contact Modal */}
      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        locale={locale}
      />
    </div>
  );
}
