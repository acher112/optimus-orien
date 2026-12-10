import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Award, FileText, Calendar, MessageSquare, Star, Users,
  Sparkles, Clock, CheckCircle2, AlertCircle, ChevronRight, UploadCloud,
  Send, X, Check, HelpCircle, Megaphone, FolderOpen, Download,
  LayoutDashboard, Timer, Kanban, Bell, Trash2
} from 'lucide-react';
import { request, type User } from './api';
import {
  StudentDashboardView,
  StudentStudyRoutineView,
  StudentScheduleCalendarView,
  StudentGradesKanbanView,
  StudentHomeworkView,
  StudentExamsView,
  StudentPerformanceView,
  StudentRewardsView,
} from './independent/StudentVisualViews';

interface Props {
  user: User;
  notify: (msg: string) => void;
  onNavigate?: (page: string) => void;
}

type StudentTab =
  | 'dashboard'
  | 'routine'
  | 'schedule'
  | 'grades'
  | 'homework'
  | 'exams'
  | 'performance'
  | 'classes'
  | 'meetings'
  | 'announcements'
  | 'resources'
  | 'doubts'
  | 'stickers';

export const IndependentStudentPortal: React.FC<Props> = ({ user, notify, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<StudentTab>('dashboard');
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Homework submission modal
  const [submitHw, setSubmitHw] = useState<any>(null);
  const [subContent, setSubContent] = useState('');
  const [subFileUrl, setSubFileUrl] = useState('');
  const [subFileName, setSubFileName] = useState('');
  const [submittingHw, setSubmittingHw] = useState(false);

  // Ask doubt modal & classroom discussions
  const [showDoubtModal, setShowDoubtModal] = useState(false);
  const [doubtClassId, setDoubtClassId] = useState('');
  const [doubtText, setDoubtText] = useState('');
  const [submittingDoubt, setSubmittingDoubt] = useState(false);
  const [doubtsList, setDoubtsList] = useState<any[]>([]);
  const [loadingDoubts, setLoadingDoubts] = useState(false);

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

  const fetchDoubts = useCallback(async (cid?: string | number) => {
    const targetId = cid ?? doubtClassId;
    if (!targetId) {
      setDoubtsList([]);
      return;
    }
    try {
      setLoadingDoubts(true);
      const res: any = await request(`independent/classrooms/${targetId}/discussions/`);
      setDoubtsList(Array.isArray(res) ? res : []);
    } catch {
      setDoubtsList([]);
    } finally {
      setLoadingDoubts(false);
    }
  }, [doubtClassId]);

  useEffect(() => {
    if (activeTab === 'doubts' && doubtClassId) {
      fetchDoubts(doubtClassId);
    }
  }, [activeTab, doubtClassId, fetchDoubts]);

  // Listen to sidebar navigation events from the dedicated Independent Student Shell
  useEffect(() => {
    try {
      const saved = localStorage.getItem('optimus_ind_student_nav') as StudentTab | null;
      if (saved) setActiveTab(saved);
    } catch { /* ignore */ }

    const onNav = (e: Event) => {
      const next = (e as CustomEvent).detail?.tab as StudentTab | undefined;
      if (next) setActiveTab(next);
    };
    window.addEventListener('optimus-ind-student-nav', onNav);
    return () => window.removeEventListener('optimus-ind-student-nav', onNav);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('optimus_ind_student_nav', activeTab);
      window.dispatchEvent(new CustomEvent('optimus-ind-student-synced', { detail: { tab: activeTab } }));
    } catch { /* ignore */ }
  }, [activeTab]);

  // Handle Homework Submit
  const handleHomeworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitHw) return;
    if (!subContent.trim() && !subFileUrl) {
      notify('Please write your answer or upload a file/image.');
      return;
    }
    try {
      setSubmittingHw(true);
      await request(`independent/homework/${submitHw.id}/submit/`, {
        method: 'POST',
        body: JSON.stringify({ content: subContent.trim(), file_url: subFileUrl })
      });
      notify('Homework submitted successfully to teacher!');
      setSubmitHw(null);
      setSubContent('');
      setSubFileUrl('');
      setSubFileName('');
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
      fetchDoubts(doubtClassId);
      fetchDashboard();
    } catch (err: any) {
      notify(err?.message || 'Failed to post doubt.');
    } finally {
      setSubmittingDoubt(false);
    }
  };

  if (loading) {
    return (
      <div className="ind-student-root" style={{ padding: 48, textAlign: 'center', color: '#7b8794', fontSize: 14 }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--brand-primary-light, #ecfeff)', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <Sparkles size={22} color="var(--brand-primary, #06b6d4)" />
        </div>
        Loading your learning workspace…
      </div>
    );
  }

  return (
    <div className="ind-student-root" style={{ gap: 18, paddingBottom: 40 }}>
      {/* Scheduled Parent-Teacher Meetings Alert Banner */}
      {Array.isArray(dashboard?.parent_meetings) && dashboard.parent_meetings.length > 0 && (
        <div style={{ background: 'var(--chip-sky, #e0f2fe)', border: '1px solid #bae6fd', borderRadius: 14, padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: 6, boxShadow: '0 2px 8px rgba(3,105,161,0.08)' }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--chip-sky-fg, #0369a1)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={15} /> Scheduled Parent-Teacher Meetings
          </div>
          {dashboard.parent_meetings.map((pm: any) => (
            <div key={pm.id} style={{ fontSize: 12.5, color: '#0c4a6e', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span>
                <b>{pm.title}</b> ({pm.classroom_name}) with {pm.teacher_name} — <b>{pm.date}</b> · {pm.start_time}–{pm.end_time} [{String(pm.meeting_mode || 'online').replace('_', ' ')}]
              </span>
              {pm.location_or_link && (
                <span style={{ fontWeight: 700, color: '#0369a1' }}>{pm.location_or_link}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Tab: Visual Student Dashboard (Screenshots 1, 6, 8) */}
      {activeTab === 'dashboard' && (
        <StudentDashboardView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Study Routine & Focus Timer (Screenshots 2 & 7) */}
      {activeTab === 'routine' && (
        <StudentStudyRoutineView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Schedule, Timetable & Calendar (Screenshots 3, 5, 6) */}
      {activeTab === 'schedule' && (
        <StudentScheduleCalendarView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Current Grades & Teacher Stickers */}
      {activeTab === 'grades' && (
        <StudentGradesKanbanView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Homework (moved from Grades) */}
      {activeTab === 'homework' && (
        <StudentHomeworkView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Exams */}
      {activeTab === 'exams' && (
        <StudentExamsView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Performance (Academic + Behaviour) */}
      {activeTab === 'performance' && (
        <StudentPerformanceView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Tab: Classes & Project Groups */}
      {activeTab === 'classes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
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
                    onClick={() => setActiveTab('grades')}
                    style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                  >
                    View Tasks &amp; Grades &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>

          {dashboard?.my_groups?.length > 0 && (
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} color="#4f46e5" /> My Classroom Groups &amp; Projects ({dashboard.my_groups.length})
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                {dashboard.my_groups.map((grp: any) => (
                  <div key={grp.id} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, background: '#f8fafc' }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{grp.name}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{grp.classroom_name} · Leader: {grp.leader_name || 'Assigned'}</div>
                    {grp.projects?.map((p: any) => (
                      <div key={p.id} style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid #e2e8f0', fontSize: 12 }}>
                        <div style={{ fontWeight: 700, color: '#334155' }}>{p.title}</div>
                        <div style={{ color: '#64748b', fontSize: 11 }}>Due: {p.due_date} · Progress: {p.progress_percent}% ({p.status})</div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Parent-Teacher Meetings */}
      {activeTab === 'meetings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="#4f46e5" /> My Parent-Teacher Meetings ({dashboard?.parent_meetings?.length || 0})
            </h3>
            {!dashboard?.parent_meetings?.length ? (
              <div style={{ textAlign: 'center', padding: 28, color: '#64748b', fontSize: 13 }}>
                No parent-teacher meetings scheduled specifically for you yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {dashboard.parent_meetings.map((pm: any) => (
                  <div key={pm.id} style={{ border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 12, padding: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <strong style={{ fontSize: 14.5, color: '#1e3a8a' }}>{pm.title}</strong>
                      <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', padding: '2px 8px', borderRadius: 6, background: '#dbeafe', color: '#1d4ed8' }}>
                        {pm.status}{pm.attendance_status && pm.attendance_status !== 'pending' ? ` · ${pm.attendance_status}` : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>
                      {pm.teacher_name} ({pm.classroom_name}) · <b>{pm.date}</b> · {pm.start_time}–{pm.end_time} [{String(pm.meeting_mode || 'online').replace('_', ' ')}]
                    </div>
                    {pm.location_or_link && (
                      <div style={{ fontSize: 12.5, color: '#0369a1', marginTop: 6, fontWeight: 700 }}>
                        Link / Location: {pm.location_or_link}
                      </div>
                    )}
                    {pm.meeting_notes && (
                      <div style={{ fontSize: 12.5, color: '#334155', marginTop: 6 }}><b>Meeting Notes:</b> {pm.meeting_notes}</div>
                    )}
                    {pm.improvement_targets && (
                      <div style={{ fontSize: 12.5, color: '#0f766e', marginTop: 4 }}><b>Improvement Targets:</b> {pm.improvement_targets}</div>
                    )}
                    {pm.follow_up_date && (
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}><b>Follow-up Date:</b> {pm.follow_up_date}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={17} color="#0284c7" /> Open Meeting Slots from Your Teachers ({dashboard?.open_parent_meetings?.length || 0})
            </h3>
            {!dashboard?.open_parent_meetings?.length ? (
              <div style={{ textAlign: 'center', padding: 24, color: '#64748b', fontSize: 13 }}>
                No open parent-teacher meeting slots published right now.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {dashboard.open_parent_meetings.map((slot: any) => (
                  <div key={slot.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', background: '#f8fafc', fontSize: 13, color: '#334155' }}>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>{slot.title} — {slot.teacher_name} ({slot.classroom_name})</div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                      {slot.date} · {slot.start_time}–{slot.end_time} [{String(slot.meeting_mode || 'online').replace('_', ' ')}]
                      {slot.location_or_link ? ` · ${slot.location_or_link}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Noticeboard & Notifications */}
      {activeTab === 'announcements' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={17} color="#4f46e5" /> Portal Notifications ({dashboard?.notifications?.length || 0})
              </h3>
              {onNavigate && (
                <button
                  onClick={() => onNavigate('Notifications')}
                  style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '5px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  Open Full Notifications
                </button>
              )}
            </div>
            {!dashboard?.notifications?.length ? (
              <div style={{ textAlign: 'center', padding: 24, color: '#64748b', fontSize: 13 }}>No portal notifications yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {dashboard.notifications.map((n: any) => (
                  <div key={n.id} style={{ border: n.read ? '1px solid #e2e8f0' : '1.5px solid #4f46e5', borderRadius: 10, padding: 14, background: n.read ? '#ffffff' : '#eef2ff33', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 3 }}>{n.title}</div>
                      <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.45 }}>{n.body}</div>
                      {n.created_at && (
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>{new Date(n.created_at).toLocaleString()}</div>
                      )}
                    </div>
                    {!n.read ? (
                      <button
                        onClick={async () => {
                          await request(`notifications/${n.id}/`, { method: 'PATCH', body: JSON.stringify({ read: true }) });
                          notify('Notification marked as read.');
                          window.dispatchEvent(new CustomEvent('optimus:refresh-notifications'));
                          fetchDashboard();
                        }}
                        style={{ background: '#4f46e5', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                      >
                        Mark as Read
                      </button>
                    ) : (
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>✓ Read</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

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

      {/* Tab: Doubts */}
      {activeTab === 'doubts' && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Classroom Doubt Board</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {Array.isArray(dashboard?.classrooms) && dashboard.classrooms.length > 0 && (
                <select
                  value={doubtClassId}
                  onChange={e => setDoubtClassId(e.target.value)}
                  style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 12.5, background: '#f8fafc', maxWidth: 220 }}
                >
                  {dashboard.classrooms.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>
                  ))}
                </select>
              )}
              <button
                onClick={() => setShowDoubtModal(true)}
                disabled={!dashboard?.classrooms?.length}
                style={{ background: '#4f46e5', color: '#ffffff', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <HelpCircle size={14} /> Ask a Concept Doubt
              </button>
            </div>
          </div>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
            Submit questions to your teachers. Verified answers will be pinned with official teacher certification badges.
          </p>

          {loadingDoubts ? (
            <div style={{ textAlign: 'center', padding: 24, color: '#64748b', fontSize: 13 }}>Loading classroom doubts…</div>
          ) : doubtsList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, color: '#94a3b8', fontSize: 13, background: '#f8fafc', borderRadius: 10, border: '1px dashed #cbd5e1' }}>
              No doubts posted in this classroom yet. Click <b>Ask a Concept Doubt</b> above to start a thread.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {doubtsList.map((p: any) => (
                <div key={p.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, background: '#ffffff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 13 }}>
                      {p.author_name} {p.author_role === 'teacher' && <span style={{ color: '#4f46e5', fontSize: 11 }}>(Teacher)</span>}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {p.is_doubt && <span style={{ background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 800 }}>DOUBT</span>}
                      {p.author_id === user.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await request(`independent/discussions/${p.id}/`, { method: 'DELETE' });
                            notify('Doubt deleted.');
                            fetchDoubts(doubtClassId);
                          }}
                          title="Delete doubt"
                          style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '3px 6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p style={{ margin: '0 0 8px', fontSize: 13, color: '#334155', lineHeight: 1.5 }}>{p.content}</p>
                  {p.replies?.map((r: any) => (
                    <div key={r.id} style={{ background: '#f8fafc', borderLeft: '3px solid #4f46e5', padding: '8px 12px', borderRadius: 4, marginTop: 8, fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#334155', gap: 8, flexWrap: 'wrap' }}>
                        <span>{r.author_name}</span>
                        {r.is_verified_answer && <span style={{ color: '#16a34a' }}>✓ Verified Answer</span>}
                      </div>
                      <p style={{ margin: '4px 0 0', color: '#475569' }}>{r.content}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Stickers & Rewards */}
      {activeTab === 'stickers' && (
        <StudentRewardsView
          dashboard={dashboard}
          userName={user.name}
          notify={notify}
          onRefresh={fetchDashboard}
          onSelectTab={(tab) => setActiveTab(tab as StudentTab)}
          onOpenSubmitHw={(hw) => setSubmitHw(hw)}
        />
      )}

      {/* Modal: Submit Homework */}
      {submitHw && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 480, padding: 24 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800 }}>Submit Work: {submitHw.title}</h3>
            <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>Class: {submitHw.classroom_name} · Due: {submitHw.due_date}</p>
            <form onSubmit={handleHomeworkSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <textarea
                rows={4}
                value={subContent}
                onChange={e => setSubContent(e.target.value)}
                placeholder="Type your solution, code, derivation, or link to work here…"
                style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: 10, fontSize: 13, boxSizing: 'border-box' }}
              />
              <div style={{ background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 8, padding: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>
                  Attach Image or File (Optional, max 4 MB)
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.txt"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 4 * 1024 * 1024) {
                      notify('File must be under 4 MB.');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      setSubFileUrl(String(reader.result || ''));
                      setSubFileName(file.name);
                    };
                    reader.readAsDataURL(file);
                  }}
                  style={{ fontSize: 12, width: '100%' }}
                />
                {subFileName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, fontSize: 12, color: '#047857', fontWeight: 700 }}>
                    <span>✓ Attached: {subFileName}</span>
                    <button
                      type="button"
                      onClick={() => { setSubFileUrl(''); setSubFileName(''); }}
                      style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => { setSubmitHw(null); setSubFileUrl(''); setSubFileName(''); }} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 600 }}>Cancel</button>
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
