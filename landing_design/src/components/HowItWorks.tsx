import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  KeyRound,
  Pause,
  Play,
  Share2,
  UserPlus,
} from 'lucide-react';
import { STEPS } from '../data/landingData';
import {
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

interface HowItWorksProps {
  theme: AudienceThemeConfig;
}

const STEP_ACCENTS = [
  { bg: '#EEF2FF', text: '#4F46E5', border: '#C7D2FE' },
  { bg: '#FFF7ED', text: '#EA580C', border: '#FED7AA' },
  { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0' },
  { bg: '#F0F9FF', text: '#0284C7', border: '#BAE6FD' },
  { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A' },
];

export const HowItWorks: React.FC<HowItWorksProps> = ({ theme }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STEPS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  const activeStep = STEPS[activeIndex];

  return (
    <section id="how-it-works" className="bg-[#FAFAFC] py-20 sm:py-24 border-y border-slate-100">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-bold uppercase tracking-[0.2em] text-[#52525b]">
              Guided Onboarding Workflow
            </span>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-[-0.025em] text-[#0f172a] text-balance">
              How It Works — Set Up in Under 5 Minutes
            </h2>
            <div
              className="h-1.5 w-20 rounded-full"
              style={{ background: getThemeBackground(theme) }}
            />
            <p className="text-base text-[#475569]">
              No IT setup. No institutional approval. Follow five clear steps to launch your
              private teaching workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAutoPlay((p) => !p)}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 hover:border-slate-300 px-4 py-2.5 text-xs font-semibold text-[#0f172a] shadow-2xs self-start md:self-auto cursor-pointer whitespace-nowrap shrink-0"
          >
            {autoPlay ? (
              <>
                <Pause className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                <span>Pause Tour</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" style={{ color: theme.primary }} />
                <span>Auto-Play Steps</span>
              </>
            )}
          </button>
        </div>

        {/* Interactive Split Stepper + Morphing 3D Visual Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Clickable 5-Step List */}
          <div className="lg:col-span-5 space-y-2.5">
            {STEPS.map((step, idx) => {
              const isActive = idx === activeIndex;
              const accent = STEP_ACCENTS[idx % STEP_ACCENTS.length];
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setAutoPlay(false);
                  }}
                  style={
                    isActive
                      ? {
                          borderColor: theme.primary,
                          background: '#FFFFFF',
                          boxShadow: `0 12px 28px -10px ${hexToRgba(theme.primary, 0.25)}`,
                        }
                      : undefined
                  }
                  className={`w-full text-left rounded-2xl border p-4 transition-all duration-200 flex items-start gap-3.5 cursor-pointer ${
                    isActive
                      ? '-translate-y-0.5'
                      : 'bg-white/75 border-slate-200/80 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-9 h-9 rounded-xl font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums transition-colors"
                    style={
                      isActive
                        ? { background: getThemeBackground(theme), color: '#FFFFFF' }
                        : { background: accent.bg, color: accent.text, border: `1px solid ${accent.border}` }
                    }
                  >
                    {step.number}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0f172a]">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed mt-0.5">
                      {step.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Dynamic Visual Preview Stage */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] overflow-hidden flex flex-col justify-between">
            <div
              className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between"
              style={{ background: getThemeSoftSurface(theme) }}
            >
              <span className="font-display text-sm font-bold text-[#0f172a]">
                Step {activeStep.number} · {activeStep.title}
              </span>
              <span
                className="font-mono text-xs font-bold tabular-nums bg-white px-3 py-1 rounded-full border border-slate-200"
                style={{ color: theme.primary }}
              >
                0{activeIndex + 1} / 0{STEPS.length}
              </span>
            </div>

            <div key={activeStep.number} className="p-6 sm:p-9 flex-1 flex flex-col justify-center animate-panel-enter">
              {activeIndex === 0 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ background: getThemeSoftSurface(theme), color: theme.primary }}
                    >
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="font-display text-lg font-bold text-[#0f172a]">Class 7 Workspace</p>
                      <p className="text-xs text-[#475569]">3 Subjects organized under one unified roster</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { subj: 'Physics', code: 'PHY-7A', students: '28 Students', bg: '#EEF2FF', accent: '#4F46E5' },
                      { subj: 'Maths', code: 'MTH-7A', students: '28 Students', bg: '#ECFDF5', accent: '#059669' },
                      { subj: 'Biology', code: 'BIO-7A', students: '24 Students', bg: '#FFF7ED', accent: '#EA580C' },
                    ].map((s) => (
                      <div
                        key={s.code}
                        className="rounded-2xl border border-slate-200 p-4 space-y-1.5"
                        style={{ background: s.bg }}
                      >
                        <p className="font-mono text-[11px] font-bold" style={{ color: s.accent }}>
                          {s.code}
                        </p>
                        <p className="font-display text-base font-bold text-[#0f172a]">{s.subj}</p>
                        <p className="text-xs text-[#475569]">{s.students}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeIndex === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ background: getThemeSoftSurface(theme), color: theme.primary }}
                    >
                      <UserPlus className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="font-display text-lg font-bold text-[#0f172a]">
                        Instant Student Enrolment
                      </p>
                      <p className="text-xs text-[#475569]">
                        Usernames and passcodes generated automatically on add
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {[
                      { name: 'Amina Khan', user: 'amina.oo74', status: 'Credentials Ready' },
                      { name: 'Zayan Raza', user: 'zayan.oo91', status: 'Credentials Ready' },
                      { name: 'Hamza Ali', user: 'hamza.oo42', status: 'Credentials Ready' },
                    ].map((row) => (
                      <div
                        key={row.user}
                        className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-sm font-bold text-[#0f172a]">{row.name}</p>
                          <p className="font-mono text-xs text-[#475569]">{row.user}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-full">
                          <KeyRound className="w-3.5 h-3.5" />
                          {row.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeIndex === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-white">
                    <img
                      src="/src/assets/images/parent_handover_3d_1796983144254.jpg"
                      alt="3D illustration of a parent and child viewing report cards on a tablet"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover aspect-[4/3]"
                    />
                  </div>
                  <div className="sm:col-span-7 space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <Share2 className="w-5 h-5 shrink-0" style={{ color: theme.primary }} />
                      <p className="font-display text-base font-bold text-[#0f172a]">
                        Send Credentials &amp; Boost Credibility
                      </p>
                    </div>
                    <div
                      className="rounded-2xl border p-4 space-y-2.5"
                      style={{
                        background: getThemeSoftSurface(theme),
                        borderColor: hexToRgba(theme.primary, 0.25),
                      }}
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.primary }}>
                        Parent Handover Message
                      </p>
                      <p className="text-xs sm:text-sm text-[#0f172a] leading-relaxed">
                        “Hello! Amina Khan is enrolled in <strong>Class 7</strong>. Everything for
                        her marks, attendance, and homework is live at <strong>optimusorien.com</strong>{' '}
                        (<span className="font-mono font-bold">amina.oo74</span> /{' '}
                        <span className="font-mono font-bold">8492-KX</span>).”
                      </p>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Builds instant parent trust · Saves hours</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeIndex === 3 && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-display text-lg font-bold text-[#0f172a]">
                        Daily Attendance, Homework &amp; Marks
                      </p>
                      <p className="text-xs text-[#475569]">
                        Everything updates student &amp; parent portals in real time
                      </p>
                    </div>
                    <span
                      className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669]"
                    >
                      96% Present
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'Attendance Marked', val: '27 / 28', color: '#059669' },
                      { label: 'Homework Collected', val: '25 / 28', color: '#0284C7' },
                      { label: 'Quiz #4 Average', val: '18.2 / 20', color: theme.primary },
                    ].map((card) => (
                      <div key={card.label} className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4">
                        <p className="text-xs text-[#475569]">{card.label}</p>
                        <p
                          className="font-display text-xl font-extrabold mt-1 tabular-nums"
                          style={{ color: card.color }}
                        >
                          {card.val}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeIndex === 4 && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-white">
                    <img
                      src="/src/assets/images/analytics_aid_3d_1796983143920.jpg"
                      alt="3D illustration of a teacher helping a student achieve upward academic growth"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover aspect-[4/3]"
                    />
                  </div>
                  <div className="sm:col-span-7 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <BarChart3 className="w-5 h-5" style={{ color: theme.primary }} />
                      <div>
                        <p className="font-display text-base font-bold text-[#0f172a]">
                          Live Mastery &amp; Timely Aid
                        </p>
                        <p className="text-xs text-[#475569]">
                          Spot rising stars and support struggling learners early
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {[
                        { subject: 'Class 7 · Maths Mastery', pct: 91 },
                        { subject: 'Class 7 · Physics Mastery', pct: 86 },
                        { subject: 'Class 8 · Biology Mastery', pct: 84 },
                      ].map((bar) => (
                        <div key={bar.subject} className="space-y-1.5">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-[#0f172a]">{bar.subject}</span>
                            <span className="font-mono tabular-nums" style={{ color: theme.primary }}>
                              {bar.pct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${bar.pct}%`,
                                background: getThemeBackground(theme),
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Progress Indicator Strip */}
            <div className="px-6 py-3.5 bg-[#F8FAFC] border-t border-slate-100 flex items-center gap-2">
              {STEPS.map((s, idx) => (
                <button
                  key={s.number}
                  type="button"
                  aria-label={`Jump to step ${s.number}`}
                  onClick={() => {
                    setActiveIndex(idx);
                    setAutoPlay(false);
                  }}
                  className="flex-1 h-1.5 rounded-full transition-all cursor-pointer"
                  style={{
                    background:
                      idx <= activeIndex ? getThemeBackground(theme) : '#E2E8F0',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
