import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Crown,
  GraduationCap,
  LineChart,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CAMPUS_LEADERBOARD,
  SCHOOL_FAQ_ITEMS,
  SCHOOL_FEATURES,
  SCHOOL_PORTAL_ROLES,
  SCHOOL_PREMIUM_FEATURES,
  SCHOOL_STANDARD_FEATURES,
  SchoolFeature,
} from '../data/schoolData';
import {
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

interface ForSchoolsExperienceProps {
  theme: AudienceThemeConfig;
  onOpenSchoolInquiry: (plan?: string) => void;
  onSwitchToTeachers: () => void;
}

const SCHOOL_ICON_MAP: Record<
  SchoolFeature['iconName'],
  React.ComponentType<{ className?: string }>
> = {
  TrendingUp,
  CalendarCheck2,
  Award,
  BarChart3,
  AlertTriangle,
  LineChart,
};

const PORTAL_ICON_MAP = {
  admin: ShieldCheck,
  principal: Crown,
  teacher: BookOpen,
  student: GraduationCap,
};

const POPULAR_LOCATIONS = ['Lahore', 'Islamabad', 'Karachi', 'Rawalpindi', 'Faisalabad'];

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68;
}

export const ForSchoolsExperience: React.FC<ForSchoolsExperienceProps> = ({
  theme,
  onOpenSchoolInquiry,
  onSwitchToTeachers,
}) => {
  const [portalIndex, setPortalIndex] = useState(0);
  const [deckCurrency, setDeckCurrency] = useState<'USD' | 'PKR'>('USD');

  const [stdCurrency, setStdCurrency] = useState<'USD' | 'PKR'>('USD');
  const [premCurrency, setPremCurrency] = useState<'USD' | 'PKR'>('USD');
  const [stdPop, setStdPop] = useState<number>(250);
  const [premPop, setPremPop] = useState<number>(250);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [showAllLeaderboard, setShowAllLeaderboard] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);
  const [openFaqs, setOpenFaqs] = useState<number[]>([]);

  const activePortal = SCHOOL_PORTAL_ROLES[portalIndex] || SCHOOL_PORTAL_ROLES[0];
  const buttonTextClass = isLightHex(theme.primary) ? 'text-[#0f172a]' : 'text-white';

  const stdTotal =
    stdCurrency === 'PKR'
      ? `PKR ${(stdPop * 499).toLocaleString('en-US')}`
      : `$${(stdPop * 3.6).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const premTotal =
    premCurrency === 'PKR'
      ? `PKR ${(premPop * 999).toLocaleString('en-US')}`
      : `$${(premPop * 7.2).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const stdSliderProgress = ((stdPop - 50) / (5000 - 50)) * 100;
  const premSliderProgress = ((premPop - 50) / (5000 - 50)) * 100;

  const filteredCampuses = CAMPUS_LEADERBOARD.filter((campus) => {
    const matchesCity = !selectedCity || campus.city === selectedCity;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      campus.name.toLowerCase().includes(q) ||
      campus.city.toLowerCase().includes(q) ||
      campus.board.toLowerCase().includes(q);
    return matchesCity && matchesQuery;
  });

  const shouldShowResults = showAllLeaderboard || Boolean(selectedCity) || searchQuery.trim().length > 0;

  const toggleFaq = (idx: number) => {
    setOpenFaqs((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  const prevPortal = () => {
    setPortalIndex((prev) => (prev - 1 + SCHOOL_PORTAL_ROLES.length) % SCHOOL_PORTAL_ROLES.length);
  };

  const nextPortal = () => {
    setPortalIndex((prev) => (prev + 1) % SCHOOL_PORTAL_ROLES.length);
  };

  const deckPlans = [
    {
      slug: 'standard',
      name: 'Standard Tier',
      price: deckCurrency === 'USD' ? '$3.60' : '499 PKR',
      tagline: 'Essential Performance Management',
      description:
        'Includes full access to the intelligence suite, core role portals, campus benchmarking, and early intervention tools.',
      features: SCHOOL_STANDARD_FEATURES,
      isPremium: false,
    },
    {
      slug: 'premium',
      name: 'Premium Tier',
      price: deckCurrency === 'USD' ? '$7.20' : '999 PKR',
      tagline: 'Advanced Performance Intelligence',
      description:
        'Everything in Standard, plus Early Intervention System, Academic Quality Index (AQI), 5-year longitudinal analysis, and multi-campus governance.',
      features: SCHOOL_PREMIUM_FEATURES,
      isPremium: true,
    },
  ];

  return (
    <div id="content-start" className="bg-white">
      {/* 1. Dark Rounded Gradient Features Container (Exact optimusorien.com Section) */}
      <section id="features" className="bg-white py-8 sm:py-10 px-4">
        <div
          className="mx-auto max-w-[1360px] rounded-[24px] px-6 py-14 sm:px-14 sm:py-20 text-white shadow-[0_25px_50px_-12px_rgba(30,18,68,0.4)]"
          style={{ background: 'linear-gradient(180deg, #000000 0%, #1e1244 100%)' }}
        >
          <div className="text-center mb-14 sm:mb-16">
            <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-semibold tracking-[-1px] text-white">
              One Platform. One Performance Picture.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-12">
            {SCHOOL_FEATURES.map((feat) => {
              const Icon = SCHOOL_ICON_MAP[feat.iconName];
              return (
                <article key={feat.title} className="group flex flex-col items-start gap-5">
                  <div className="w-20 h-20 rounded-full bg-white/[0.05] border border-white/10 group-hover:border-white/40 group-hover:scale-105 flex items-center justify-center text-white transition-all duration-300">
                    <Icon className="w-9 h-9 text-white" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-semibold text-white mb-2">
                      {feat.title}
                    </h3>
                    <p className="text-[0.95rem] text-[#aeb1b8] leading-relaxed">{feat.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Role-Based Experiences Carousel Section (Exact optimusorien.com Section) */}
      <section id="portals" className="bg-white py-20 sm:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-[1280px]">
          <div className="max-w-[800px] mx-auto text-center mb-12">
            <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#eaeaea] border border-[#d4d4d8] text-[10px] font-bold uppercase tracking-[0.2em] text-[#52525b] mb-4">
              <span>Role-Based Experiences</span>
            </div>
            <h2 className="font-display text-[clamp(2.2rem,5vw,3.5rem)] font-extrabold text-black tracking-[-0.025em] leading-[1.15] mb-4">
              One Platform. Multiple Perspectives.
            </h2>
            <p className="text-[1.125rem] text-[#52525b] leading-relaxed">
              Every stakeholder sees exactly the intelligence they need from systemic executive
              oversight to daily student growth.
            </p>
          </div>

          {/* Role Pills Navigation */}
          <div className="flex flex-wrap gap-2.5 justify-center items-center mb-8" role="tablist">
            {SCHOOL_PORTAL_ROLES.map((portal, idx) => {
              const isActive = idx === portalIndex;
              const Icon = PORTAL_ICON_MAP[portal.id];
              return (
                <button
                  key={portal.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPortalIndex(idx)}
                  style={
                    isActive
                      ? {
                          background: getThemeBackground(theme),
                          borderColor: theme.primary,
                          boxShadow: `0 4px 14px ${hexToRgba(theme.primary, 0.4)}`,
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? `${buttonTextClass} -translate-y-0.5`
                      : 'bg-white border-[#e2e8f0] text-[#4b5563] hover:border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-[#1e293b]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{portal.label}</span>
                </button>
              );
            })}
          </div>

          {/* Carousel Viewport */}
          <div
            className="relative max-w-[1180px] mx-auto"
            tabIndex={0}
            aria-label="Portal Capabilities Carousel"
          >
            <button
              type="button"
              onClick={prevPortal}
              aria-label="Previous portal slide"
              className="hidden lg:flex absolute -left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white border border-[#e2e8f0] text-[#1e293b] items-center justify-center shadow-lg hover:scale-110 transition-transform z-20 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={nextPortal}
              aria-label="Next portal slide"
              className="hidden lg:flex absolute -right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white border border-[#e2e8f0] text-[#1e293b] items-center justify-center shadow-lg hover:scale-110 transition-transform z-20 cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>

            <div key={activePortal.id} className="bg-white py-4 sm:px-6 animate-panel-enter">
              <div className="space-y-6 pb-8">
                <div className="space-y-2">
                  <span
                    className="inline-block text-xs font-bold uppercase tracking-[0.04em] px-3 py-1 rounded-full border"
                    style={{
                      background: getThemeSoftSurface(theme),
                      borderColor: hexToRgba(theme.primary, 0.35),
                      color: theme.primary,
                    }}
                  >
                    {activePortal.eyebrow}
                  </span>
                  <h3 className="font-display text-2xl sm:text-[1.45rem] font-extrabold text-black">
                    {activePortal.label} Capabilities &amp; Operations
                  </h3>
                  <p className="text-[0.95rem] text-[#475569] leading-relaxed max-w-[820px]">
                    {activePortal.summary}
                  </p>
                </div>

                {/* Unboxed 2x2 Portal Functions Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-7 gap-y-5">
                  {activePortal.capabilities.map((cap, idx) => (
                    <div
                      key={cap.title}
                      className="flex items-start gap-4 py-3 px-1 transition-transform duration-200 hover:translate-x-1"
                    >
                      <div
                        className="w-[38px] h-[38px] rounded-[10px] flex items-center justify-center shrink-0 font-mono text-xs font-bold"
                        style={{
                          background: getThemeSoftSurface(theme),
                          color: theme.primary,
                        }}
                      >
                        0{idx + 1}
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display text-[0.95rem] font-bold text-black">
                          {cap.title}
                        </h4>
                        <p className="text-[0.82rem] leading-[1.45] text-[#64748b]">
                          {cap.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Caption Footer */}
              <div className="pt-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-[1.35rem] font-extrabold text-black mb-1">
                    {activePortal.label}
                  </h3>
                  <p className="text-[0.95rem] text-[#64748b] max-w-[820px] leading-relaxed">
                    {activePortal.footerNote}
                  </p>
                </div>
                <div
                  className="text-lg font-extrabold font-mono tabular-nums flex items-center gap-1.5 bg-white px-4 py-1.5 rounded-full border border-[#e2e8f0]"
                  style={{ color: theme.primary }}
                >
                  <span>{activePortal.index}</span>
                  <span className="text-[#94a3b8] font-normal">/</span>
                  <span>04</span>
                </div>
              </div>
            </div>

            {/* Dots */}
            <div className="flex items-center justify-center gap-2 mt-8">
              {SCHOOL_PORTAL_ROLES.map((portal, idx) => {
                const isActive = idx === portalIndex;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => setPortalIndex(idx)}
                    style={
                      isActive
                        ? {
                            background: theme.primary,
                            boxShadow: `0 2px 8px ${hexToRgba(theme.primary, 0.55)}`,
                          }
                        : undefined
                    }
                    className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                      isActive ? 'w-8' : 'w-2.5 bg-[#cbd5e1] hover:bg-[#94a3b8]'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Student-Based Pricing — Vertical Stack */}
      <section id="pricing" className="bg-[#FAFAFC] py-20 sm:py-28 px-4 sm:px-8 border-t border-slate-100">
        <div className="mx-auto max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Sticky Editorial Block */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-bold uppercase tracking-[0.2em] text-[#52525b]">
              Institutional Pricing
            </div>
            <h2
              className="font-display text-[clamp(2.4rem,4.6vw,3.4rem)] font-extrabold tracking-[-1.5px] leading-[1.08]"
              style={{ color: theme.primary }}
            >
              Student-Based Pricing
            </h2>
            <p className="text-[1.05rem] text-[#555555] leading-relaxed">
              Experience full platform access with a 3-day complimentary trial. Explore all Premium
              features with 3 days of complimentary access. No upfront payment required to get
              started.
            </p>

            {/* iOS Toggle Switch */}
            <div className="inline-flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeckCurrency('USD')}
                style={deckCurrency === 'USD' ? { color: theme.primary } : undefined}
                className={`text-sm font-semibold cursor-pointer ${
                  deckCurrency === 'USD' ? '' : 'text-[#a1a1aa]'
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={deckCurrency === 'PKR'}
                aria-label="Toggle currency between USD and PKR"
                onClick={() => setDeckCurrency((c) => (c === 'USD' ? 'PKR' : 'USD'))}
                style={{
                  background:
                    deckCurrency === 'PKR'
                      ? getThemeBackground(theme)
                      : hexToRgba(theme.primary, 0.24),
                }}
                className="relative w-[52px] h-[28px] rounded-full transition-colors cursor-pointer"
              >
                <span
                  className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
                    deckCurrency === 'PKR' ? 'translate-x-[24px]' : 'translate-x-0'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => setDeckCurrency('PKR')}
                style={deckCurrency === 'PKR' ? { color: theme.primary } : undefined}
                className={`text-sm font-semibold cursor-pointer ${
                  deckCurrency === 'PKR' ? '' : 'text-[#a1a1aa]'
                }`}
              >
                PKR (Rs)
              </button>
            </div>
          </div>

          {/* Right Vertical Stack of Subscription Cards */}
          <div className="lg:col-span-7 flex flex-col gap-8">
            {deckPlans.map((plan) => (
              <div
                key={plan.slug}
                style={{
                  borderColor: plan.isPremium ? theme.primary : '#E2E8F0',
                  borderTopWidth: plan.isPremium ? '2px' : '4px',
                  borderTopColor: plan.isPremium ? theme.primary : theme.primary,
                }}
                className={`rounded-3xl bg-white overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
                  plan.isPremium
                    ? 'border-2 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)]'
                    : 'border shadow-[0_14px_38px_-12px_rgba(15,23,42,0.07)]'
                }`}
              >
                {plan.isPremium ? (
                  <div
                    className={`p-7 sm:p-9 space-y-4 ${
                      theme.styleMode === 'gradient' ? 'text-white' : buttonTextClass
                    }`}
                    style={{ background: getThemeBackground(theme) }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[1px] px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-xs">
                        <Crown className="w-3.5 h-3.5" />
                        <span>{plan.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#0f172a] px-3.5 py-1 text-xs font-bold shadow-xs">
                        <Sparkles className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                        <span>Most Popular</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="flex items-end gap-2">
                        <span className="font-display text-5xl sm:text-[3.6rem] font-extrabold leading-[0.9] tracking-[-2px] tabular-nums">
                          {plan.price}
                        </span>
                        <span className="text-sm sm:text-base opacity-85 font-medium mb-1">
                          / student / month
                        </span>
                      </div>
                      <p className="text-sm font-semibold opacity-95">{plan.tagline}</p>
                    </div>
                  </div>
                ) : (
                  <div
                    className="p-7 sm:p-9 border-b border-slate-100 space-y-4"
                    style={{ background: getThemeSoftSurface(theme) }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span
                        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[1px] px-3.5 py-1.5 rounded-full bg-white border"
                        style={{
                          borderColor: hexToRgba(theme.primary, 0.35),
                          color: theme.primary,
                        }}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{plan.name}</span>
                      </span>
                      <span className="rounded-full bg-white border border-slate-200 px-3.5 py-1 text-xs font-bold text-[#0f172a]">
                        3-Day Free Trial
                      </span>
                    </div>

                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="flex items-end gap-2">
                        <span className="font-display text-5xl sm:text-[3.6rem] font-extrabold leading-[0.9] tracking-[-2px] text-[#111] tabular-nums">
                          {plan.price}
                        </span>
                        <span className="text-sm sm:text-base text-[#666] font-medium mb-1">
                          / student / month
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111]">{plan.tagline}</p>
                    </div>
                  </div>
                )}

                <div className="p-7 sm:p-9 space-y-6">
                  <p className="text-sm text-[#555] leading-relaxed">{plan.description}</p>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-[0.88rem] text-[#4a4a5e]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <span className="font-bold" style={{ color: theme.primary }}>
                          ✓
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => onOpenSchoolInquiry(plan.name)}
                    style={
                      plan.isPremium
                        ? {
                            background: getThemeBackground(theme),
                            boxShadow: `0 10px 22px -5px ${hexToRgba(theme.primary, 0.45)}`,
                          }
                        : {
                            background: theme.primary,
                            boxShadow: `0 10px 20px ${hexToRgba(theme.primary, 0.35)}`,
                          }
                    }
                    className={`w-full rounded-full py-3.5 px-6 font-bold text-sm transition-transform hover:-translate-y-0.5 cursor-pointer ${
                      plan.isPremium && theme.styleMode === 'gradient'
                        ? 'text-white'
                        : buttonTextClass
                    }`}
                  >
                    Get Started with {plan.name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Investment Calculator — Vertical Stack */}
      <section className="bg-white py-20 sm:py-24 px-4 sm:px-8 border-t border-slate-100">
        <div className="mx-auto max-w-[1200px]">
          <div className="text-center mb-14 space-y-3">
            <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-bold tracking-[-1px] text-[#0a0a0a]">
              Investment Calculator
            </h2>
            <p className="text-[#6b7280] text-[1.05rem]">
              Estimate your monthly or annual investment based on your active student population.
            </p>
          </div>

          <div className="flex flex-col gap-8 max-w-[760px] mx-auto">
            {/* Standard Calculator Card */}
            <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-8 sm:p-12 shadow-[0_20px_25px_-5px_rgba(0,0,0,0.05),0_8px_10px_-6px_rgba(0,0,0,0.02)] flex flex-col">
              <span
                className="text-xs font-bold uppercase tracking-[0.1em]"
                style={{ color: theme.primary }}
              >
                Standard Tier
              </span>

              <div className="inline-flex items-center gap-3 my-4">
                <button
                  type="button"
                  onClick={() => setStdCurrency('USD')}
                  style={stdCurrency === 'USD' ? { color: theme.primary } : undefined}
                  className={`text-xs font-semibold cursor-pointer ${
                    stdCurrency === 'USD' ? '' : 'text-[#a1a1aa]'
                  }`}
                >
                  USD
                </button>
                <button
                  type="button"
                  onClick={() => setStdCurrency((c) => (c === 'USD' ? 'PKR' : 'USD'))}
                  aria-label="Toggle Standard Currency"
                  style={{
                    background:
                      stdCurrency === 'PKR' ? theme.primary : hexToRgba(theme.primary, 0.24),
                  }}
                  className="relative w-[52px] h-[28px] rounded-full transition-colors cursor-pointer"
                >
                  <span
                    className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
                      stdCurrency === 'PKR' ? 'translate-x-[24px]' : 'translate-x-0'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setStdCurrency('PKR')}
                  style={stdCurrency === 'PKR' ? { color: theme.primary } : undefined}
                  className={`text-xs font-semibold cursor-pointer ${
                    stdCurrency === 'PKR' ? '' : 'text-[#a1a1aa]'
                  }`}
                >
                  PKR
                </button>
              </div>

              <div className="flex items-baseline gap-2 my-3">
                <span className="font-display text-5xl font-extrabold tracking-[-1.5px] text-[#111] tabular-nums">
                  {stdCurrency === 'USD' ? '$3.60' : '499 PKR'}
                </span>
                <span className="text-sm text-[#666]">/ student / month</span>
              </div>

              <p className="text-[0.95rem] text-[#52525b] leading-relaxed mb-6">
                Includes full access to the intelligence suite, all role portals, campus
                benchmarking, and early intervention tools.
              </p>

              <div className="bg-[#f8f9fa] border border-[#e5e5e5] rounded-2xl p-6 my-4 space-y-4">
                <div className="flex justify-between text-xs font-semibold text-[#111]">
                  <span>Institutional Student Population:</span>
                  <span className="font-bold tabular-nums">{stdPop} Students</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={5000}
                  step={50}
                  value={stdPop}
                  onChange={(e) => setStdPop(Number(e.target.value))}
                  aria-label="Standard Tier student count"
                  className="w-full pastel-slider cursor-pointer"
                  style={
                    {
                      background: `linear-gradient(to right, ${theme.primary} 0%, ${theme.primary} ${stdSliderProgress}%, #e2e8f0 ${stdSliderProgress}%, #e2e8f0 100%)`,
                      '--slider-accent': theme.primary,
                    } as React.CSSProperties
                  }
                />
                <div className="pt-3 border-t border-[#eaeaea] flex justify-between items-center text-sm">
                  <span className="text-[#71717a]">Estimated Term Investment:</span>
                  <span
                    className="text-xl font-extrabold font-mono tabular-nums"
                    style={{ color: theme.primary }}
                  >
                    {stdTotal}
                  </span>
                </div>
              </div>

              <div className="mt-auto pt-4">
                <button
                  type="button"
                  onClick={() => onOpenSchoolInquiry(`Standard Tier (${stdPop} Students)`)}
                  style={{
                    background: theme.primary,
                    boxShadow: `0 10px 20px ${hexToRgba(theme.primary, 0.35)}`,
                  }}
                  className={`w-full rounded-full py-3.5 px-6 font-bold text-sm inline-flex items-center justify-center gap-2 transition-transform hover:-translate-y-0.5 cursor-pointer ${buttonTextClass}`}
                >
                  <span>Choose Standard Tier</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Premium Calculator Card */}
            <div
              className="bg-white border-2 rounded-[24px] p-8 sm:p-12 shadow-[0_20px_25px_-5px_rgba(0,0,0,0.05),0_8px_10px_-6px_rgba(0,0,0,0.02)] flex flex-col"
              style={{ borderColor: theme.primary }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-bold uppercase tracking-[0.1em]"
                  style={{ color: theme.primary }}
                >
                  Premium Tier
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold"
                  style={{
                    background: getThemeSoftSurface(theme),
                    color: theme.primary,
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  Most Popular
                </span>
              </div>

              <div className="inline-flex items-center gap-3 my-4">
                <button
                  type="button"
                  onClick={() => setPremCurrency('USD')}
                  style={premCurrency === 'USD' ? { color: theme.primary } : undefined}
                  className={`text-xs font-semibold cursor-pointer ${
                    premCurrency === 'USD' ? '' : 'text-[#a1a1aa]'
                  }`}
                >
                  USD
                </button>
                <button
                  type="button"
                  onClick={() => setPremCurrency((c) => (c === 'USD' ? 'PKR' : 'USD'))}
                  aria-label="Toggle Premium Currency"
                  style={{
                    background:
                      premCurrency === 'PKR' ? theme.primary : hexToRgba(theme.primary, 0.24),
                  }}
                  className="relative w-[52px] h-[28px] rounded-full transition-colors cursor-pointer"
                >
                  <span
                    className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
                      premCurrency === 'PKR' ? 'translate-x-[24px]' : 'translate-x-0'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setPremCurrency('PKR')}
                  style={premCurrency === 'PKR' ? { color: theme.primary } : undefined}
                  className={`text-xs font-semibold cursor-pointer ${
                    premCurrency === 'PKR' ? '' : 'text-[#a1a1aa]'
                  }`}
                >
                  PKR
                </button>
              </div>

              <div className="flex items-baseline gap-2 my-3">
                <span
                  className="font-display text-5xl font-extrabold tracking-[-1.5px] tabular-nums"
                  style={{ color: theme.primary }}
                >
                  {premCurrency === 'USD' ? '$7.20' : '999 PKR'}
                </span>
                <span className="text-sm text-[#666]">/ student / month</span>
              </div>

              <p className="text-[0.95rem] text-[#52525b] leading-relaxed mb-6">
                Advanced Performance Intelligence, Early Intervention System, 5-Year Analysis, AQI,
                and organization-wide governance.
              </p>

              <div className="bg-[#f8f9fa] border border-[#e5e5e5] rounded-2xl p-6 my-4 space-y-4">
                <div className="flex justify-between text-xs font-semibold text-[#111]">
                  <span>Institutional Student Population:</span>
                  <span className="font-bold tabular-nums">{premPop} Students</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={5000}
                  step={50}
                  value={premPop}
                  onChange={(e) => setPremPop(Number(e.target.value))}
                  aria-label="Premium Tier student count"
                  className="w-full pastel-slider cursor-pointer"
                  style={
                    {
                      background: `linear-gradient(to right, ${theme.primary} 0%, ${theme.primary} ${premSliderProgress}%, #e2e8f0 ${premSliderProgress}%, #e2e8f0 100%)`,
                      '--slider-accent': theme.primary,
                    } as React.CSSProperties
                  }
                />
                <div className="pt-3 border-t border-[#eaeaea] flex justify-between items-center text-sm">
                  <span className="text-[#71717a]">Estimated Term Investment:</span>
                  <span
                    className="text-xl font-extrabold font-mono tabular-nums"
                    style={{ color: theme.primary }}
                  >
                    {premTotal}
                  </span>
                </div>
              </div>

              <div className="mt-auto pt-4">
                <button
                  type="button"
                  onClick={() => onOpenSchoolInquiry(`Premium Tier (${premPop} Students)`)}
                  style={{
                    background: getThemeBackground(theme),
                    boxShadow: `0 10px 22px -5px ${hexToRgba(theme.primary, 0.45)}`,
                  }}
                  className={`w-full rounded-full py-3.5 px-6 font-bold text-sm inline-flex items-center justify-center gap-2 transition-transform hover:-translate-y-0.5 cursor-pointer ${
                    theme.styleMode === 'gradient' ? 'text-white' : buttonTextClass
                  }`}
                >
                  <span>Choose Premium Tier</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PUBLIC CAMPUS LEADERBOARD (Exact optimusorien.com Section) */}
      <section id="find-school-teaser" className="bg-white py-12 sm:py-16 px-4">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-wrap justify-between items-start gap-5 mb-6">
            <div>
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2.5 border text-[#0f172a]"
                style={{
                  background: hexToRgba(theme.primary, 0.22),
                  borderColor: theme.primary,
                }}
              >
                <Award className="w-3.5 h-3.5" />
                <span>PUBLIC CAMPUS LEADERBOARD</span>
              </div>
              <h2 className="font-display text-[clamp(1.5rem,2.8vw,2.2rem)] font-extrabold tracking-[-0.02em] leading-[1.2] text-black mb-2">
                Find Top Performing Campuses on Optimus Orien
              </h2>
              <p className="text-sm sm:text-base text-[#64748b] max-w-[750px] leading-relaxed">
                Parents and prospective families can discover registered institutions ranked by
                verified Academic Quality Index (AQI), curriculum boards, and facilities.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onSwitchToTeachers}
                style={{ borderColor: theme.primary }}
                className="inline-flex items-center gap-2 bg-white text-[#0f172a] border-[1.5px] px-4 py-2.5 rounded-[10px] font-bold text-sm cursor-pointer hover:bg-slate-50"
              >
                <span>Browse Tutor Directory</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCity(null);
                  setSearchQuery('');
                  setShowAllLeaderboard((prev) => !prev);
                }}
                style={{
                  background: theme.primary,
                  boxShadow: `0 4px 14px ${hexToRgba(theme.primary, 0.45)}`,
                }}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] font-bold text-sm cursor-pointer ${buttonTextClass}`}
              >
                <span>Explore Full Leaderboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setShowAllLeaderboard(true);
            }}
            className="flex gap-2 bg-white p-2 rounded-xl border-[1.5px] border-[#cbd5e1] mb-4 items-center"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#64748b] absolute left-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by school name, city (e.g. Lahore, Islamabad), or curriculum board..."
                className="w-full bg-transparent border-none outline-none text-[#0f172a] pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              style={{ background: theme.primary }}
              className={`px-5 h-9 rounded-lg font-bold text-sm cursor-pointer whitespace-nowrap ${buttonTextClass}`}
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-2 flex-wrap text-sm">
            <span className="text-[#64748b] font-medium">Popular locations:</span>
            {POPULAR_LOCATIONS.map((city) => {
              const isSelected = selectedCity === city;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => setSelectedCity((prev) => (prev === city ? null : city))}
                  style={
                    isSelected
                      ? { background: theme.primary, borderColor: theme.primary }
                      : undefined
                  }
                  className={`px-3 py-1 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
                    isSelected
                      ? buttonTextClass
                      : 'bg-white border-[#cbd5e1] text-[#475569] hover:border-slate-400'
                  }`}
                >
                  {city}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowMethodology((prev) => !prev)}
              style={{ color: theme.primary }}
              className="ml-auto underline text-xs sm:text-sm font-semibold cursor-pointer"
            >
              How We Compute Rankings
            </button>
          </div>

          {showMethodology && (
            <div className="mt-4 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] p-4 text-sm text-[#0f172a]">
              <strong className="block mb-1">Academic Quality Index (AQI) Methodology</strong>
              Rankings combine verified term assessment consistency, campus attendance regularity,
              early intervention completion rate, and faculty grade submission punctuality across
              registered campuses.
            </div>
          )}

          {shouldShowResults && (
            <div className="mt-5 space-y-2.5">
              {filteredCampuses.length === 0 ? (
                <p className="text-sm text-[#64748b] py-4">No registered campuses match your filter.</p>
              ) : (
                filteredCampuses.map((campus) => (
                  <div
                    key={campus.rank}
                    className="rounded-xl bg-[#f8fafc] border border-[#e2e8f0] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-slate-200 tabular-nums"
                        style={{ color: theme.primary }}
                      >
                        #{campus.rank}
                      </span>
                      <div>
                        <p className="font-display text-sm font-bold text-[#0f172a]">{campus.name}</p>
                        <p className="text-xs text-[#64748b]">
                          {campus.city} · {campus.board} · {campus.highlights}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#059669] bg-white border border-[#d1fae5] px-3 py-1 rounded-full self-start sm:self-center">
                      {campus.aqi}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* 6. Dark 3-Column FAQ Grid (Exact optimusorien.com Section) */}
      <section id="faq" className="bg-[#110d1e] text-white py-24 px-4 sm:px-10">
        <div className="mx-auto max-w-[1400px]">
          <div className="text-center mb-14 sm:mb-16">
            <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-semibold tracking-[-1px] text-white">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
            {SCHOOL_FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqs.includes(idx);
              return (
                <div
                  key={item.question}
                  className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                    isOpen
                      ? 'bg-white/[0.06] border-[#6f42c1]/60 shadow-[0_10px_30px_rgba(111,66,193,0.12)]'
                      : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    className="w-full text-left p-6 flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-[1.05rem] font-medium text-white leading-[1.4]">
                      {item.question}
                    </span>
                    <span
                      className="shrink-0 mt-0.5"
                      style={{ color: isOpen ? theme.primary : '#a8b2c1' }}
                    >
                      {isOpen ? <Minus className="w-[18px] h-[18px]" /> : <Plus className="w-[18px] h-[18px]" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-6 text-[0.95rem] text-[#94a3b8] leading-[1.7]">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Giant Wordmark Section (Exact optimusorien.com Section) */}
      <section className="bg-white py-20 sm:py-24 overflow-hidden flex justify-center items-center" aria-label="Brand Wordmark">
        <h2 className="font-display text-[clamp(36px,8vw,136px)] font-black tracking-[-0.06em] text-[#1a1a1a] leading-[0.82] uppercase select-none text-center">
          OPTIMUS ORIEN
        </h2>
      </section>
    </div>
  );
};
