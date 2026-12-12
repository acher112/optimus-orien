import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  LayoutGrid,
  Megaphone,
  MessageCircleQuestion,
  Star,
} from 'lucide-react';
import { TEACHER_CAPABILITIES } from '../data/landingData';
import { IllustrationFrame } from './IllustrationFrame';
import {
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

type PortalTab = 'teacher' | 'student';

const INITIAL_STUDENT_TASKS = [
  { id: 'hw1', title: 'Physics: Motion Numericals #4', due: 'Due Tomorrow', done: true },
  { id: 'hw2', title: 'Maths: Quadratic Practice Sheet', due: 'Due Friday', done: false },
  { id: 'hw3', title: 'Biology: Cell Diagram Upload', due: 'Due Monday', done: false },
];

const SAMPLE_MARKS = [
  {
    name: 'Amina Khan',
    mark: '19 / 20',
    pct: 95,
    rate: '100% Attendance',
    note: 'Strong mastery in kinematics',
    needsAid: false,
  },
  {
    name: 'Zayan Raza',
    mark: '17 / 20',
    pct: 85,
    rate: '96% Attendance',
    note: 'Solid progress, review unit conversions',
    needsAid: false,
  },
  {
    name: 'Hamza Ali',
    mark: '11 / 20',
    pct: 55,
    rate: '78% Attendance',
    note: 'Highlighted in Teacher & Parent portals for timely revision aid',
    needsAid: true,
  },
];

const CAPABILITY_COLORS = [
  { bg: '#EEF2FF', text: '#4F46E5' },
  { bg: '#ECFDF5', text: '#059669' },
  { bg: '#FFF7ED', text: '#EA580C' },
  { bg: '#F0F9FF', text: '#0284C7' },
];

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

interface PortalsShowcaseProps {
  theme: AudienceThemeConfig;
}

export const PortalsShowcase: React.FC<PortalsShowcaseProps> = ({ theme }) => {
  const [activeTab, setActiveTab] = useState<PortalTab>('teacher');
  const [tasks, setTasks] = useState(INITIAL_STUDENT_TASKS);
  const [marksPublished, setMarksPublished] = useState(false);
  const [selectedStudentIdx, setSelectedStudentIdx] = useState(0);

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((task) => (task.id === id ? { ...task, done: !task.done } : task))
    );
  };

  const activeStudent = SAMPLE_MARKS[selectedStudentIdx];
  const buttonTextClass = isLightHex(theme.primary) ? 'text-[#0f172a]' : 'text-white';
  const toggleTab = () => setActiveTab((prev) => (prev === 'teacher' ? 'student' : 'teacher'));

  return (
    <section id="portals" className="bg-white py-20 sm:py-24 px-4 sm:px-6">
      <div className="mx-auto max-w-[1280px]">
        {/* Header matching For Schools editorial rhythm */}
        <div className="max-w-[780px] mx-auto text-center mb-12">
          <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#eaeaea] border border-[#d4d4d8] text-[10px] font-bold uppercase tracking-[0.2em] text-[#52525b] mb-4">
            <span>Role-Based Experiences</span>
          </div>
          <h2 className="font-display text-[clamp(2.1rem,4.6vw,3.35rem)] font-extrabold text-black tracking-[-0.025em] leading-[1.12] mb-4">
            Two Portals. One Ecosystem.
          </h2>
          <p className="text-[1.05rem] sm:text-[1.125rem] text-[#52525b] leading-relaxed">
            You run your classes from the Teacher Studio. Every student and parent receives a calm,
            organized portal with real-time progress and timely support highlights.
          </p>
        </div>

        {/* Role Pills Navigation */}
        <div className="flex flex-wrap gap-3 justify-center items-center mb-10" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'teacher'}
            onClick={() => setActiveTab('teacher')}
            style={
              activeTab === 'teacher'
                ? {
                    background: getThemeBackground(theme),
                    borderColor: theme.primary,
                    boxShadow: `0 6px 18px ${hexToRgba(theme.primary, 0.35)}`,
                  }
                : undefined
            }
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'teacher'
                ? `${buttonTextClass} -translate-y-0.5`
                : 'bg-white border-[#e2e8f0] text-[#4b5563] hover:border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-[#0f172a]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Teacher Studio</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'student'}
            onClick={() => setActiveTab('student')}
            style={
              activeTab === 'student'
                ? {
                    background: getThemeBackground(theme),
                    borderColor: theme.primary,
                    boxShadow: `0 6px 18px ${hexToRgba(theme.primary, 0.35)}`,
                  }
                : undefined
            }
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'student'
                ? `${buttonTextClass} -translate-y-0.5`
                : 'bg-white border-[#e2e8f0] text-[#4b5563] hover:border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-[#0f172a]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Student &amp; Parent Portal</span>
          </button>
        </div>

        {/* Carousel Viewport with Prev/Next Arrows & Slide Counter */}
        <div className="relative max-w-[1180px] mx-auto">
          <button
            type="button"
            onClick={toggleTab}
            aria-label="Previous portal view"
            className="hidden lg:flex absolute -left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white border border-[#e2e8f0] text-[#0f172a] items-center justify-center shadow-lg hover:scale-110 transition-transform z-20 cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={toggleTab}
            aria-label="Next portal view"
            className="hidden lg:flex absolute -right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white border border-[#e2e8f0] text-[#0f172a] items-center justify-center shadow-lg hover:scale-110 transition-transform z-20 cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {activeTab === 'teacher' ? (
            <div
              key="teacher-panel"
              className="rounded-[28px] bg-white border border-slate-200/90 p-6 sm:p-10 shadow-[0_20px_55px_-15px_rgba(15,23,42,0.08)] space-y-8 animate-panel-enter"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-slate-100 pb-8">
                <div className="lg:col-span-7 space-y-4">
                  <span
                    className="inline-block text-xs font-bold uppercase tracking-[0.06em] px-3 py-1 rounded-full border"
                    style={{
                      background: getThemeSoftSurface(theme),
                      borderColor: hexToRgba(theme.primary, 0.35),
                      color: theme.primary,
                    }}
                  >
                    Private Command Centre
                  </span>
                  <h3 className="font-display text-2xl sm:text-[1.75rem] font-extrabold text-black leading-tight">
                    Teacher Studio Capabilities &amp; Operations
                  </h3>
                  <p className="text-[0.95rem] text-[#475569] leading-relaxed">
                    Everything organized by class and subject, ready before your next lesson begins.
                    Publish quiz scores to parents with one tap or spotlight students who need
                    early support.
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setMarksPublished((prev) => !prev)}
                      style={
                        marksPublished
                          ? undefined
                          : {
                              borderColor: hexToRgba(theme.primary, 0.4),
                              color: theme.primary,
                            }
                      }
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold border-2 transition-all cursor-pointer shrink-0 ${
                        marksPublished
                          ? 'bg-[#ECFDF5] text-[#059669] border-[#10B981]'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {marksPublished ? 'Quiz #4 Marks Published to Portals' : 'Publish Quiz #4 Marks'}
                      </span>
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-5">
                  <IllustrationFrame
                    src="/src/assets/images/analytics_aid_3d_1796983143920.jpg"
                    alt="3D cartoon illustration of an educator guiding a student with upward progress visuals"
                    className="border border-slate-200/80 aspect-[4/3] shadow-sm"
                  />
                </div>
              </div>

              {/* Unboxed 2x2 Capability Grid matching For Schools refinement */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                {TEACHER_CAPABILITIES.map((cap, idx) => {
                  const icons = [LayoutGrid, BarChart3, ClipboardList, FileCheck2];
                  const Icon = icons[idx];
                  const colorStyle = CAPABILITY_COLORS[idx % CAPABILITY_COLORS.length];
                  return (
                    <div
                      key={cap.title}
                      className="flex items-start gap-4 py-2 transition-transform duration-200 hover:translate-x-1"
                    >
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          background: colorStyle.bg,
                          color: colorStyle.text,
                        }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display text-base font-bold text-black">{cap.title}</h4>
                        <p className="text-[0.86rem] text-[#64748b] leading-relaxed">
                          {cap.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Marks & Submission Preview Strip */}
              <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4" style={{ color: theme.primary }} />
                    <span className="font-display text-sm font-bold text-[#0f172a]">
                      Class 7 · Physics Marks Entry Grid
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#475569]">
                    Portal Visibility:{' '}
                    <strong className={marksPublished ? 'text-[#10B981]' : 'text-[#EA580C]'}>
                      {marksPublished ? 'Live in Student & Parent Portals' : 'Draft in Teacher Studio'}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SAMPLE_MARKS.map((student, idx) => {
                    const isSelected = idx === selectedStudentIdx;
                    return (
                      <button
                        key={student.name}
                        type="button"
                        onClick={() => setSelectedStudentIdx(idx)}
                        style={
                          isSelected
                            ? { borderColor: theme.primary, background: '#FFFFFF' }
                            : undefined
                        }
                        className={`text-left rounded-xl border px-4 py-3 flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'shadow-xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-[#0f172a]">{student.name}</p>
                            {student.needsAid && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 rounded-full">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Needs Aid
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#64748b]">{student.rate}</p>
                        </div>
                        <span
                          className="font-mono text-sm font-bold tabular-nums"
                          style={{ color: theme.primary }}
                        >
                          {student.mark}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                  <span className="text-[#475569]">
                    Selected Insight for <strong className="text-[#0f172a]">{activeStudent.name}</strong>:{' '}
                    {activeStudent.note}
                  </span>
                  <div className="flex items-center gap-2.5 min-w-[160px]">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${activeStudent.pct}%`,
                          background: getThemeBackground(theme),
                        }}
                      />
                    </div>
                    <span className="font-mono font-bold tabular-nums" style={{ color: theme.primary }}>
                      {activeStudent.pct}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Caption Footer */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
                <div>
                  <h4 className="font-display text-lg font-extrabold text-black">Teacher Studio</h4>
                  <p className="text-sm text-[#64748b]">
                    Multi-subject rosters, instant attendance, marks grids, and automated parent
                    credential handovers.
                  </p>
                </div>
                <div
                  className="text-base font-extrabold font-mono tabular-nums flex items-center gap-1.5 bg-white px-4 py-1.5 rounded-full border border-[#e2e8f0]"
                  style={{ color: theme.primary }}
                >
                  <span>01</span>
                  <span className="text-[#94a3b8] font-normal">/</span>
                  <span>02</span>
                </div>
              </div>
            </div>
          ) : (
            <div
              key="student-panel"
              className="rounded-[28px] bg-white border border-slate-200/90 p-6 sm:p-10 shadow-[0_20px_55px_-15px_rgba(15,23,42,0.08)] space-y-8 animate-panel-enter"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-slate-100 pb-8">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className="inline-block text-xs font-bold uppercase tracking-[0.06em] px-3 py-1 rounded-full border"
                      style={{
                        background: getThemeSoftSurface(theme),
                        borderColor: hexToRgba(theme.primary, 0.35),
                        color: theme.primary,
                      }}
                    >
                      Family &amp; Learner Transparency
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-3 py-1 rounded-full">
                      <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#FBBF24]" />
                      <span>3 New Teacher Stickers</span>
                    </span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-[1.75rem] font-extrabold text-black leading-tight">
                    Student &amp; Parent Portal — Clean, Calm &amp; Transparent
                  </h3>
                  <p className="text-[0.95rem] text-[#475569] leading-relaxed">
                    Once you share their login credentials, parents and students see everything in
                    one place—grades, homework, attendance, and highlighted support alerts whenever
                    a learner needs timely aid.
                  </p>
                </div>
                <div className="lg:col-span-5">
                  <IllustrationFrame
                    src="/src/assets/images/students_3d_group_1796983144945.jpg"
                    alt="3D cartoon illustration of male and female students learning joyfully around a digital tablet"
                    className="border border-slate-200/80 aspect-[16/10] shadow-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-base font-bold text-[#0f172a]">
                      Homework &amp; Deadlines
                    </h4>
                    <span
                      className="text-xs font-bold tabular-nums"
                      style={{ color: theme.primary }}
                    >
                      {tasks.filter((t) => t.done).length}/{tasks.length} Done
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {tasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className="w-full text-left rounded-xl bg-white hover:bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-3 transition-colors cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                            task.done
                              ? 'bg-[#10B981] border-[#10B981] text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {task.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <div>
                          <p
                            className={`text-xs font-semibold ${
                              task.done ? 'line-through text-[#94A3B8]' : 'text-[#0f172a]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-[11px] text-[#64748b]">{task.due}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-base font-bold text-[#0f172a]">
                      Published Grades &amp; Timetable
                    </h4>
                    <Calendar className="w-4 h-4" style={{ color: theme.primary }} />
                  </div>
                  <div className="space-y-2.5">
                    <div className="rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] px-3.5 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-[#0f172a]">Physics Quiz #4</p>
                        <p className="text-[11px] text-[#475569]">Great conceptual clarity!</p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#059669] tabular-nums">
                        19/20
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] px-3.5 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-[#0f172a]">Maths Algebra Test</p>
                        <p className="text-[11px] text-[#475569]">Review question #7 steps</p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#EA580C] tabular-nums">
                        23/25
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
                      <p className="text-xs font-semibold text-[#0f172a]">
                        Next Class: Today at 4:30 PM
                      </p>
                      <p className="text-[11px] text-[#64748b]">Class 7 · Physics &amp; Maths</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-base font-bold text-[#0f172a]">
                      Noticeboard &amp; Doubt Q&amp;A
                    </h4>
                    <Megaphone className="w-4 h-4" style={{ color: theme.primary }} />
                  </div>
                  <div className="space-y-2.5">
                    <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5">
                      <p className="text-[11px] font-bold text-[#B45309] mb-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Timely Support Highlight</span>
                      </p>
                      <p className="text-xs text-[#0f172a]">
                        Algebra Word Problems dipped below 60% — extra practice sheet unlocked for
                        timely revision.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F0F9FF] border border-[#E0F2FE] px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold text-[#0284C7] mb-0.5">Announcement</p>
                      <p className="text-xs text-[#0f172a]">
                        Friday revision session moves to 5:00 PM. Bring your lab notebook.
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 space-y-1.5">
                      <div
                        className="flex items-center gap-1.5 text-[11px] font-semibold"
                        style={{ color: theme.primary }}
                      >
                        <MessageCircleQuestion className="w-3.5 h-3.5" />
                        <span>Doubt Board · Answered</span>
                      </div>
                      <p className="text-xs text-[#0f172a]">
                        “Why is acceleration negative during upward throw?”
                      </p>
                      <p className="text-[11px] text-[#475569]">
                        Teacher reply: Gravity acts downward opposite to upward velocity.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Caption Footer */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
                <div>
                  <h4 className="font-display text-lg font-extrabold text-black">
                    Student &amp; Parent Portal
                  </h4>
                  <p className="text-sm text-[#64748b]">
                    Zero extra cost for families — complete transparency into marks, homework, and
                    early revision support.
                  </p>
                </div>
                <div
                  className="text-base font-extrabold font-mono tabular-nums flex items-center gap-1.5 bg-white px-4 py-1.5 rounded-full border border-[#e2e8f0]"
                  style={{ color: theme.primary }}
                >
                  <span>02</span>
                  <span className="text-[#94a3b8] font-normal">/</span>
                  <span>02</span>
                </div>
              </div>
            </div>
          )}

          {/* Carousel Dots */}
          <div className="flex items-center justify-center gap-2 mt-8">
            {(['teacher', 'student'] as PortalTab[]).map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  aria-label={`Switch to ${tab} portal`}
                  onClick={() => setActiveTab(tab)}
                  style={
                    isActive
                      ? {
                          background: theme.primary,
                          boxShadow: `0 2px 8px ${hexToRgba(theme.primary, 0.5)}`,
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
  );
};
