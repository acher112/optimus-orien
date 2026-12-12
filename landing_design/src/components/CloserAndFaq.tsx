import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Minus, Plus, Sparkles } from 'lucide-react';
import { FAQ_ITEMS } from '../data/landingData';
import { IllustrationFrame } from './IllustrationFrame';
import {
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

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

interface CloserAndFaqProps {
  theme: AudienceThemeConfig;
  onOpenTrial: (plan?: 'basic' | 'premium') => void;
}

export const CloserAndFaq: React.FC<CloserAndFaqProps> = ({ theme, onOpenTrial }) => {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const toggleFaq = (idx: number) => {
    setOpenIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const buttonTextClass = isLightHex(theme.primary) ? 'text-[#0f172a]' : 'text-white';

  return (
    <>
      {/* Editorial 3D Closer Showcase */}
      <section className="bg-white py-16 sm:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-[1200px]">
          <div
            className="rounded-[28px] border p-6 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center shadow-[0_20px_50px_-15px_rgba(15,23,42,0.06)]"
            style={{
              background: getThemeSoftSurface(theme),
              borderColor: hexToRgba(theme.primary, 0.24),
            }}
          >
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#475569]">
                <Sparkles className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                <span>Ready in Under 5 Minutes</span>
              </div>

              <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-[-0.025em] text-[#0f172a] leading-[1.1] text-balance">
                Independent. Powerful. Affordable.
              </h2>

              <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-xl">
                No school required. No institutional gatekeeping. Just you, your students, and a
                professional workspace parents immediately trust.
              </p>

              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm font-semibold text-[#0f172a]">
                {[
                  '30-day complimentary trial',
                  'Auto-generated parent logins',
                  'Early alerts for struggling learners',
                ].map((point) => (
                  <span key={point} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: theme.primary }} />
                    <span>{point}</span>
                  </span>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenTrial('premium')}
                  style={{
                    background: getThemeBackground(theme),
                    boxShadow: `0 10px 24px ${hexToRgba(theme.primary, 0.35)}`,
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-full hover:opacity-95 font-semibold text-sm sm:text-base px-8 py-3.5 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${buttonTextClass}`}
                >
                  <span>Start Free 30-Day Trial</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <IllustrationFrame
                src="/src/assets/images/analytics_aid_3d_1796983143920.jpg"
                alt="3D cartoon illustration of an educator mentoring a student toward academic growth"
                className="border border-white/80 shadow-md aspect-[4/3]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Dark 3-Column FAQ Grid (Matches For Schools Sophistication) */}
      <section id="faq" className="bg-[#110d1e] text-white py-24 px-4 sm:px-10">
        <div className="mx-auto max-w-[1400px]">
          <div className="text-center space-y-3 mb-14 sm:mb-16">
            <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[10px] font-bold uppercase tracking-[0.2em] text-[#cbd5e1]">
              Common Questions
            </span>
            <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-semibold tracking-[-1px] text-white">
              Frequently Asked Questions
            </h2>
            <p className="text-sm sm:text-base text-[#94a3b8] max-w-xl mx-auto">
              Everything you need to know before starting your free 30-day teaching workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndices.includes(idx);
              return (
                <div
                  key={item.question}
                  className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                    isOpen
                      ? 'bg-white/[0.06] border-[#6f42c1]/60 shadow-[0_10px_30px_rgba(111,66,193,0.14)]'
                      : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    className="w-full text-left p-6 flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-[1.03rem] font-medium text-white leading-[1.45]">
                      {item.question}
                    </span>
                    <span
                      className="shrink-0 mt-0.5"
                      style={{ color: isOpen ? theme.primary : '#a8b2c1' }}
                    >
                      {isOpen ? (
                        <Minus className="w-[18px] h-[18px]" />
                      ) : (
                        <Plus className="w-[18px] h-[18px]" />
                      )}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-6 text-[0.94rem] text-[#94a3b8] leading-[1.7]">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Giant Brand Wordmark Section (Matches For Schools Signature) */}
      <section
        className="bg-white py-20 sm:py-24 overflow-hidden flex justify-center items-center"
        aria-label="Brand Wordmark"
      >
        <h2 className="font-display text-[clamp(36px,8vw,136px)] font-black tracking-[-0.06em] text-[#1a1a1a] leading-[0.82] uppercase select-none text-center">
          OPTIMUS ORIEN
        </h2>
      </section>
    </>
  );
};
