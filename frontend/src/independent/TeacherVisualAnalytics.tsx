import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine
} from 'recharts';
import {
  Users, AlertTriangle, Sparkles, TrendingUp, Download, CheckCircle2,
  Clock, Star, Award, BookOpen, X, ArrowUpRight, ArrowDownRight,
  ChevronDown, ChevronRight, ChevronUp, FileText, Search
} from 'lucide-react';
import { request } from '../api';
import { Avatar } from '../components/Avatar';

// ============================================================================
// SHARED COLOR HELPERS (Matching Reference Screenshots)
// ============================================================================
function heatMapColor(pct: number | null | undefined): { bg: string; text: string } {
  if (pct === null || pct === undefined) return { bg: '#e2e8f0', text: '#94a3b8' };
  if (pct >= 88) return { bg: '#2dd4bf', text: '#0f172a' }; // Advanced teal
  if (pct >= 75) return { bg: '#2563eb', text: '#ffffff' }; // Proficient blue
  if (pct >= 62) return { bg: '#93c5fd', text: '#1e3a8a' }; // Mid-proficient sky
  if (pct >= 50) return { bg: '#c4b5fd', text: '#4c1d95' }; // Developing lavender
  return { bg: '#8b5cf6', text: '#ffffff' };                // Needs Support purple
}

function matrixCellStyle(pct: number | null | undefined): { bg: string; text: string; label: string } {
  if (pct === null || pct === undefined) return { bg: '#f8fafc', text: '#94a3b8', label: 'Yet to start' };
  if (pct >= 85) return { bg: '#4ade80', text: '#052e16', label: 'Mastered' };
  if (pct >= 70) return { bg: '#facc15', text: '#422006', label: 'Satisfactory' };
  if (pct >= 55) return { bg: '#fb923c', text: '#431407', label: 'Can do better' };
  return { bg: '#f87171', text: '#450a0a', label: 'Need attention' };
}

function softPillStyle(pct: number | null | undefined): { bg: string; fg: string } {
  if (pct === null || pct === undefined) return { bg: '#f1f5f9', fg: '#64748b' };
  if (pct >= 75) return { bg: '#dcfce7', fg: '#166534' };
  if (pct >= 58) return { bg: '#fef3c7', fg: '#92400e' };
  return { bg: '#fee2e2', fg: '#991b1b' };
}

const RingGauge: React.FC<{ value: number; color: string; size?: number }> = ({ value, color, size = 54 }) => {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const dash = circ * (Math.min(100, Math.max(0, value)) / 100);
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={5} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="54%" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#0f172a">
        {Math.round(value)}%
      </text>
    </svg>
  );
};

// ============================================================================
// 1. CLASSROOM OVERVIEW & AT-A-GLANCE (Images 1, 2, 5, 6, 11, 14)
// ============================================================================
export const ClassroomOverviewAnalyticsView: React.FC<{
  classroom: any;
  analytics: any;
  assessments: any[];
  homeworks: any[];
  onOpenTab: (tab: string) => void;
  onOpenView?: (view: string) => void;
}> = ({ classroom, analytics, assessments, homeworks, onOpenTab, onOpenView }) => {
  const [groupWallByTopic, setGroupWallByTopic] = useState(false);

  const totalStudents = analytics?.total_students ?? classroom?.student_count ?? 0;
  const atRiskCount = analytics?.early_warnings?.length ?? 0;
  const classAvg = analytics?.class_average;
  const median = analytics?.median_score;
  const attOverall = analytics?.attendance_rate_overall ?? 0;
  const hwRate = analytics?.homework_insights?.submission_rate ?? 0;
  const activeCriteria = analytics?.active_criteria;
  const activityWall = analytics?.activity_wall || [];
  const matrixCols = analytics?.matrix_columns || [];
  const matrixRows = analytics?.matrix_rows || [];
  const topicOverview = analytics?.topic_overview || [];
  const growthTrajectory = analytics?.growth_trajectory || [];
  const strengths = analytics?.strengths || [];
  const improvements = analytics?.areas_for_improvement || [];
  const wellbeingBars = analytics?.wellbeing_bars || [];
  const engagement = analytics?.engagement_metrics || {};
  const materialsBreakdown = engagement?.materials_breakdown || [];
  const gradeDist = analytics?.grade_distribution || { A: 0, B: 0, C: 0, D: 0, F: 0 };

  const barData = topicOverview.slice(0, 7).map((t: any, idx: number) => ({
    name: (t.topic || t.title || `Skill ${idx + 1}`).slice(0, 14),
    avg: t.average_pct ?? 0,
  }));

  const pieDistribution = [
    { name: 'High (85%+)', value: gradeDist.A || 0, color: '#2563eb' },
    { name: 'High Avg (70-84%)', value: gradeDist.B || 0, color: '#10b981' },
    { name: 'Average (55-69%)', value: gradeDist.C || 0, color: '#facc15' },
    { name: 'Low Avg (40-54%)', value: gradeDist.D || 0, color: '#fb923c' },
    { name: 'Low (<40%)', value: gradeDist.F || 0, color: '#ef4444' },
  ].filter(d => d.value > 0);

  const weakestTopic = improvements[0]?.topic || improvements[0]?.title;
  const strongestTopic = strengths[0]?.topic || strengths[0]?.title;

  const forecastSplitLabel = useMemo(() => {
    const lastHist = [...growthTrajectory].reverse().find((x: any) => x.historical !== null);
    return lastHist?.label || '';
  }, [growthTrajectory]);

  const sortedWall = useMemo(() => {
    if (!groupWallByTopic) return activityWall;
    return [...activityWall].sort((a: any, b: any) => String(a.current_topic).localeCompare(String(b.current_topic)));
  }, [activityWall, groupWallByTopic]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* IMAGE 11: "HOW IS MY CLASSROOM DOING?" AT-A-GLANCE EDITORIAL CARD */}
      <div className="ind-card" style={{ borderRadius: 16, boxShadow: '0 2px 8px rgba(15,23,42,0.03)' }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', lineHeight: 1.4 }}>
          How is my{' '}
          <span style={{ color: '#0d9488', borderBottom: '2px solid #0d9488', paddingBottom: 2, fontWeight: 800 }}>
            {classroom?.name} ({classroom?.subject})
          </span>{' '}
          classroom doing?
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '14px 0 18px' }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>at a glance</span>
          <div style={{ flex: 1, height: 1, background: '#cbd5e1' }} />
          <span style={{ width: 22, height: 22, borderRadius: '50%', border: '1.5px solid #0d9488', color: '#0d9488', display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 800 }}>II</span>
          <div style={{ flex: 1, height: 1, background: '#cbd5e1' }} />
        </div>

        <div className="ind-grid-fit-sm" style={{ gap: 18, alignItems: 'center' }}>
          {/* Stacked Bar: Behaviour / Attendance / Homework */}
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0d9488', marginBottom: 4 }}>Classroom Health</div>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 10 }}>Behaviour, Attendance &amp; Homework Balance</div>
            <div style={{ height: 160 }}>
              {wellbeingBars.every((b: any) => (b.high || 0) === 0 && (b.between || 0) === 0 && (b.checkin || 0) === 0) ? (
                <div style={{ height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', color: '#94a3b8', fontSize: 12, background: '#f8fafc', borderRadius: 10, border: '1px dashed #e2e8f0', padding: 12 }}>
                  0% — Record attendance, behaviour, or homework to populate classroom health
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wellbeingBars}>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis hide domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="checkin" stackId="a" name="Check-in Needed %" fill="#eb6b40" />
                    <Bar dataKey="between" stackId="a" name="In Between %" fill="#10b981" />
                    <Bar dataKey="high" stackId="a" name="Strong / On-Track %" fill="#6895d2" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <div style={{ display: 'flex', gap: 12, fontSize: 10.5, color: '#475569', marginTop: 6 }}>
              <span><b style={{ color: '#6895d2' }}>●</b> On-track</span>
              <span><b style={{ color: '#10b981' }}>●</b> In between</span>
              <span><b style={{ color: '#eb6b40' }}>●</b> Check-in</span>
            </div>
          </div>

          {/* Assessment Performance Pie */}
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0d9488', marginBottom: 4 }}>Assessment Mastery</div>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 10 }}>{totalStudents} Active Students · Tier Split</div>
            <div style={{ height: 160 }}>
              {pieDistribution.length === 0 ? (
                <div style={{ padding: 45, textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>No graded assessments yet</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieDistribution} dataKey="value" outerRadius={64} label={({ percent }) => `${Math.round(percent * 100)}%`} labelLine={false}>
                      {pieDistribution.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 10.5, color: '#475569' }}>
              {pieDistribution.map((d, i) => (
                <span key={i}><b style={{ color: d.color }}>●</b> {d.name.split(' ')[0]} ({d.value})</span>
              ))}
            </div>
          </div>

          {/* Big Average Score + ClickView Rings (Image 2 & 6) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              onClick={() => onOpenTab('progress_grid')}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px', textAlign: 'center', cursor: 'pointer', width: '100%' }}
              title="Open Class Progress Grid"
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Average score</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: (classAvg ?? 0) >= 65 ? '#4ade80' : '#f59e0b', lineHeight: 1.15 }}>
                {classAvg !== null && classAvg !== undefined ? `${classAvg}%` : '—'}
              </div>
              <div style={{ fontSize: 11.5, color: '#334155', fontWeight: 700 }}>
                {classAvg === null || classAvg === undefined ? 'Awaiting grades' : classAvg >= 75 ? 'Looking good! Everyone is doing well.' : 'Review highlighted topics below.'}
              </div>
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                onClick={() => onOpenTab('attendance')}
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', textAlign: 'left' }}
                title="Open Attendance Register"
              >
                <RingGauge value={attOverall} color="#22c55e" size={48} />
                <div style={{ fontSize: 11, color: '#475569', fontWeight: 700 }}>Attendance Rate</div>
              </button>
              <button
                type="button"
                onClick={() => onOpenTab('homework_insights')}
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', textAlign: 'left' }}
                title="Open Homework Insights"
              >
                <RingGauge value={hwRate} color="#6366f1" size={48} />
                <div style={{ fontSize: 11, color: '#475569', fontWeight: 700 }}>Homework Rate</div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Active Exam Criteria Strip */}
      {activeCriteria && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 12, color: '#334155', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ background: 'var(--brand-primary-light, #eef2ff)', color: 'var(--brand-primary, #4f46e5)', fontWeight: 800, padding: '2px 8px', borderRadius: 6, fontSize: 11 }}>
              Active Exam Criteria
            </span>
            <b>{activeCriteria.name}</b>
            <span style={{ color: '#64748b' }}>
              ({activeCriteria.exam_weight}% Exams · {activeCriteria.homework_weight}% HW · {activeCriteria.classwork_weight}% CW · {activeCriteria.attendance_weight}% Att · Pass ≥ {activeCriteria.passing_percentage}%)
            </span>
          </div>
          {onOpenView && (
            <button
              type="button"
              onClick={() => onOpenView('exam_criteria')}
              style={{ background: 'none', border: 'none', color: 'var(--brand-primary, #4f46e5)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              Configure Exam Criteria →
            </button>
          )}
        </div>
      )}

      {/* IMAGE 14: LIVE CLASSROOM 5-COLUMN TOP-BORDERED STRIP + STUDENT ACTIVITY WALL */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, overflow: 'hidden', boxShadow: '0 2px 8px rgba(15,23,42,0.03)' }}>
        <div style={{ padding: '12px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '1.2px', color: '#475569', textTransform: 'uppercase' }}>
            LIVE CLASSROOM — {classroom?.name}
          </span>
          <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
            {classroom?.subject} · Code: <b style={{ color: 'var(--brand-primary, #4f46e5)' }}>{classroom?.code}</b>
          </span>
        </div>
        <div className="ind-grid-kpi" style={{ gap: 0 }}>
          {[
            { label: 'TOTAL STUDENTS', val: totalStudents, color: '#84cc16', icon: Users, tab: 'students' },
            { label: 'HOMEWORK RATE', val: `${hwRate}%`, color: '#94a3b8', icon: Clock, tab: 'homework_insights' },
            { label: 'STUDENT MAY NEED HELP', val: atRiskCount, color: '#ef4444', icon: AlertTriangle, tab: 'gaps' },
            { label: 'ASSESSMENTS', val: assessments.length, color: '#0ea5e9', icon: BookOpen, tab: 'assessments' },
            { label: 'CLASS AVERAGE', val: classAvg !== null && classAvg !== undefined ? `${classAvg}%` : '—', color: '#8b5cf6', icon: Award, tab: 'progress_grid' },
          ].map((k, i) => {
            const Icon = k.icon;
            return (
              <button
                key={i}
                type="button"
                onClick={() => onOpenTab(k.tab)}
                title={`Open ${k.label.toLowerCase()}`}
                style={{
                  background: '#ffffff',
                  border: 'none',
                  borderTop: `4px solid ${k.color}`,
                  borderRight: i < 4 ? '1px solid #f1f5f9' : 'none',
                  padding: '18px 14px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <Icon size={20} color={k.color} />
                  <span style={{ fontSize: 26, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{k.val}</span>
                </div>
                <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.6px', color: '#64748b', marginTop: 4 }}>{k.label} →</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STUDENT ACTIVITY WALL (Image 14 with Group-by-topic toggle) */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
            Student activity wall
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={groupWallByTopic} onChange={e => setGroupWallByTopic(e.target.checked)} />
              Group by topic
            </label>
            <button onClick={() => onOpenTab('students')} style={{ background: 'none', border: 'none', color: 'var(--brand-primary, #4f46e5)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              Manage Students →
            </button>
          </div>
        </div>

        {sortedWall.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
            Enrol students in this classroom to see their live activity cards here.
          </div>
        ) : (
          <div className="ind-grid-cards-sm" style={{ gap: 12 }}>
            {sortedWall.map((st: any) => {
              const progressPct = Math.min(100, Math.round((st.tasks_completed / Math.max(1, st.total_tasks)) * 100));
              return (
                <div
                  key={st.student_id}
                  style={{
                    background: st.needs_help ? '#fff1f2' : '#ffffff',
                    border: st.needs_help ? '1.5px solid #fda4af' : '1px solid #e2e8f0',
                    borderRadius: 10,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minHeight: 112,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', textTransform: 'uppercase' }}>{st.name}</div>
                      <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>{st.current_topic}</div>
                    </div>
                    {st.needs_help && <AlertTriangle size={16} color="#e11d48" />}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 14 }}>
                    <div style={{ flex: 1, marginRight: 10 }}>
                      <div style={{ fontSize: 11, color: '#475569', fontWeight: 600, marginBottom: 4 }}>
                        {st.tasks_completed} tasks completed
                      </div>
                      <div style={{ height: 4, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                        <div style={{ width: `${progressPct}%`, height: '100%', background: '#84cc16' }} />
                      </div>
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: st.needs_help ? '#e11d48' : '#0ea5e9', lineHeight: 1 }}>
                      {st.latest_score !== null && st.latest_score !== undefined ? `${Math.round(st.latest_score)}` : '—'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* IMAGE 1 ATMOSPHERIC SUITE: AI INSIGHT + MASTERY HEAT MAP + CLASS PERFORMANCE BAR + GROWTH TRAJECTORY */}
      <div style={{ background: 'linear-gradient(135deg, #f0f6ff 0%, #eef2ff 100%)', borderRadius: 20, padding: 18, border: '1px solid #dbeafe', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="ind-analytics-suite-grid">
          {/* Smart Insight */}
          <div style={{ background: '#ffffff', borderRadius: 16, padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, boxShadow: '0 6px 18px rgba(37, 99, 235, 0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: '#ede9fe', color: '#6d28d9', display: 'grid', placeItems: 'center' }}>
                <Sparkles size={16} />
              </div>
              <strong style={{ fontSize: 14, color: '#1e1b4b' }}>Class Insight</strong>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#475569', lineHeight: 1.6 }}>
              {weakestTopic
                ? <>Students who strengthen <b style={{ color: '#2563eb' }}>{weakestTopic}</b>{strongestTopic ? <> alongside <b style={{ color: '#2563eb' }}>{strongestTopic}</b></> : null} show the strongest growth trajectory.</>
                : <>Record assessment scores and homework marks to unlock automated mastery insights.</>}
            </p>
            <button onClick={() => onOpenTab('gaps')} style={{ alignSelf: 'flex-start', background: '#ede9fe', color: '#5b21b6', border: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
              Inspect Knowledge Gaps →
            </button>
          </div>

          {/* Student Mastery Heat Map (Clean Solid Colored Tiles matching Image 1) */}
          <div style={{ background: '#ffffff', borderRadius: 16, padding: 18, overflowX: 'auto', boxShadow: '0 6px 18px rgba(37, 99, 235, 0.06)' }}>
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a' }}>Student Mastery Heat Map</h3>
            <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 12 }}>Skills vs Students</div>

            {matrixCols.length === 0 || matrixRows.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#94a3b8', fontSize: 12.5 }}>
                Add assessments &amp; marks to visualize the skill mastery heat map.
              </div>
            ) : (
              <>
                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 3, fontSize: 11 }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '4px 6px', color: '#64748b', fontWeight: 700 }} />
                      {matrixCols.slice(0, 7).map((col: any) => (
                        <th key={col.id} style={{ textAlign: 'center', padding: '4px', color: '#475569', fontWeight: 700, maxWidth: 74 }}>
                          {(col.topic || col.title).slice(0, 12)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrixRows.slice(0, 8).map((row: any) => (
                      <tr key={row.student_id}>
                        <td style={{ padding: '4px 6px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{row.name}</td>
                        {matrixCols.slice(0, 7).map((col: any) => {
                          const cell = row.scores?.[String(col.id)];
                          const hm = heatMapColor(cell?.pct);
                          return (
                            <td
                              key={col.id}
                              title={`${row.name} — ${col.topic || col.title}: ${cell?.pct !== null && cell?.pct !== undefined ? `${cell.pct}%` : 'No data'}`}
                              style={{ background: hm.bg, borderRadius: 3, height: 24, minWidth: 44 }}
                            />
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ marginTop: 12 }}>
                  <div style={{ height: 6, borderRadius: 999, background: 'linear-gradient(90deg, #8b5cf6 0%, #3b82f6 50%, #2dd4bf 100%)' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#64748b', marginTop: 4, fontWeight: 700 }}>
                    <span>Needs Support</span>
                    <span>Proficient</span>
                    <span>Advanced</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Class Performance Overview Bar Chart */}
          <div style={{ background: '#ffffff', borderRadius: 16, padding: 18, boxShadow: '0 6px 18px rgba(37, 99, 235, 0.06)' }}>
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 800, color: '#0f172a' }}>Class Performance Overview</h3>
            <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 10 }}>Average Mastery by Skill</div>
            <div style={{ height: 205 }}>
              {barData.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>No graded assessments yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="avg" name="Class Avg %" radius={[5, 5, 0, 0]}>
                      {barData.map((_: any, i: number) => (
                        <Cell key={i} fill={['#2563eb', '#3b82f6', '#2563eb', '#4f46e5', '#7c3aed', '#8b5cf6', '#14b8a6'][i % 7]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Bottom: Student Growth Trajectory with Historical | Forecast -> Divider */}
        <div className="ind-card" style={{ borderRadius: 16, border: 'none', boxShadow: '0 6px 18px rgba(37, 99, 235, 0.06)' }}>
          <div className="ind-growth-row" style={{ alignItems: 'flex-start' }}>
            <div className="ind-flex-main">
              <div className="ind-flex-between" style={{ marginBottom: 4, gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Student Growth Trajectory</h3>
                {forecastSplitLabel && (
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8' }}>Historical &nbsp;|&nbsp; Forecast →</span>
                )}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>Average Scale Score (%)</div>
              <div style={{ height: 210 }}>
                {growthTrajectory.length === 0 ? (
                  <div style={{ padding: 50, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Publish 1+ assessments to generate growth trajectory.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={growthTrajectory}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      {forecastSplitLabel && (
                        <ReferenceLine x={forecastSplitLabel} stroke="#94a3b8" strokeDasharray="4 4" />
                      )}
                      <Area type="monotone" dataKey="historical" name="Historical Avg %" stroke="#1d4ed8" strokeWidth={2.5} fill="#dbeafe" fillOpacity={0.45} connectNulls />
                      <Line type="monotone" dataKey="forecast_with" name="With Support %" stroke="#10b981" strokeWidth={2.5} strokeDasharray="5 5" dot={{ r: 4 }} connectNulls />
                      <Line type="monotone" dataKey="forecast_without" name="Without Intervention %" stroke="#7c3aed" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4 }} connectNulls />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="ind-growth-side">
              <div style={{ border: '1px solid #d1fae5', background: '#f0fdf4', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 800, color: '#059669' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                  Predicted with Support
                </div>
                <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>Stronger growth trajectory</div>
              </div>
              <div style={{ border: '1px solid #ede9fe', background: '#faf5ff', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 800, color: '#7c3aed' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#8b5cf6', display: 'inline-block' }} />
                  Predicted without Support
                </div>
                <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>Lower growth trajectory</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* IMAGES 2 & 6: ENGAGEMENT ANALYTICS & TOP MATERIALS BY INTERACTION */}
      <div className="ind-card" style={{ borderRadius: 16 }}>
        <div className="ind-flex-between" style={{ marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Engagement &amp; Materials Analytics</h3>
            <div style={{ fontSize: 12, color: '#64748b' }}>Live classroom resource usage, homework activity, noticeboard views &amp; discussions</div>
          </div>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: '#059669', background: '#dcfce7', padding: '4px 10px', borderRadius: 999 }}>
            ● {engagement.total_interactions || 0} Total Interactions
          </span>
        </div>

        <div className="ind-grid-fit-sm" style={{ gap: 14 }}>
          {/* Top Materials Donut (Image 6) */}
          <div style={{ border: '1px solid #f1f5f9', borderRadius: 12, padding: 14, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ width: 110, height: 110, position: 'relative', flexShrink: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={materialsBreakdown.some((m: any) => m.value > 0) ? materialsBreakdown : [{ name: 'No activity', value: 1, color: '#e2e8f0' }]}
                    dataKey="value"
                    innerRadius={32}
                    outerRadius={48}
                  >
                    {(materialsBreakdown.some((m: any) => m.value > 0) ? materialsBreakdown : [{ color: '#e2e8f0' }]).map((d: any, i: number) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', textAlign: 'center' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{engagement.total_interactions || 0}</div>
                  <div style={{ fontSize: 9.5, color: '#64748b' }}>events</div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11.5 }}>
              {materialsBreakdown.map((m: any, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: m.color, flexShrink: 0 }} />
                  <span style={{ color: '#334155', fontWeight: 600 }}>{m.name}: <b>{m.value}</b></span>
                </div>
              ))}
            </div>
          </div>

          {/* Image 6 Minimal Trend Cards */}
          <button
            type="button"
            onClick={() => onOpenTab('attendance')}
            style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', cursor: 'pointer' }}
          >
            <div style={{ width: 28, height: 28, borderRadius: 8, background: '#dcfce7', color: '#16a34a', display: 'grid', placeItems: 'center', marginBottom: 8 }}>
              <ArrowUpRight size={15} />
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{engagement.attendance_sessions || 0} sessions</div>
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>Attendance check-ins recorded →</div>
          </button>

          <button
            type="button"
            onClick={() => onOpenView ? onOpenView('announcements') : onOpenTab('discussions')}
            style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', cursor: 'pointer' }}
          >
            <div style={{ width: 28, height: 28, borderRadius: 8, background: '#fee2e2', color: '#dc2626', display: 'grid', placeItems: 'center', marginBottom: 8 }}>
              <ArrowDownRight size={15} />
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{engagement.notice_views || 0} views</div>
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>Announcement &amp; noticeboard reads →</div>
          </button>
        </div>
      </div>

      {/* IMAGE 5: PASTEL KPI CARDS + TOPIC PERFORMANCE OVERVIEW TABLE + STRENGTHS & IMPROVEMENTS */}
      <div className="ind-grid-kpi">
        {[
          { title: 'Total Students', val: totalStudents, sub: 'Active enrolled', bg: '#eff6ff', border: '#bfdbfe', trend: '+Active', trendColor: '#2563eb', tab: 'students' },
          { title: 'Class Average', val: classAvg !== null && classAvg !== undefined ? `${classAvg}%` : '—', sub: 'Published marks', bg: '#f0fdf4', border: '#bbf7d0', trend: (classAvg ?? 0) >= 75 ? '↗ Strong' : '→ Steady', trendColor: '#16a34a', tab: 'progress_grid' },
          { title: 'Median Score', val: median !== null && median !== undefined ? `${median}%` : '—', sub: 'Class midpoint', bg: '#ecfeff', border: '#a5f3fc', trend: 'Balanced', trendColor: '#0891b2', tab: 'progress_grid' },
          { title: 'At-Risk Alerts', val: atRiskCount, sub: 'Needs attention', bg: '#fffbeb', border: '#fde68a', trend: atRiskCount > 0 ? '↘ Review' : '✓ Clear', trendColor: '#d97706', tab: 'gaps' },
          { title: 'Total Exams & HW', val: assessments.length + homeworks.length, sub: `${hwRate}% HW submitted`, bg: '#f5f3ff', border: '#ddd6fe', trend: 'Tracked', trendColor: '#7c3aed', tab: 'assessments' },
        ].map((card, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onOpenTab(card.tab)}
            style={{ background: card.bg, border: `1px solid ${card.border}`, borderRadius: 14, padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, fontWeight: 700, color: '#475569' }}>
              <span>{card.title}</span>
              <span style={{ color: card.trendColor, fontSize: 11, fontWeight: 800 }}>{card.trend}</span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)', marginTop: 6 }}>{card.val}</div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{card.sub} →</div>
          </button>
        ))}
      </div>

      {/* Image 5: Topic Performance Overview Table with Soft Colored Pill Badges */}
      <div className="ind-card" style={{ borderRadius: 16 }}>
        <div className="ind-flex-between" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Topic &amp; Assessment Performance Overview</h3>
          <button onClick={() => onOpenTab('progress_grid')} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
            View All →
          </button>
        </div>
        {topicOverview.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 12.5 }}>Create &amp; grade assessments to see the topic performance breakdown.</div>
        ) : (
          <div className="ind-table-scroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: 12 }}>
                  <th style={{ padding: '10px 12px' }}>Topic / Assessment</th>
                  <th style={{ padding: '10px 12px' }}>Average Score</th>
                  <th style={{ padding: '10px 12px' }}>70%+ Rate</th>
                  <th style={{ padding: '10px 12px' }}>85%+ Mastery</th>
                  <th style={{ padding: '10px 12px' }}>Students</th>
                </tr>
              </thead>
              <tbody>
                {topicOverview.map((t: any) => {
                  const pAvg = softPillStyle(t.average_pct);
                  const p70 = softPillStyle(t.pass_70_pct);
                  const p85 = softPillStyle(t.mastery_85_pct);
                  return (
                    <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>{t.topic || t.title}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{ background: pAvg.bg, color: pAvg.fg, padding: '3px 9px', borderRadius: 6, fontSize: 12, fontWeight: 800 }}>
                          {t.average_pct !== null ? `${t.average_pct}%` : '—'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{ background: p70.bg, color: p70.fg, padding: '3px 9px', borderRadius: 6, fontSize: 12, fontWeight: 800 }}>
                          {t.pass_70_pct !== null && t.pass_70_pct !== undefined ? `${t.pass_70_pct}%` : '—'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{ background: p85.bg, color: p85.fg, padding: '3px 9px', borderRadius: 6, fontSize: 12, fontWeight: 800 }}>
                          {t.mastery_85_pct !== null && t.mastery_85_pct !== undefined ? `${t.mastery_85_pct}%` : '—'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 600, color: '#334155' }}>{t.total_students}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* KEY STRENGTHS vs AREAS FOR IMPROVEMENT (Image 5 Bottom) */}
      <div className="ind-grid-fit">
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
          <h4 style={{ margin: '0 0 12px', fontSize: 14.5, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={16} color="#10b981" /> Key Strengths
          </h4>
          {strengths.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>No scored topics yet.</div>
          ) : strengths.map((s: any) => (
            <div key={s.id} style={{ background: '#f0fdf4', borderRadius: 8, padding: '9px 12px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>{s.topic || s.title}</span>
              <span style={{ fontWeight: 800, color: '#16a34a' }}>{s.average_pct}%</span>
            </div>
          ))}
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
          <h4 style={{ margin: '0 0 12px', fontSize: 14.5, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertTriangle size={16} color="#e11d48" /> Areas for Improvement
          </h4>
          {improvements.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>No scored topics yet.</div>
          ) : improvements.map((s: any) => (
            <div key={s.id} style={{ background: '#fff1f2', borderRadius: 8, padding: '9px 12px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>{s.topic || s.title}</span>
              <span style={{ fontWeight: 800, color: '#e11d48' }}>{s.average_pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. CLASS PROGRESS MATRIX, AMIRA SQUARES, ATOMI MARKS & IMAGE 15 SUMMARY
// ============================================================================
export const ClassProgressMatrixView: React.FC<{
  classroom: any;
  analytics: any;
  notify: (msg: string) => void;
  onRefresh: () => void;
}> = ({ classroom, analytics, notify, onRefresh }) => {
  const [viewMode, setViewMode] = useState<'grid' | 'modules' | 'marks'>('grid');
  const [groupOpen, setGroupOpen] = useState(true);
  const [selectedCell, setSelectedCell] = useState<{ student: any; col: any; cell: any } | null>(null);
  const [selectedModuleTopic, setSelectedModuleTopic] = useState<string>('all');

  const cols = analytics?.matrix_columns || [];
  const rows = analytics?.matrix_rows || [];
  const topics = analytics?.topic_overview || [];

  const handleDownloadCsv = () => {
    const headers = ['Student Name', 'Admission ID', 'Overall Avg %', ...cols.map((c: any) => c.title)];
    const lines = [headers.join(',')];
    rows.forEach((r: any) => {
      const vals = [
        `"${r.name}"`,
        r.admission_number || '',
        r.overall_average !== null ? `${r.overall_average}%` : '',
        ...cols.map((c: any) => {
          const sc = r.scores?.[String(c.id)];
          return sc?.pct !== null && sc?.pct !== undefined ? `${sc.pct}%` : '';
        }),
      ];
      lines.push(vals.join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${classroom?.code || 'class'}_progress_marks.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Progress report CSV downloaded!');
  };

  const handleQuickRemedial = async (studentId: number, topic: string) => {
    try {
      await request(`independent/classrooms/${classroom.id}/remedial-worksheets/`, {
        method: 'POST',
        body: JSON.stringify({ student_user_id: studentId, topic }),
      });
      notify(`Remedial worksheet assigned for ${topic}!`);
      setSelectedCell(null);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to generate worksheet.');
    }
  };

  const filteredCols = selectedModuleTopic === 'all' ? cols : cols.filter((c: any) => (c.topic || c.title) === selectedModuleTopic);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={() => setViewMode('grid')}
              style={{ background: viewMode === 'grid' ? 'var(--brand-primary, #4f46e5)' : '#f1f5f9', color: viewMode === 'grid' ? '#fff' : '#334155', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
            >
              Grid View (Class Progress)
            </button>
            <button
              onClick={() => setViewMode('modules')}
              style={{ background: viewMode === 'modules' ? '#9333ea' : '#f1f5f9', color: viewMode === 'modules' ? '#fff' : '#334155', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
            >
              Skills Status Matrix
            </button>
            <button
              onClick={() => setViewMode('marks')}
              style={{ background: viewMode === 'marks' ? '#2563eb' : '#f1f5f9', color: viewMode === 'marks' ? '#fff' : '#334155', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
            >
              Marks &amp; Class Average
            </button>
          </div>

          <button
            onClick={handleDownloadCsv}
            style={{ background: '#2563eb', color: '#ffffff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Download size={14} /> Download CSV
          </button>
        </div>

        {/* 6-Color Legend (Image 4) */}
        {viewMode !== 'marks' && (
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 11.5, color: '#475569', marginBottom: 14, padding: '8px 12px', background: '#f8fafc', borderRadius: 8 }}>
            {[
              { label: 'Mastered', color: '#4ade80' },
              { label: 'Satisfactory', color: '#facc15' },
              { label: 'Can do better', color: '#fb923c' },
              { label: 'Need attention', color: '#f87171' },
              { label: 'In progress', color: '#cbd5e1' },
              { label: 'Yet to start', color: '#ffffff', border: '#cbd5e1' },
            ].map((l, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <span style={{ width: 14, height: 8, borderRadius: 999, background: l.color, border: l.border ? `1px solid ${l.border}` : 'none', display: 'inline-block' }} />
                {l.label}
              </span>
            ))}
          </div>
        )}

        {cols.length === 0 || rows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
            Enrol students and create/grade assessments to populate the Class Progress Matrix.
          </div>
        ) : viewMode === 'grid' ? (
          /* SPLASHLEARN COLLAPSIBLE GRID VIEW (Image 4) */
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 4, fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th style={{ padding: '10px 12px', textAlign: 'left', color: '#475569' }}>Topic / Assessment</th>
                  {rows.map((r: any) => (
                    <th key={r.student_id} style={{ padding: '10px 8px', textAlign: 'center', color: '#0f172a', fontWeight: 700 }}>
                      {r.name.split(' ')[0]}
                    </th>
                  ))}
                </tr>
                <tr>
                  <th
                    colSpan={rows.length + 1}
                    onClick={() => setGroupOpen(v => !v)}
                    style={{
                      background: '#6c72cb',
                      color: '#ffffff',
                      padding: '9px 14px',
                      borderRadius: 8,
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: 13.5,
                      fontWeight: 700,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>{classroom?.subject || 'Course Assessments'} ({cols.length})</span>
                      {groupOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                  </th>
                </tr>
              </thead>
              {groupOpen && (
                <tbody>
                  {cols.map((col: any) => (
                    <tr key={col.id}>
                      <td style={{ padding: '10px 12px', background: '#f8fafc', fontWeight: 700, color: '#0f172a', borderRadius: 6 }}>
                        <div>{col.title}</div>
                        <div style={{ fontSize: 10.5, color: '#64748b', fontWeight: 500 }}>{col.topic} · {col.date}</div>
                      </td>
                      {rows.map((r: any) => {
                        const cell = r.scores?.[String(col.id)];
                        const st = matrixCellStyle(cell?.pct);
                        return (
                          <td
                            key={r.student_id}
                            onClick={() => setSelectedCell({ student: r, col, cell })}
                            style={{
                              background: st.bg,
                              color: st.text,
                              textAlign: 'center',
                              fontWeight: 800,
                              borderRadius: 6,
                              padding: '10px 6px',
                              cursor: 'pointer',
                              minWidth: 64,
                              border: cell?.pct === null || cell?.pct === undefined ? '1px solid #e2e8f0' : 'none',
                            }}
                            title="Click for student detail & stars"
                          >
                            {cell?.pct !== null && cell?.pct !== undefined ? `${Math.round(cell.pct)}%` : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
        ) : viewMode === 'modules' ? (
          /* AMIRA SKILLS STATUS MATRIX (Image 7) */
          <div className="ind-modules-split-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                onClick={() => setSelectedModuleTopic('all')}
                style={{
                  background: selectedModuleTopic === 'all' ? '#9333ea' : '#ffffff',
                  color: selectedModuleTopic === 'all' ? '#ffffff' : '#475569',
                  border: '1px solid #d8b4fe',
                  borderRadius: 8,
                  padding: '9px 12px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                All Topics ({cols.length})
              </button>
              {Array.from(new Set(cols.map((c: any) => c.topic || c.title))).map((tName: any) => (
                <button
                  key={tName}
                  onClick={() => setSelectedModuleTopic(tName)}
                  style={{
                    background: selectedModuleTopic === tName ? '#9333ea' : '#ffffff',
                    color: selectedModuleTopic === tName ? '#ffffff' : '#6d28d9',
                    border: '1px solid #d8b4fe',
                    borderRadius: 8,
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {tName}
                </button>
              ))}
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 4, fontSize: 12 }}>
                <thead>
                  <tr>
                    <th style={{ background: '#f1f5f9', padding: '10px 12px', textAlign: 'left', borderRadius: 6, color: '#334155' }}>Student Name</th>
                    {filteredCols.map((c: any, idx: number) => (
                      <th key={c.id} style={{ background: '#9333ea', color: '#ffffff', padding: '10px 8px', textAlign: 'center', borderRadius: 6, fontSize: 11.5 }}>
                        Module {idx + 1}: {(c.topic || c.title).slice(0, 14)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r: any) => (
                    <tr key={r.student_id}>
                      <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0f172a', borderBottom: '1px solid #f1f5f9' }}>{r.name}</td>
                      {filteredCols.map((c: any) => {
                        const cell = r.scores?.[String(c.id)];
                        const st = matrixCellStyle(cell?.pct);
                        return (
                          <td key={c.id} style={{ textAlign: 'center', padding: 4 }}>
                            <div
                              onClick={() => setSelectedCell({ student: r, col: c, cell })}
                              title={`${r.name}: ${cell?.pct !== null && cell?.pct !== undefined ? `${cell.pct}%` : 'Not started'}`}
                              style={{ height: 26, borderRadius: 4, background: st.bg, border: '1px solid rgba(15,23,42,0.06)', cursor: 'pointer' }}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* ATOMI-STYLE CLEAN TABLE WITH AVATARS (Image 8) */
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: 12 }}>
                  <th style={{ padding: '12px 14px' }}>Students</th>
                  <th style={{ padding: '12px 14px' }}>Overall average</th>
                  <th style={{ padding: '12px 14px' }}>Weighted (Criteria)</th>
                  <th style={{ padding: '12px 14px' }}>Grade</th>
                  {cols.map((c: any) => (
                    <th key={c.id} style={{ padding: '12px 14px' }}>
                      <div>{c.title}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>{c.date}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontWeight: 700 }}>
                  <td style={{ padding: '12px 14px', color: '#334155', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 30, height: 30, borderRadius: '50%', background: '#e2e8f0', color: '#475569', display: 'grid', placeItems: 'center', fontSize: 12 }}>
                      <Users size={14} />
                    </span>
                    Class average
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: (analytics?.class_average || 0) >= 70 ? '#10b981' : '#ef4444' }} />
                      {analytics?.class_average !== null ? `${analytics.class_average}%` : '—'}
                    </span>
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 11.5, color: '#64748b' }}>
                    {analytics?.active_criteria?.name ? analytics.active_criteria.name.split('(')[0].trim() : 'Criteria'}
                  </td>
                  <td style={{ padding: '12px 14px', fontSize: 11.5, color: '#64748b' }}>Pass ≥ {analytics?.active_criteria?.passing_percentage ?? 40}%</td>
                  {cols.map((c: any) => (
                    <td key={c.id} style={{ padding: '12px 14px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: (c.class_average || 0) >= 70 ? '#10b981' : '#ef4444' }} />
                        {c.class_average !== null ? `${c.class_average}%` : '—'}
                      </span>
                    </td>
                  ))}
                </tr>
                {rows.map((r: any) => (
                  <tr key={r.student_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar name={r.name} role="student" size={30} />
                      <span>{r.name}</span>
                    </td>
                    <td style={{ padding: '12px 14px', fontWeight: 700 }}>
                      {r.overall_average !== null ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: r.overall_average >= 70 ? '#10b981' : '#ef4444' }} />
                          {r.overall_average}%
                        </span>
                      ) : '—'}
                    </td>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: '#334155' }}>
                      {r.composite_score !== null && r.composite_score !== undefined ? `${r.composite_score}%` : '—'}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontSize: 11.5,
                        fontWeight: 800,
                        background: r.passed === false ? '#fee2e2' : r.letter_grade && r.letter_grade !== '—' ? '#eef2ff' : '#f1f5f9',
                        color: r.passed === false ? '#991b1b' : r.letter_grade && r.letter_grade !== '—' ? '#4338ca' : '#64748b'
                      }}>
                        {r.letter_grade || '—'}
                      </span>
                    </td>
                    {cols.map((c: any) => {
                      const sc = r.scores?.[String(c.id)];
                      return (
                        <td key={c.id} style={{ padding: '12px 14px' }}>
                          {sc?.pct !== null && sc?.pct !== undefined ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: sc.pct >= 70 ? '#10b981' : '#ef4444' }} />
                              {Math.round(sc.pct)}%
                            </span>
                          ) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* IMAGE 15: ASSESSMENT BAR DISTRIBUTION + MIN / AVG / MAX HEATMAP MATRIX */}
      {topics.length > 0 && (
        <div className="ind-assessment-split-grid">
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 18 }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>Achievement by Assessment</h4>
            <div style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topics.map((t: any) => ({ name: (t.topic || t.title).slice(0, 12), avg: t.average_pct ?? 0 }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="avg" name="Average %" radius={[4, 4, 0, 0]}>
                    {topics.map((t: any, i: number) => (
                      <Cell key={i} fill={(t.average_pct ?? 0) >= 75 ? '#10b981' : (t.average_pct ?? 0) >= 55 ? '#facc15' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 18, overflowX: 'auto' }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>Min / Avg / Max Breakdown</h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'center' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '7px 8px', textAlign: 'left' }}>Topic</th>
                  <th style={{ padding: '7px' }}>Min</th>
                  <th style={{ padding: '7px' }}>Avg</th>
                  <th style={{ padding: '7px' }}>Max</th>
                </tr>
              </thead>
              <tbody>
                {topics.map((t: any) => {
                  const pMin = softPillStyle(t.min_pct);
                  const pAvg = softPillStyle(t.average_pct);
                  const pMax = softPillStyle(t.max_pct);
                  return (
                    <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '7px 8px', textAlign: 'left', fontWeight: 700, color: '#0f172a' }}>{(t.topic || t.title).slice(0, 18)}</td>
                      <td style={{ padding: 4, background: pMin.bg, color: pMin.fg, fontWeight: 700 }}>{t.min_pct !== null && t.min_pct !== undefined ? `${t.min_pct}%` : '—'}</td>
                      <td style={{ padding: 4, background: pAvg.bg, color: pAvg.fg, fontWeight: 800 }}>{t.average_pct !== null && t.average_pct !== undefined ? `${t.average_pct}%` : '—'}</td>
                      <td style={{ padding: 4, background: pMax.bg, color: pMax.fg, fontWeight: 700 }}>{t.max_pct !== null && t.max_pct !== undefined ? `${t.max_pct}%` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SPLASHLEARN POPOVER DETAIL MODAL WHEN CLICKING ANY CELL (Image 4 with Stars) */}
      {selectedCell && (
        <div className="ind-modal-overlay" style={{ background: 'rgba(15, 23, 42, 0.45)' }}>
          <div className="ind-modal-card" style={{ maxWidth: 430 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    {selectedCell.student.name}'s Accuracy - {selectedCell.cell?.pct !== null && selectedCell.cell?.pct !== undefined ? `${selectedCell.cell.pct}%` : 'Pending'}
                  </h4>
                  {selectedCell.cell?.pct !== null && selectedCell.cell?.pct !== undefined && selectedCell.cell.pct < 60 && (
                    <span style={{ background: '#ef4444', color: '#ffffff', fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999 }}>Need Attention</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{selectedCell.col.title} ({selectedCell.col.topic})</div>
              </div>
              <button onClick={() => setSelectedCell(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>

            <div style={{ borderTop: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9', padding: '12px 0', marginBottom: 14 }}>
              <div className="ind-grid-matrix-cell" style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 8 }}>
                <span>Assessment</span>
                <span>Accuracy</span>
                <span>Stars</span>
              </div>
              <div className="ind-grid-matrix-cell" style={{ fontSize: 13 }}>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{selectedCell.col.title}</span>
                <span style={{ fontWeight: 700, color: '#334155' }}>
                  {selectedCell.cell?.score || '0'}/{selectedCell.col.max_marks}
                </span>
                <span style={{ display: 'inline-flex', gap: 2 }}>
                  {[1, 2, 3].map(s => {
                    const pct = selectedCell.cell?.pct || 0;
                    const filled = (s === 1 && pct >= 40) || (s === 2 && pct >= 70) || (s === 3 && pct >= 85);
                    return <Star key={s} size={13} color="#f59e0b" fill={filled ? '#facc15' : 'none'} />;
                  })}
                </span>
              </div>
              {selectedCell.cell?.feedback && (
                <div style={{ marginTop: 10, fontSize: 12, color: '#475569', background: '#f8fafc', padding: '8px 10px', borderRadius: 8 }}>
                  <b>Feedback:</b> "{selectedCell.cell.feedback}"
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                onClick={() => handleQuickRemedial(selectedCell.student.student_id, selectedCell.col.topic || selectedCell.col.title)}
                style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', textDecoration: 'underline' }}
              >
                Reassign to {selectedCell.student.name.split(' ')[0]}
              </button>
              <button onClick={() => setSelectedCell(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. NEBULAR-STYLE HOMEWORK INSIGHTS VIEW (Image 3)
// ============================================================================
export const HomeworkInsightsView: React.FC<{
  classroom: any;
  analytics: any;
  homeworks: any[];
  onGradeHomework: (hwId: number) => void;
  onAssignHomework: () => void;
}> = ({ classroom, analytics, homeworks, onGradeHomework, onAssignHomework }) => {
  const [subTab, setSubTab] = useState<'insights' | 'students' | 'problems'>('insights');
  const [selectedHwId, setSelectedHwId] = useState<string>('all');
  const hw = analytics?.homework_insights || {};
  const topicOverview = analytics?.topic_overview || [];

  const activeHw = selectedHwId === 'all' ? null : homeworks.find(h => String(h.id) === selectedHwId);

  const displaySubRate = activeHw
    ? (activeHw.total_students ? Math.round((activeHw.submission_count / activeHw.total_students) * 100) : 0)
    : (hw.submission_rate ?? 0);
  const displayCompRate = activeHw
    ? (activeHw.total_students ? Math.round(((activeHw.submission_count + activeHw.graded_count) / (activeHw.total_students * 2)) * 100) : 0)
    : (hw.avg_completion ?? 0);

  const radarData = (topicOverview.length >= 3 ? topicOverview.slice(0, 6) : [
    { topic: 'Completion', average_pct: displayCompRate },
    { topic: 'Accuracy', average_pct: hw.avg_correctness || 0 },
    { topic: 'Submission', average_pct: displaySubRate },
    { topic: 'Attendance', average_pct: analytics?.attendance_rate_overall ?? 0 },
    { topic: 'Consistency', average_pct: analytics?.class_average || 0 },
  ]).map((t: any) => ({
    skill: (t.topic || t.title || '').slice(0, 14),
    score: t.average_pct ?? 0,
  }));

  const trendData = hw.trends || [];
  const scoreBuckets = hw.score_buckets || [];
  const statusBars = hw.status_bars || [];
  const misconceptions = analytics?.areas_for_improvement?.slice(0, 3) || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header Bar (Image 3) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b' }}>Homework Review</div>
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
            {activeHw ? activeHw.title : `${classroom?.name} — Homework Insights`}
          </h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select
            value={selectedHwId}
            onChange={e => setSelectedHwId(e.target.value)}
            style={{ border: '1px solid #cbd5e1', borderRadius: 9, padding: '7px 12px', fontSize: 12.5, fontWeight: 700, background: '#ffffff' }}
          >
            <option value="all">All Assignments ({homeworks.length})</option>
            {homeworks.map(h => <option key={h.id} value={h.id}>{h.title} (Due {h.due_date})</option>)}
          </select>
          <span style={{ background: '#ede9fe', color: '#5b21b6', fontSize: 11.5, fontWeight: 700, padding: '5px 11px', borderRadius: 999 }}>
            ● {activeHw ? `Due ${activeHw.due_date}` : `${homeworks.length} Active`}
          </span>
          <button
            onClick={onAssignHomework}
            style={{ background: '#5b21b6', color: '#ffffff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
          >
            + Assign Homework
          </button>
        </div>
      </div>

      {/* 4 KPI Progress Cards (Image 3) */}
      <div className="ind-grid-kpi">
        {[
          { label: 'Submission Rate', val: `${displaySubRate}%`, pct: displaySubRate, bar: '#34d399', iconBg: '#ede9fe', iconColor: '#6d28d9' },
          { label: 'Avg Completion', val: `${displayCompRate}%`, pct: displayCompRate, bar: '#34d399', iconBg: '#ede9fe', iconColor: '#6d28d9' },
          { label: 'Avg Correctness', val: `${hw.avg_correctness ?? 0}%`, pct: hw.avg_correctness ?? 0, bar: '#34d399', iconBg: '#ede9fe', iconColor: '#6d28d9' },
          { label: 'At-Risk Students', val: `${hw.at_risk_count ?? 0}`, pct: 0, sub: 'Requires attention', bar: '#ef4444', iconBg: '#fee2e2', iconColor: '#dc2626', isAlert: true },
        ].map((c, i) => (
          <div key={i} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{c.label}</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: c.isAlert ? '#dc2626' : 'var(--portal-text-color, #0f172a)', marginTop: 4 }}>{c.val}</div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: c.iconBg, color: c.iconColor, display: 'grid', placeItems: 'center' }}>
                {c.isAlert ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
              </div>
            </div>
            {c.isAlert ? (
              <div style={{ fontSize: 11.5, color: '#dc2626', fontWeight: 700, marginTop: 10 }}>{c.sub}</div>
            ) : (
              <div style={{ height: 6, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden', marginTop: 12 }}>
                <div style={{ width: `${Math.min(100, c.pct)}%`, height: '100%', background: c.bar }} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 3 Pill Tabs: Insights | Students | Problems (Image 3) */}
      <div className="ind-pill-tabs">
        {[
          { id: 'insights', label: 'Insights' },
          { id: 'students', label: `Students (${homeworks.length})` },
          { id: 'problems', label: 'Problems & Instructions' },
        ].map(p => (
          <button
            key={p.id}
            onClick={() => setSubTab(p.id as any)}
            style={{ background: subTab === p.id ? '#5b21b6' : 'transparent', color: subTab === p.id ? '#fff' : '#64748b', border: 'none', borderRadius: 999, padding: '7px 18px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {subTab === 'insights' ? (
        <>
          <div className="ind-grid-fit">
            <div className="ind-card">
              <h4 style={{ margin: '0 0 10px', fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>Micro-skill Performance</h4>
              <div style={{ height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11, fill: '#475569' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <Radar name="Mastery %" dataKey="score" stroke="#4f46e5" fill="#93c5fd" fillOpacity={0.5} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="ind-card">
              <div className="ind-flex-between" style={{ marginBottom: 10 }}>
                <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>Performance Trends</h4>
                <div style={{ display: 'flex', gap: 12, fontSize: 11.5, fontWeight: 700 }}>
                  <span style={{ color: '#5b21b6' }}>● Submission Rate</span>
                  <span style={{ color: '#10b981' }}>● Correctness</span>
                </div>
              </div>
              <div style={{ height: 240 }}>
                {trendData.length === 0 ? (
                  <div style={{ padding: 60, textAlign: 'center', color: '#94a3b8', fontSize: 12.5 }}>Assign &amp; grade homework to plot trends.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#64748b' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10.5, fill: '#64748b' }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="submission_rate" name="Submission %" stroke="#5b21b6" strokeWidth={2.2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="correctness" name="Correctness %" stroke="#10b981" strokeWidth={2.2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="ind-grid-fit-sm">
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>Score Distribution</h4>
              <div style={{ height: 185 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreBuckets}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Submissions" fill="#5b21b6" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>Submission Breakdown</h4>
              <div style={{ height: 185 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusBars}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Students" fill="#ea8c8c" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>Top Misconceptions &amp; Gaps</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {misconceptions.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: '#64748b', padding: 14 }}>No low-scoring misconception areas detected yet.</div>
                ) : misconceptions.map((m: any) => (
                  <div key={m.id} style={{ background: '#fff5f5', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: '#7f1d1d' }}>{m.topic || m.title}</div>
                    <div style={{ fontSize: 11.5, color: '#b91c1c', marginTop: 2 }}>
                      Class avg {m.average_pct}% · {m.students_below_80} student(s) below 80%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : subTab === 'students' ? (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {homeworks.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>No homework assigned yet.</div>
          ) : (activeHw ? [activeHw] : homeworks).map(h => (
            <div key={h.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{h.title}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{h.instructions || h.description || 'No description'}</div>
                <div style={{ fontSize: 11.5, color: '#dc2626', fontWeight: 700, marginTop: 4 }}>Due {h.due_date} · {h.total_points} pts</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ fontSize: 12, textAlign: 'right' }}>
                  <div style={{ fontWeight: 800 }}>{h.submission_count} / {h.total_students ?? 0} Submitted</div>
                  <div style={{ fontSize: 11, color: '#d97706', fontWeight: 700 }}>{h.pending_count ?? 0} pending</div>
                </div>
                <button
                  onClick={() => onGradeHomework(h.id)}
                  style={{ background: '#5b21b6', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                >
                  Track &amp; Grade
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(activeHw ? [activeHw] : homeworks).length === 0 ? (
            <div style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>No problems or instructions created yet.</div>
          ) : (activeHw ? [activeHw] : homeworks).map((h, idx) => (
            <div key={h.id} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong style={{ fontSize: 15, color: '#0f172a' }}>#{idx + 1} · {h.title}</strong>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: '#5b21b6', background: '#ede9fe', padding: '3px 9px', borderRadius: 999 }}>{h.total_points} pts</span>
              </div>
              <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.55 }}>{h.instructions || h.description || 'No detailed instructions provided.'}</div>
              {h.attachment_name && (
                <a href={h.attachment_data || h.attachment_url} download={h.attachment_name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#5b21b6', marginTop: 8 }}>
                  <Download size={13} /> {h.attachment_name}
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 4. TOPIC BREAKDOWN DONUTS + KNOWLEDGE GAPS (Images 10, 12)
// ============================================================================
export const KnowledgeGapsAndTopicsView: React.FC<{
  classroom: any;
  analytics: any;
  notify: (msg: string) => void;
  onRefresh: () => void;
}> = ({ classroom, analytics, notify, onRefresh }) => {
  const topics = analytics?.topic_overview || [];
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(topics[0]?.id || null);
  const [threshold, setThreshold] = useState<number>(80);
  const [selectedGapIds, setSelectedGapIds] = useState<number[]>([]);

  const activeTopic = topics.find((t: any) => t.id === selectedTopicId) || topics[0];

  const participationDonut = activeTopic ? [
    { name: 'Active', value: activeTopic.total_students - activeTopic.no_data, color: '#3b82f6' },
    { name: 'Inactive', value: activeTopic.no_data, color: '#e2e8f0' },
  ] : [];

  const progressDonut = activeTopic ? [
    { name: 'Completed (80%+)', value: activeTopic.completed, color: '#7c3aed' },
    { name: 'In Progress (60-79%)', value: activeTopic.in_progress, color: '#c084fc' },
    { name: 'Needs Help (<60%)', value: activeTopic.needs_help, color: '#f87171' },
    { name: 'No Data', value: activeTopic.no_data, color: '#e2e8f0' },
  ].filter(d => d.value > 0) : [];

  const gapTopics = topics.filter((t: any) => t.average_pct !== null && t.average_pct < threshold);

  const handleAssignRemedialForGaps = async () => {
    const warnings = analytics?.early_warnings || [];
    const targetStudentId = warnings[0]?.student_id || analytics?.student_performance?.[0]?.student_id;
    if (!targetStudentId) {
      notify('No enrolled students found in this classroom.');
      return;
    }
    for (const tid of selectedGapIds) {
      const top = topics.find((t: any) => t.id === tid);
      if (top) {
        await request(`independent/classrooms/${classroom.id}/remedial-worksheets/`, {
          method: 'POST',
          body: JSON.stringify({ student_user_id: targetStudentId, topic: top.topic || top.title }),
        });
      }
    }
    notify(`Assigned ${selectedGapIds.length} targeted remedial worksheet(s)!`);
    setSelectedGapIds([]);
    onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="ind-grid-fit">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {topics.length === 0 ? (
            <div className="ind-card" style={{ padding: 30, textAlign: 'center', color: '#64748b' }}>
              Create &amp; grade assessments to see chapter/topic mastery breakdown.
            </div>
          ) : topics.map((t: any, idx: number) => {
            const active = activeTopic?.id === t.id;
            return (
              <div
                key={t.id}
                onClick={() => setSelectedTopicId(t.id)}
                style={{
                  background: '#ffffff',
                  border: active ? '2px solid #7c3aed' : '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '14px 16px',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ border: '1.5px solid #7c3aed', color: '#7c3aed', borderRadius: 6, width: 24, height: 24, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 800, flexShrink: 0 }}>
                      {idx + 1}
                    </span>
                    <strong style={{ fontSize: 14.5, color: '#0f172a', wordBreak: 'break-word' }}>{t.topic || t.title}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: 12 }}>
                    <div style={{ width: 90, height: 6, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
                      <div style={{ width: `${t.participation_rate}%`, height: '100%', background: '#7c3aed' }} />
                    </div>
                    <span>Participation <b>{t.participation_rate}%</b></span>
                    <span style={{ color: t.needs_help > 0 ? '#dc2626' : '#64748b' }}>Needs Help <b>{t.needs_help}</b></span>
                  </div>
                </div>
                <ChevronRight size={18} color="#94a3b8" style={{ flexShrink: 0 }} />
              </div>
            );
          })}
        </div>

        <div className="ind-card" style={{ borderRadius: 16 }}>
          {!activeTopic ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Select a topic on the left.</div>
          ) : (
            <>
              <div className="ind-flex-between" style={{ marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>{activeTopic.topic || activeTopic.title}</h3>
                <span style={{ fontSize: 12, fontWeight: 700, background: '#f1f5f9', padding: '4px 10px', borderRadius: 8 }}>⇄ {classroom?.subject}</span>
              </div>

              <div className="ind-grid-2" style={{ gap: 14 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Participation Rate</div>
                  <div style={{ height: 150 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={participationDonut} dataKey="value" innerRadius={38} outerRadius={58} paddingAngle={2}>
                          {participationDonut.map((d, i) => <Cell key={i} fill={d.color} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#475569' }}>
                    <div><b style={{ color: '#3b82f6' }}>●</b> Active: <b>{activeTopic.total_students - activeTopic.no_data}</b></div>
                    <div><b style={{ color: '#cbd5e1' }}>●</b> Inactive: <b>{activeTopic.no_data}</b></div>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Progress Status</div>
                  <div style={{ height: 150 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={progressDonut} dataKey="value" innerRadius={38} outerRadius={58} paddingAngle={2}>
                          {progressDonut.map((d, i) => <Cell key={i} fill={d.color} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#475569', display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {progressDonut.map((d, i) => (
                      <div key={i}><span style={{ color: d.color }}>●</span> {d.name}: <b>{d.value}</b></div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* IMAGE 12: KNOWLEDGE GAPS */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Knowledge gaps</h3>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Assign topics to students with a best score less than {threshold}%</div>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <select value={threshold} onChange={e => setThreshold(Number(e.target.value))} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 700 }}>
              <option value={80}>Best topic score &lt;80%</option>
              <option value={70}>Best topic score &lt;70%</option>
              <option value={60}>Best topic score &lt;60%</option>
            </select>
            <button
              disabled={selectedGapIds.length === 0}
              onClick={handleAssignRemedialForGaps}
              style={{
                background: selectedGapIds.length > 0 ? '#7c3aed' : '#e9d5ff',
                color: selectedGapIds.length > 0 ? '#ffffff' : '#7c3aed',
                border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12.5, fontWeight: 800, cursor: selectedGapIds.length > 0 ? 'pointer' : 'not-allowed'
              }}
            >
              Assign ({selectedGapIds.length})
            </button>
          </div>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fef3c7', color: '#92400e', fontSize: 12, fontWeight: 700, padding: '5px 12px', borderRadius: 8, marginBottom: 12 }}>
          <AlertTriangle size={14} /> {gapTopics.length} topics with students at risk
        </div>

        {gapTopics.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#16a34a', background: '#f0fdf4', borderRadius: 10, fontSize: 13, fontWeight: 600 }}>
            ✓ No knowledge gaps below {threshold}% detected!
          </div>
        ) : (
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden' }}>
            {gapTopics.map((g: any, idx: number) => (
              <label key={g.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: idx < gapTopics.length - 1 ? '1px solid #f1f5f9' : 'none', cursor: 'pointer' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <input
                    type="checkbox"
                    checked={selectedGapIds.includes(g.id)}
                    onChange={e => {
                      if (e.target.checked) setSelectedGapIds(prev => [...prev, g.id]);
                      else setSelectedGapIds(prev => prev.filter(x => x !== g.id));
                    }}
                  />
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>{g.topic || g.title}</span>
                </div>
                <span style={{ fontSize: 12.5, color: '#e11d48', fontWeight: 700 }}>
                  {g.students_below_80} student(s) · Avg {g.average_pct}%
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 5. WEEKLY OVERVIEW & DARK SESSION TIMELINE (Images 9, 13)
// ============================================================================
export const WeeklyAndTimelineView: React.FC<{
  classroom: any;
  analytics: any;
}> = ({ classroom, analytics }) => {
  const weekly = analytics?.weekly_overview || { dates: [], rows: [] };
  const trajectory = (analytics?.growth_trajectory || []).filter((x: any) => x.historical !== null);

  const badgeForStatus = (st: string) => {
    if (st === 'present') return { bg: '#dbeafe', fg: '#2563eb', bar: '#93c5fd', symbol: '★', title: 'Present' };
    if (st === 'late') return { bg: '#fef3c7', fg: '#d97706', bar: '#fde68a', symbol: '▲', title: 'Late' };
    if (st === 'absent') return { bg: '#f3e8ff', fg: '#9333ea', bar: '#e9d5ff', symbol: '●', title: 'Absent' };
    return { bg: '#f1f5f9', fg: '#cbd5e1', bar: '', symbol: '✕', title: 'No record' };
  };

  const peak = trajectory.length ? Math.max(...trajectory.map((t: any) => t.historical)) : 0;
  const dip = trajectory.length ? Math.min(...trajectory.map((t: any) => t.historical)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* IMAGE 9: CLEVER WEEKLY OVERVIEW */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ background: '#2563eb', color: '#ffffff', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 15 }}>Class Analytics — Weekly Overview</strong>
          <span style={{ fontSize: 12, opacity: 0.9 }}>{classroom?.name}</span>
        </div>
        <div style={{ padding: 18, overflowX: 'auto' }}>
          {weekly.rows.length === 0 ? (
            <div style={{ padding: 30, textAlign: 'center', color: '#64748b' }}>Enrol students and record attendance to view the weekly grid.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left' }}>Name</th>
                  {weekly.dates.map((d: any) => (
                    <th key={d.date} style={{ padding: '10px 8px', textAlign: 'center', fontSize: 12 }}>
                      <div>{d.day}</div>
                      <div style={{ fontWeight: 500, color: '#94a3b8' }}>{d.label}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weekly.rows.map((r: any) => (
                  <tr key={r.student_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: '#0f172a' }}>{r.name}</td>
                    {r.days.map((d: any) => {
                      const b = badgeForStatus(d.status);
                      return (
                        <td key={d.date} style={{ padding: '10px 8px', textAlign: 'center' }}>
                          {d.status === 'none' ? (
                            <span title={b.title} style={{ color: '#cbd5e1', fontSize: 13, fontWeight: 800 }}>✕</span>
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <span title={b.title} style={{ display: 'inline-grid', placeItems: 'center', width: 26, height: 26, borderRadius: 6, background: b.bg, color: b.fg, fontSize: 12, fontWeight: 800 }}>
                                {b.symbol}
                              </span>
                              <span style={{ width: 20, height: 6, borderRadius: 999, background: '#e2e8f0', display: 'inline-block' }} />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* IMAGE 13: DARK SESSION TIMELINE & ENGAGEMENT CURVE */}
      <div style={{ background: '#0b1020', color: '#f8fafc', borderRadius: 16, padding: 22, border: '1px solid #1e293b' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#ffffff' }}>
              Assessment &amp; Session <span style={{ color: '#818cf8' }}>Timeline</span>
            </h3>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              {trajectory.length} graded milestones · {analytics?.total_students || 0} students
            </div>
          </div>
          <span style={{ background: '#1e1b4b', color: '#a5b4fc', fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999 }}>● Live Analytics</span>
        </div>

        <div className="ind-grid-kpi-compact" style={{ marginBottom: 18 }}>
          {[
            { val: analytics?.class_average !== null ? `${analytics.class_average}%` : '—', label: 'Class Avg', color: '#818cf8' },
            { val: trajectory.length, label: 'Assessments', color: '#38bdf8' },
            { val: `${analytics?.homework_insights?.submission_rate ?? 0}%`, label: 'Homework Rate', color: '#c084fc' },
            { val: `${dip}%`, label: 'Lowest Dip', color: '#f87171' },
            { val: `${peak}%`, label: 'Peak Avg', color: '#34d399' },
            { val: analytics?.early_warnings?.length || 0, label: 'Alerts', color: '#fbbf24' },
          ].map((m, i) => (
            <div key={i} style={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 10, padding: '12px', textAlign: 'center' }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: m.color }}>{m.val}</div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{m.label}</div>
            </div>
          ))}
        </div>

        <div style={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#e2e8f0', marginBottom: 10 }}>Class Score Curve</div>
          <div style={{ height: 190 }}>
            {trajectory.length === 0 ? (
              <div style={{ padding: 50, textAlign: 'center', color: '#64748b', fontSize: 12.5 }}>Grade assessments to display the longitudinal score curve.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trajectory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
                  <ReferenceLine y={60} stroke="#f59e0b" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="historical" name="Score %" stroke="#818cf8" strokeWidth={2.5} fill="#4f46e5" fillOpacity={0.25} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div style={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#e2e8f0', marginBottom: 10 }}>Key Assessment Milestones</div>
          {trajectory.length === 0 ? (
            <div style={{ fontSize: 12, color: '#64748b' }}>No assessment milestones recorded yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {trajectory.map((t: any, i: number) => {
                const dotColor = t.historical >= 80 ? '#10b981' : t.historical >= 60 ? '#f59e0b' : '#ef4444';
                return (
                  <div key={i} style={{ background: '#0b1020', border: '1px solid #1e293b', borderRadius: 8, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: dotColor, display: 'inline-block' }} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>{t.title}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>{t.label}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 800, color: dotColor }}>{t.historical}% Avg</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. TEACHER CLASS PERFORMANCE VIEW (Cross-Class Charts & Breakdown)
// ============================================================================
export const TeacherClassPerformanceView: React.FC<{
  notify: (msg: string) => void;
  onOpenClassroom?: (classroomId: number) => void;
}> = ({ notify, onOpenClassroom }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    request('independent/teacher/performance/')
      .then((res: any) => { if (active) setData(res); })
      .catch((err: any) => { notify(err?.message || 'Failed to load performance overview.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [notify]);

  if (loading) {
    return (
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 36, textAlign: 'center', color: '#64748b' }}>
        Loading class performance analytics…
      </div>
    );
  }

  const classes: any[] = data?.classes || [];
  const trend: any[] = data?.assessment_trend || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#0f172a' }}>Class Performance Overview</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748b' }}>
            Compare class averages, pass rates, attendance, and assessment score trends across your classes.
          </p>
        </div>
        <span style={{ fontSize: 12, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '6px 12px', borderRadius: 999 }}>
          Passing Criteria: {data?.passing_threshold ?? 40}%
        </span>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
        {[
          { label: 'Overall Class Average', val: `${data?.overall_avg ?? 0}%`, color: '#4f46e5', bg: '#eef2ff' },
          { label: 'Overall Pass Rate', val: `${data?.pass_rate ?? 0}%`, color: '#047857', bg: '#ecfdf5' },
          { label: 'Total Enrolled Students', val: data?.total_students ?? 0, color: '#0369a1', bg: '#e0f2fe' },
          { label: 'Graded Assessments', val: data?.total_assessments ?? 0, color: '#b45309', bg: '#fffbeb' },
        ].map((kpi, i) => (
          <div key={i} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 16 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b' }}>{kpi.label}</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: kpi.color, marginTop: 6 }}>{kpi.val}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 900, color: '#0f172a' }}>Class Average vs Attendance (%)</h3>
          {classes.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>No class data yet.</div>
          ) : (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classes.map(c => ({ name: c.subject || c.classroom_name, 'Avg %': c.average_pct, 'Attendance %': c.attendance_rate }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="Avg %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Attendance %" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 20 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 900, color: '#0f172a' }}>Assessment Score Trend</h3>
          {trend.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Grade assessments to see performance trends.</div>
          ) : (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="title" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="average_pct" name="Average %" stroke="#2563eb" fill="#dbeafe" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Per-Class Table */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 20 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 900, color: '#0f172a' }}>Class Breakdown</h3>
        {classes.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>Create a classroom to track performance.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #f1f5f9', color: '#64748b', fontSize: 11.5 }}>
                  <th style={{ padding: '8px 10px' }}>Class &amp; Subject</th>
                  <th style={{ padding: '8px 10px' }}>Students</th>
                  <th style={{ padding: '8px 10px' }}>Avg Score</th>
                  <th style={{ padding: '8px 10px' }}>Pass Rate</th>
                  <th style={{ padding: '8px 10px' }}>Attendance</th>
                  <th style={{ padding: '8px 10px' }}>Behaviour (+ / !)</th>
                  <th style={{ padding: '8px 10px' }}></th>
                </tr>
              </thead>
              <tbody>
                {classes.map((c: any) => (
                  <tr key={c.classroom_id} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ padding: '10px', fontWeight: 800, color: '#0f172a' }}>
                      {c.classroom_name} <span style={{ fontWeight: 500, color: '#64748b' }}>· {c.subject}</span>
                    </td>
                    <td style={{ padding: '10px', color: '#334155' }}>{c.student_count}</td>
                    <td style={{ padding: '10px', fontWeight: 800, color: '#4f46e5' }}>{c.average_pct}%</td>
                    <td style={{ padding: '10px', fontWeight: 700, color: '#047857' }}>{c.pass_rate}%</td>
                    <td style={{ padding: '10px', color: '#334155' }}>{c.attendance_rate}%</td>
                    <td style={{ padding: '10px', color: '#475569' }}>+{c.positive_behaviours} / !{c.attention_behaviours}</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>
                      {onOpenClassroom && (
                        <button
                          type="button"
                          onClick={() => onOpenClassroom(c.classroom_id)}
                          style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#0f172a' }}
                        >
                          Open Class
                        </button>
                      )}
                    </td>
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

// ============================================================================
// 7. ALL ENROLLED STUDENTS DIRECTORY (Across All Teacher Classes)
// ============================================================================
export const AllEnrolledStudentsView: React.FC<{
  notify: (msg: string) => void;
  onOpenClassroomStudents?: (classroomId: number) => void;
}> = ({ notify, onOpenClassroomStudents }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classroomFilter, setClassroomFilter] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (classroomFilter) params.set('classroom_id', classroomFilter);
    if (search.trim()) params.set('q', search.trim());
    request(`independent/teacher/enrolled-students/?${params.toString()}`)
      .then((res: any) => { if (active) setData(res); })
      .catch((err: any) => { notify(err?.message || 'Failed to load enrolled students.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classroomFilter, search, notify]);

  const students: any[] = data?.students || [];
  const classrooms: any[] = data?.classrooms || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#0f172a' }}>All Enrolled Students</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748b' }}>
            Filter and view every student enrolled across all of your classes.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <span style={{ background: '#eef2ff', color: '#4338ca', fontWeight: 800, fontSize: 12.5, padding: '6px 12px', borderRadius: 999 }}>
            {data?.unique_students ?? 0} Unique Students
          </span>
          <span style={{ background: '#f0fdf4', color: '#15803d', fontWeight: 800, fontSize: 12.5, padding: '6px 12px', borderRadius: 999 }}>
            {data?.total_enrollments ?? 0} Class Enrollments
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name, username, admission #, or subject..."
            style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 9, padding: '8px 12px 8px 34px', fontSize: 13 }}
          />
        </div>
        <select
          value={classroomFilter}
          onChange={(e) => setClassroomFilter(e.target.value)}
          style={{ border: '1px solid #cbd5e1', borderRadius: 9, padding: '8px 12px', fontSize: 13, minWidth: 210 }}
        >
          <option value="">All Classes ({classrooms.length})</option>
          {classrooms.map((c: any) => (
            <option key={c.id} value={String(c.id)}>{c.name} ({c.subject})</option>
          ))}
        </select>
      </div>

      {/* Students Table */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 18 }}>
        {loading ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#64748b' }}>Loading enrolled students…</div>
        ) : students.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#64748b' }}>No enrolled students match your filter.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid #f1f5f9', color: '#64748b', fontSize: 11.5 }}>
                  <th style={{ padding: '8px 10px' }}>Student Name</th>
                  <th style={{ padding: '8px 10px' }}>Username / ID</th>
                  <th style={{ padding: '8px 10px' }}>Class &amp; Subject</th>
                  <th style={{ padding: '8px 10px' }}>Grade</th>
                  <th style={{ padding: '8px 10px' }}>Enrolled</th>
                  <th style={{ padding: '8px 10px' }}></th>
                </tr>
              </thead>
              <tbody>
                {students.map((s: any) => (
                  <tr key={s.enrollment_id} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td style={{ padding: '10px', fontWeight: 800, color: '#0f172a' }}>{s.student_name}</td>
                    <td style={{ padding: '10px', color: '#475569' }}>
                      {s.username || s.admission_number || '—'}
                    </td>
                    <td style={{ padding: '10px' }}>
                      <span style={{ fontWeight: 700, color: '#4f46e5', background: '#eef2ff', padding: '3px 9px', borderRadius: 999, fontSize: 11.5 }}>
                        {s.classroom_name} · {s.subject}
                      </span>
                    </td>
                    <td style={{ padding: '10px', color: '#475569' }}>{s.grade_level || '—'}</td>
                    <td style={{ padding: '10px', color: '#64748b' }}>
                      {s.enrolled_at ? new Date(s.enrolled_at).toLocaleDateString() : '—'}
                    </td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>
                      {onOpenClassroomStudents && (
                        <button
                          type="button"
                          onClick={() => onOpenClassroomStudents(s.classroom_id)}
                          style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#0f172a' }}
                        >
                          Manage
                        </button>
                      )}
                    </td>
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

// ============================================================================
// 8. DEDICATED STICKER ASSIGNMENT TAB (Separate from Behaviour & Notes)
// ============================================================================
const STICKER_PRESETS = [
  { label: 'Star Performer', icon: 'star' },
  { label: 'Academic Excellence', icon: 'award' },
  { label: 'Consistency & Grit', icon: 'flame' },
  { label: 'Creative Problem Solving', icon: 'sparkles' },
  { label: 'Curiosity & Initiative', icon: 'lightbulb' },
  { label: 'Collaborative Spirit', icon: 'users' },
];

export const AssignStickersTab: React.FC<{
  classroom: any;
  students: any[];
  notify: (msg: string) => void;
}> = ({ classroom, students, notify }) => {
  const [studentId, setStudentId] = useState<string>(students[0]?.student_user_id ? String(students[0].student_user_id) : '');
  const [category, setCategory] = useState(STICKER_PRESETS[0].label);
  const [badgeIcon, setBadgeIcon] = useState(STICKER_PRESETS[0].icon);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [stickers, setStickers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStickers = async () => {
    if (!classroom?.id) return;
    setLoading(true);
    try {
      const res: any = await request(`independent/classrooms/${classroom.id}/behaviours/`);
      setStickers((res || []).filter((r: any) => !r.is_private && r.type !== 'warning' && r.type !== 'needs_attention'));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStickers();
  }, [classroom?.id]);

  useEffect(() => {
    if (!studentId && students.length > 0 && students[0]?.student_user_id) {
      setStudentId(String(students[0].student_user_id));
    }
  }, [students, studentId]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) {
      notify('Please select an enrolled student.');
      return;
    }
    setSaving(true);
    try {
      await request(`independent/classrooms/${classroom.id}/behaviours/`, {
        method: 'POST',
        body: JSON.stringify({
          student_user_id: Number(studentId),
          category,
          type: 'positive',
          badge_icon: badgeIcon,
          note,
          is_private: false,
        }),
      });
      notify('Sticker assigned! Student can now see it in Grades and Rewards.');
      setNote('');
      loadStickers();
    } catch (err: any) {
      notify(err?.message || 'Failed to assign sticker.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', border: '1px solid #fde68a', borderRadius: 18, padding: 20 }}>
        <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 900, color: '#78350f', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Star size={19} color="#d97706" fill="#f59e0b" /> Assign Stickers to Students
        </h3>
        <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#92400e' }}>
          Assigned stickers appear immediately in the student&apos;s Grades &amp; Rewards sections.
        </p>

        <form onSubmit={handleAssign} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#78350f', display: 'block', marginBottom: 4 }}>Student *</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              style={{ width: '100%', border: '1px solid #fcd34d', borderRadius: 9, padding: '9px 10px', fontSize: 13, background: '#ffffff' }}
            >
              {students.length === 0 && <option value="">No enrolled students</option>}
              {students.map((s: any) => (
                <option key={s.student_user_id || s.id} value={s.student_user_id}>
                  {s.name || s.student_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#78350f', display: 'block', marginBottom: 4 }}>Sticker Badge *</label>
            <select
              value={category}
              onChange={(e) => {
                const val = e.target.value;
                setCategory(val);
                const found = STICKER_PRESETS.find(p => p.label === val);
                if (found) setBadgeIcon(found.icon);
              }}
              style={{ width: '100%', border: '1px solid #fcd34d', borderRadius: 9, padding: '9px 10px', fontSize: 13, background: '#ffffff' }}
            >
              {STICKER_PRESETS.map(p => (
                <option key={p.label} value={p.label}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#78350f', display: 'block', marginBottom: 4 }}>Praise Note</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Great effort on today's work!"
              style={{ width: '100%', border: '1px solid #fcd34d', borderRadius: 9, padding: '9px 10px', fontSize: 13, background: '#ffffff' }}
            />
          </div>
          <button
            type="submit"
            disabled={saving || students.length === 0}
            style={{
              background: '#d97706',
              color: '#ffffff',
              border: 'none',
              borderRadius: 9,
              padding: '10px 18px',
              fontSize: 13,
              fontWeight: 800,
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {saving ? 'Assigning…' : 'Assign Sticker'}
          </button>
        </form>
      </div>

      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 20 }}>
        <h4 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 900, color: '#0f172a' }}>
          Awarded Stickers in {classroom?.name} ({stickers.length})
        </h4>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>Loading stickers…</div>
        ) : stickers.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>No stickers awarded in this class yet.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
            {stickers.map((s: any) => (
              <div key={s.id} style={{ border: '1px solid #fde68a', background: '#fffbeb', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#92400e', fontSize: 13 }}>
                    <Star size={15} color="#d97706" fill="#f59e0b" /> {s.category}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await request(`independent/behaviours/${s.id}/`, { method: 'DELETE' });
                      loadStickers();
                    }}
                    style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 11.5, fontWeight: 700 }}
                  >
                    Remove
                  </button>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>{s.student_name}</div>
                {s.note && <div style={{ fontSize: 12, color: '#78350f', marginTop: 4 }}>&ldquo;{s.note}&rdquo;</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

