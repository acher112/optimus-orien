import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ClipboardList, Calendar, Users, FolderOpen, Megaphone, Plus, Check, X,
  Clock, AlertTriangle, FileText, Download, UploadCloud, Eye, Copy, Trash2,
  Pin, CheckCircle2, RefreshCw, Lock, Globe, Send, ArrowRight
} from 'lucide-react';
import { request } from '../api';

export function readFileAsDataUri(file: File): Promise<{ name: string; data: string }> {
  return new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('File must be under 4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: String(reader.result || '') });
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// 1. HOMEWORK SUBMISSIONS & GRADING MODAL (Shared by Hub & Classroom Tab)
// ============================================================================
export const HomeworkSubmissionsModal: React.FC<{
  homeworkId: number;
  onClose: () => void;
  onSaved: () => void;
  notify: (msg: string) => void;
}> = ({ homeworkId, onClose, onSaved, notify }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hwInfo, setHwInfo] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [unsubmitted, setUnsubmitted] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    setLoading(true);
    request(`independent/homework/${homeworkId}/submissions/`)
      .then((res: any) => {
        setHwInfo(res.homework);
        setRows(res.rows || []);
        setUnsubmitted(res.unsubmitted_students || []);
      })
      .catch((err: any) => notify(err?.message || 'Failed to load submissions.'))
      .finally(() => setLoading(false));
  }, [homeworkId, notify]);

  const handleSave = async () => {
    try {
      setSaving(true);
      await request(`independent/homework/${homeworkId}/submissions/`, {
        method: 'POST',
        body: JSON.stringify({ submissions: rows }),
      });
      notify('Homework statuses, marks & comments saved!');
      onSaved();
    } catch (err: any) {
      notify(err?.message || 'Failed to save submissions.');
    } finally {
      setSaving(false);
    }
  };

  const filteredRows = statusFilter === 'all' ? rows : rows.filter(r => r.status === statusFilter);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.72)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 860, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
              {hwInfo ? `Submissions: ${hwInfo.title}` : 'Homework Submissions'}
            </h3>
            {hwInfo && (
              <div style={{ fontSize: 12, color: '#7b8794', marginTop: 3 }}>
                Due {hwInfo.due_date} · Max {hwInfo.total_points} pts · {unsubmitted.length} pending/unsubmitted
              </div>
            )}
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#7b8794', cursor: 'pointer' }}><X size={20} /></button>
        </div>

        <div style={{ padding: '14px 22px', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#7b8794' }}>Loading student submissions…</div>
          ) : (
            <>
              {unsubmitted.length > 0 && (
                <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 12, padding: '10px 14px', marginBottom: 14, fontSize: 12, color: '#9a3412' }}>
                  <strong>Pending / Not Submitted ({unsubmitted.length}):</strong>{' '}
                  {unsubmitted.map(u => u.student_name).join(', ')}
                </div>
              )}

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {['all', 'pending', 'submitted', 'late', 'graded', 'resubmit'].map(st => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    style={{
                      background: statusFilter === st ? 'var(--brand-primary, #4f46e5)' : '#f1f5f9',
                      color: statusFilter === st ? 'var(--brand-primary-contrast, #ffffff)' : '#475569',
                      border: 'none', borderRadius: 10, padding: '5px 11px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize'
                    }}
                  >
                    {st} ({st === 'all' ? rows.length : rows.filter(r => r.status === st).length})
                  </button>
                ))}
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#f7f8fc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', fontSize: 11, color: '#4b5563', textTransform: 'uppercase' }}>
                      <th style={{ padding: '8px 10px' }}>Student</th>
                      <th style={{ padding: '8px 10px', width: 130 }}>Status</th>
                      <th style={{ padding: '8px 10px', width: 95 }}>Marks</th>
                      <th style={{ padding: '8px 10px' }}>Submission &amp; Teacher Comments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => {
                      const idx = rows.findIndex(r => r.student_user_id === row.student_user_id);
                      return (
                        <tr key={row.student_user_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px', fontWeight: 700, color: '#0f172a' }}>
                            <div>{row.student_name}</div>
                            <div style={{ fontSize: 11, color: '#7b8794', fontWeight: 500 }}>{row.admission_number}</div>
                            {row.submitted_at && (
                              <div style={{ fontSize: 10.5, color: '#047857', fontWeight: 700, marginTop: 2 }}>
                                ✓ Submitted {new Date(row.submitted_at).toLocaleDateString()}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '10px' }}>
                            <select
                              value={row.status}
                              onChange={e => {
                                const copy = [...rows];
                                copy[idx].status = e.target.value;
                                setRows(copy);
                              }}
                              style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 7px', fontSize: 12, fontWeight: 700 }}
                            >
                              <option value="pending">Pending</option>
                              <option value="submitted">Submitted</option>
                              <option value="late">Late</option>
                              <option value="graded">Graded</option>
                              <option value="resubmit">Resubmit</option>
                            </select>
                          </td>
                          <td style={{ padding: '10px' }}>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max={hwInfo?.total_points || 100}
                              value={row.grade}
                              placeholder="—"
                              onChange={e => {
                                const copy = [...rows];
                                copy[idx].grade = e.target.value;
                                if (e.target.value && copy[idx].status === 'submitted') copy[idx].status = 'graded';
                                setRows(copy);
                              }}
                              style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 7px', fontSize: 12, fontWeight: 700 }}
                            />
                          </td>
                          <td style={{ padding: '10px' }}>
                            {row.content && (
                              <div style={{ fontSize: 11.5, color: '#334155', background: '#f7f8fc', padding: '4px 8px', borderRadius: 6, marginBottom: 5 }}>
                                <b>Student:</b> {row.content}
                              </div>
                            )}
                            {row.file_url && (
                              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '6px 8px', marginBottom: 6 }}>
                                {String(row.file_url).startsWith('data:image/') && (
                                  <img
                                    src={row.file_url}
                                    alt={`${row.student_name} submission`}
                                    style={{ maxWidth: '100%', maxHeight: 140, borderRadius: 6, display: 'block', marginBottom: 6, objectFit: 'contain' }}
                                  />
                                )}
                                <a
                                  href={row.file_url}
                                  download={`submission-${row.student_name.replace(/\s+/g, '_')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 800, color: '#1d4ed8', textDecoration: 'none' }}
                                >
                                  <Download size={12} /> View / Download Student Attachment
                                </a>
                              </div>
                            )}
                            <input
                              type="text"
                              value={row.teacher_feedback}
                              placeholder="Add feedback/comments for student…"
                              onChange={e => {
                                const copy = [...rows];
                                copy[idx].teacher_feedback = e.target.value;
                                setRows(copy);
                              }}
                              style={{ width: '100%', border: '1px solid #eef0f6', borderRadius: 6, padding: '5px 8px', fontSize: 12 }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div style={{ padding: '14px 22px', borderTop: '1px solid #e2e8f0', background: '#f7f8fc', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Close</button>
          <button onClick={handleSave} disabled={saving || loading} style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
            {saving ? 'Saving…' : 'Save Marks & Statuses'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. UNIFIED HOMEWORK & ASSIGNMENT MANAGER HUB
// ============================================================================
export const HomeworkHubView: React.FC<{
  classrooms: any[];
  notify: (msg: string) => void;
}> = ({ classrooms, notify }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeHomeworkId, setActiveHomeworkId] = useState<number | null>(null);

  // Create form
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ? String(classrooms[0].id) : '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]);
  const [totalPoints, setTotalPoints] = useState('100');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentData, setAttachmentData] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const q = filterClassId ? `?classroom_id=${filterClassId}` : '';
      const res: any = await request(`independent/teacher/homework-dashboard/${q}`);
      setData(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to load homework dashboard.');
    } finally {
      setLoading(false);
    }
  }, [filterClassId, notify]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!classroomId && classrooms.length > 0) setClassroomId(String(classrooms[0].id));
  }, [classrooms, classroomId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classroomId || !title.trim()) return;
    try {
      await request(`independent/classrooms/${classroomId}/homework/`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          instructions,
          due_date: dueDate,
          total_points: totalPoints,
          attachment_url: attachmentUrl,
          attachment_name: attachmentName,
          attachment_data: attachmentData,
        }),
      });
      notify('Assignment created & students notified!');
      setShowCreateModal(false);
      setTitle(''); setDescription(''); setInstructions(''); setAttachmentUrl(''); setAttachmentName(''); setAttachmentData('');
      load();
    } catch (err: any) {
      notify(err?.message || 'Failed to create assignment.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: 'var(--brand-primary-gradient, linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #334155 100%))', borderRadius: 20, padding: '24px 28px', color: 'var(--hero-contrast, #ffffff)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, boxShadow: '0 8px 28px rgba(15,23,42,0.14)' }}>
        <div>
          <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', background: 'rgba(255,255,255,0.14)', padding: '3px 10px', borderRadius: 999, marginBottom: 8, border: '1px solid rgba(255,255,255,0.18)' }}>HOMEWORK STUDIO</span>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
            Homework &amp; Assignment Manager
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            Assign work across classrooms, attach instructions &amp; files, auto-detect missing submissions, and grade with feedback.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <select value={filterClassId} onChange={e => setFilterClassId(e.target.value)} style={{ border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.12)', color: 'inherit', borderRadius: 12, padding: '8px 12px', fontSize: 12.5, fontWeight: 700 }}>
            <option value="" style={{ color: '#0f172a' }}>All Classrooms</option>
            {classrooms.map(c => <option key={c.id} value={c.id} style={{ color: '#0f172a' }}>{c.name}</option>)}
          </select>
          <button
            disabled={classrooms.length === 0}
            onClick={() => setShowCreateModal(true)}
            style={{ background: 'var(--brand-primary, #06b6d4)', color: 'var(--brand-primary-contrast, #0f172a)', border: 'none', borderRadius: 12, padding: '9px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 4px 14px rgba(6,182,212,0.3)' }}
          >
            <Plus size={15} /> Create Assignment
          </button>
        </div>
      </div>

      {data?.summary && (
        <div className="ind-grid-kpi">
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 16, boxShadow: '0 2px 10px rgba(15,23,42,0.05)' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Total Assignments</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)', marginTop: 4 }}>{data.summary.total_assignments}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase' }}>Submitted</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#10b981', marginTop: 4 }}>{data.summary.total_submitted}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase' }}>Pending / Unsubmitted</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#f59e0b', marginTop: 4 }}>{data.summary.total_pending}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase' }}>Late Submissions</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#ef4444', marginTop: 4 }}>{data.summary.total_late}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#7b8794' }}>Loading assignments…</div>
      ) : !data?.assignments?.length ? (
        <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 14, padding: 40, textAlign: 'center', color: '#7b8794' }}>
          No assignments yet. Click <b>Create Assignment</b> to assign your first homework.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {data.assignments.map((a: any) => (
            <div key={a.id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <div className="ind-flex-main">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand-primary, #4f46e5)', background: 'var(--brand-primary-light, #eef2ff)', padding: '2px 8px', borderRadius: 6 }}>
                    {a.classroom_name}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: a.is_overdue ? '#dc2626' : '#64748b' }}>
                    Due {a.due_date} {a.is_overdue ? '(Past Due)' : ''}
                  </span>
                  <span style={{ fontSize: 11, color: '#7b8794' }}>· {a.total_points} pts</span>
                </div>
                <h4 style={{ margin: '4px 0', fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{a.title}</h4>
                {(a.instructions || a.description) && (
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#4b5563' }}>{a.instructions || a.description}</p>
                )}
                {a.attachment_name && (
                  <a href={a.attachment_data || a.attachment_url} download={a.attachment_name} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)', marginTop: 6 }}>
                    <Download size={13} /> {a.attachment_name}
                  </a>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ textAlign: 'right', fontSize: 12 }}>
                  <div style={{ fontWeight: 800, color: '#0f172a' }}>{a.submitted_count} / {a.total_students} Submitted</div>
                  <div style={{ fontSize: 11, color: a.pending_count > 0 ? '#d97706' : '#16a34a', fontWeight: 700 }}>
                    {a.pending_count} pending · {a.graded_count} graded
                  </div>
                </div>
                <button
                  onClick={() => setActiveHomeworkId(a.id)}
                  style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '8px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                >
                  Track &amp; Grade
                </button>
                <button
                  onClick={async () => {
                    if (!window.confirm(`Delete assignment "${a.title}"?`)) return;
                    try {
                      await request(`independent/homework/${a.id}/`, { method: 'DELETE' });
                      notify('Assignment deleted.');
                      load();
                    } catch (err: any) {
                      notify(err?.message || 'Could not delete assignment.');
                    }
                  }}
                  title="Delete assignment"
                  style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '8px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 520 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Create Class Assignment</h3>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Classroom *</label>
                <select required value={classroomId} onChange={e => setClassroomId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  {classrooms.map(c => <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Assignment Title *</label>
                <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Quadratic Equations Worksheet #3" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Instructions &amp; Notes</label>
                <textarea rows={3} value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Step-by-step instructions for students…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Submission Deadline *</label>
                  <input required type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Total Points</label>
                  <input type="number" value={totalPoints} onChange={e => setTotalPoints(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Reference File (Optional, max 4MB)</label>
                <input
                  type="file"
                  onChange={async e => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const res = await readFileAsDataUri(f);
                      setAttachmentName(res.name);
                      setAttachmentData(res.data);
                    } catch (err: any) {
                      notify(err.message);
                    }
                  }}
                />
                {attachmentName && <div style={{ fontSize: 11.5, color: '#10b981', marginTop: 4 }}>Attached: {attachmentName}</div>}
              </div>
              <div className="ind-modal-footer">
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Publish Assignment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeHomeworkId && (
        <HomeworkSubmissionsModal
          homeworkId={activeHomeworkId}
          onClose={() => setActiveHomeworkId(null)}
          onSaved={() => { setActiveHomeworkId(null); load(); }}
          notify={notify}
        />
      )}
    </div>
  );
};

// ============================================================================
// 3. TEST & EXAMINATION SCHEDULER
// ============================================================================
export const TestSchedulerView: React.FC<{
  classrooms: any[];
  notify: (msg: string) => void;
}> = ({ classrooms, notify }) => {
  const [data, setData] = useState<any>({ upcoming: [], history: [], clash_dates: [], date_counts: {} });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const [showModal, setShowModal] = useState(false);

  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ? String(classrooms[0].id) : '');
  const [title, setTitle] = useState('');
  const [assessmentType, setAssessmentType] = useState('Test');
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [syllabusCoverage, setSyllabusCoverage] = useState('');
  const [date, setDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [maxMarks, setMaxMarks] = useState('50');
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [allowSameDay, setAllowSameDay] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await request('independent/teacher/test-scheduler/');
      setData(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to load test schedule.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!classroomId && classrooms.length > 0) setClassroomId(String(classrooms[0].id));
  }, [classrooms, classroomId]);

  const hasClashOnSelectedDate = Boolean(data?.date_counts?.[date]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classroomId || !title.trim()) return;
    try {
      await request(`independent/classrooms/${classroomId}/assessments/`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          assessment_type: assessmentType,
          subject,
          chapter,
          syllabus_coverage: syllabusCoverage,
          date,
          start_time: startTime,
          duration_minutes: Number(durationMinutes) || 60,
          max_marks: maxMarks,
          notify_students: notifyStudents,
          allow_same_day: allowSameDay,
        }),
      });
      notify('Test scheduled' + (notifyStudents ? ' & students notified!' : '!'));
      window.dispatchEvent(new CustomEvent('optimus:refresh-notifications'));
      setShowModal(false);
      setTitle(''); setChapter(''); setSyllabusCoverage(''); setAllowSameDay(false);
      load();
    } catch (err: any) {
      notify(err?.message || 'Could not schedule test.');
    }
  };

  const rows = tab === 'upcoming' ? (data.upcoming || []) : (data.history || []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: 'var(--brand-primary-gradient, linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #334155 100%))', borderRadius: 20, padding: '24px 28px', color: 'var(--hero-contrast, #ffffff)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, boxShadow: '0 8px 28px rgba(15,23,42,0.14)' }}>
        <div>
          <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', background: 'rgba(255,255,255,0.14)', padding: '3px 10px', borderRadius: 999, marginBottom: 8, border: '1px solid rgba(255,255,255,0.18)' }}>ASSESSMENT CALENDAR</span>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
            Test &amp; Examination Scheduler
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            Maintain your exam calendar, record chapter &amp; syllabus coverage, prevent same-day clashes, and notify students.
          </p>
        </div>
        <button
          disabled={classrooms.length === 0}
          onClick={() => setShowModal(true)}
          style={{ background: '#ffffff', color: '#312e81', border: 'none', borderRadius: 12, padding: '9px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
        >
          <Plus size={15} /> Schedule Test / Exam
        </button>
      </div>

      <div className="ind-grid-kpi">
        <div style={{ background: '#eef2ff', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#4338ca', textTransform: 'uppercase' }}>Upcoming Tests</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#1e1b4b', marginTop: 4 }}>{(data?.upcoming || []).length}</div>
        </div>
        <div style={{ background: '#ecfdf5', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Completed History</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#064e3b', marginTop: 4 }}>{(data?.history || []).length}</div>
        </div>
        <div style={{ background: '#fffbeb', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#b45309', textTransform: 'uppercase' }}>Clash Dates</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#78350f', marginTop: 4 }}>{(data?.clash_dates || []).length}</div>
        </div>
      </div>

      {data?.clash_dates?.length > 0 && (
        <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 14, padding: '12px 16px', fontSize: 13, color: '#92400e', display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={18} />
          <span><b>Same-day exam dates detected:</b> {data.clash_dates.join(', ')} (multiple tests scheduled on the same date).</span>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setTab('upcoming')} style={{ background: tab === 'upcoming' ? 'var(--brand-primary, #4f46e5)' : '#ffffff', color: tab === 'upcoming' ? 'var(--brand-primary-contrast, #ffffff)' : '#475569', border: '1px solid #cbd5e1', borderRadius: 9, padding: '8px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          Upcoming Calendar ({data.upcoming?.length || 0})
        </button>
        <button onClick={() => setTab('history')} style={{ background: tab === 'history' ? 'var(--brand-primary, #4f46e5)' : '#ffffff', color: tab === 'history' ? 'var(--brand-primary-contrast, #ffffff)' : '#475569', border: '1px solid #cbd5e1', borderRadius: 9, padding: '8px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          Completed Test History ({data.history?.length || 0})
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#7b8794' }}>Loading schedule…</div>
      ) : rows.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 14, padding: 40, textAlign: 'center', color: '#7b8794' }}>
          No {tab === 'upcoming' ? 'upcoming' : 'completed'} tests scheduled.
        </div>
      ) : (
        <div className="ind-grid-cards">
          {rows.map((t: any) => (
            <div key={t.id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand-primary, #4f46e5)', background: 'var(--brand-primary-light, #eef2ff)', padding: '3px 8px', borderRadius: 6 }}>
                  {t.classroom_name} · {t.assessment_type}
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{t.date}</span>
              </div>
              <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{t.title}</h4>
              <div style={{ fontSize: 12.5, color: '#4b5563' }}>
                <b>Subject:</b> {t.subject} {t.chapter ? `· Ch: ${t.chapter}` : ''}
              </div>
              {t.syllabus_coverage && (
                <div style={{ fontSize: 12, color: '#7b8794', background: '#f7f8fc', padding: '6px 10px', borderRadius: 8 }}>
                  <b>Syllabus:</b> {t.syllabus_coverage}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: '#7b8794', marginTop: 'auto', paddingTop: 8, borderTop: '1px solid #f1f5f9', gap: 8 }}>
                <span>{t.start_time ? `${t.start_time} · ` : ''}{t.duration_minutes} min · {t.max_marks} pts</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>{t.class_average !== null ? `Avg: ${t.class_average}%` : (t.published ? 'Published' : 'Scheduled')}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete test "${t.title}"?`)) return;
                      try {
                        await request(`independent/assessments/${t.id}/`, { method: 'DELETE' });
                        notify('Test deleted.');
                        load();
                      } catch (err: any) {
                        notify(err?.message || 'Could not delete test.');
                      }
                    }}
                    title="Delete test"
                    style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '4px 7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 520 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Schedule Test / Examination</h3>
            <form onSubmit={handleSchedule} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Classroom *</label>
                <select required value={classroomId} onChange={e => setClassroomId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  {classrooms.map(c => <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>)}
                </select>
              </div>
              <div className="ind-grid-2-1">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Title *</label>
                  <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Monthly Unit Test" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Type</label>
                  <select value={assessmentType} onChange={e => setAssessmentType(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                    <option value="Test">Test</option>
                    <option value="Quiz">Quiz</option>
                    <option value="Exam">Examination</option>
                  </select>
                </div>
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Subject</label>
                  <input type="text" value={subject} onChange={e => setSubject(e.target.value)} placeholder="Defaults to class subject" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Chapter / Topic</label>
                  <input type="text" value={chapter} onChange={e => setChapter(e.target.value)} placeholder="e.g. Ch 4-5 Trigonometry" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Syllabus Coverage</label>
                <textarea rows={2} value={syllabusCoverage} onChange={e => setSyllabusCoverage(e.target.value)} placeholder="Topics, exercises, and pages covered…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div className="ind-grid-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Date *</label>
                  <input required type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Start Time</label>
                  <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Max Marks</label>
                  <input type="number" value={maxMarks} onChange={e => setMaxMarks(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>

              {hasClashOnSelectedDate && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: '#991b1b' }}>
                  <strong>Same-day clash warning:</strong> You already have {data.date_counts[date]} test(s) scheduled on {date}.
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontWeight: 700 }}>
                    <input type="checkbox" checked={allowSameDay} onChange={e => setAllowSameDay(e.target.checked)} />
                    Allow scheduling another test on the same day
                  </label>
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600 }}>
                <input type="checkbox" checked={notifyStudents} onChange={e => setNotifyStudents(e.target.checked)} />
                Notify enrolled students about this upcoming assessment
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Schedule Test</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 4. PARENT MEETING MANAGER
// ============================================================================
export const ParentMeetingManagerView: React.FC<{
  classrooms: any[];
  notify: (msg: string) => void;
  preselectedTarget?: { classroomId?: number; studentUserId?: number } | null;
  onClearPreselectedTarget?: () => void;
}> = ({ classrooms, notify, preselectedTarget, onClearPreselectedTarget }) => {
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingSlot, setEditingSlot] = useState<any>(null);

  // Create form
  const [title, setTitle] = useState('Parent-Teacher Progress Review');
  const [classroomId, setClassroomId] = useState('');
  const [studentUserId, setStudentUserId] = useState('');
  const [classStudents, setClassStudents] = useState<any[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [date, setDate] = useState(new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('16:20');
  const [slotCount, setSlotCount] = useState('1');
  const [meetingMode, setMeetingMode] = useState('online');
  const [locationOrLink, setLocationOrLink] = useState('');

  // Load students for selected classroom (or all classrooms when "All My Classes")
  useEffect(() => {
    let active = true;
    const loadStudents = async () => {
      if (!showCreateModal) return;
      setLoadingStudents(true);
      try {
        if (classroomId) {
          const res: any = await request(`independent/classrooms/${classroomId}/students/`);
          if (active) setClassStudents(res || []);
        } else if (classrooms.length > 0) {
          const lists: any[] = await Promise.all(
            classrooms.map(c => request(`independent/classrooms/${c.id}/students/`).catch(() => []))
          );
          const seen = new Set<number>();
          const merged: any[] = [];
          lists.forEach((arr, idx) => {
            (arr || []).forEach((st: any) => {
              if (!seen.has(st.student_user_id)) {
                seen.add(st.student_user_id);
                merged.push({ ...st, _className: classrooms[idx]?.name });
              }
            });
          });
          if (active) setClassStudents(merged);
        } else if (active) {
          setClassStudents([]);
        }
      } catch {
        if (active) setClassStudents([]);
      } finally {
        if (active) setLoadingStudents(false);
      }
    };
    loadStudents();
    return () => { active = false; };
  }, [classroomId, classrooms, showCreateModal]);

  // Compute generated slots & detect time/date clashes with existing non-cancelled meetings
  const generatedPreviewSlots = useMemo(() => {
    const count = Math.max(1, Math.min(12, Number(slotCount) || 1));
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return [];
    const durationMin = Math.max(10, (eh * 60 + em) - (sh * 60 + sm) || 20);
    const out: { start_time: string; end_time: string; startMin: number; endMin: number }[] = [];
    for (let i = 0; i < count; i++) {
      const sMin = sh * 60 + sm + i * durationMin;
      const eMin = sMin + durationMin;
      const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      out.push({ start_time: fmt(sMin), end_time: fmt(eMin), startMin: sMin, endMin: eMin });
    }
    return out;
  }, [startTime, endTime, slotCount]);

  const timeClashes = useMemo(() => {
    if (!date || generatedPreviewSlots.length === 0) return [];
    const toMins = (t: string) => {
      const [h, m] = String(t || '').split(':').map(Number);
      return isNaN(h) || isNaN(m) ? null : h * 60 + m;
    };
    const sameDay = slots.filter(s => s.date === date && s.status !== 'cancelled');
    const found: { slot: any; newSlot: any }[] = [];
    for (const ns of generatedPreviewSlots) {
      for (const ex of sameDay) {
        const es = toMins(ex.start_time);
        const ee = toMins(ex.end_time);
        if (es !== null && ee !== null && es < ns.endMin && ns.startMin < ee) {
          found.push({ slot: ex, newSlot: ns });
        }
      }
    }
    return found;
  }, [date, generatedPreviewSlots, slots]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await request('independent/meetings/');
      setSlots(res || []);
    } catch (err: any) {
      notify(err?.message || 'Failed to load meetings.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (preselectedTarget) {
      if (preselectedTarget.classroomId) {
        setClassroomId(String(preselectedTarget.classroomId));
      }
      if (preselectedTarget.studentUserId) {
        setStudentUserId(String(preselectedTarget.studentUserId));
        setSlotCount('1');
      }
      setShowCreateModal(true);
      onClearPreselectedTarget?.();
    }
  }, [preselectedTarget, onClearPreselectedTarget]);

  const handleCreateSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (timeClashes.length > 0) {
      const c = timeClashes[0].slot;
      const who = c.student_name ? `student ${c.student_name}` : `"${c.title}"`;
      notify(`Time clash with ${who} (${c.start_time}–${c.end_time}) on ${date}. Please choose another time.`);
      return;
    }
    const generatedSlots = generatedPreviewSlots.map(s => ({ start_time: s.start_time, end_time: s.end_time }));
    try {
      const res: any = await request('independent/meetings/', {
        method: 'POST',
        body: JSON.stringify({
          title,
          classroom_id: classroomId || null,
          student_user_id: studentUserId ? Number(studentUserId) : null,
          date,
          meeting_mode: meetingMode,
          location_or_link: locationOrLink,
          slots: generatedSlots,
        }),
      });
      const notifiedStudents = Number(res?.notified_students_count || 0);
      const notifiedParents = Number(res?.notified_parents_count || 0);
      notify(
        studentUserId
          ? 'Meeting scheduled & notification sent to the student and parent!'
          : `${generatedSlots.length} meeting slot(s) created & notifications sent (${notifiedStudents} student(s), ${notifiedParents} parent(s))!`
      );
      window.dispatchEvent(new CustomEvent('optimus:refresh-notifications'));
      setStudentUserId('');
      setShowCreateModal(false);
      load();
    } catch (err: any) {
      notify(err?.message || 'Failed to create meeting slots.');
    }
  };

  const handleUpdateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    try {
      await request(`independent/meetings/${editingSlot.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editingSlot.status,
          attendance_status: editingSlot.attendance_status,
          meeting_notes: editingSlot.meeting_notes,
          improvement_targets: editingSlot.improvement_targets,
          follow_up_date: editingSlot.follow_up_date || '',
        }),
      });
      notify('Meeting notes & targets saved!');
      setEditingSlot(null);
      load();
    } catch (err: any) {
      notify(err?.message || 'Failed to update meeting.');
    }
  };

  const bookedCount = slots.filter(s => s.status === 'booked').length;
  const openCount = slots.filter(s => s.status === 'available').length;
  const doneCount = slots.filter(s => s.status === 'completed').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: 'var(--brand-primary-gradient, linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #334155 100%))', borderRadius: 20, padding: '24px 28px', color: 'var(--hero-contrast, #ffffff)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, boxShadow: '0 8px 28px rgba(15,23,42,0.14)' }}>
        <div>
          <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', background: 'rgba(255,255,255,0.14)', padding: '3px 10px', borderRadius: 999, marginBottom: 8, border: '1px solid rgba(255,255,255,0.18)' }}>PARENT CONFERENCES</span>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
            Parent Meeting Manager
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            Publish time slots for parents to book, record meeting attendance, capture notes &amp; improvement targets, and schedule follow-ups.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{ background: '#ffffff', color: '#1e1b4b', border: 'none', borderRadius: 12, padding: '9px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
        >
          <Plus size={15} /> Create Time Slots
        </button>
      </div>

      <div className="ind-grid-kpi">
        <div style={{ background: '#eef2ff', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#4338ca', textTransform: 'uppercase' }}>Total Slots Published</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#1e1b4b', marginTop: 4 }}>{slots.length}</div>
        </div>
        <div style={{ background: '#eff6ff', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase' }}>Booked by Parents</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#1e3a8a', marginTop: 4 }}>{bookedCount}</div>
        </div>
        <div style={{ background: '#fff7ed', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#c2410c', textTransform: 'uppercase' }}>Available Slots</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#7c2d12', marginTop: 4 }}>{openCount}</div>
        </div>
        <div style={{ background: '#ecfdf5', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Completed Reviews</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#064e3b', marginTop: 4 }}>{doneCount}</div>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#7b8794' }}>Loading meetings…</div>
      ) : slots.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: '42px 24px', textAlign: 'center', color: '#7b8794', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.03)' }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, background: '#eef2ff', color: '#4f46e5', display: 'grid', placeItems: 'center', margin: '0 auto 12px' }}>
            <Users size={24} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>No parent meeting slots published yet</div>
          <div style={{ fontSize: 13 }}>Click <b>Create Time Slots</b> above to let parents pick consultation times from their portal.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {slots.map(m => (
            <div key={m.id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{
                    fontSize: 11, fontWeight: 800, textTransform: 'uppercase', padding: '2px 8px', borderRadius: 6,
                    background: m.status === 'booked' ? '#dbeafe' : m.status === 'completed' ? '#dcfce7' : '#f1f5f9',
                    color: m.status === 'booked' ? '#1d4ed8' : m.status === 'completed' ? '#166534' : '#475569'
                  }}>
                    {m.status}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{m.date} · {m.start_time}–{m.end_time}</span>
                  <span style={{ fontSize: 11.5, color: '#7b8794' }}>({m.classroom_name} · {m.meeting_mode})</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{m.title}</div>
                {m.student_name && (
                  <div style={{ fontSize: 12.5, color: '#334155', marginTop: 2 }}>
                    <b>Student:</b> {m.student_name} {m.parent_name ? `· Parent: ${m.parent_name}` : ''}
                  </div>
                )}
                {m.improvement_targets && (
                  <div style={{ fontSize: 12, color: '#0f766e', marginTop: 4 }}><b>Targets:</b> {m.improvement_targets}</div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => setEditingSlot({ ...m })}
                  style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', borderRadius: 10, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  Notes &amp; Targets
                </button>
                <button
                  onClick={async () => {
                    await request(`independent/meetings/${m.id}/`, { method: 'DELETE' });
                    notify('Slot deleted.');
                    load();
                  }}
                  style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '6px 10px', cursor: 'pointer' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 480 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Create Parent Meeting Schedule</h3>
            <form onSubmit={handleCreateSlots} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Meeting Title *</label>
                <input required type="text" value={title} onChange={e => setTitle(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Target Classroom</label>
                  <select value={classroomId} onChange={e => { setClassroomId(e.target.value); setStudentUserId(''); }} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                    <option value="">All My Classes</option>
                    {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Date *</label>
                  <input required type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Student (for Parent-Teacher Meeting &amp; Portal Notification)
                </label>
                <select
                  value={studentUserId}
                  onChange={e => {
                    setStudentUserId(e.target.value);
                    if (e.target.value) setSlotCount('1');
                  }}
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}
                >
                  <option value="">
                    {loadingStudents
                      ? 'Loading class students…'
                      : 'Open Slot (Any parent in class can book)'}
                  </option>
                  {classStudents.map((st: any) => (
                    <option key={st.student_user_id} value={st.student_user_id}>
                      {st.name}{st.guardian_name ? ` (Parent: ${st.guardian_name})` : ''}{st._className ? ` · ${st._className}` : ''}
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: 11, color: '#0369a1', marginTop: 4, fontWeight: 600 }}>
                  {studentUserId
                    ? "Notification will be sent directly to this student's portal and linked parent."
                    : 'Notifications will be sent to all enrolled students and linked parents in the selected classroom(s).'}
                </div>
              </div>
              {timeClashes.length > 0 && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: '#991b1b', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <b>Schedule Clash Detected on {date}:</b>{' '}
                    {timeClashes[0].newSlot.start_time}–{timeClashes[0].newSlot.end_time} overlaps with{' '}
                    <b>{timeClashes[0].slot.student_name ? `student ${timeClashes[0].slot.student_name}` : timeClashes[0].slot.title}</b>{' '}
                    ({timeClashes[0].slot.start_time}–{timeClashes[0].slot.end_time}). Please select a different time or date.
                  </div>
                </div>
              )}
              <div className="ind-grid-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>First Slot Start</label>
                  <input required type="time" value={startTime} onChange={e => setStartTime(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>First Slot End</label>
                  <input required type="time" value={endTime} onChange={e => setEndTime(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}># of Slots</label>
                  <input type="number" min="1" max="12" value={slotCount} onChange={e => setSlotCount(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div className="ind-grid-1-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Mode</label>
                  <select value={meetingMode} onChange={e => setMeetingMode(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                    <option value="online">Online Video</option>
                    <option value="in_person">In Person</option>
                    <option value="phone">Phone Call</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Link / Location</label>
                  <input type="text" value={locationOrLink} onChange={e => setLocationOrLink(e.target.value)} placeholder="Zoom / Google Meet link or Room" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div className="ind-modal-footer">
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
                <button type="submit" disabled={timeClashes.length > 0} style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Publish Slots</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingSlot && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 500 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Meeting Record: {editingSlot.date} ({editingSlot.start_time})</h3>
            <form onSubmit={handleUpdateMeeting} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Slot Status</label>
                  <select value={editingSlot.status} onChange={e => setEditingSlot({ ...editingSlot, status: e.target.value })} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                    <option value="available">Available</option>
                    <option value="booked">Booked</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Meeting Attendance</label>
                  <select value={editingSlot.attendance_status} onChange={e => setEditingSlot({ ...editingSlot, attendance_status: e.target.value })} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                    <option value="pending">Pending</option>
                    <option value="attended">Attended</option>
                    <option value="missed">Missed</option>
                    <option value="rescheduled">Rescheduled</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Meeting Notes</label>
                <textarea rows={3} value={editingSlot.meeting_notes || ''} onChange={e => setEditingSlot({ ...editingSlot, meeting_notes: e.target.value })} placeholder="Key points discussed with parent…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Agreed Improvement Targets</label>
                <textarea rows={2} value={editingSlot.improvement_targets || ''} onChange={e => setEditingSlot({ ...editingSlot, improvement_targets: e.target.value })} placeholder="Actionable goals agreed for the student…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Follow-up Meeting Date (Optional)</label>
                <input type="date" value={editingSlot.follow_up_date || ''} onChange={e => setEditingSlot({ ...editingSlot, follow_up_date: e.target.value })} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" onClick={() => setEditingSlot(null)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Save Record</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 5. CLASSROOM RESOURCE LIBRARY
// ============================================================================
export const ResourceLibraryView: React.FC<{
  classrooms: any[];
  notify: (msg: string) => void;
}> = ({ classrooms, notify }) => {
  const [folders, setFolders] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [scopeFilter, setScopeFilter] = useState<'all' | 'personal' | 'shared'>('all');
  const [folderFilter, setFolderFilter] = useState<string>('');
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);

  const [folderName, setFolderName] = useState('');
  const [folderClassId, setFolderClassId] = useState('');
  const [folderYear, setFolderYear] = useState('2025-2026');

  const [resTitle, setResTitle] = useState('');
  const [resType, setResType] = useState('worksheet');
  const [resClassId, setResClassId] = useState('');
  const [resFolderId, setResFolderId] = useState('');
  const [resYear, setResYear] = useState('2025-2026');
  const [resDesc, setResDesc] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resFileName, setResFileName] = useState('');
  const [resFileData, setResFileData] = useState('');
  const [resShared, setResShared] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams();
      if (scopeFilter !== 'all') p.set('scope', scopeFilter);
      if (folderFilter) p.set('folder_id', folderFilter);
      const [fRes, iRes]: any = await Promise.all([
        request('independent/resources/folders/'),
        request(`independent/resources/?${p.toString()}`),
      ]);
      setFolders(fRes || []);
      setItems(iRes || []);
    } catch (err: any) {
      notify(err?.message || 'Failed to load resource library.');
    }
  }, [scopeFilter, folderFilter, notify]);

  useEffect(() => { load(); }, [load]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    await request('independent/resources/folders/', {
      method: 'POST',
      body: JSON.stringify({ name: folderName, classroom_id: folderClassId || null, academic_year: folderYear }),
    });
    notify('Folder created!');
    setShowFolderModal(false); setFolderName('');
    load();
  };

  const handleUploadResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim()) return;
    await request('independent/resources/', {
      method: 'POST',
      body: JSON.stringify({
        title: resTitle,
        resource_type: resType,
        classroom_id: resClassId || null,
        folder_id: resFolderId || null,
        academic_year: resYear,
        description: resDesc,
        file_url: resUrl,
        file_name: resFileName,
        file_data: resFileData,
        is_shared: resShared,
      }),
    });
    notify('Resource saved to library!');
    setShowUploadModal(false);
    setResTitle(''); setResDesc(''); setResUrl(''); setResFileName(''); setResFileData('');
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: 'var(--brand-primary-gradient, linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #334155 100%))', borderRadius: 20, padding: '24px 28px', color: 'var(--hero-contrast, #ffffff)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, boxShadow: '0 8px 28px rgba(15,23,42,0.14)' }}>
        <div>
          <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', background: 'rgba(255,255,255,0.14)', padding: '3px 10px', borderRadius: 999, marginBottom: 8, border: '1px solid rgba(255,255,255,0.18)' }}>TEACHING VAULT</span>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
            Classroom Resource Library
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            Organize worksheets, presentations, and notes into folders, toggle personal vs. student-shared access, and reuse across academic years.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => setShowFolderModal(true)} style={{ background: 'rgba(255,255,255,0.14)', color: 'inherit', border: '1px solid rgba(255,255,255,0.22)', borderRadius: 12, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <FolderOpen size={15} /> New Folder
          </button>
          <button onClick={() => setShowUploadModal(true)} style={{ background: '#ffffff', color: '#1e1b4b', border: 'none', borderRadius: 12, padding: '8px 16px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <UploadCloud size={15} /> Upload Resource
          </button>
        </div>
      </div>

      {/* Filters & Folders */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {(['all', 'personal', 'shared'] as const).map(sc => (
          <button key={sc} onClick={() => setScopeFilter(sc)} style={{ background: scopeFilter === sc ? 'var(--brand-primary, #4f46e5)' : '#fff', color: scopeFilter === sc ? 'var(--brand-primary-contrast, #fff)' : '#475569', border: '1px solid #cbd5e1', borderRadius: 10, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize' }}>
            {sc === 'all' ? 'All Resources' : sc === 'personal' ? 'Personal Library' : 'Shared with Students'}
          </button>
        ))}
        <select value={folderFilter} onChange={e => setFolderFilter(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '6px 10px', fontSize: 12, fontWeight: 600 }}>
          <option value="">All Folders ({folders.length})</option>
          {folders.map(f => <option key={f.id} value={f.id}>{f.name} ({f.item_count})</option>)}
        </select>
      </div>

      {items.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 14, padding: 40, textAlign: 'center', color: '#7b8794' }}>
          No resources found. Upload worksheets, presentations, or notes to build your reusable library.
        </div>
      ) : (
        <div className="ind-grid-cards-sm">
          {items.map(r => (
            <div key={r.id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand-primary, #4f46e5)', background: 'var(--brand-primary-light, #eef2ff)', padding: '2px 8px', borderRadius: 6, textTransform: 'uppercase' }}>
                  {r.resource_type}
                </span>
                <button
                  onClick={async () => {
                    await request(`independent/resources/${r.id}/`, { method: 'PATCH', body: JSON.stringify({ is_shared: !r.is_shared }) });
                    notify(r.is_shared ? 'Moved to personal library' : 'Shared with students');
                    load();
                  }}
                  style={{ fontSize: 11, fontWeight: 700, border: 'none', borderRadius: 999, padding: '3px 9px', cursor: 'pointer', background: r.is_shared ? '#dcfce7' : '#f1f5f9', color: r.is_shared ? '#166534' : '#475569', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  {r.is_shared ? <><Globe size={11} /> Shared</> : <><Lock size={11} /> Personal</>}
                </button>
              </div>
              <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{r.title}</h4>
              <div style={{ fontSize: 12, color: '#7b8794' }}>{r.classroom_name} · {r.folder_name} · {r.academic_year}</div>
              {r.description && <p style={{ margin: 0, fontSize: 12, color: '#4b5563' }}>{r.description}</p>}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 10, borderTop: '1px solid #f1f5f9', gap: 8 }}>
                {(r.file_data || r.file_url) ? (
                  <a href={r.file_data || r.file_url} download={r.file_name || r.title} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Download size={13} /> Open
                  </a>
                ) : <span />}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    title="Reuse in next academic year"
                    onClick={async () => {
                      await request(`independent/resources/${r.id}/clone/`, { method: 'POST', body: JSON.stringify({ academic_year: '2026-2027' }) });
                      notify('Resource duplicated for 2026-2027 reuse!');
                      load();
                    }}
                    style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', borderRadius: 6, padding: '4px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Copy size={11} /> Reuse
                  </button>
                  <button
                    onClick={async () => {
                      await request(`independent/resources/${r.id}/`, { method: 'DELETE' });
                      notify('Resource deleted.');
                      load();
                    }}
                    style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '4px 7px', cursor: 'pointer' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showFolderModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 420 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Create Resource Folder</h3>
            <form onSubmit={handleCreateFolder} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input required type="text" value={folderName} onChange={e => setFolderName(e.target.value)} placeholder="Folder name (e.g. Algebra Worksheets)" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <select value={folderClassId} onChange={e => setFolderClassId(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                <option value="">Personal Library (All Classes)</option>
                {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="text" value={folderYear} onChange={e => setFolderYear(e.target.value)} placeholder="Academic Year (e.g. 2025-2026)" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <div className="ind-modal-footer">
                <button type="button" onClick={() => setShowFolderModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 16px', fontWeight: 800 }}>Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showUploadModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 480 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Upload Teaching Resource</h3>
            <form onSubmit={handleUploadResource} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input required type="text" value={resTitle} onChange={e => setResTitle(e.target.value)} placeholder="Resource title *" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <div className="ind-grid-2">
                <select value={resType} onChange={e => setResType(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  <option value="worksheet">Worksheet</option>
                  <option value="presentation">Presentation</option>
                  <option value="document">Document / PDF</option>
                  <option value="notes">Lesson Notes</option>
                  <option value="link">External Link</option>
                </select>
                <input type="text" value={resYear} onChange={e => setResYear(e.target.value)} placeholder="Academic Year" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div className="ind-grid-2">
                <select value={resClassId} onChange={e => setResClassId(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  <option value="">Personal (No class)</option>
                  {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={resFolderId} onChange={e => setResFolderId(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  <option value="">Root Folder</option>
                  {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <textarea rows={2} value={resDesc} onChange={e => setResDesc(e.target.value)} placeholder="Brief description…" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <input type="url" value={resUrl} onChange={e => setResUrl(e.target.value)} placeholder="Optional external URL (Google Slides, Drive, etc.)" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <div>
                <input
                  type="file"
                  onChange={async e => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const res = await readFileAsDataUri(f);
                      setResFileName(res.name); setResFileData(res.data);
                    } catch (err: any) {
                      notify(err.message);
                    }
                  }}
                />
                {resFileName && <div style={{ fontSize: 11.5, color: '#10b981', marginTop: 4 }}>Selected: {resFileName}</div>}
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={resShared} onChange={e => setResShared(e.target.checked)} />
                Share immediately with enrolled students
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setShowUploadModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 16px', fontWeight: 800 }}>Save Resource</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 6. CLASS ANNOUNCEMENTS & NOTICEBOARD
// ============================================================================
export const AnnouncementsNoticeboardView: React.FC<{
  classrooms: any[];
  notify: (msg: string) => void;
}> = ({ classrooms, notify }) => {
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewerNotice, setViewerNotice] = useState<any>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [attName, setAttName] = useState('');
  const [attData, setAttData] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await request('independent/announcements/');
      setAnnouncements(res || []);
    } catch (err: any) {
      notify(err?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await request('independent/announcements/', {
      method: 'POST',
      body: JSON.stringify({
        title,
        content,
        classroom_id: classroomId || null,
        expires_at: expiresAt || null,
        is_pinned: isPinned,
        attachment_name: attName,
        attachment_data: attData,
      }),
    });
    notify('Announcement published!');
    setShowModal(false);
    setTitle(''); setContent(''); setExpiresAt(''); setIsPinned(false); setAttName(''); setAttData('');
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ background: 'var(--brand-primary-gradient, linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #334155 100%))', borderRadius: 20, padding: '24px 28px', color: 'var(--hero-contrast, #ffffff)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, boxShadow: '0 8px 28px rgba(15,23,42,0.14)' }}>
        <div>
          <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', background: 'rgba(255,255,255,0.14)', padding: '3px 10px', borderRadius: 999, marginBottom: 8, border: '1px solid rgba(255,255,255,0.18)' }}>CLASSROOM NOTICEBOARD</span>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
            Class Announcements &amp; Noticeboard
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            Publish announcements to specific classes, attach documents, set expiry dates, and track which students have viewed them.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          style={{ background: '#ffffff', color: '#831843', border: 'none', borderRadius: 12, padding: '9px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
        >
          <Plus size={15} /> Publish Announcement
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#7b8794' }}>Loading noticeboard…</div>
      ) : announcements.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 14, padding: 40, textAlign: 'center', color: '#7b8794' }}>
          No announcements published yet.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {announcements.map(a => (
            <div key={a.id} style={{ background: '#ffffff', border: a.is_pinned ? '1.5px solid var(--brand-primary, #4f46e5)' : '1px solid #e2e8f0', borderRadius: 14, padding: '18px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {a.is_pinned && <span style={{ fontSize: 11, fontWeight: 800, background: 'var(--brand-primary-light, #eef2ff)', color: 'var(--brand-primary, #4f46e5)', padding: '2px 8px', borderRadius: 6 }}>PINNED</span>}
                  <span style={{ fontSize: 11, fontWeight: 800, background: '#f1f5f9', color: '#334155', padding: '2px 8px', borderRadius: 6 }}>{a.classroom_name}</span>
                  {a.expires_at && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: a.is_expired ? '#dc2626' : '#64748b' }}>
                      {a.is_expired ? `Expired ${a.expires_at}` : `Expires ${a.expires_at}`}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    onClick={() => setViewerNotice(a)}
                    style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', borderRadius: 7, padding: '5px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <Eye size={13} /> Viewed by {a.viewed_count} / {a.target_total}
                  </button>
                  <button
                    onClick={async () => {
                      await request(`independent/announcements/${a.id}/`, { method: 'DELETE' });
                      notify('Announcement deleted.');
                      load();
                    }}
                    style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 7, padding: '5px 8px', cursor: 'pointer' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <h4 style={{ margin: '8px 0 6px', fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{a.title}</h4>
              <p style={{ margin: 0, fontSize: 13, color: '#334155', lineHeight: 1.55 }}>{a.content}</p>
              {a.attachment_name && (
                <a href={a.attachment_data} download={a.attachment_name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)', marginTop: 8 }}>
                  <Download size={13} /> {a.attachment_name}
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 480 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Publish Class Announcement</h3>
            <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Announcement title *" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <textarea required rows={4} value={content} onChange={e => setContent(e.target.value)} placeholder="Message for students…" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              <div className="ind-grid-2">
                <select value={classroomId} onChange={e => setClassroomId(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}>
                  <option value="">All My Classes</option>
                  {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} title="Expiry date (optional)" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <input
                type="file"
                onChange={async e => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const res = await readFileAsDataUri(f);
                    setAttName(res.name); setAttData(res.data);
                  } catch (err: any) {
                    notify(err.message);
                  }
                }}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700 }}>
                <input type="checkbox" checked={isPinned} onChange={e => setIsPinned(e.target.checked)} />
                Pin announcement to top of noticeboard
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 10, padding: '8px 16px', fontWeight: 800 }}>Publish</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewerNotice && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 420, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Viewed By ({viewerNotice.viewed_count})</h3>
              <button onClick={() => setViewerNotice(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            {viewerNotice.viewed_students?.length === 0 ? (
              <div style={{ fontSize: 13, color: '#7b8794', padding: 16, textAlign: 'center' }}>No students have viewed this announcement yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
                {viewerNotice.viewed_students.map((vs: any) => (
                  <div key={vs.student_user_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 10px', background: '#f7f8fc', borderRadius: 8 }}>
                    <b>{vs.student_name}</b>
                    <span style={{ fontSize: 11, color: '#7b8794' }}>{vs.viewed_at.slice(0, 10)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

