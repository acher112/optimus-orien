import React, { useState } from 'react';
import { Check, CheckCircle2, Crown, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { BASIC_FEATURES, PREMIUM_FEATURES } from '../data/landingData';
import {
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

interface PricingSectionProps {
  theme: AudienceThemeConfig;
  onSelectPlan: (plan: 'basic' | 'premium') => void;
}

type Currency = 'PKR' | 'USD';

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
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.68;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ theme, onSelectPlan }) => {
  const [currency, setCurrency] = useState<Currency>('PKR');

  const buttonTextClass = isLightHex(theme.primary) ? 'text-[#0f172a]' : 'text-white';

  const plans = [
    {
      slug: 'basic' as const,
      name: 'Basic Plan',
      price: currency === 'PKR' ? 'Rs 399' : '$1.45',
      equivalent: currency === 'PKR' ? '≈ $1.45 USD / month' : '≈ Rs 399 PKR / month',
      limitLabel: '50 Students Allowed',
      meterText: '50 / 50 Max',
      meterWidth: '50%',
      tagline: 'Complete Independent Workspace',
      description:
        'Everything an independent tutor needs to manage up to 50 enrolled students at one flat monthly rate.',
      features: BASIC_FEATURES,
      isPremium: false,
      ctaLabel: 'Start Basic 30-Day Trial',
    },
    {
      slug: 'premium' as const,
      name: 'Premium Plan',
      price: currency === 'PKR' ? 'Rs 599' : '$2.15',
      equivalent: currency === 'PKR' ? '≈ $2.15 USD / month' : '≈ Rs 599 PKR / month',
      limitLabel: 'Unlimited Accounts',
      meterText: 'Unlimited Students',
      meterWidth: '100%',
      tagline: 'Unlimited Growth & Advanced Intelligence',
      description:
        'Unlimited student accounts allowed with zero per-student charges, plus advanced analytics, parent meetings, and test scheduling.',
      features: PREMIUM_FEATURES,
      isPremium: true,
      ctaLabel: 'Start Premium 30-Day Trial',
    },
  ];

  return (
    <section id="pricing" className="bg-[#FAFAFC] py-20 sm:py-28 px-4 sm:px-8 border-t border-slate-100">
      <div className="mx-auto max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left Sticky Editorial Column */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-bold uppercase tracking-[0.2em] text-[#52525b]">
            Flat Monthly Pricing
          </div>

          <h2
            className="font-display text-[clamp(2.25rem,4.5vw,3.35rem)] font-extrabold tracking-[-1.2px] leading-[1.08]"
            style={{ color: theme.primary }}
          >
            Simple, Flat Monthly Pricing
          </h2>

          <p className="text-base sm:text-[1.05rem] text-[#52525b] leading-relaxed">
            No per-student charges. Every student and parent portal stays 100% free — pick the
            plan that fits your roster and explore everything for 30 days at no cost.
          </p>

          {/* iOS Currency Toggle */}
          <div className="inline-flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setCurrency('PKR')}
              style={currency === 'PKR' ? { color: theme.primary } : undefined}
              className={`text-sm font-semibold cursor-pointer ${
                currency === 'PKR' ? '' : 'text-[#a1a1aa]'
              }`}
            >
              PKR (Rs)
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={currency === 'USD'}
              aria-label="Toggle currency between PKR and USD"
              onClick={() => setCurrency((c) => (c === 'PKR' ? 'USD' : 'PKR'))}
              style={{
                background:
                  currency === 'USD'
                    ? getThemeBackground(theme)
                    : hexToRgba(theme.primary, 0.24),
              }}
              className="relative w-[52px] h-[28px] rounded-full transition-colors cursor-pointer"
            >
              <span
                className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
                  currency === 'USD' ? 'translate-x-[24px]' : 'translate-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              style={currency === 'USD' ? { color: theme.primary } : undefined}
              className={`text-sm font-semibold cursor-pointer ${
                currency === 'USD' ? '' : 'text-[#a1a1aa]'
              }`}
            >
              USD ($)
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-2.5 shadow-2xs">
            {[
              'Full 30-day complimentary trial on both plans',
              'Zero fees for enrolled students or parents',
              'Export marks & attendance anytime',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-xs sm:text-sm text-[#475569]">
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: theme.primary }} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Vertical Stack of Subscription Cards */}
        <div className="lg:col-span-7 flex flex-col gap-8">
          {plans.map((plan) => (
            <div
              key={plan.slug}
              style={{
                borderColor: plan.isPremium ? theme.primary : '#E2E8F0',
              }}
              className={`rounded-3xl bg-white overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
                plan.isPremium
                  ? 'border-2 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)]'
                  : 'border shadow-[0_14px_38px_-12px_rgba(15,23,42,0.07)]'
              }`}
            >
              {/* Card Header */}
              {plan.isPremium ? (
                <div
                  className={`p-7 sm:p-9 space-y-4 ${buttonTextClass}`}
                  style={{ background: getThemeBackground(theme) }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[1px] px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-xs">
                      <Crown className="w-3.5 h-3.5" />
                      <span>{plan.name}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#0f172a] px-3.5 py-1 text-xs font-bold shadow-xs">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                      <span>Most Popular · {plan.limitLabel}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <div>
                      <div className="flex items-end gap-2">
                        <span className="font-display text-4xl sm:text-[3.4rem] font-extrabold leading-[0.92] tracking-[-2px] tabular-nums">
                          {plan.price}
                        </span>
                        <span className="text-sm sm:text-base opacity-85 font-medium mb-1">
                          / month
                        </span>
                      </div>
                      <p className="text-xs font-semibold opacity-90 mt-1.5">{plan.equivalent}</p>
                    </div>
                    <p className="text-sm font-semibold opacity-95 max-w-xs">{plan.tagline}</p>
                  </div>
                </div>
              ) : (
                <div
                  className="p-7 sm:p-9 border-b border-slate-100 space-y-4"
                  style={{
                    background: getThemeSoftSurface(theme),
                    borderTopWidth: '4px',
                    borderTopColor: theme.primary,
                  }}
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
                      {plan.limitLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <div>
                      <div className="flex items-end gap-2">
                        <span className="font-display text-4xl sm:text-[3.4rem] font-extrabold leading-[0.92] tracking-[-2px] text-[#0f172a] tabular-nums">
                          {plan.price}
                        </span>
                        <span className="text-sm sm:text-base text-[#64748b] font-medium mb-1">
                          / month
                        </span>
                      </div>
                      <p className="text-xs font-semibold mt-1.5" style={{ color: theme.primary }}>
                        {plan.equivalent}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-[#0f172a] max-w-xs">{plan.tagline}</p>
                  </div>
                </div>
              )}

              {/* Card Body */}
              <div className="p-7 sm:p-9 space-y-6">
                <p className="text-sm text-[#475569] leading-relaxed">{plan.description}</p>

                {/* Student Capacity Meter */}
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-[#0f172a]">
                      <Users className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                      Student Allowance
                    </span>
                    <span className="font-mono font-bold" style={{ color: theme.primary }}>
                      {plan.meterText}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: plan.meterWidth,
                        background: getThemeBackground(theme),
                      }}
                    />
                  </div>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 text-xs sm:text-sm text-[#475569]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: theme.primary }}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan.slug)}
                  style={
                    plan.isPremium
                      ? {
                          background: getThemeBackground(theme),
                          boxShadow: `0 8px 20px ${hexToRgba(theme.primary, 0.35)}`,
                        }
                      : {
                          borderColor: theme.primary,
                          color: theme.primary,
                        }
                  }
                  className={`w-full rounded-xl py-3.5 px-6 font-bold text-sm transition-all cursor-pointer ${
                    plan.isPremium
                      ? `${buttonTextClass} hover:opacity-95`
                      : 'bg-white border-2 hover:bg-slate-50'
                  }`}
                >
                  {plan.ctaLabel}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
