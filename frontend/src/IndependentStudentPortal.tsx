import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Award, FileText, Calendar, MessageSquare, Star, Users,
  Sparkles, Clock, CheckCircle2, AlertCircle, ChevronRight, UploadCloud,
  Send, X, Check, HelpCircle, Megaphone, FolderOpen, Download
} from 'lucide-react';
import { request, type User } from './api';

interface Props {
  user: User;
  notify: (msg: string) => void;
  onNavigate?: (page: string) => void;
}

export const IndependentStudentPortal: React.FC<Props> = ({ user, notify, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'classes' | 'progress' | 'homework' | 'tests' | 'announcements' | 'resources' | 'attendance' | 'doubts' | 'stickers'>('classes');
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Homework submission modal
  const [submitHw, setSubmitHw] = useState<any>(null);
  const [subContent, setSubContent] = useState('');
  const [submittingHw, setSubmittingHw] = useState(false);

  // Ask doubt modal
  const [showDoubtModal, setShowDoubtModal] = useState(false);
  const [doubtClassId, setDoubtClassId] = useState('');
  const [doubtText, setDoubtText] = useState('');
  const [submittingDoubt, setSubmittingDoubt] = useState(false);

  // Remedial worksheets list
  const [worksheets, setWorksheets] = useState<any[]>([]);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await request('independent/student/dashboard/');
      setDashboard(res);
      if (res?.classrooms && res.classrooms.length > 0 && !doubtClassId) {
        setDoubtClassId(res.classrooms[0].id);
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to load student dashboard.');
    } finally {
      setLoading(false);
    }
  }, [notify, doubtClassId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Handle Homework Submit
  const handleHomeworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitHw || !subContent.trim()) return;
    try {
      setSubmittingHw(true);
      await request(`independent/homework/${submitHw.id}/submit/`, {
        method: 'POST',
        body: JSON.stringify({ content: subContent })
      });
      notify('Homework submitted successfully to teacher!');
      setSubmitHw(null);
      setSubContent('');
      fetchDashboard();
    } catch (err: any) {
      notify(err?.message || 'Failed to submit homework.');
    } finally {
      setSubmittingHw(false);
    }
  };

  // Handle Ask Doubt
  const handleAskDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doubtClassId || !doubtText.trim()) return;
    try {
      setSubmittingDoubt(true);
      await request(`independent/classrooms/${doubtClassId}/discussions/`, {
        method: 'POST',
        body: JSON.stringify({ content: doubtText, is_doubt: true })
      });
      notify('Doubt posted! Your teacher will be notified.');
      setShowDoubtModal(false);
      setDoubtText('');
      fetchDashboard();
    } catch (err: any) {
      notify(err?.message || 'Failed to post doubt.');
    } finally {
      setSubmittingDoubt(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#64748b', fontSize: 14 }}>
        Loading your learning workspace…
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 40 }}>
      {/* Welcome Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 60%, #4338ca 100%)',
        borderRadius: 20,
        padding: '28px 32px',
        color: '#ffffff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 20,
        boxShadow: '0 10px 25px -5px rgba(49, 46, 129, 0.2)'
      }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255, 255, 255, 0.12)', padding: '5px 12px', borderRadius: 30, fontSize: 12, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 10 }}>
            <Sparkles size={14} color="#a5b4fc" />
            STUDENT LEARNING PORTAL
          </div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: '-0.5px' }}>
            Welcome back, {dashboard?.student_name || user.name}!
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: '#c7d2fe', maxWidth: 500, lineHeight: 1.5 }}>
            Access all your enrolled classes, submit homework, review test grades, and ask questions on the doubt board.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: 12, padding: '12px 18px', textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{dashboard?.classrooms?.length || 0}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>CLASSES</div>
          </div>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: 12, padding: '12px 18px', textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#4ade80' }}>{dashboard?.attendance_rate || 100}%</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>ATTENDANCE</div>
          </div>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: 12, padding: '12px 18px', textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#fbbf24' }}>{dashboard?.stickers?.length || 0}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#c7d2fe' }}>STICKERS</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid #e2e8f0', paddingBottom: 2, overflowX: 'auto' }}>
        {[
          { id: 'classes', label: 'My Classes', icon: BookOpen },
          { id: 'homework', label: 'Assignments & Homework', icon: FileText },
          { id: 'tests', label: 'Upcoming Tests', icon: Calendar },
          { id: 'announcements', label: `Noticeboard (${dashboard?.announcements?.filter((a: any) => !a.viewed).length || 0})`, icon: Megaphone },
          { id: 'resources', label: 'Resources', icon: FolderOpen },
          { id: 'progress', label: 'Grades & Progress', icon: Award },
          { id: 'attendance', label: 'Attendance', icon: Calendar },
          { id: 'doubts', label: 'Doubt Board', icon: HelpCircle },
          { id: 'stickers', label: 'Achievements & Stickers', icon: Star },
        ].map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              style={{
                background: active ? '#ffffff' : 'transparent',
                color: active ? '#4f46e5' : '#64748b',
                border: '1px solid',
                borderColor: active ? '#e2e8f0' : 'transparent',
                borderBottomColor: active ? '#ffffff' : 'transparent',
                borderRadius: '8px 8px 0 0',
                padding: '9px 16px',
                fontSize: 13,
                fontWeight: active ? 800 : 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: -1,
                whiteSpace: 'nowrap'
              }}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab: Classes */}
      {activeTab === 'classes' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
          {dashboard?.classrooms?.map((c: any) => (
            <div
              key={c.id}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 16,
                padding: '20px 22px',
                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.04)',
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: c.color || '#4f46e5' }} />
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '3px 8px', borderRadius: 6 }}>
                    {c.code}
                  </span>
                  <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>{c.grade || 'All Grades'}</span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>{c.name}</h3>
                <div style={{ fontSize: 13, color: '#475569', marginBottom: 8 }}>{c.subject} · Teacher: <b>{c.teacher_name}</b></div>
                {c.schedule && (
                  <div style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={13} /> {c.schedule}
                  </div>
                )}
              </div>

              <div style={{ marginTop: 18, borderTop: '1px solid #f1f5f9', paddingTop: 12, display: 'flex', justifyContent: 'space-between' }}>
                <button
                  onClick={() => { setDoubtClassId(c.id); setShowDoubtModal(true); }}
                  style={{ background: '#e0e7ff', color: '#4338ca', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <HelpCircle size={13} /> Ask Doubt
                </button>
                <button
                  onClick={() => setActiveTab('homework')}
                  style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  View Tasks &rarr;
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Progress & Published Grades */}
      {activeTab === 'progress' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
            Published Assessment Results & Test Scores
          </h3>

          {dashboard?.recent_grades?.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>No test marks published yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>
                    <th style={{ padding: '10px 14px' }}>Assessment Title</th>
                    <th style={{ padding: '10px 14px' }}>Class</th>
                    <th style={{ padding: '10px 14px' }}>Score</th>
                    <th style={{ padding: '10px 14px' }}>Percentage</th>
                    <th style={{ padding: '10px 14px' }}>Date</th>
                    <th style={{ padding: '10px 14px' }}>Teacher Feedback</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.recent_grades.map((g: any, i: number) => {
                    const scoreNum = parseFloat(g.score);
                    const maxNum = parseFloat(g.max_marks);
                    const pct = !isNaN(scoreNum) && maxNum > 0 ? Math.round((scoreNum / maxNum) * 100) : null;
                    return (
                      <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '12px 14px', fontWeight: 700, color: '#0f172a' }}>{g.assessment_title}</td>
                        <td style={{ padding: '12px 14px', color: '#64748b' }}>{g.classroom_name}</td>
                        <td style={{ padding: '12px 14px', fontWeight: 800, color: '#0f172a' }}>
                          {g.score} / {g.max_marks}
                        </td>
                        <td style={{ padding: '12px 14px' }}>
                          {pct !== null ? (
                            <span style={{ fontWeight: 800, color: pct >= 80 ? '#16a34a' : pct >= 60 ? '#2563eb' : '#dc2626' }}>
                              {pct}%
                            </span>
                          ) : '—'}
                        </td>
                        <td style={{ padding: '12px 14px', color: '#64748b' }}>{g.date}</td>
                        <td style={{ padding: '12px 14px', color: '#475569', fontStyle: 'italic' }}>
                          {g.feedback ? `"${g.feedback}"` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Homework */}
      {activeTab === 'homework' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
            Assignments & Homework ({dashboard?.upcoming_homework?.length || 0})
          </h3>

          {dashboard?.upcoming_homework?.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>No pending homework assignments. You're all caught up!</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {dashboard.upcoming_homework.map((h: any) => (
                <div key={h.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '2px 8px', borderRadius: 4 }}>
                      {h.classroom_name}
                    </span>
                    <h4 style={{ margin: '6px 0 4px', fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{h.title}</h4>
                    <div style={{ fontSize: 12, color: '#ef4444', fontWeight: 600 }}>Due: {h.due_date} · {h.total_points} pts</div>
                  </div>

                  <div>
                    {['submitted', 'graded', 'late'].includes(h.status) ? (
                      <div style={{ textAlign: 'right' }}>
                        <span style={{
                          background: h.status === 'late' ? '#fef3c7' : '#dcfce7',
                          color: h.status === 'late' ? '#92400e' : '#166534',
                          padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'capitalize'
                        }}>
                          <Check size={14} /> {h.status}{h.grade ? ` · ${h.grade}/${h.total_points}` : ''}
                        </span>
                      </div>
                    ) : (
                      <button
                        onClick={() => setSubmitHw(h)}
                        style={{ background: '#4f46e5', color: '#ffffff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                      >
                        <UploadCloud size={14} /> {h.status === 'resubmit' ? 'Resubmit Work' : 'Submit Work'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Upcoming Tests */}
      {activeTab === 'tests' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
            Upcoming Tests &amp; Examinations ({dashboard?.upcoming_tests?.length || 0})
          </h3>
          {!dashboard?.upcoming_tests?.length ? (
            <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>No upcoming tests scheduled right now.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
              {dashboard.upcoming_tests.map((t: any) => (
                <div key={t.id} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '2px 8px', borderRadius: 6 }}>{t.classroom_name} · {t.assessment_type}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{t.date}</span>
                  </div>
                  <h4 style={{ margin: '4px 0', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{t.title}</h4>
                  <div style={{ fontSize: 12, color: '#475569' }}>{t.subject} {t.chapter ? `· ${t.chapter}` : ''}</div>
                  {t.syllabus_coverage && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 6 }}><b>Syllabus:</b> {t.syllabus_coverage}</div>}
                  <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 8 }}>{t.start_time ? `${t.start_time} · ` : ''}{t.duration_minutes} min · {t.max_marks} pts</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Noticeboard */}
      {activeTab === 'announcements' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
            Class Announcements &amp; Noticeboard ({dashboard?.announcements?.length || 0})
          </h3>
          {!dashboard?.announcements?.length ? (
            <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>No active announcements.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {dashboard.announcements.map((a: any) => (
                <div key={a.id} style={{ border: a.viewed ? '1px solid #e2e8f0' : '1.5px solid #4f46e5', borderRadius: 12, padding: 16, background: a.viewed ? '#ffffff' : '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '2px 8px', borderRadius: 6 }}>
                      {a.classroom_name} · {a.teacher_name}
                    </span>
                    {!a.viewed ? (
                      <button
                        onClick={async () => {
                          await request(`independent/announcements/${a.id}/mark-viewed/`, { method: 'POST' });
                          notify('Announcement marked as read.');
                          fetchDashboard();
                        }}
                        style={{ background: '#4f46e5', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Mark as Viewed
                      </button>
                    ) : (
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>✓ Viewed</span>
                    )}
                  </div>
                  <h4 style={{ margin: '8px 0 4px', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{a.title}</h4>
                  <p style={{ margin: 0, fontSize: 13, color: '#334155', lineHeight: 1.5 }}>{a.content}</p>
                  {a.attachment_name && (
                    <a href={a.attachment_data} download={a.attachment_name} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: '#4f46e5', marginTop: 8 }}>
                      <Download size={13} /> {a.attachment_name}
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Shared Resources */}
      {activeTab === 'resources' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
            Shared Classroom Resources ({dashboard?.shared_resources?.length || 0})
          </h3>
          {!dashboard?.shared_resources?.length ? (
            <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>No shared resources posted by your teachers yet.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
              {dashboard.shared_resources.map((r: any) => (
                <div key={r.id} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: '#4f46e5', background: '#eef2ff', padding: '2px 7px', borderRadius: 6, alignSelf: 'flex-start', textTransform: 'uppercase' }}>
                    {r.resource_type} · {r.classroom_name}
                  </span>
                  <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>{r.title}</h4>
                  {r.description && <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>{r.description}</p>}
                  {(r.file_data || r.file_url) && (
                    <a href={r.file_data || r.file_url} download={r.file_name || r.title} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: '#4f46e5', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 'auto' }}>
                      <Download size={13} /> Download / Open
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Attendance */}
      {activeTab === 'attendance' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
            <Calendar size={32} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
            Overall Attendance Health: {dashboard?.attendance_rate || 100}%
          </h3>
          <p style={{ margin: '0 auto 20px', fontSize: 13, color: '#64748b', maxWidth: 440 }}>
            Consistent attendance across all your independent classrooms guarantees uninterrupted learning progression.
          </p>
        </div>
      )}

      {/* Tab: Doubts */}
      {activeTab === 'doubts' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Classroom Doubt Board</h3>
            <button
              onClick={() => setShowDoubtModal(true)}
              style={{ background: '#4f46e5', color: '#ffffff', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <HelpCircle size={14} /> Ask a Concept Doubt
            </button>
          </div>
          <p style={{ fontSize: 13, color: '#64748b' }}>
            Submit questions to your teachers. Verified answers will be pinned with official teacher certification badges.
          </p>
        </div>
      )}

      {/* Tab: Stickers */}
      {activeTab === 'stickers' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
            Earned Badges & Digital Stickers ({dashboard?.stickers?.length || 0})
          </h3>

          {dashboard?.stickers?.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 36, color: '#64748b' }}>No stickers earned yet. Complete homework and participate in class to earn praise!</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
              {dashboard.stickers.map((s: any) => (
                <div key={s.id} style={{ border: '1px solid #fef3c7', background: '#fffbeb', borderRadius: 12, padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Star size={20} color="#d97706" fill="#f59e0b" />
                    <strong style={{ fontSize: 14, color: '#92400e' }}>{s.category}</strong>
                  </div>
                  <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>{s.classroom_name}</div>
                  {s.note && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#78350f' }}>"{s.note}"</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Submit Homework */}
      {submitHw && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 480, padding: 24 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800 }}>Submit Work: {submitHw.title}</h3>
            <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>Class: {submitHw.classroom_name} · Due: {submitHw.due_date}</p>
            <form onSubmit={handleHomeworkSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <textarea
                required
                rows={5}
                value={subContent}
                onChange={e => setSubContent(e.target.value)}
                placeholder="Type your solution, code, derivation, or link to work here…"
                style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: 10, fontSize: 13 }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setSubmitHw(null)} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 600 }}>Cancel</button>
                <button type="submit" disabled={submittingHw} style={{ background: '#4f46e5', color: '#ffffff', border: 'none', borderRadius: 6, padding: '7px 18px', fontSize: 12, fontWeight: 800 }}>{submittingHw ? 'Submitting…' : 'Confirm Submission'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Ask Doubt */}
      {showDoubtModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 460, padding: 24 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Ask an Academic Question / Doubt</h3>
            <form onSubmit={handleAskDoubt} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Select Classroom</label>
                <select value={doubtClassId} onChange={e => setDoubtClassId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
                  {dashboard?.classrooms?.map((c: any) => <option key={c.id} value={c.id}>{c.name} ({c.teacher_name})</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Your Question or Concept Sticking Point</label>
                <textarea required rows={4} value={doubtText} onChange={e => setDoubtText(e.target.value)} placeholder="Explain what concept you need clarification on…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: 10, fontSize: 13 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setShowDoubtModal(false)} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 600 }}>Cancel</button>
                <button type="submit" disabled={submittingDoubt} style={{ background: '#4f46e5', color: '#ffffff', border: 'none', borderRadius: 6, padding: '7px 18px', fontSize: 12, fontWeight: 800 }}>{submittingDoubt ? 'Posting…' : 'Post Doubt'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
