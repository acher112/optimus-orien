import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, SlidersHorizontal, Bell, BookOpen, Calendar as CalIcon, Award,
  FileText, Clock, CheckCircle2, Plus, Trash2, Play, Pause, RotateCcw,
  Flame, Target, Sparkles, Download, ChevronLeft, ChevronRight, ArrowRight,
  GraduationCap, Star, Layers, Timer, Check, FolderOpen, Megaphone,
  HelpCircle, UploadCloud, Users, MoreHorizontal, TrendingUp, ShieldCheck, AlertCircle
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip, CartesianGrid
} from 'recharts';
import { Avatar } from '../components/Avatar';
import { request } from '../api';

export interface StudentViewProps {
  dashboard: any;
  userName: string;
  notify: (msg: string) => void;
  onRefresh: () => void;
  onSelectTab: (tab: string) => void;
  onOpenSubmitHw: (hw: any) => void;
}

const TODO_COLORS: Record<string, string> = {
  teal: '#2dd4bf',
  amber: '#facc15',
  rose: '#f43f5e',
  blue: '#3b82f6',
  purple: '#8b5cf6',
};

const SUBJECT_PASTELS = [
  { bg: '#eef2ff', border: '#c7d2fe', text: '#3730a3', badge: '#4f46e5' },
  { bg: '#fff1f2', border: '#fecdd3', text: '#9f1239', badge: '#f43f5e' },
  { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46', badge: '#10b981' },
  { bg: '#fffbeb', border: '#fde68a', text: '#92400e', badge: '#f59e0b' },
  { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af', badge: '#3b82f6' },
  { bg: '#faf5ff', border: '#e9d5ff', text: '#6b21a8', badge: '#8b5cf6' },
];

function formatShortDate(raw?: string | null) {
  if (!raw) return 'Soon';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getMonthDayParts(raw?: string | null) {
  const d = raw ? new Date(raw) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  return {
    mon: valid.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: valid.getDate(),
    weekday: valid.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
  };
}

// Desk Study Illustration SVG matching Screenshot 1 hero graphic
const DeskStudentIllustration: React.FC = () => (
  <svg width="185" height="130" viewBox="0 0 210 150" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    {/* Lamp */}
    <path d="M28 112V48L44 34" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M40 28L58 42L45 48L35 35Z" fill="#0ea5e9" />
    <path d="M48 45L64 72H35L45 46Z" fill="#e0f2fe" opacity="0.6" />
    {/* Plant pot */}
    <rect x="24" y="112" width="22" height="22" rx="4" fill="#6366f1" />
    <path d="M35 112C30 98 22 96 22 96C26 105 32 108 35 112Z" fill="#ec4899" />
    <path d="M35 112C35 94 38 88 38 88C42 97 38 106 35 112Z" fill="#a855f7" />
    <path d="M35 112C42 100 49 98 49 98C45 106 40 109 35 112Z" fill="#ec4899" />
    {/* Student seated */}
    <circle cx="115" cy="40" r="14" fill="#fdba74" />
    <path d="M101 38C101 26 112 20 123 23C130 25 132 34 128 40C124 33 116 30 108 33L101 38Z" fill="#9a3412" />
    <circle cx="129" cy="34" r="7" fill="#9a3412" />
    {/* Sweater */}
    <path d="M96 58C96 52 103 49 115 49C127 49 134 52 134 58L138 86H92L96 58Z" fill="#6366f1" />
    {/* Pants */}
    <path d="M94 86H136L144 124H128L118 96L104 124H88L94 86Z" fill="#e11d48" />
    {/* Laptop */}
    <path d="M68 86H95L101 70H74L68 86Z" fill="#1e293b" />
    <rect x="65" y="86" width="38" height="4" rx="2" fill="#475569" />
    {/* Desk */}
    <rect x="18" y="88" width="160" height="7" rx="3.5" fill="#f59e0b" />
    <rect x="34" y="95" width="7" height="39" rx="2" fill="#d97706" />
    <rect x="155" y="95" width="7" height="39" rx="2" fill="#d97706" />
    {/* Small mug */}
    <rect x="128" y="76" width="12" height="12" rx="2" fill="#38bdf8" />
    <path d="M140 79H143C144.5 79 145 81 145 82.5C145 84 144.5 85 143 85H140" stroke="#0284c7" strokeWidth="2" />
  </svg>
);

// SVG Circular Multi-Segment Ring matching Screenshot 1
const MultiSegmentGpaRing: React.FC<{ gpa: number | null; pct: number | null; assessmentsCount: number }> = ({
  gpa,
  pct,
  assessmentsCount,
}) => {
  const displayVal = gpa !== null ? gpa.toFixed(1) : '--';
  const scorePct = pct !== null ? Math.min(100, Math.max(8, pct)) : 65;
  const r = 52;
  const c = 2 * Math.PI * r;
  const blueLen = c * Math.min(0.68, (scorePct / 100) * 0.72);
  const greenLen = c * 0.16;
  const amberLen = c * 0.10;

  return (
    <div style={{ position: 'relative', width: 146, height: 146, flexShrink: 0, display: 'grid', placeItems: 'center' }}>
      <svg width="146" height="146" viewBox="0 0 132 132" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="66" cy="66" r={r} stroke="#eef2ff" strokeWidth="13" fill="none" />
        <circle
          cx="66"
          cy="66"
          r={r}
          stroke="#3b82f6"
          strokeWidth="13"
          fill="none"
          strokeDasharray={`${blueLen} ${c}`}
          strokeLinecap="round"
        />
        <circle
          cx="66"
          cy="66"
          r={r}
          stroke="#10b981"
          strokeWidth="13"
          fill="none"
          strokeDasharray={`${greenLen} ${c}`}
          strokeDashoffset={-(blueLen + 6)}
          strokeLinecap="round"
        />
        <circle
          cx="66"
          cy="66"
          r={r}
          stroke="#facc15"
          strokeWidth="13"
          fill="none"
          strokeDasharray={`${amberLen} ${c}`}
          strokeDashoffset={-(blueLen + greenLen + 12)}
          strokeLinecap="round"
        />
      </svg>
      <div style={{ position: 'absolute', textAlign: 'center' }}>
        <div style={{ fontSize: 30, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)', lineHeight: 1 }}>{displayVal}</div>
        <div style={{ fontSize: 10.5, fontWeight: 600, color: '#7b8794', marginTop: 4 }}>Your current GPA</div>
      </div>
      {/* Dark Tooltip Callout */}
      <div style={{
        position: 'absolute',
        top: -8,
        right: -28,
        background: '#334155',
        color: '#ffffff',
        fontSize: 10.5,
        fontWeight: 700,
        padding: '6px 10px',
        borderRadius: 8,
        boxShadow: '0 6px 14px rgba(15, 23, 42, 0.18)',
        whiteSpace: 'nowrap',
        lineHeight: 1.25,
      }}>
        {pct !== null ? `${pct}% overall avg` : 'Ready to grade'}
        <div style={{ fontSize: 9.5, color: '#cbd5e1', fontWeight: 500 }}>
          {assessmentsCount} graded item{assessmentsCount === 1 ? '' : 's'}
        </div>
      </div>
    </div>
  );
};

// Semi-circle Gauge SVG matching Screenshots 6 & 8
const SemiGauge: React.FC<{ value: number; max?: number; color: string; centerText: string; subText?: string }> = ({
  value,
  max = 100,
  color,
  centerText,
  subText,
}) => {
  const pct = Math.min(1, Math.max(0, value / (max || 1)));
  const r = 42;
  const arcLen = Math.PI * r;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: 112, height: 68 }}>
        <svg width="112" height="68" viewBox="0 0 112 68">
          <path
            d="M 14 58 A 42 42 0 0 1 98 58"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 14 58 A 42 42 0 0 1 98 58"
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${arcLen * pct} ${arcLen}`}
          />
        </svg>
        <div style={{ position: 'absolute', bottom: 2, left: 0, right: 0, textAlign: 'center', fontSize: 20, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>
          {centerText}
        </div>
      </div>
      {subText && <div style={{ fontSize: 11, color: '#7b8794', marginTop: 2, fontWeight: 600 }}>{subText}</div>}
    </div>
  );
};

/* ============================================================================
   1. DASHBOARD HOME VIEW (Screenshots 1, 6, 8)
   ============================================================================ */
export const StudentDashboardView: React.FC<StudentViewProps> = ({
  dashboard,
  userName,
  notify,
  onRefresh,
  onSelectTab,
  onOpenSubmitHw,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [scorecardPeriod, setScorecardPeriod] = useState<'Day' | 'Week' | 'Month'>('Week');

  // Add Task Modal state
  const [showAddTodo, setShowAddTodo] = useState(false);
  const [todoTitle, setTodoTitle] = useState('');
  const [todoNotes, setTodoNotes] = useState('');
  const [todoDueLabel, setTodoDueLabel] = useState('by Tomorrow');
  const [todoColor, setTodoColor] = useState<'teal' | 'amber' | 'rose' | 'blue' | 'purple'>('teal');
  const [savingTodo, setSavingTodo] = useState(false);

  const firstName = (dashboard?.student_name || userName || 'Student').split(' ')[0];
  const classrooms: any[] = dashboard?.classrooms || [];
  const upcomingHw: any[] = dashboard?.upcoming_homework || [];
  const upcomingTests: any[] = dashboard?.upcoming_tests || [];
  const recentGrades: any[] = dashboard?.recent_grades || [];
  const todos: any[] = dashboard?.todos || [];
  const stickers: any[] = dashboard?.stickers || [];
  const announcements: any[] = dashboard?.announcements || [];
  const routine = dashboard?.study_routine || {};
  const unreadAnnCount = announcements.filter((a: any) => !a.viewed).length;
  const unreadNotifCount = Number(dashboard?.unread_notifications_count || 0);
  const unreadCount = unreadAnnCount + unreadNotifCount;

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classrooms;
    return classrooms.filter(
      (c: any) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.subject || '').toLowerCase().includes(q) ||
        (c.teacher_name || '').toLowerCase().includes(q)
    );
  }, [classrooms, searchQuery]);

  const combinedDeadlines = useMemo(() => {
    const items = [
      ...upcomingHw.map((h: any) => ({
        kind: 'homework',
        id: `hw-${h.id}`,
        title: h.title,
        subtitle: `${h.classroom_name} · Homework`,
        date: h.due_date,
        meta: `${h.total_points} pts`,
        raw: h,
      })),
      ...upcomingTests.map((t: any) => ({
        kind: 'test',
        id: `test-${t.id}`,
        title: t.title,
        subtitle: `${t.classroom_name} · ${t.assessment_type || 'Test'}`,
        date: t.date,
        meta: t.start_time || `${t.duration_minutes} min`,
        raw: t,
      })),
    ];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items.slice(0, 6);
    return items.filter(
      it => it.title.toLowerCase().includes(q) || it.subtitle.toLowerCase().includes(q)
    );
  }, [upcomingHw, upcomingTests, searchQuery]);

  const handleToggleTodo = async (todo: any) => {
    try {
      await request(`independent/student/todos/${todo.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !todo.completed }),
      });
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Could not update task.');
    }
  };

  const handleDeleteTodo = async (id: number) => {
    try {
      await request(`independent/student/todos/${id}/`, { method: 'DELETE' });
      notify('Task removed from your to-do list.');
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Could not delete task.');
    }
  };

  const handleCreateTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoTitle.trim()) return;
    try {
      setSavingTodo(true);
      await request('independent/student/todos/', {
        method: 'POST',
        body: JSON.stringify({
          title: todoTitle.trim(),
          notes: todoNotes.trim(),
          due_label: todoDueLabel.trim() || 'by Tomorrow',
          color_tag: todoColor,
          kanban_status: 'not_started',
        }),
      });
      setTodoTitle('');
      setTodoNotes('');
      setTodoDueLabel('by Tomorrow');
      setShowAddTodo(false);
      notify('Task added to your To-do list!');
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to add task.');
    } finally {
      setSavingTodo(false);
    }
  };

  const latestMark = recentGrades[0] || null;
  const consistencySeries = routine?.consistency_series || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Top Search + Notification + Avatar Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 260, maxWidth: 560, background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 999, padding: '9px 18px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 2px 10px rgba(15,23,42,0.05)' }}>
          <Search size={16} color="#7b8794" />
          <input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search subject, teacher, exam…"
            style={{ border: 'none', outline: 'none', flex: 1, fontSize: 13.5, color: 'var(--portal-text-color,#1a1f36)', background: 'transparent' }}
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} style={{ border: 'none', background: 'none', color: '#7b8794', cursor: 'pointer', fontSize: 12 }}>✕</button>
          )}
          <SlidersHorizontal size={15} color="#7b8794" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => onSelectTab('announcements')}
            title="Notifications & Noticeboard"
            style={{ position: 'relative', background: '#ffffff', border: '1px solid #eef0f6', width: 42, height: 42, borderRadius: 999, display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#1a1f36', boxShadow: '0 2px 8px rgba(15,23,42,0.05)' }}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span style={{ position: 'absolute', top: -3, right: -3, background: '#e11d48', color: '#fff', fontSize: 10, fontWeight: 800, borderRadius: 99, minWidth: 18, height: 18, display: 'grid', placeItems: 'center', padding: '0 4px' }}>
                {unreadCount}
              </span>
            )}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 999, padding: '5px 14px 5px 5px', boxShadow: '0 2px 8px rgba(15,23,42,0.05)' }}>
            <Avatar name={dashboard?.student_name || userName} role="Student" size={34} />
            <div style={{ lineHeight: 1.15 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{dashboard?.student_name || userName}</div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: '#7b8794' }}>Student</div>
            </div>
          </div>
        </div>
      </div>
      {/* Main 2-Column Layout: Left Workspace + Right To-do List Rail */}
      <div className="ind-student-dash-grid">
        {/* Left Main Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Hero Card */}
          <div style={{ background: 'var(--brand-primary-gradient, linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #334155 100%))', borderRadius: 20, padding: '26px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap', boxShadow: '0 8px 28px rgba(15,23,42,0.14)', color: 'var(--hero-contrast, #fff)' }}>
            <div style={{ maxWidth: 260 }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', opacity: 0.7, marginBottom: 6 }}>
                Good day 👋
              </div>
              <h2 style={{ margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: '-0.5px', lineHeight: 1.15 }}>
                Hi {firstName}!
              </h2>
              <p style={{ margin: '8px 0 16px', fontSize: 13, opacity: 0.78, lineHeight: 1.6 }}>
                Check your performance stats to stay on track with your academic goals!
              </p>
              <button
                onClick={() => onSelectTab('grades')}
                style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)', borderRadius: 999, padding: '7px 16px', color: 'inherit', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, backdropFilter: 'blur(8px)' }}
              >
                See all grades <ArrowRight size={13} />
              </button>
            </div>

            <MultiSegmentGpaRing
              gpa={dashboard?.gpa_scale ?? null}
              pct={dashboard?.overall_average ?? null}
              assessmentsCount={recentGrades.length}
            />

            <DeskStudentIllustration />
          </div>

          {/* Today's classes */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Today&apos;s classes</h3>
              <button
                onClick={() => onSelectTab('schedule')}
                style={{ background: 'none', border: 'none', color: 'var(--brand-primary,#06b6d4)', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
              >
                Full Timetable →
              </button>
            </div>
            {filteredClasses.length === 0 ? (
              <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 24, textAlign: 'center', color: '#7b8794', fontSize: 13 }}>
                No matching classes found. Enroll with a teacher code in My Classes.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filteredClasses.slice(0, 4).map((c: any, idx: number) => (
                  <div
                    key={c.id}
                    onClick={() => onSelectTab('classes')}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #eef0f6',
                      borderRadius: 14,
                      padding: '12px 16px',
                      display: 'grid',
                      gridTemplateColumns: '42px minmax(140px, 1.4fr) minmax(90px, 0.9fr) auto',
                      alignItems: 'center',
                      gap: 14,
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.02)',
                    }}
                  >
                    <div style={{
                      width: 40,
                      height: 40,
                      borderRadius: 11,
                      background: idx % 2 === 0 ? '#5b51a3' : '#4338ca',
                      color: '#ffffff',
                      display: 'grid',
                      placeItems: 'center',
                    }}>
                      <BookOpen size={18} />
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{c.subject || c.name}</div>
                      <div style={{ fontSize: 11.5, color: '#7b8794', marginTop: 2 }}>{c.schedule || `${c.name} · Active`}</div>
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#7b8794' }}>
                      Code: <strong style={{ color: '#334155' }}>{c.code}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: '#4b5563' }}>{c.teacher_name}</span>
                      <Avatar name={c.teacher_name} role="Teacher" size={30} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming deadlines (Screenshot 1) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Upcoming deadlines</h3>
              <button
                onClick={() => onSelectTab('grades')}
                style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
              >
                Assignment Board →
              </button>
            </div>
            {combinedDeadlines.length === 0 ? (
              <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 22, textAlign: 'center', color: '#7b8794', fontSize: 13 }}>
                All caught up! No pending homework or upcoming tests right now.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {combinedDeadlines.slice(0, 4).map((item: any) => (
                  <div
                    key={item.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #eef0f6',
                      borderRadius: 14,
                      padding: '12px 16px',
                      display: 'grid',
                      gridTemplateColumns: '42px minmax(140px, 1.5fr) 90px 110px auto',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: item.kind === 'test' ? '#4338ca' : '#5b51a3',
                      color: '#ffffff',
                      display: 'grid',
                      placeItems: 'center',
                    }}>
                      {item.kind === 'test' ? <Award size={17} /> : <FileText size={17} />}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{item.title}</div>
                      <div style={{ fontSize: 11.5, color: '#7b8794' }}>{item.subtitle}</div>
                    </div>
                    <div style={{ fontSize: 12, color: '#7b8794', fontWeight: 600 }}>{item.meta}</div>
                    <div style={{ fontSize: 12, color: '#4b5563', fontWeight: 700 }}>{formatShortDate(item.date)}</div>
                    <div>
                      {item.kind === 'homework' ? (
                        <button
                          onClick={() => onOpenSubmitHw(item.raw)}
                          style={{
                            background: '#eef2ff',
                            color: '#4338ca',
                            border: 'none',
                            borderRadius: 8,
                            padding: '6px 12px',
                            fontSize: 11.5,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          Submit
                        </button>
                      ) : (
                        <button
                          onClick={() => onSelectTab('schedule')}
                          style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 4 }}
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Astrum Latest Marks + Stat Cards + Semi-Circle Gauge (Screenshot 6) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Latest marks</div>
                  <div style={{ fontSize: 11, color: '#9ca3af' }}>Recent evaluated assessments</div>
                </div>
                <button
                  onClick={() => onSelectTab('grades')}
                  style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                >
                  All grades
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #fb7185 0%, #f97316 100%)',
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 22,
                  fontWeight: 900,
                  boxShadow: '0 8px 18px rgba(249, 115, 22, 0.25)',
                }}>
                  {latestMark ? `${Math.round(latestMark.pct)}%` : `${dashboard?.overall_average ?? 100}%`}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                  {(recentGrades.slice(1, 4).length > 0 ? recentGrades.slice(1, 4) : [{ pct: dashboard?.overall_average ?? 0, subject: 'Avg' }]).map((g: any, idx: number) => (
                    <div
                      key={idx}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: '#f1f5f9',
                        color: '#334155',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 11.5,
                        fontWeight: 800,
                      }}
                      title={g.subject}
                    >
                      {Math.round(g.pct || 0)}%
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ marginTop: 12, fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                {latestMark ? `${latestMark.subject} · ${latestMark.assessment_title}` : 'Keep submitting work to populate latest marks'}
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 20, display: 'grid', gridTemplateColumns: '1fr auto', gap: 14, alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ background: '#fff1f2', borderRadius: 14, padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, color: '#881337', fontWeight: 700 }}>Marks average</span>
                  <strong style={{ fontSize: 15, color: 'var(--portal-text-color,#1a1f36)' }}>{dashboard?.overall_average !== null && dashboard?.overall_average !== undefined ? `${dashboard.overall_average}%` : '--'}</strong>
                </div>
                <div style={{ background: '#eff6ff', borderRadius: 14, padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, color: '#1e3a8a', fontWeight: 700 }}>Attendance</span>
                  <strong style={{ fontSize: 15, color: 'var(--portal-text-color,#1a1f36)' }}>{dashboard?.attendance_rate ?? 100}%</strong>
                </div>
                <div style={{ background: '#fffbeb', borderRadius: 14, padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, color: '#92400e', fontWeight: 700 }}>Stickers earned</span>
                  <strong style={{ fontSize: 15, color: 'var(--portal-text-color,#1a1f36)' }}>{stickers.length}</strong>
                </div>
              </div>
              <SemiGauge
                value={dashboard?.attendance_rate ?? 100}
                color="#f97316"
                centerText={`${dashboard?.attendance_rate ?? 100}%`}
                subText="Attendance"
              />
            </div>
          </div>

          {/* Simbi Productivity Scorecard + Study Consistency + Rewards & Milestones (Screenshot 8) */}
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Productivity Scorecard</h3>
                <div style={{ fontSize: 11.5, color: '#7b8794' }}>Live focus metrics, consistency & earned milestones</div>
              </div>
              <div style={{ display: 'flex', gap: 6, background: '#f7f8fc', borderRadius: 12, padding: 3 }}>
                {(['Day', 'Week', 'Month'] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setScorecardPeriod(p)}
                    style={{
                      background: scorecardPeriod === p ? '#ffffff' : 'transparent',
                      color: scorecardPeriod === p ? '#4f46e5' : '#64748b',
                      border: 'none',
                      borderRadius: 8,
                      padding: '5px 10px',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: scorecardPeriod === p ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 14, marginBottom: 20 }}>
              <div style={{ border: '1px solid #f1f5f9', borderRadius: 16, padding: 16, textAlign: 'center', background: '#fcfcff' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#334155', marginBottom: 8 }}>Study Hours</div>
                <SemiGauge
                  value={Number(routine?.total_study_hours || 0)}
                  max={scorecardPeriod === 'Day' ? 4 : scorecardPeriod === 'Month' ? 40 : 12}
                  color="#3b82f6"
                  centerText={`${routine?.total_study_hours || 0}h`}
                  subText="Great job! Stay steady"
                />
              </div>

              <div style={{ border: '1px solid #f1f5f9', borderRadius: 16, padding: 16, textAlign: 'center', background: '#fffdf7' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#334155', marginBottom: 8 }}>Study Session</div>
                <div style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  border: '7px solid #f59e0b',
                  margin: '4px auto 8px',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 20,
                  fontWeight: 900,
                  color: 'var(--portal-text-color,#1a1f36)',
                }}>
                  {String(routine?.sessions_count || 0).padStart(2, '0')}
                </div>
                <div style={{ fontSize: 11, color: '#7b8794', fontWeight: 600 }}>Focus Time Logged</div>
              </div>

              <div style={{ border: '1px solid #f1f5f9', borderRadius: 16, padding: 16, textAlign: 'center', background: '#fcfcff' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#334155', marginBottom: 8 }}>Goal Mastery</div>
                <SemiGauge
                  value={routine?.weekly_goal_pct || 0}
                  max={100}
                  color="#4f46e5"
                  centerText={`${routine?.weekly_goal_pct || 0}%`}
                  subText="Keep it up!"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 18 }}>
              {/* Study Consistency Area Chart */}
              <div style={{ border: '1px solid #f1f5f9', borderRadius: 16, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14, color: 'var(--portal-text-color,#1a1f36)' }}>Study Consistency</strong>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#7c3aed' }}>Last 7 days</span>
                </div>
                <div style={{ width: '100%', height: 155 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={consistencySeries}>
                      <defs>
                        <linearGradient id="studyPurpleGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={28} />
                      <ReTooltip />
                      <Area type="monotone" dataKey="hours" stroke="#7c3aed" strokeWidth={2.5} fill="url(#studyPurpleGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Rewards & Milestones */}
              <div style={{ background: 'linear-gradient(160deg, #fff7ed 0%, #fffbeb 45%, #f0fdf4 100%)', border: '1px solid #fde68a', borderRadius: 18, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Rewards and Milestones</div>
                    <div style={{ fontSize: 11.5, color: '#92400e', marginTop: 2 }}>Stickers, goals, and classes you have earned</div>
                  </div>
                  <button type="button" onClick={() => onSelectTab('stickers')} style={{ background: '#ffffff', border: '1px solid #fcd34d', color: '#b45309', borderRadius: 999, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                    Open rewards
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    { label: 'Latest sticker', val: stickers[0]?.category || 'Keep going', hint: stickers[0]?.classroom_name || 'No sticker yet', icon: Award, wash: '#fff7ed', ink: '#c2410c' },
                    { label: 'Stickers earned', val: stickers.length, hint: 'From your teachers', icon: Star, wash: '#fefce8', ink: '#a16207' },
                    { label: 'Goals done', val: (routine?.goals || []).filter((g: any) => g.is_completed).length, hint: 'Study milestones', icon: CheckCircle2, wash: '#f0fdf4', ink: '#15803d' },
                    { label: 'Active classes', val: classrooms.length, hint: 'Enrolled subjects', icon: BookOpen, wash: '#eff6ff', ink: '#1d4ed8' },
                  ].map((box, i) => {
                    const Icon = box.icon;
                    return (
                      <div key={i} style={{ background: '#ffffff', borderRadius: 14, padding: 12, boxShadow: '0 6px 16px rgba(180, 83, 9, 0.06)', border: '1px solid rgba(253, 230, 138, 0.7)' }}>
                        <div style={{ width: 28, height: 28, borderRadius: 9, background: box.wash, color: box.ink, display: 'grid', placeItems: 'center', marginBottom: 8 }}>
                          <Icon size={15} />
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#7b8794' }}>{box.label}</div>
                        <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)', marginTop: 2, lineHeight: 1.2 }}>{box.val}</div>
                        <div style={{ fontSize: 10.5, color: '#9ca3af', marginTop: 3 }}>{box.hint}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Rail: Interactive To-do List (Screenshot 1 exact!) */}
        <div style={{
          background: '#ffffff',
          borderRadius: 20,
          border: '1px solid #eef0f6',
          padding: 20,
          boxShadow: '0 8px 24px -6px rgba(15, 23, 42, 0.06)',
          position: 'sticky',
          top: 20,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>To-do list</h3>
            <button
              onClick={() => onSelectTab('homework')}
              title="Open Homework"
              style={{ background: 'none', border: 'none', color: '#7b8794', cursor: 'pointer', padding: 4 }}
            >
              <ArrowRight size={17} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {todos.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 12.5, background: '#f7f8fc', borderRadius: 12 }}>
                No personal study tasks yet. Click &quot;Add new task&quot; below!
              </div>
            ) : (
              todos.map((t: any) => {
                const borderCol = TODO_COLORS[t.color_tag] || TODO_COLORS.teal;
                return (
                  <div
                    key={t.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #f1f5f9',
                      borderLeft: `4px solid ${borderCol}`,
                      borderRadius: 14,
                      padding: '11px 12px',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <button
                      onClick={() => handleToggleTodo(t)}
                      aria-label="Toggle task completion"
                      style={{
                        width: 19,
                        height: 19,
                        borderRadius: '50%',
                        border: `2px solid ${t.completed ? borderCol : '#cbd5e1'}`,
                        background: t.completed ? borderCol : '#ffffff',
                        color: '#ffffff',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer',
                        marginTop: 2,
                        flexShrink: 0,
                      }}
                    >
                      {t.completed && <Check size={11} strokeWidth={3} />}
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 13,
                        fontWeight: 800,
                        color: t.completed ? '#94a3b8' : '#0f172a',
                        textDecoration: t.completed ? 'line-through' : 'none',
                        lineHeight: 1.3,
                      }}>
                        {t.title}
                      </div>
                      {t.notes && (
                        <div style={{ fontSize: 11, color: '#7b8794', marginTop: 2 }}>{t.notes}</div>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <span style={{ fontSize: 10.5, color: '#7b8794', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {t.due_label || 'Soon'}
                      </span>
                      <button
                        onClick={() => handleDeleteTodo(t.id)}
                        title="Delete task"
                        style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: 0 }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <button
            onClick={() => setShowAddTodo(true)}
            style={{
              marginTop: 18,
              width: '100%',
              background: '#d6336c',
              color: '#ffffff',
              border: 'none',
              borderRadius: 14,
              padding: '12px 16px',
              fontSize: 13.5,
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 6px 14px rgba(214, 51, 108, 0.28)',
            }}
          >
            Add new task
          </button>
        </div>
      </div>

      {/* Add To-do Modal */}
      {showAddTodo && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#ffffff', borderRadius: 18, width: '100%', maxWidth: 420, padding: 24 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Add Task to To-do List</h3>
            <form onSubmit={handleCreateTodo} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Task Title</label>
                <input
                  required
                  value={todoTitle}
                  onChange={e => setTodoTitle(e.target.value)}
                  placeholder="e.g. Complete Physics chapter revision"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Notes (optional)</label>
                <input
                  value={todoNotes}
                  onChange={e => setTodoNotes(e.target.value)}
                  placeholder="Key formulas, pages 12-18"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Due Label</label>
                <input
                  value={todoDueLabel}
                  onChange={e => setTodoDueLabel(e.target.value)}
                  placeholder="by Tomorrow"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Accent Color</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  {(['teal', 'amber', 'rose', 'blue', 'purple'] as const).map(col => (
                    <button
                      type="button"
                      key={col}
                      onClick={() => setTodoColor(col)}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: TODO_COLORS[col],
                        border: todoColor === col ? '3px solid #0f172a' : '2px solid #ffffff',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" onClick={() => setShowAddTodo(false)} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingTodo} style={{ background: '#d6336c', color: '#ffffff', border: 'none', borderRadius: 8, padding: '8px 18px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer' }}>
                  {savingTodo ? 'Saving…' : 'Save Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   2. STUDY ROUTINE & POMODORO FOCUS TIMER (Screenshots 2 & 7)
   ============================================================================ */
export const StudentStudyRoutineView: React.FC<StudentViewProps> = ({
  dashboard,
  notify,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'subjects' | 'sessions' | 'goals' | 'timer'>('overview');
  const classrooms: any[] = dashboard?.classrooms || [];
  const routine = dashboard?.study_routine || {};
  const sessions: any[] = routine.sessions || [];
  const goals: any[] = routine.goals || [];
  const subjectGrades: any[] = dashboard?.subject_grades || [];

  // Working Pomodoro Timer state
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusSubject, setFocusSubject] = useState(classrooms[0]?.subject || classrooms[0]?.name || 'General Study');
  const [focusTitle, setFocusTitle] = useState('Focus Study Session');
  const [savingRoutine, setSavingRoutine] = useState(false);
  const [showClassAttend, setShowClassAttend] = useState(false);

  // Add Session / Goal Modal
  const [modalKind, setModalKind] = useState<'session' | 'goal' | null>(null);
  const [formSubject, setFormSubject] = useState(classrooms[0]?.subject || classrooms[0]?.name || 'Mathematics');
  const [formTitle, setFormTitle] = useState('');
  const [formMinutes, setFormMinutes] = useState(45);
  const [formType, setFormType] = useState<'practice' | 'lecture' | 'pomodoro' | 'revision'>('practice');

  const logStudySession = async (minutes: number, title: string, subject: string, type: string) => {
    try {
      setSavingRoutine(true);
      await request('independent/student/study-routine/', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'session',
          subject,
          title,
          session_type: type,
          duration_minutes: Math.max(1, Math.round(minutes)),
        }),
      });
      notify(`Logged ${Math.round(minutes)}m study session in ${subject}!`);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Could not log study session.');
    } finally {
      setSavingRoutine(false);
    }
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setRunning(false);
          logStudySession(presetMinutes, focusTitle || 'Pomodoro Focus', focusSubject || 'Study', 'pomodoro');
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMinutes, focusTitle, focusSubject]);

  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');

  // Current week calendar strip (Sun-Sat)
  const weekDays = useMemo(() => {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      return {
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateNum: d.getDate(),
        isToday: d.toDateString() === now.toDateString(),
      };
    });
  }, []);

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalKind || !formTitle.trim()) return;
    try {
      setSavingRoutine(true);
      if (modalKind === 'session') {
        await request('independent/student/study-routine/', {
          method: 'POST',
          body: JSON.stringify({
            kind: 'session',
            subject: formSubject,
            title: formTitle.trim(),
            session_type: formType,
            duration_minutes: Number(formMinutes) || 30,
          }),
        });
        notify('Study session logged!');
      } else {
        await request('independent/student/study-routine/', {
          method: 'POST',
          body: JSON.stringify({
            kind: 'goal',
            subject: formSubject,
            title: formTitle.trim(),
            target_minutes: Number(formMinutes) || 120,
          }),
        });
        notify('Study goal created!');
      }
      setFormTitle('');
      setModalKind(null);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to save study routine record.');
    } finally {
      setSavingRoutine(false);
    }
  };

  const handleToggleGoalComplete = async (goal: any) => {
    try {
      await request(`independent/student/study-goals/${goal.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          is_completed: !goal.is_completed,
          progress_percent: !goal.is_completed ? 100 : 50,
        }),
      });
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Could not update goal.');
    }
  };

  const completedGoalsCount = goals.filter((g: any) => g.is_completed).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Top Study Routine Header (Screenshot 2) */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #eef0f6',
        borderRadius: 18,
        padding: '16px 22px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 14, background: '#7c3aed', color: '#ffffff', display: 'grid', placeItems: 'center' }}>
            <BookOpen size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Study Routine</h2>
            <div style={{ fontSize: 12, color: '#7b8794' }}>Master your learning journey</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Today&apos;s Progress</div>
            <div style={{ fontSize: 11, color: '#7b8794' }}>{sessions.length} sessions logged</div>
          </div>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: '#10b981',
            color: '#ffffff',
            display: 'grid',
            placeItems: 'center',
            fontSize: 13,
            fontWeight: 900,
          }}>
            {routine?.weekly_goal_pct ?? 0}%
          </div>
          <button
            onClick={() => { setFormTitle(''); setModalKind('goal'); }}
            style={{
              background: '#4f46e5',
              color: '#ffffff',
              border: 'none',
              borderRadius: 12,
              padding: '9px 14px',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Plus size={15} /> Add Goal
          </button>
          <button
            type="button"
            onClick={() => setShowClassAttend(v => !v)}
            style={{
              background: showClassAttend ? '#0f172a' : '#ffffff',
              color: showClassAttend ? '#ffffff' : '#0f172a',
              border: '1px solid #cbd5e1',
              borderRadius: 12,
              padding: '9px 14px',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Class total attend
          </button>
        </div>
      </div>

      {showClassAttend && (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Class total attendance</div>
            <div style={{ fontSize: 12.5, color: '#7b8794', marginTop: 4 }}>
              Hours appear only after your teacher has marked attendance for every student in that class.
            </div>
          </div>
          {(dashboard?.class_attendance || []).length === 0 ? (
            <div style={{ color: '#9ca3af', fontSize: 13 }}>You are not enrolled in a class yet.</div>
          ) : (
            (dashboard.class_attendance as any[]).map((row: any) => (
              <div key={row.classroom_id} style={{ border: '1px solid #eef0f6', borderRadius: 14, padding: 14, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{row.subject || row.classroom_name}</div>
                  <div style={{ fontSize: 12, color: '#7b8794' }}>{row.classroom_name} · {row.class_size} students · {row.session_hours}h each sitting</div>
                </div>
                {row.fully_marked ? (
                  <div style={{ display: 'flex', gap: 16 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#7b8794' }}>TOTAL HOURS</div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>{row.total_hours}h</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#7b8794' }}>ATTENDED</div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: '#047857' }}>{row.attended_hours}h</div>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b45309', background: '#fffbeb', borderRadius: 12, padding: '8px 12px' }}>
                    Whole class attendance is not marked yet.
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-navigation Tabs (Screenshot 2) */}
      <div style={{ display: 'flex', gap: 20, borderBottom: '1px solid #e2e8f0', paddingBottom: 2, overflowX: 'auto' }}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'subjects', label: 'Subjects' },
          { id: 'sessions', label: 'Sessions' },
          { id: 'goals', label: 'Goals' },
          { id: 'timer', label: 'Study Timer' },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id as any)}
            style={{
              background: 'none',
              border: 'none',
              borderBottom: subTab === t.id ? '2.5px solid #4f46e5' : '2.5px solid transparent',
              color: subTab === t.id ? '#4f46e5' : '#64748b',
              padding: '8px 4px',
              fontSize: 13.5,
              fontWeight: subTab === t.id ? 800 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Quote Strip (Screenshot 7) */}
      <div style={{
        background: '#f1f5f9',
        borderRadius: 14,
        padding: '12px 18px',
        fontStyle: 'italic',
        fontSize: 13,
        color: '#334155',
        borderLeft: '4px solid #6366f1',
      }}>
        &ldquo;Learning never exhausts the mind.&rdquo; — Leonardo da Vinci
      </div>

      {(subTab === 'overview' || subTab === 'subjects') && (
        <>
          {/* Purple-Pink Gradient Welcome Banner (Screenshot 2) */}
          <div style={{
            background: 'linear-gradient(90deg, #6366f1 0%, #a855f7 52%, #ec4899 100%)',
            borderRadius: 20,
            padding: '24px 28px',
            color: '#ffffff',
            boxShadow: '0 10px 26px -6px rgba(168, 85, 247, 0.35)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 25, fontWeight: 900 }}>Welcome back!</h2>
                <div style={{ fontSize: 13.5, opacity: 0.92, marginTop: 4 }}>Ready to continue your learning journey?</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 28, fontWeight: 900, lineHeight: 1 }}>{routine?.weekly_goal_pct ?? 0}%</div>
                <div style={{ fontSize: 12, opacity: 0.9 }}>Weekly Goal</div>
              </div>
            </div>
            <div style={{ width: '100%', height: 9, background: 'rgba(255,255,255,0.28)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, routine?.weekly_goal_pct ?? 0)}%`, height: '100%', background: '#ffffff', borderRadius: 99, transition: 'width 0.3s ease' }} />
            </div>
          </div>

          {/* 4 Vibrant Gradient Cards (Screenshot 7) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
            <div style={{ background: 'linear-gradient(135deg, #6366f1 0%, #5b21b6 100%)', borderRadius: 16, padding: '18px 20px', color: '#ffffff' }}>
              <div style={{ fontSize: 28, fontWeight: 900 }}>{goals.length}</div>
              <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 4 }}>Total Study Goals</div>
            </div>
            <div style={{ background: 'linear-gradient(135deg, #f472b6 0%, #e11d48 100%)', borderRadius: 16, padding: '18px 20px', color: '#ffffff' }}>
              <div style={{ fontSize: 28, fontWeight: 900 }}>{completedGoalsCount}</div>
              <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 4 }}>Completed Goals</div>
            </div>
            <div style={{ background: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)', borderRadius: 16, padding: '18px 20px', color: '#ffffff' }}>
              <div style={{ fontSize: 28, fontWeight: 900 }}>{routine?.total_study_hours ?? 0}</div>
              <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 4 }}>Study Hours</div>
            </div>
            <div style={{ background: 'linear-gradient(135deg, #34d399 0%, #059669 100%)', borderRadius: 16, padding: '18px 20px', color: '#ffffff' }}>
              <div style={{ fontSize: 28, fontWeight: 900 }}>{routine?.weekly_goal_pct ?? 0}%</div>
              <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 4 }}>Completion Rate</div>
            </div>
          </div>

          {/* Amber Streak Banner + Weekly Calendar Strip (Screenshot 7) */}
          <div style={{
            background: 'linear-gradient(90deg, #fde047 0%, #f59e0b 100%)',
            borderRadius: 14,
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: '#451a03',
          }}>
            <Flame size={24} color="#ea580c" fill="#ea580c" />
            <div>
              <div style={{ fontSize: 20, fontWeight: 900, lineHeight: 1 }}>{routine?.streak_days ?? 0}</div>
              <div style={{ fontSize: 11.5, fontWeight: 700 }}>Day Streak</div>
            </div>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 18 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)', marginBottom: 12 }}>Weekly Calendar</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 10 }}>
              {weekDays.map((d, i) => (
                <div
                  key={i}
                  style={{
                    background: d.isToday ? '#eef2ff' : '#f8fafc',
                    border: d.isToday ? '2px solid #4f46e5' : '1px solid #f1f5f9',
                    borderRadius: 14,
                    padding: '12px 10px',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: d.isToday ? '#4f46e5' : '#64748b' }}>{d.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)', marginTop: 4 }}>{d.dateNum}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Pastel KPI Cards (Screenshot 2) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 14 }}>
            <div style={{ background: '#eff6ff', borderRadius: 14, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#1d4ed8' }}>Active Subjects</div>
                <div style={{ fontSize: 24, fontWeight: 900, color: '#1e3a8a', marginTop: 4 }}>{classrooms.length}</div>
              </div>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: '#2563eb', color: '#fff', display: 'grid', placeItems: 'center' }}>
                <BookOpen size={18} />
              </div>
            </div>
            <div style={{ background: '#ecfdf5', borderRadius: 14, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#047857' }}>Study Sessions</div>
                <div style={{ fontSize: 24, fontWeight: 900, color: '#064e3b', marginTop: 4 }}>{sessions.length}</div>
              </div>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: '#10b981', color: '#fff', display: 'grid', placeItems: 'center' }}>
                <Clock size={18} />
              </div>
            </div>
            <div style={{ background: '#f5f3ff', borderRadius: 14, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6d28d9' }}>Active Goals</div>
                <div style={{ fontSize: 24, fontWeight: 900, color: '#4c1d95', marginTop: 4 }}>{goals.length}</div>
              </div>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: '#7c3aed', color: '#fff', display: 'grid', placeItems: 'center' }}>
                <Target size={18} />
              </div>
            </div>
            <div style={{ background: '#fff7ed', borderRadius: 14, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#c2410c' }}>Study Streak</div>
                <div style={{ fontSize: 24, fontWeight: 900, color: '#9a3412', marginTop: 4 }}>{routine?.streak_days ?? 0} days</div>
              </div>
              <div style={{ width: 38, height: 38, borderRadius: 12, background: '#ea580c', color: '#fff', display: 'grid', placeItems: 'center' }}>
                <Flame size={18} />
              </div>
            </div>
          </div>

          {/* 2-Column Recent Sessions + Subject Progress (Screenshot 2) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Recent Sessions</h3>
                <Clock size={16} color="#94a3b8" />
              </div>
              {sessions.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                  Use the Pomodoro Timer below or click &quot;Start Session&quot; to log your study time.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {sessions.slice(0, 5).map((s: any) => (
                    <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                      <div style={{ width: 36, height: 36, borderRadius: 12, background: '#3b82f6', color: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                        <BookOpen size={16} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{s.title}</div>
                        <div style={{ fontSize: 11.5, color: '#7b8794' }}>{s.subject} · {s.duration_minutes} minutes</div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#7b8794', textTransform: 'lowercase' }}>{s.session_type}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Subject Progress</h3>
                <Sparkles size={16} color="#94a3b8" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {(subjectGrades.length > 0 ? subjectGrades : classrooms).slice(0, 5).map((sg: any, idx: number) => {
                  const label = sg.subject || sg.name;
                  const pct = sg.average_pct !== null && sg.average_pct !== undefined ? Math.round(sg.average_pct) : 0;
                  const dotCol = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6'][idx % 5];
                  return (
                    <div key={idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5, fontSize: 12.5 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, color: '#334155' }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: dotCol }} />
                          {label}
                        </span>
                        <span style={{ fontWeight: 800, color: '#7b8794' }}>{pct}%</span>
                      </div>
                      <div style={{ width: '100%', height: 7, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: 'linear-gradient(90deg, #7c3aed, #a855f7)', borderRadius: 99 }} />
                      </div>
                    </div>
                  );
                })}
                {classrooms.length === 0 && (
                  <div style={{ color: '#9ca3af', fontSize: 13 }}>Enroll in classes to track subject progress.</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Working Pomodoro Focus Timer Card (Screenshot 7 exact!) */}
      {(subTab === 'overview' || subTab === 'timer') && (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Pomodoro Timer</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={focusSubject}
                onChange={e => setFocusSubject(e.target.value)}
                style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 600 }}
              >
                <option value="General Study">General Study</option>
                {classrooms.map((c: any) => (
                  <option key={c.id} value={c.subject || c.name}>{c.subject || c.name}</option>
                ))}
              </select>
              {[15, 25, 50].map(m => (
                <button
                  key={m}
                  onClick={() => { setRunning(false); setPresetMinutes(m); setSecondsLeft(m * 60); }}
                  style={{
                    background: presetMinutes === m ? '#4f46e5' : '#f1f5f9',
                    color: presetMinutes === m ? '#ffffff' : '#334155',
                    border: 'none',
                    borderRadius: 8,
                    padding: '5px 10px',
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div style={{
            background: 'linear-gradient(135deg, #6366f1 0%, #6d28d9 100%)',
            borderRadius: 18,
            padding: '34px 20px',
            textAlign: 'center',
            color: '#ffffff',
            boxShadow: '0 10px 26px rgba(99, 102, 241, 0.25)',
          }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, opacity: 0.92 }}>Focus Session · {focusSubject}</div>
            <div style={{ fontSize: 54, fontWeight: 900, letterSpacing: '2px', margin: '10px 0 22px', fontVariantNumeric: 'tabular-nums' }}>
              {minsStr}:{secsStr}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                onClick={() => setRunning(true)}
                disabled={running}
                style={{
                  background: '#ffffff',
                  color: '#312e81',
                  border: 'none',
                  borderRadius: 12,
                  padding: '9px 18px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: running ? 'default' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  opacity: running ? 0.65 : 1,
                }}
              >
                <Play size={14} /> Start
              </button>
              <button
                onClick={() => setRunning(false)}
                style={{
                  background: '#ffffff',
                  color: '#312e81',
                  border: 'none',
                  borderRadius: 12,
                  padding: '9px 18px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Pause size={14} /> Pause
              </button>
              <button
                onClick={() => { setRunning(false); setSecondsLeft(presetMinutes * 60); }}
                style={{
                  background: '#ffffff',
                  color: '#312e81',
                  border: 'none',
                  borderRadius: 12,
                  padding: '9px 18px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <RotateCcw size={14} /> Reset
              </button>
              <button
                disabled={savingRoutine}
                onClick={() => {
                  const elapsedMins = Math.max(5, Math.round((presetMinutes * 60 - secondsLeft) / 60) || presetMinutes);
                  logStudySession(elapsedMins, focusTitle, focusSubject, 'pomodoro');
                }}
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  color: '#ffffff',
                  border: '1px solid rgba(255,255,255,0.35)',
                  borderRadius: 12,
                  padding: '9px 16px',
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Log Completed Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sessions List Tab */}
      {subTab === 'sessions' && (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>All Logged Study Sessions ({sessions.length})</h3>
            <button onClick={() => setModalKind('session')} style={{ background: '#10b981', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
              + Log Session
            </button>
          </div>
          {sessions.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#9ca3af' }}>No study sessions logged yet.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {sessions.map((s: any) => (
                <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #f1f5f9', borderRadius: 14, padding: '12px 16px' }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{s.title}</div>
                    <div style={{ fontSize: 12, color: '#7b8794' }}>{s.subject} · {s.session_type} · {s.session_date}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ background: '#eef2ff', color: '#4338ca', fontWeight: 800, fontSize: 12, padding: '4px 10px', borderRadius: 99 }}>
                      {s.duration_minutes} mins
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await request(`independent/student/study-sessions/${s.id}/`, { method: 'DELETE' });
                          notify('Study session deleted.');
                          onRefresh();
                        } catch (err: any) {
                          notify(err?.message || 'Could not delete study session.');
                        }
                      }}
                      title="Delete session"
                      style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 7, padding: '5px 7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Goals List Tab */}
      {subTab === 'goals' && (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Active Study Goals ({goals.length})</h3>
            <button onClick={() => setModalKind('goal')} style={{ background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
              + New Goal
            </button>
          </div>
          {goals.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#9ca3af' }}>Set a study goal to track your weekly progress automatically!</div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {goals.map((g: any) => (
                <div key={g.id} style={{ border: '1px solid #eef0f6', borderRadius: 14, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div>
                      <strong style={{ fontSize: 14, color: 'var(--portal-text-color,#1a1f36)' }}>{g.title}</strong>
                      <div style={{ fontSize: 11.5, color: '#7b8794' }}>{g.subject} · {g.completed_minutes}/{g.target_minutes} min</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        onClick={() => handleToggleGoalComplete(g)}
                        style={{
                          background: g.is_completed ? '#dcfce7' : '#f1f5f9',
                          color: g.is_completed ? '#166534' : '#334155',
                          border: 'none',
                          borderRadius: 8,
                          padding: '6px 12px',
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {g.is_completed ? '✓ Completed' : 'Mark Complete'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await request(`independent/student/study-goals/${g.id}/`, { method: 'DELETE' });
                            notify('Study goal deleted.');
                            onRefresh();
                          } catch (err: any) {
                            notify(err?.message || 'Could not delete study goal.');
                          }
                        }}
                        title="Delete goal"
                        style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 8, padding: '6px 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div style={{ width: '100%', height: 7, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, g.progress_percent)}%`, height: '100%', background: g.is_completed ? '#10b981' : '#7c3aed' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Actions Bar (Screenshot 2 bottom exact!) */}
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)', marginBottom: 12 }}>Quick Actions</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <button
            onClick={() => { setFormTitle(''); setModalKind('goal'); }}
            style={{ background: 'linear-gradient(90deg, #4f46e5, #3b82f6)', color: '#fff', border: 'none', borderRadius: 14, padding: '14px 18px', fontSize: 13.5, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <BookOpen size={17} /> Add Subject Goal
          </button>
          <button
            onClick={() => { setFormTitle(''); setModalKind('session'); }}
            style={{ background: 'linear-gradient(90deg, #10b981, #059669)', color: '#fff', border: 'none', borderRadius: 14, padding: '14px 18px', fontSize: 13.5, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <Clock size={17} /> Start / Log Session
          </button>
          <button
            onClick={() => setSubTab('timer')}
            style={{ background: 'linear-gradient(90deg, #8b5cf6, #7c3aed)', color: '#fff', border: 'none', borderRadius: 14, padding: '14px 18px', fontSize: 13.5, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <Timer size={17} /> Open Study Timer
          </button>
        </div>
      </div>

      {/* Add Session / Goal Modal */}
      {modalKind && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#ffffff', borderRadius: 18, width: '100%', maxWidth: 420, padding: 24 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 800 }}>
              {modalKind === 'session' ? 'Log Study Session' : 'Set Study Goal'}
            </h3>
            <form onSubmit={handleSaveModal} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Subject</label>
                <input
                  required
                  value={formSubject}
                  onChange={e => setFormSubject(e.target.value)}
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 12px', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  {modalKind === 'session' ? 'Session Title' : 'Goal Description'}
                </label>
                <input
                  required
                  value={formTitle}
                  onChange={e => setFormTitle(e.target.value)}
                  placeholder={modalKind === 'session' ? 'e.g. Calculus Practice Problems' : 'e.g. Master Integration by Parts'}
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 12px', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  {modalKind === 'session' ? 'Duration (minutes)' : 'Target Weekly Minutes'}
                </label>
                <input
                  type="number"
                  min={5}
                  value={formMinutes}
                  onChange={e => setFormMinutes(Number(e.target.value))}
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 12px', fontSize: 13 }}
                />
              </div>
              {modalKind === 'session' && (
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Session Type</label>
                  <select
                    value={formType}
                    onChange={e => setFormType(e.target.value as any)}
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 12px', fontSize: 13 }}
                  >
                    <option value="practice">practice</option>
                    <option value="lecture">lecture</option>
                    <option value="pomodoro">pomodoro</option>
                    <option value="revision">revision</option>
                  </select>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" onClick={() => setModalKind(null)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingRoutine} style={{ background: '#4f46e5', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 18px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer' }}>
                  {savingRoutine ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   3. SCHEDULE, TIMETABLE & CALENDAR VIEW (Screenshots 3, 5, 6)
   ============================================================================ */
export const StudentScheduleCalendarView: React.FC<StudentViewProps> = ({
  dashboard,
  userName,
  onSelectTab,
}) => {
  const firstName = (dashboard?.student_name || userName || 'Student').split(' ')[0];
  const classrooms: any[] = dashboard?.classrooms || [];
  const upcomingHw: any[] = dashboard?.upcoming_homework || [];
  const upcomingTests: any[] = dashboard?.upcoming_tests || [];
  const sharedResources: any[] = dashboard?.shared_resources || [];
  const announcements: any[] = dashboard?.announcements || [];
  const subjectGrades: any[] = dashboard?.subject_grades || [];

  const [calMonth, setCalMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDayIso, setSelectedDayIso] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const eventsByDate = useMemo(() => {
    const map: Record<string, Array<{ type: 'homework' | 'test'; title: string; subject: string }>> = {};
    upcomingHw.forEach((h: any) => {
      const k = String(h.due_date || '').slice(0, 10);
      if (!k) return;
      map[k] = map[k] || [];
      map[k].push({ type: 'homework', title: h.title, subject: h.subject || h.classroom_name });
    });
    upcomingTests.forEach((t: any) => {
      const k = String(t.date || '').slice(0, 10);
      if (!k) return;
      map[k] = map[k] || [];
      map[k].push({ type: 'test', title: t.title, subject: t.subject || t.classroom_name });
    });
    return map;
  }, [upcomingHw, upcomingTests]);

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, iso: `pad-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calMonth]);

  const nextDeadlines = useMemo(() => {
    const merged = [
      ...upcomingHw.map((h: any) => ({ ...getMonthDayParts(h.due_date), title: h.title, sub: `${h.subject || h.classroom_name} · Homework`, date: h.due_date })),
      ...upcomingTests.map((t: any) => ({ ...getMonthDayParts(t.date), title: t.title, sub: `${t.subject || t.classroom_name} · Exam/Test`, date: t.date })),
    ];
    return merged.slice(0, 4);
  }, [upcomingHw, upcomingTests]);

  const weekdays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
  const hours = ['8:00', '9:30', '11:00', '13:00', '14:30'];

  // Compute end time for each slot: next slot's start, or +1.5h for the last
  function addMinutes(time: string, mins: number): string {
    const [h, m] = time.split(':').map(Number);
    const total = h * 60 + m + mins;
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }
  const slotEndTimes = hours.map((s, i) => hours[i + 1] || addMinutes(s, 90));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Coral Greeting Strip (Screenshot 3 exact!) */}
      <div style={{
        background: 'linear-gradient(90deg, #fb7185 0%, #f87171 100%)',
        borderRadius: 16,
        padding: '16px 24px',
        color: '#ffffff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar name={dashboard?.student_name || userName} role="Student" size={40} showBorder borderColor="#ffffff" />
          <div>
            <span style={{ fontSize: 20, fontWeight: 900, marginRight: 10 }}>Hi {firstName}!</span>
            <span style={{ fontSize: 13.5, opacity: 0.95 }}>
              You have <strong>{upcomingHw.length + upcomingTests.length}</strong> upcoming tasks &amp; exams scheduled
            </span>
          </div>
        </div>
        <button
          onClick={() => onSelectTab('classes')}
          style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', borderRadius: 12, padding: '8px 14px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer' }}
        >
          View Enrolled Classes ({classrooms.length})
        </button>
      </div>

      {/* Dark Summary Strip (Screenshot 5 exact!) */}
      <div style={{
        background: '#0f172a',
        borderRadius: 16,
        padding: '16px 26px',
        color: '#ffffff',
        display: 'flex',
        justifyContent: 'space-around',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 18,
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#4ade80' }}>{classrooms.length}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>Classes</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#f472b6' }}>{(dashboard?.all_homework || upcomingHw).length}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>Assignments</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#60a5fa' }}>{dashboard?.educators_count ?? classrooms.length}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>Educators</div>
        </div>
      </div>

      {/* Weekly Timetable Grid (Screenshot 3 exact!) */}
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 20, overflowX: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Weekly Timetable</h3>
          <span style={{ fontSize: 12, color: '#7b8794', fontWeight: 600 }}>Mon – Fri Schedule</span>
        </div>
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div style={{ minWidth: 480 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '64px repeat(5, 1fr)', gap: 8, marginBottom: 10 }}>
            <div />
            {weekdays.map(day => (
              <div key={day} style={{ textAlign: 'center', fontSize: 11.5, fontWeight: 800, color: '#1e3a8a' }}>{day}</div>
            ))}
          </div>
          {hours.map((slot, rowIdx) => (
            <div key={slot} style={{ display: 'grid', gridTemplateColumns: '64px repeat(5, 1fr)', gap: 8, marginBottom: 8, alignItems: 'center' }}>
              <div style={{ fontSize: 11.5, color: '#9ca3af', fontWeight: 600 }}>{slot}</div>
              {weekdays.map((_, colIdx) => {
                const cls = classrooms.length > 0 ? classrooms[(rowIdx + colIdx) % classrooms.length] : null;
                const showBlock = cls && ((rowIdx + colIdx) % 2 === 0 || colIdx === 0);
                if (!showBlock) {
                  return <div key={colIdx} style={{ height: 40, borderRadius: 12, background: '#f7f8fc' }} />;
                }
                const bg = colIdx === 0
                  ? (rowIdx < 2 ? '#6366f1' : '#1e1b4b')
                  : (rowIdx === 1 && colIdx === 1) || (rowIdx === 2 && colIdx === 3)
                    ? '#fb7185'
                    : '#ffffff';
                const isDark = bg !== '#ffffff';
                return (
                  <div
                    key={colIdx}
                    style={{
                      height: 40,
                      borderRadius: 12,
                      background: bg,
                      border: isDark ? 'none' : '1px solid #e2e8f0',
                      color: isDark ? '#ffffff' : '#1e293b',
                      padding: '4px 8px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>
                      {cls.subject || cls.name}
                    </span>
                    <span style={{ fontSize: 9.5, opacity: 0.85, flexShrink: 0, whiteSpace: 'nowrap' }}>
                      {slot}–{slotEndTimes[rowIdx]}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          </div>
        </div>
      </div>

      {/* Bottom 3-Column Strip from Screenshot 3: Latest materials | GRADES AVERAGE | Next deadlines */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 18 }}>
        {/* 1. Latest materials */}
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#1e1b4b' }}>Latest materials</h4>
            <button onClick={() => onSelectTab('resources')} style={{ background: 'none', border: 'none', color: '#7b8794', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>See all</button>
          </div>
          {sharedResources.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 12.5 }}>No shared study materials yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {sharedResources.slice(0, 3).map((r: any, idx: number) => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fff1f2', borderRadius: 14, padding: '8px 12px' }}>
                  <div style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    background: '#1e1b4b',
                    color: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 10.5,
                    fontWeight: 900,
                    flexShrink: 0,
                  }}>
                    {(r.resource_type || ['PPT', 'PDF', 'DOC'][idx % 3]).slice(0, 4).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: '#1e1b4b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
                    <div style={{ fontSize: 10.5, color: '#9f1239' }}>{r.classroom_name}</div>
                  </div>
                  {(r.file_data || r.file_url) && (
                    <a href={r.file_data || r.file_url} download={r.file_name || r.title} target="_blank" rel="noreferrer" style={{ color: '#e11d48' }}>
                      <Download size={16} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Coral GRADES AVERAGE Ring Card */}
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            background: '#fb7185',
            borderRadius: 16,
            padding: 18,
            color: '#ffffff',
            textAlign: 'center',
            boxShadow: '0 8px 20px rgba(251, 113, 133, 0.35)',
          }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 10 }}>GRADES AVERAGE</div>
            <div style={{
              width: 86,
              height: 86,
              borderRadius: '50%',
              border: '4px solid rgba(255,255,255,0.85)',
              margin: '0 auto',
              display: 'grid',
              placeItems: 'center',
              fontSize: 26,
              fontWeight: 900,
            }}>
              {dashboard?.gpa_scale !== null && dashboard?.gpa_scale !== undefined ? dashboard.gpa_scale.toFixed(1) : '--'}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {subjectGrades.slice(0, 2).map((sg: any, idx: number) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 800, color: '#1e1b4b' }}>
                <span>{sg.subject}</span>
                <span>{sg.gpa ?? '--'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Next deadlines Blush Date Cards */}
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#1e1b4b' }}>Next deadlines</h4>
            <button onClick={() => onSelectTab('grades')} style={{ background: 'none', border: 'none', color: '#7b8794', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>See all</button>
          </div>
          {nextDeadlines.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontSize: 12.5 }}>No upcoming deadlines!</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 10 }}>
              {nextDeadlines.slice(0, 3).map((d, idx) => (
                <div key={idx} style={{ background: '#fff1f2', borderRadius: 14, padding: '12px 10px', textAlign: 'center' }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#fb7185' }}>{d.mon}</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: '#fb7185', lineHeight: 1.1 }}>{d.day}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#9ca3af', marginTop: 4 }}>{d.weekday}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#1e1b4b', marginTop: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Timeline View + Monthly Calendar (Screenshots 5 & 6) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 18 }}>
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 20 }}>
          <h4 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Timeline View</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {announcements.slice(0, 2).map((a: any) => (
              <div key={`ann-${a.id}`} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#db2777', marginTop: 4, flexShrink: 0 }} />
                <div style={{ background: '#f7f8fc', borderRadius: 12, padding: '8px 12px', flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{a.title}</div>
                  <div style={{ fontSize: 11, color: '#7b8794' }}>Announcement · {a.classroom_name}</div>
                </div>
              </div>
            ))}
            {upcomingTests.slice(0, 2).map((t: any) => (
              <div key={`tst-${t.id}`} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#0284c7', marginTop: 4, flexShrink: 0 }} />
                <div style={{ background: '#f7f8fc', borderRadius: 12, padding: '8px 12px', flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{t.title}</div>
                  <div style={{ fontSize: 11, color: '#7b8794' }}>{formatShortDate(t.date)} · {t.classroom_name}</div>
                </div>
              </div>
            ))}
            {upcomingHw.slice(0, 2).map((h: any) => (
              <div key={`hw-${h.id}`} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ca8a04', marginTop: 4, flexShrink: 0 }} />
                <div style={{ background: '#f7f8fc', borderRadius: 12, padding: '8px 12px', flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{h.title}</div>
                  <div style={{ fontSize: 11, color: '#7b8794' }}>Homework due {formatShortDate(h.due_date)}</div>
                </div>
              </div>
            ))}
            {announcements.length === 0 && upcomingTests.length === 0 && upcomingHw.length === 0 && (
              <div style={{ color: '#9ca3af', fontSize: 12.5 }}>Timeline events will appear as teachers post classes, homework, and tests.</div>
            )}
          </div>
        </div>

        {/* Monthly Calendar with Homework / Exam Dots */}
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>
              {calMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h4>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 30, height: 30, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 30, height: 30, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, textAlign: 'center', marginBottom: 8 }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
              <div key={d} style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af' }}>{d}</div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {calendarCells.map(cell => {
              if (!cell.day) return <div key={cell.iso} />;
              const dayEvents = eventsByDate[cell.iso] || [];
              const isSelected = selectedDayIso === cell.iso;
              return (
                <button
                  key={cell.iso}
                  onClick={() => setSelectedDayIso(cell.iso)}
                  style={{
                    background: isSelected ? '#4f46e5' : dayEvents.length > 0 ? '#eef2ff' : '#f8fafc',
                    color: isSelected ? '#ffffff' : '#0f172a',
                    border: 'none',
                    borderRadius: 12,
                    padding: '8px 4px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 800 }}>{cell.day}</span>
                  <div style={{ display: 'flex', gap: 3 }}>
                    {dayEvents.slice(0, 3).map((ev, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: ev.type === 'test' ? '#f97316' : '#10b981',
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 12, color: '#4b5563' }}>
            <strong>{selectedDayIso}:</strong>{' '}
            {(eventsByDate[selectedDayIso] || []).length === 0
              ? 'No scheduled deadlines on this date.'
              : (eventsByDate[selectedDayIso] || []).map(ev => `${ev.title} (${ev.subject})`).join(' · ')}
          </div>
        </div>
      </div>

      {/* Quick Actions 6-tile Grid (Screenshot 5 bottom) */}
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 18 }}>
        <h4 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Quick Actions</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 10 }}>
          {[
            { label: 'Noticeboard', tab: 'announcements', icon: Megaphone, color: '#db2777' },
            { label: 'Homework', tab: 'homework', icon: FileText, color: '#e11d48' },
            { label: 'Resources', tab: 'resources', icon: FolderOpen, color: '#2563eb' },
            { label: 'My Classes', tab: 'classes', icon: BookOpen, color: '#4f46e5' },
            { label: 'Doubt Board', tab: 'doubts', icon: HelpCircle, color: '#0d9488' },
            { label: 'Stickers', tab: 'stickers', icon: Star, color: '#d97706' },
          ].map(q => {
            const Icon = q.icon;
            return (
              <button
                key={q.tab}
                onClick={() => onSelectTab(q.tab)}
                style={{
                  background: '#f7f8fc',
                  border: '1px solid #eef0f6',
                  borderRadius: 14,
                  padding: '14px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#334155',
                }}
              >
                <Icon size={20} color={q.color} />
                {q.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. CURRENT GRADES & ASSIGNMENT KANBAN BOARD (Screenshot 4)
   ============================================================================ */
export const StudentGradesKanbanView: React.FC<StudentViewProps & { section?: 'grades' | 'homework' }> = ({
  dashboard,
  notify,
  onRefresh,
  onOpenSubmitHw,
  section = 'grades',
}) => {
  const subjectGrades: any[] = dashboard?.subject_grades || [];
  const recentGrades: any[] = dashboard?.recent_grades || [];
  const allHomework: any[] = dashboard?.all_homework || [];
  const todos: any[] = dashboard?.todos || [];

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [addingQuick, setAddingQuick] = useState(false);

  const handleMoveTodoKanban = async (todo: any, nextStatus: 'not_started' | 'in_progress' | 'completed') => {
    try {
      await request(`independent/student/todos/${todo.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          kanban_status: nextStatus,
          completed: nextStatus === 'completed',
        }),
      });
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to update Kanban status.');
    }
  };

  const handleQuickAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    try {
      setAddingQuick(true);
      await request('independent/student/todos/', {
        method: 'POST',
        body: JSON.stringify({
          title: quickTaskTitle.trim(),
          due_label: 'This week',
          color_tag: 'blue',
          kanban_status: 'not_started',
        }),
      });
      setQuickTaskTitle('');
      notify('Task added to Assignment Board!');
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to add task.');
    } finally {
      setAddingQuick(false);
    }
  };

  const handleDeleteTodo = async (todoId: number) => {
    try {
      await request(`independent/student/todos/${todoId}/`, { method: 'DELETE' });
      notify('Task deleted.');
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Could not delete task.');
    }
  };

  const notStartedHw = allHomework.filter((h: any) => h.status === 'pending');
  const inProgressHw = allHomework.filter((h: any) => h.status === 'submitted');
  const completedHw = allHomework.filter((h: any) => h.status === 'graded');

  const notStartedTodos = todos.filter((t: any) => !t.completed && (t.kanban_status === 'not_started' || !t.kanban_status));
  const inProgressTodos = todos.filter((t: any) => !t.completed && t.kanban_status === 'in_progress');
  const completedTodos = todos.filter((t: any) => t.completed || t.kanban_status === 'completed');

  const stickers: any[] = dashboard?.stickers || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {section === 'grades' && (
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 22 }}>
        <div style={{ background: '#f7f8fc', padding: '10px 14px', borderRadius: 12, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Current Grades</h3>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#0f766e' }}>
            Overall Avg: {dashboard?.overall_average !== null && dashboard?.overall_average !== undefined ? `${dashboard.overall_average}%` : 'No grades yet'}
          </span>
        </div>

        {subjectGrades.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#7b8794', fontSize: 13 }}>
            Enroll in classes to see subject grade cards.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
            {subjectGrades.map((sg: any) => (
              <div
                key={sg.classroom_id}
                style={{
                  border: '1px solid #eef0f6',
                  borderRadius: 14,
                  padding: 16,
                  background: '#ffffff',
                }}
              >
                <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f766e', marginBottom: 8 }}>
                  {sg.subject || sg.classroom_name}
                </div>
                <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5 }}>
                  Current Grade:{' '}
                  <strong style={{ color: '#0f766e' }}>
                    {sg.average_pct !== null ? `${sg.letter_grade} (${sg.average_pct}%)` : 'Pending'}
                  </strong>
                </div>
                <div style={{ fontSize: 11.5, color: '#7b8794', marginTop: 6 }}>
                  {sg.assessments_count} assessment{sg.assessments_count === 1 ? '' : 's'} · {sg.teacher_name}
                </div>
              </div>
            ))}
          </div>
        )}

        {stickers.length > 0 && (
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)', marginBottom: 10 }}>Stickers from your teacher</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {stickers.slice(0, 8).map((s: any) => (
                <div key={s.id} style={{ background: 'linear-gradient(180deg, #fffbeb, #fef3c7)', border: '1px solid #fde68a', borderRadius: 14, padding: '10px 12px', minWidth: 140 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#92400e', fontSize: 12.5 }}>
                    <Star size={14} fill="#f59e0b" color="#d97706" /> {s.category}
                  </div>
                  <div style={{ fontSize: 11, color: '#b45309', marginTop: 4 }}>{s.classroom_name}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      )}

      {section === 'homework' && (
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 22 }}>
        <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Homework</h3>
        <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#7b8794' }}>Teacher homework and your own study tasks, moved here from Grades.</p>

        <div className="ind-kanban-grid">
          {/* Left Tasks Column */}
          <div style={{ border: '1px solid #eef0f6', borderRadius: 14, padding: 14, background: '#fafafa' }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)', marginBottom: 10 }}>Tasks</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
              {todos.map((t: any) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12, color: t.completed ? '#94a3b8' : '#334155', cursor: 'pointer', flex: 1, minWidth: 0 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(t.completed)}
                      onChange={() => handleMoveTodoKanban(t, t.completed ? 'not_started' : 'completed')}
                    />
                    <span style={{ textDecoration: t.completed ? 'line-through' : 'none', wordBreak: 'break-word' }}>{t.title}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDeleteTodo(t.id)}
                    title="Delete task"
                    style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 2, flexShrink: 0 }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleQuickAddTodo} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <input
                value={quickTaskTitle}
                onChange={e => setQuickTaskTitle(e.target.value)}
                placeholder="New task..."
                style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}
              />
              <button type="submit" disabled={addingQuick} style={{ background: '#0f766e', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
                + Add
              </button>
            </form>
          </div>

          {/* Column 1: Not Started */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#991b1b', paddingBottom: 4, borderBottom: '2px solid #fecaca' }}>
              Not Started ({notStartedHw.length + notStartedTodos.length})
            </div>
            {notStartedHw.map((hw: any) => (
              <div key={`hw-${hw.id}`} style={{ border: '1px solid #eef0f6', borderRadius: 12, padding: 12, background: '#ffffff' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{hw.classroom_name} - {hw.title}</div>
                <div style={{ fontSize: 11.5, color: '#7b8794', margin: '4px 0 8px' }}>Due: {formatShortDate(hw.due_date)}</div>
                <button
                  onClick={() => onOpenSubmitHw(hw)}
                  style={{ background: '#4f46e5', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                >
                  Submit Work
                </button>
              </div>
            ))}
            {notStartedTodos.map((t: any) => (
              <div key={`td-${t.id}`} style={{ border: '1px solid #eef0f6', borderRadius: 12, padding: 12, background: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{t.title}</div>
                  <button type="button" onClick={() => handleDeleteTodo(t.id)} title="Delete task" style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 2 }}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <div style={{ fontSize: 11.5, color: '#7b8794', margin: '4px 0 8px' }}>{t.due_label}</div>
                <button
                  onClick={() => handleMoveTodoKanban(t, 'in_progress')}
                  style={{ background: '#fef3c7', color: '#92400e', border: 'none', borderRadius: 6, padding: '4px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  Start →
                </button>
              </div>
            ))}
          </div>

          {/* Column 2: In Progress */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#a16207', paddingBottom: 4, borderBottom: '2px solid #fde68a' }}>
              In Progress ({inProgressHw.length + inProgressTodos.length})
            </div>
            {inProgressHw.map((hw: any) => (
              <div key={`hw-${hw.id}`} style={{ border: '1px solid #eef0f6', borderRadius: 12, padding: 12, background: '#ffffff' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{hw.classroom_name} - {hw.title}</div>
                <div style={{ fontSize: 11.5, color: '#7b8794', marginTop: 4 }}>Submitted · Awaiting teacher review</div>
              </div>
            ))}
            {inProgressTodos.map((t: any) => (
              <div key={`td-${t.id}`} style={{ border: '1px solid #eef0f6', borderRadius: 12, padding: 12, background: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{t.title}</div>
                  <button type="button" onClick={() => handleDeleteTodo(t.id)} title="Delete task" style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 2 }}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <div style={{ fontSize: 11.5, color: '#7b8794', margin: '4px 0 8px' }}>{t.due_label}</div>
                <button
                  onClick={() => handleMoveTodoKanban(t, 'completed')}
                  style={{ background: '#dcfce7', color: '#166534', border: 'none', borderRadius: 6, padding: '4px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  Complete ✓
                </button>
              </div>
            ))}
          </div>

          {/* Column 3: Completed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#166534', paddingBottom: 4, borderBottom: '2px solid #bbf7d0' }}>
              Completed ({completedHw.length + completedTodos.length})
            </div>
            {completedHw.map((hw: any) => (
              <div key={`hw-${hw.id}`} style={{ border: '1px solid #eef0f6', borderRadius: 12, padding: 12, background: '#f0fdf4' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>{hw.classroom_name} - {hw.title}</div>
                <div style={{ fontSize: 11.5, color: '#15803d', fontWeight: 700, marginTop: 4 }}>
                  Graded: {hw.grade}/{hw.total_points}
                </div>
              </div>
            ))}
            {completedTodos.map((t: any) => (
              <div key={`td-${t.id}`} style={{ border: '1px solid #eef0f6', borderRadius: 12, padding: 12, background: '#f0fdf4' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#166534', textDecoration: 'line-through' }}>{t.title}</div>
                  <button type="button" onClick={() => handleDeleteTodo(t.id)} title="Delete task" style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 2 }}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <div style={{ fontSize: 11, color: '#15803d', marginTop: 4 }}>Completed</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {section === 'grades' && (
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)' }}>Graded Assessments &amp; Teacher Feedback</h3>
        {recentGrades.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>No assessments graded yet.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', color: '#7b8794' }}>
                  <th style={{ padding: '10px 8px' }}>Assessment</th>
                  <th style={{ padding: '10px 8px' }}>Subject</th>
                  <th style={{ padding: '10px 8px' }}>Score</th>
                  <th style={{ padding: '10px 8px' }}>Date</th>
                  <th style={{ padding: '10px 8px' }}>Feedback</th>
                </tr>
              </thead>
              <tbody>
                {recentGrades.map((g: any, i: number) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 700, color: 'var(--portal-text-color,#1a1f36)' }}>{g.assessment_title}</td>
                    <td style={{ padding: '10px 8px', color: '#4b5563' }}>{g.subject || g.classroom_name}</td>
                    <td style={{ padding: '10px 8px', fontWeight: 800, color: '#0f766e' }}>{g.score}/{g.max_marks} ({g.pct}%)</td>
                    <td style={{ padding: '10px 8px', color: '#7b8794' }}>{formatShortDate(g.date)}</td>
                    <td style={{ padding: '10px 8px', color: '#7b8794' }}>{g.feedback || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}
    </div>
  );
};

export const StudentHomeworkView: React.FC<StudentViewProps> = (props) => (
  <StudentGradesKanbanView {...props} section="homework" />
);

export const StudentExamsView: React.FC<StudentViewProps> = ({ dashboard }) => {
  const upcomingTests: any[] = dashboard?.upcoming_tests || [];
  const recentGrades: any[] = dashboard?.recent_grades || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: '#ffffff',
        borderRadius: 18,
        padding: '22px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
      }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9ca3af' }}>
            Examinations &amp; Tests
          </div>
          <h2 style={{ margin: '4px 0 4px', fontSize: 22, fontWeight: 900 }}>My Exam Schedule &amp; Results</h2>
          <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1' }}>
            Track upcoming exams, syllabus coverage, and your published exam scores.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 14, padding: '10px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 900 }}>{upcomingTests.length}</div>
            <div style={{ fontSize: 11, color: '#cbd5e1' }}>Upcoming Exams</div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 14, padding: '10px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 900 }}>{recentGrades.length}</div>
            <div style={{ fontSize: 11, color: '#cbd5e1' }}>Graded Results</div>
          </div>
        </div>
      </div>

      {/* Upcoming Exams */}
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Upcoming Exams &amp; Tests</h3>
        {upcomingTests.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#7b8794', fontSize: 13.5, background: '#f7f8fc', borderRadius: 12 }}>
            No upcoming exams scheduled right now.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
            {upcomingTests.map((t: any) => (
              <div key={t.id} style={{ border: '1px solid #eef0f6', borderRadius: 14, padding: 16, background: '#f7f8fc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '3px 9px', borderRadius: 999 }}>
                    {t.subject || t.classroom_name}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#7b8794', textTransform: 'uppercase' }}>
                    {t.assessment_type || 'Exam'}
                  </span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)', marginBottom: 6 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: '#4b5563', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <span>Date: <strong>{t.date}</strong></span>
                  {t.start_time && <span>Time: <strong>{t.start_time}</strong></span>}
                  <span>Marks: <strong>{t.max_marks}</strong></span>
                </div>
                {(t.chapter || t.syllabus_coverage) && (
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #e2e8f0', fontSize: 12, color: '#7b8794' }}>
                    {t.chapter && <div>Chapter: {t.chapter}</div>}
                    {t.syllabus_coverage && <div>Syllabus: {t.syllabus_coverage}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Published Exam Results */}
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Published Exam &amp; Assessment Results</h3>
        {recentGrades.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#7b8794', fontSize: 13.5, background: '#f7f8fc', borderRadius: 12 }}>
            No published exam results yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #f1f5f9', color: '#7b8794', fontSize: 11.5 }}>
                  <th style={{ padding: '8px 10px' }}>Exam / Assessment</th>
                  <th style={{ padding: '8px 10px' }}>Subject</th>
                  <th style={{ padding: '8px 10px' }}>Type</th>
                  <th style={{ padding: '8px 10px' }}>Date</th>
                  <th style={{ padding: '8px 10px' }}>Score</th>
                  <th style={{ padding: '8px 10px' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {recentGrades.map((g: any, i: number) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ padding: '10px', fontWeight: 700, color: 'var(--portal-text-color,#1a1f36)' }}>{g.title}</td>
                    <td style={{ padding: '10px', color: '#4b5563' }}>{g.subject || g.classroom_name}</td>
                    <td style={{ padding: '10px', textTransform: 'capitalize', color: '#7b8794' }}>{g.assessment_type || 'exam'}</td>
                    <td style={{ padding: '10px', color: '#7b8794' }}>{g.date}</td>
                    <td style={{ padding: '10px' }}>
                      <span style={{
                        fontWeight: 800,
                        color: g.pct !== null && g.pct >= 75 ? '#047857' : '#0f172a',
                        background: g.pct !== null && g.pct >= 75 ? '#ecfdf5' : '#f1f5f9',
                        padding: '3px 9px',
                        borderRadius: 999,
                        fontSize: 12,
                      }}>
                        {g.score}/{g.max_marks} {g.pct !== null ? `(${g.pct}%)` : ''}
                      </span>
                    </td>
                    <td style={{ padding: '10px', color: '#7b8794' }}>{g.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const StudentPerformanceView: React.FC<StudentViewProps> = ({ dashboard }) => {
  const [subTab, setSubTab] = useState<'academic' | 'behaviour'>('academic');
  const academicCompare: any[] = dashboard?.academic_compare || [];
  const behaviourCompare: any[] = dashboard?.behaviour_compare || [];
  const myBehaviour: any[] = dashboard?.my_behaviour || [];
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>('all');

  const filteredAcademic = selectedClassId === 'all'
    ? academicCompare
    : academicCompare.filter((c: any) => c.classroom_id === selectedClassId);

  const filteredBehaviour = selectedClassId === 'all'
    ? behaviourCompare
    : behaviourCompare.filter((c: any) => c.classroom_id === selectedClassId);

  const chartData = academicCompare.map((c: any) => ({
    name: c.subject || c.classroom_name,
    'My Score %': c.my_pct ?? 0,
    'Class Avg %': c.class_average ?? 0,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: '18px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>Performance &amp; Class Standing</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#7b8794' }}>
            Compare your academic progress and behaviour against anonymous class averages (classmates shown by number only).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, background: '#f1f5f9', padding: 4, borderRadius: 12 }}>
          <button
            type="button"
            onClick={() => setSubTab('academic')}
            style={{
              background: subTab === 'academic' ? '#0f172a' : 'transparent',
              color: subTab === 'academic' ? '#ffffff' : '#475569',
              border: 'none',
              borderRadius: 9,
              padding: '8px 14px',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <TrendingUp size={15} /> Academic Performance
          </button>
          <button
            type="button"
            onClick={() => setSubTab('behaviour')}
            style={{
              background: subTab === 'behaviour' ? '#0f172a' : 'transparent',
              color: subTab === 'behaviour' ? '#ffffff' : '#475569',
              border: 'none',
              borderRadius: 9,
              padding: '8px 14px',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <ShieldCheck size={15} /> Behaviour
          </button>
        </div>
      </div>

      {academicCompare.length > 1 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSelectedClassId('all')}
            style={{
              background: selectedClassId === 'all' ? '#111827' : '#ffffff',
              color: selectedClassId === 'all' ? '#ffffff' : '#334155',
              border: '1px solid #cbd5e1',
              borderRadius: 999,
              padding: '6px 14px',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            All Classes
          </button>
          {academicCompare.map((c: any) => (
            <button
              key={c.classroom_id}
              type="button"
              onClick={() => setSelectedClassId(c.classroom_id)}
              style={{
                background: selectedClassId === c.classroom_id ? '#111827' : '#ffffff',
                color: selectedClassId === c.classroom_id ? '#ffffff' : '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: 999,
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {c.subject || c.classroom_name}
            </button>
          ))}
        </div>
      )}

      {subTab === 'academic' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {chartData.length > 0 && (
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15.5, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>
                My Performance vs Class Average
              </h3>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                    <ReTooltip />
                    <Bar dataKey="My Score %" fill="#0f172a" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Class Avg %" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {filteredAcademic.length === 0 ? (
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 32, textAlign: 'center', color: '#7b8794' }}>
              No published academic results yet.
            </div>
          ) : (
            filteredAcademic.map((cls: any) => (
              <div key={cls.classroom_id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>{cls.subject || cls.classroom_name}</div>
                    <div style={{ fontSize: 12, color: '#7b8794' }}>{cls.classroom_name}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 14, padding: '8px 14px', textAlign: 'center' }}>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#7b8794' }}>MY PERFORMANCE</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>{cls.my_pct !== null ? `${cls.my_pct}%` : '—'}</div>
                    </div>
                    <div style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 14, padding: '8px 14px', textAlign: 'center' }}>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#7b8794' }}>CLASS AVG</div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: '#4b5563' }}>{cls.class_average !== null ? `${cls.class_average}%` : '—'}</div>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 12.5, fontWeight: 800, color: '#334155', marginBottom: 8 }}>
                  Classmates Performance (Anonymous — Number Only)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(cls.classmates || []).map((m: any) => (
                    <div
                      key={m.number}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '9px 12px',
                        borderRadius: 12,
                        background: m.is_you ? '#eff6ff' : '#f8fafc',
                        border: m.is_you ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: m.is_you ? 800 : 600, fontSize: 13, color: 'var(--portal-text-color,#1a1f36)' }}>
                        <span>Student #{m.number}</span>
                        {m.is_you && (
                          <span style={{ fontSize: 10.5, fontWeight: 800, background: '#2563eb', color: '#ffffff', padding: '2px 8px', borderRadius: 999 }}>
                            You
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 160 }}>
                        <div style={{ flex: 1, height: 8, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                          <div style={{ width: `${Math.min(100, m.pct || 0)}%`, height: '100%', background: m.is_you ? '#2563eb' : '#64748b' }} />
                        </div>
                        <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--portal-text-color,#1a1f36)', minWidth: 44, textAlign: 'right' }}>
                          {m.pct !== null ? `${m.pct}%` : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'behaviour' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {filteredBehaviour.map((cls: any) => (
            <div key={cls.classroom_id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>{cls.subject || cls.classroom_name}</div>
                  <div style={{ fontSize: 12, color: '#7b8794' }}>{cls.classroom_name}</div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 14, padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#047857' }}>MY POSITIVE</div>
                    <div style={{ fontSize: 18, fontWeight: 900, color: '#065f46' }}>{cls.my_positive}</div>
                  </div>
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 14, padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#c2410c' }}>MY ALERTS</div>
                    <div style={{ fontSize: 18, fontWeight: 900, color: '#9a3412' }}>{cls.my_attention}</div>
                  </div>
                  <div style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 14, padding: '8px 14px', textAlign: 'center' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#7b8794' }}>CLASS POSITIVE AVG</div>
                    <div style={{ fontSize: 18, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>{cls.class_positive_avg}</div>
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#334155', marginBottom: 8 }}>
                Class Behaviour Standing (Anonymous — Number Only)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
                {(cls.classmates || []).map((m: any) => (
                  <div
                    key={m.number}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: m.is_you ? '#eff6ff' : '#f8fafc',
                      border: m.is_you ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: m.is_you ? 800 : 600, color: 'var(--portal-text-color,#1a1f36)' }}>
                      Student #{m.number} {m.is_you ? '(You)' : ''}
                    </span>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: '#047857' }}>
                      +{m.positive} / !{m.attention}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 20 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900, color: 'var(--portal-text-color,#1a1f36)' }}>My Teacher Behaviour Notes</h3>
            {myBehaviour.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: '#7b8794', fontSize: 13 }}>
                No behaviour notes recorded by your teachers yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {myBehaviour.map((b: any) => {
                  const isAlert = b.type === 'warning' || b.type === 'needs_attention';
                  return (
                    <div
                      key={b.id}
                      style={{
                        border: `1px solid ${isAlert ? '#fed7aa' : '#a7f3d0'}`,
                        background: isAlert ? '#fff7ed' : '#ecfdf5',
                        borderRadius: 14,
                        padding: '12px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: isAlert ? '#9a3412' : '#065f46' }}>
                          {isAlert ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                          {b.category}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#4b5563', marginTop: 2 }}>{b.subject || b.classroom_name}</div>
                        {b.note && <div style={{ fontSize: 12.5, color: 'var(--portal-text-color,#1a1f36)', marginTop: 6 }}>{b.note}</div>}
                      </div>
                      <span style={{ fontSize: 11, color: '#7b8794', flexShrink: 0 }}>
                        {new Date(b.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const StudentRewardsView: React.FC<StudentViewProps> = ({ dashboard }) => {
  const stickers: any[] = dashboard?.stickers || [];
  const routine = dashboard?.study_routine || {};
  const goalsDone = (routine?.goals || []).filter((g: any) => g.is_completed).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{
        background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 45%, #fed7aa 100%)',
        border: '1px solid #fcd34d',
        borderRadius: 20,
        padding: '24px 26px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
      }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#92400e' }}>
            Rewards &amp; Milestones
          </div>
          <h2 style={{ margin: '4px 0 6px', fontSize: 24, fontWeight: 900, color: '#78350f' }}>
            Earned Badges &amp; Digital Stickers
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: '#92400e' }}>
            Every sticker awarded by your teachers and study milestones you unlock appear here.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ background: '#ffffff', borderRadius: 14, padding: '12px 18px', textAlign: 'center', boxShadow: '0 6px 16px rgba(180,83,9,0.08)' }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#b45309' }}>{stickers.length}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#78350f' }}>Stickers</div>
          </div>
          <div style={{ background: '#ffffff', borderRadius: 14, padding: '12px 18px', textAlign: 'center', boxShadow: '0 6px 16px rgba(180,83,9,0.08)' }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#15803d' }}>{goalsDone}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#166534' }}>Goals Done</div>
          </div>
        </div>
      </div>

      {stickers.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 42, textAlign: 'center', color: '#7b8794' }}>
          No stickers earned yet. Complete homework and participate in class to earn praise!
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
          {stickers.map((s: any) => (
            <div
              key={s.id}
              style={{
                background: 'linear-gradient(180deg, #ffffff 0%, #fffbeb 100%)',
                border: '1px solid #fde68a',
                borderRadius: 18,
                padding: 18,
                boxShadow: '0 8px 20px rgba(217, 119, 6, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ width: 42, height: 42, borderRadius: 14, background: '#fef3c7', display: 'grid', placeItems: 'center' }}>
                  <Star size={22} color="#d97706" fill="#f59e0b" />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#b45309', background: '#fef3c7', padding: '3px 9px', borderRadius: 999 }}>
                  {s.classroom_name}
                </span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#78350f' }}>{s.category}</div>
              {s.note && (
                <p style={{ margin: 0, fontSize: 12.5, color: '#92400e', lineHeight: 1.5, background: 'rgba(255,255,255,0.75)', padding: '8px 10px', borderRadius: 10 }}>
                  &ldquo;{s.note}&rdquo;
                </p>
              )}
              {s.created_at && (
                <div style={{ fontSize: 11, color: '#b45309', marginTop: 'auto' }}>
                  Awarded {new Date(s.created_at).toLocaleDateString()}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};


