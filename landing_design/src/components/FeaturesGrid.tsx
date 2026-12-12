import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  Check,
  ClipboardCheck,
  FileText,
  GraduationCap,
  KeyRound,
  Megaphone,
  MessageCircleQuestion,
  Share2,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { FEATURES, FeatureItem } from '../data/landingData';
import { IllustrationFrame } from './IllustrationFrame';
import {
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

const ICON_MAP: Record<FeatureItem['iconName'], React.ComponentType<{ className?: string }>> = {
  BookOpen,
  KeyRound,
  ClipboardCheck,
  CalendarCheck2,
  FileText,
  BarChart3,
  Megaphone,
  MessageCircleQuestion,
  Award,
  Users,
  GraduationCap,
  Share2,
};

const ORB_ACCENTS: Record<number, { ring: string; glow: string; icon: string }> = {
  1: { ring: 'rgba(129, 140, 248, 0.35)', glow: 'rgba(99, 102, 241, 0.22)', icon: '#A5B4FC' },
  2: { ring: 'rgba(251, 146, 60, 0.38)', glow: 'rgba(249, 115, 22, 0.22)', icon: '#FDBA74' },
  3: { ring: 'rgba(52, 211, 153, 0.38)', glow: 'rgba(16, 185, 129, 0.22)', icon: '#6EE7B7' },
  4: { ring: 'rgba(56, 189, 248, 0.38)', glow: 'rgba(14, 165, 233, 0.22)', icon: '#7DD3FC' },
  5: { ring: 'rgba(251, 191, 36, 0.38)', glow: 'rgba(245, 158, 11, 0.22)', icon: '#FDE68A' },
  6: { ring: 'rgba(192, 132, 252, 0.42)', glow: 'rgba(168, 85, 247, 0.24)', icon: '#D8B4FE' },
  7: { ring: 'rgba(251, 191, 36, 0.38)', glow: 'rgba(245, 158, 11, 0.22)', icon: '#FCD34D' },
  8: { ring: 'rgba(56, 189, 248, 0.38)', glow: 'rgba(14, 165, 233, 0.22)', icon: '#7DD3FC' },
  9: { ring: 'rgba(244, 114, 182, 0.38)', glow: 'rgba(236, 72, 153, 0.22)', icon: '#F9A8D4' },
  10: { ring: 'rgba(251, 146, 60, 0.38)', glow: 'rgba(249, 115, 22, 0.22)', icon: '#FDBA74' },
  11: { ring: 'rgba(52, 211, 153, 0.38)', glow: 'rgba(16, 185, 129, 0.22)', icon: '#6EE7B7' },
  12: { ring: 'rgba(45, 212, 191, 0.38)', glow: 'rgba(20, 184, 166, 0.22)', icon: '#5EEAD4' },
};

type SubjectKey = 'physics' | 'maths' | 'biology';

const SUBJECT_CURVES: Record<
  SubjectKey,
  {
    label: string;
    avg: string;
    delta: string;
    submission: string;
    points: string;
    area: string;
    nodes: { x: number; y: number; label: string }[];
  }
> = {
  physics: {
    label: 'Physics',
    avg: '87.4%',
    delta: '+6.2% vs last term',
    submission: '94%',
    points: '20,96 76,82 132,86 188,58 244,44 300,26',
    area: '20,96 76,82 132,86 188,58 244,44 300,26 300,120 20,120',
    nodes: [
      { x: 20, y: 96, label: 'Wk 1' },
      { x: 76, y: 82, label: 'Wk 2' },
      { x: 132, y: 86, label: 'Wk 3' },
      { x: 188, y: 58, label: 'Wk 4' },
      { x: 244, y: 44, label: 'Wk 5' },
      { x: 300, y: 26, label: 'Wk 6' },
    ],
  },
  maths: {
    label: 'Maths',
    avg: '91.0%',
    delta: '+8.5% vs last term',
    submission: '97%',
    points: '20,100 76,88 132,68 188,60 244,34 300,18',
    area: '20,100 76,88 132,68 188,60 244,34 300,18 300,120 20,120',
    nodes: [
      { x: 20, y: 100, label: 'Wk 1' },
      { x: 76, y: 88, label: 'Wk 2' },
      { x: 132, y: 68, label: 'Wk 3' },
      { x: 188, y: 60, label: 'Wk 4' },
      { x: 244, y: 34, label: 'Wk 5' },
      { x: 300, y: 18, label: 'Wk 6' },
    ],
  },
  biology: {
    label: 'Biology',
    avg: '84.8%',
    delta: '+4.9% vs last term',
    submission: '91%',
    points: '20,90 76,94 132,74 188,66 244,50 300,32',
    area: '20,90 76,94 132,74 188,66 244,50 300,32 300,120 20,120',
    nodes: [
      { x: 20, y: 90, label: 'Wk 1' },
      { x: 76, y: 94, label: 'Wk 2' },
      { x: 132, y: 74, label: 'Wk 3' },
      { x: 188, y: 66, label: 'Wk 4' },
      { x: 244, y: 50, label: 'Wk 5' },
      { x: 300, y: 32, label: 'Wk 6' },
    ],
  },
};

type FeatureCategory = 'all' | 'operations' | 'engagement' | 'analytics';

const FEATURE_CATEGORIES: Record<FeatureCategory, { label: string; ids: number[] }> = {
  all: { label: 'All 12 Modules', ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  operations: { label: 'Classroom Ops', ids: [1, 2, 4, 12] },
  engagement: { label: 'Parent & Student Sync', ids: [7, 8, 9, 10, 11] },
  analytics: { label: 'Analytics & Early Aid', ids: [3, 5, 6] },
};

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

interface FeaturesGridProps {
  theme: AudienceThemeConfig;
}

export const FeaturesGrid: React.FC<FeaturesGridProps> = ({ theme }) => {
  const [activeSubject, setActiveSubject] = useState<SubjectKey>('physics');
  const [attendanceList, setAttendanceList] = useState([
    { id: 's1', name: 'Amina Khan', present: true },
    { id: 's2', name: 'Zayan Raza', present: true },
    { id: 's3', name: 'Sara Malik', present: true },
    { id: 's4', name: 'Hamza Ali', present: false },
  ]);
  const [slipIndex, setSlipIndex] = useState(0);
  const [slipSent, setSlipSent] = useState(false);
  const [stickersAwarded, setStickersAwarded] = useState(14);
  const [activeCategory, setActiveCategory] = useState<FeatureCategory>('all');

  const sampleSlips = [
    { student: 'Amina Khan', classLabel: 'Class 7 · Physics & Maths', user: 'amina.oo74', pass: '8492-KX' },
    { student: 'Zayan Raza', classLabel: 'Class 7 · Physics & Maths', user: 'zayan.oo91', pass: '5318-MP' },
    { student: 'Sara Malik', classLabel: 'Class 8 · Biology', user: 'sara.oo38', pass: '7740-RT' },
  ];

  const activeSlip = sampleSlips[slipIndex];
  const presentCount = attendanceList.filter((s) => s.present).length;
  const attendancePct = Math.round((presentCount / attendanceList.length) * 100);
  const curve = SUBJECT_CURVES[activeSubject];
  const visibleFeatures = FEATURES.filter((f) => FEATURE_CATEGORIES[activeCategory].ids.includes(f.id));
  const buttonTextClass = isLightHex(theme.primary) ? 'text-[#0f172a]' : 'text-white';

  const toggleAttendance = (id: string) => {
    setAttendanceList((prev) =>
      prev.map((s) => (s.id === id ? { ...s, present: !s.present } : s))
    );
  };

  return (
    <section id="features" className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 space-y-20">
        {/* 1. Editorial 3D Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#f4f4f5] border border-[#e4e4e7] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#52525b]">
              <Sparkles className="w-3.5 h-3.5" style={{ color: theme.primary }} />
              <span>Private Teaching Workspace</span>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[3.1rem] font-extrabold tracking-[-0.025em] text-[#0f172a] leading-[1.08] text-balance">
                Everything a Private Teacher Needs — Crafted for Excellence
              </h2>
              <div
                className="h-1.5 w-24 rounded-full"
                style={{ background: getThemeBackground(theme) }}
              />
            </div>

            <p className="text-base sm:text-[1.0625rem] text-[#475569] leading-relaxed max-w-xl">
              Enrol a student once and send their auto-generated credentials straight to their
              parents — from that moment on, every mark, attendance log, and progress update lives
              in one professional portal.
            </p>

            {/* Dual Selling-Point Highlight Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div
                className="rounded-2xl border p-4 space-y-1.5"
                style={{
                  background: getThemeSoftSurface(theme),
                  borderColor: hexToRgba(theme.primary, 0.22),
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shadow-2xs"
                    style={{ color: theme.primary }}
                  >
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <h3 className="font-display text-sm font-bold text-[#0f172a]">
                    Instant Parent Credibility
                  </h3>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Auto-create student accounts &amp; send credentials to parents in one tap — saving
                  hours every week.
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFFBEB]/80 border border-[#FDE68A] p-4 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-white text-[#D97706] flex items-center justify-center shadow-2xs">
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                  <h3 className="font-display text-sm font-bold text-[#0f172a]">
                    Timely Support Alerts
                  </h3>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Struggling students are automatically highlighted in both Teacher Studio and Parents’
                  Portal for early aid.
                </p>
              </div>
            </div>

            {/* Clean 4-Metric Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[
                { value: '12 Tools', label: 'Unified studio' },
                { value: '< 5 Mins', label: 'Class setup' },
                { value: 'Real-Time', label: 'Cloud sync' },
                { value: 'Free', label: 'Parent portal' },
              ].map((stat) => (
                <div
                  key={stat.value}
                  className="rounded-2xl bg-[#F8FAFC] border border-slate-200/90 px-4 py-3"
                >
                  <p
                    className="font-display text-lg font-extrabold tabular-nums"
                    style={{ color: theme.primary }}
                  >
                    {stat.value}
                  </p>
                  <p className="text-[11px] font-medium text-[#64748B]">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-[28px] p-2 bg-gradient-to-br from-slate-100 via-white to-slate-100 border border-slate-200/80 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.1)]">
              <IllustrationFrame
                src="/src/assets/images/teacher_3d_studio_1796983143217.jpg"
                alt="3D cartoon illustration of an educator organizing floating classroom tools and analytics"
                className="rounded-[22px] border-0 aspect-[16/10]"
              />
            </div>
          </div>
        </div>

        {/* 2. Signature Dark Rounded Features Showcase (Matches For Schools Visual Drama) */}
        <div
          className="rounded-[24px] px-6 py-14 sm:px-12 sm:py-18 text-white shadow-[0_25px_50px_-12px_rgba(30,18,68,0.42)]"
          style={{ background: 'linear-gradient(180deg, #000000 0%, #1e1244 100%)' }}
        >
          <div className="max-w-3xl mx-auto text-center space-y-4 mb-10">
            <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-[10px] font-bold uppercase tracking-[0.2em] text-[#cbd5e1]">
              12 Integrated Modules
            </span>
            <h3 className="font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-semibold tracking-[-0.025em] text-white">
              One Studio. Twelve Powerful Modules.
            </h3>
            <p className="text-sm sm:text-base text-[#aeb1b8] max-w-2xl mx-auto">
              Switch between workflow pillars to inspect every capability built for independent
              tutors and small academies.
            </p>
          </div>

          {/* Segmented Dark Category Tabs */}
          <div className="flex justify-center mb-12">
            <div
              role="tablist"
              aria-label="Filter teacher modules"
              className="inline-flex flex-wrap justify-center items-center gap-1.5 p-1.5 rounded-full bg-white/[0.06] border border-white/15 backdrop-blur-md"
            >
              {(Object.keys(FEATURE_CATEGORIES) as FeatureCategory[]).map((cat) => {
                const isSelected = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveCategory(cat)}
                    style={
                      isSelected
                        ? {
                            background: getThemeBackground(theme),
                            boxShadow: `0 4px 16px ${hexToRgba(theme.primary, 0.45)}`,
                          }
                        : undefined
                    }
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected ? buttonTextClass : 'text-[#cbd5e1] hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {FEATURE_CATEGORIES[cat].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dark Feature Cards with Colorful Frosted Circular Icon Orbs */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-11">
            {visibleFeatures.map((feature) => {
              const Icon = ICON_MAP[feature.iconName];
              const accent = ORB_ACCENTS[feature.id] || ORB_ACCENTS[1];
              const num = String(feature.id).padStart(2, '0');
              return (
                <article
                  key={feature.id}
                  className="group flex flex-col items-start gap-4 p-4 rounded-2xl transition-colors duration-200 hover:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className="w-[72px] h-[72px] rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-105 shrink-0"
                      style={{
                        background: `radial-gradient(circle at 30% 30%, ${accent.glow}, rgba(255,255,255,0.03))`,
                        border: `1.5px solid ${accent.ring}`,
                        boxShadow: `0 10px 28px -8px ${accent.glow}`,
                        color: accent.icon,
                      }}
                    >
                      <Icon className="w-8 h-8" />
                    </div>
                    <span className="font-mono text-xs font-bold tracking-widest text-white/40 group-hover:text-white/75 transition-colors">
                      MODULE {num}
                    </span>
                  </div>
                  <div>
                    <h4 className="font-display text-lg sm:text-xl font-semibold text-white mb-2">
                      {feature.title}
                    </h4>
                    <p className="text-[0.92rem] text-[#aeb1b8] leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* 3. Interactive Live Workspace Bento */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: theme.primary }}>
                Interactive Workspace Preview
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f172a]">
                Live Tools You Can Test Right Here
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#64748B]">
              Switch subjects, mark attendance, or send a live parent handover slip
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bento 1 (7 cols): Interactive Mastery Curve & Struggling Student Alert */}
            <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-[0_14px_40px_rgba(15,23,42,0.05)] flex flex-col justify-between space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center border"
                    style={{
                      background: getThemeSoftSurface(theme),
                      borderColor: hexToRgba(theme.primary, 0.25),
                      color: theme.primary,
                    }}
                  >
                    <TrendingUp className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-display text-lg font-bold text-[#0f172a]">
                      Visual Class Analytics
                    </h4>
                    <p className="text-xs text-[#64748B]">6-week mastery trajectory by subject</p>
                  </div>
                </div>

                {/* Subject Switcher */}
                <div className="inline-flex items-center p-1 rounded-xl bg-[#F8FAFC] border border-slate-200">
                  {(['physics', 'maths', 'biology'] as SubjectKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveSubject(key)}
                      style={
                        activeSubject === key
                          ? { background: getThemeBackground(theme) }
                          : undefined
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        activeSubject === key
                          ? `${buttonTextClass} shadow-xs`
                          : 'text-[#475569] hover:text-[#0f172a]'
                      }`}
                    >
                      {SUBJECT_CURVES[key].label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{
                  background: getThemeSoftSurface(theme),
                  borderColor: hexToRgba(theme.primary, 0.18),
                }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-3xl font-extrabold text-[#0f172a] tabular-nums">
                      {curve.avg}
                    </span>
                    <span className="text-xs font-semibold text-[#10B981]">{curve.delta}</span>
                  </div>
                  <span className="text-xs font-medium text-[#475569] tabular-nums">
                    Homework Submission: <strong className="text-[#0f172a]">{curve.submission}</strong>
                  </span>
                </div>

                <svg viewBox="0 0 320 125" className="w-full h-32 overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="teacherCurveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={theme.primary} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={theme.primary} stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {[30, 60, 90].map((y) => (
                    <line
                      key={y}
                      x1="16"
                      y1={y}
                      x2="306"
                      y2={y}
                      stroke="#CBD5E1"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                  ))}
                  <polygon points={curve.area} fill="url(#teacherCurveGrad)" />
                  <polyline
                    fill="none"
                    stroke={theme.primary}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={curve.points}
                  />
                  {curve.nodes.map((n) => (
                    <g key={n.label}>
                      <circle cx={n.x} cy={n.y} r="5" fill="#FFFFFF" stroke={theme.primary} strokeWidth="2.5" />
                      <text
                        x={n.x}
                        y="120"
                        textAnchor="middle"
                        className="fill-[#64748B] text-[9px] font-mono"
                      >
                        {n.label}
                      </text>
                    </g>
                  ))}
                </svg>

                {/* Struggling Student Timely Aid Banner */}
                <div className="rounded-xl bg-white border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                    <div>
                      <span className="font-bold text-[#B45309]">Needs Timely Aid:</span>{' '}
                      <span className="font-semibold text-[#0f172a]">Hamza Ali</span>{' '}
                      <span className="text-[#475569]">· Quiz trend -14%</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 rounded-full">
                    Highlighted in Teacher &amp; Parent Portals
                  </span>
                </div>
              </div>
            </div>

            {/* Bento 2 (5 cols): Live Cloud Attendance Register */}
            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-[0_14px_40px_rgba(15,23,42,0.05)] flex flex-col justify-between space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center border"
                    style={{
                      background: getThemeSoftSurface(theme),
                      borderColor: hexToRgba(theme.primary, 0.25),
                      color: theme.primary,
                    }}
                  >
                    <CalendarCheck2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-display text-lg font-bold text-[#0f172a]">
                      Cloud Attendance Register
                    </h4>
                    <p className="text-xs text-[#64748B]">Tap any student to toggle status</p>
                  </div>
                </div>
                <span
                  className="font-mono text-sm font-extrabold tabular-nums px-2.5 py-1 rounded-full border border-slate-200 bg-[#F8FAFC]"
                  style={{ color: theme.primary }}
                >
                  {attendancePct}%
                </span>
              </div>

              <div className="space-y-2.5">
                {attendanceList.map((student) => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => toggleAttendance(student.id)}
                    className="w-full rounded-xl bg-[#F8FAFC] hover:bg-slate-100/80 border border-slate-200 px-4 py-2.5 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-[#0f172a]">{student.name}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        student.present
                          ? 'bg-[#ECFDF5] text-[#059669]'
                          : 'bg-[#FFFBEB] text-[#D97706]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {student.present ? 'Present' : 'Absent'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-medium text-[#64748B]">
                  <span>Synced to Student &amp; Parent Portals</span>
                  <span className="font-mono font-bold text-[#0f172a]">
                    {presentCount}/{attendanceList.length} Present
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${attendancePct}%`,
                      background: getThemeBackground(theme),
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Bento 3 (5 cols): One-Click Parent Portal Handover + 3D Parent/Student Visual */}
            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-[0_14px_40px_rgba(15,23,42,0.05)] flex flex-col justify-between space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-16 h-14 rounded-2xl overflow-hidden border border-slate-200 shrink-0 bg-white">
                  <img
                    src="/src/assets/images/parent_handover_3d_1796983144254.jpg"
                    alt="3D illustration of a parent and student viewing portal progress together"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h4 className="font-display text-lg font-bold text-[#0f172a]">
                    One-Click Parent Portal Handover
                  </h4>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Send auto-generated credentials to parents — save hours &amp; boost credibility
                  </p>
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  background: getThemeSoftSurface(theme),
                  borderColor: hexToRgba(theme.primary, 0.22),
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0f172a]">{activeSlip.student}</span>
                  <span className="text-[#475569]">{activeSlip.classLabel}</span>
                </div>
                <p className="text-[11px] text-[#475569] leading-relaxed">
                  “From today, everything for {activeSlip.student.split(' ')[0]}—marks, homework,
                  and attendance—is live in your portal.”
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-white border border-slate-200 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-[#64748B]">Username</p>
                    <p className="font-mono text-xs font-bold text-[#0f172a]">{activeSlip.user}</p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-[#64748B]">Passcode</p>
                    <p className="font-mono text-xs font-bold text-[#0f172a]">{activeSlip.pass}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSlipIndex((prev) => (prev + 1) % sampleSlips.length);
                    setSlipSent(false);
                  }}
                  className="flex-1 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-[#0f172a] py-2.5 px-3 transition-colors cursor-pointer"
                >
                  Next Student
                </button>
                <button
                  type="button"
                  onClick={() => setSlipSent(true)}
                  style={{ background: slipSent ? '#10B981' : getThemeBackground(theme) }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold py-2.5 px-3 transition-all cursor-pointer ${
                    slipSent ? 'text-white' : buttonTextClass
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{slipSent ? 'Sent to WhatsApp' : 'Send Slip'}</span>
                </button>
              </div>
            </div>

            {/* Bento 4 (7 cols): Doubt Board & Sticker Recognition Studio */}
            <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-[0_14px_40px_rgba(15,23,42,0.05)] flex flex-col justify-between space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center border"
                    style={{
                      background: getThemeSoftSurface(theme),
                      borderColor: hexToRgba(theme.primary, 0.25),
                      color: theme.primary,
                    }}
                  >
                    <Sparkles className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-display text-lg font-bold text-[#0f172a]">
                      Doubt Board &amp; Motivation Stickers
                    </h4>
                    <p className="text-xs text-[#64748B]">
                      Answer questions privately and award progress stickers
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#0f172a] bg-[#F8FAFC] border border-slate-200 px-3 py-1 rounded-full tabular-nums">
                  {stickersAwarded} Stickers Today
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                  <p className="text-xs font-bold" style={{ color: theme.primary }}>
                    Student Doubt · Class 7 Physics
                  </p>
                  <p className="text-xs font-semibold text-[#0f172a]">
                    “Why does displacement become zero in a round trip?”
                  </p>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Teacher reply: Because displacement only measures the shortest straight path from
                    start to end position.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 flex flex-col justify-between space-y-3">
                  <p className="text-xs font-bold text-[#0f172a]">Tap to Award a Sticker</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Concept Star', color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
                      { label: '100% Streak', color: '#10B981', bg: '#ECFDF5', border: '#A7F3D0' },
                      { label: 'Top Focus', color: '#6366F1', bg: '#EEF2FF', border: '#C7D2FE' },
                    ].map((sticker) => (
                      <button
                        key={sticker.label}
                        type="button"
                        onClick={() => setStickersAwarded((c) => c + 1)}
                        style={{
                          backgroundColor: sticker.bg,
                          borderColor: sticker.border,
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold text-[#0f172a] transition-transform active:scale-95 hover:scale-102 cursor-pointer"
                      >
                        <Award className="w-3.5 h-3.5" style={{ color: sticker.color }} />
                        <span>{sticker.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
