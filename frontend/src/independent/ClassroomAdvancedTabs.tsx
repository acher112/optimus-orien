import React, { useState, useEffect, useCallback } from 'react';
import {
  Star, Lock, Plus, Trash2, Users, Grid, FolderKanban, Check, X, Shuffle, Save
} from 'lucide-react';
import { request } from '../api';

// ============================================================================
// 1. STUDENT BEHAVIOUR & OBSERVATION RECORDS (Private + Custom Categories)
// ============================================================================
export const BehaviourObservationsTab: React.FC<{
  classroom: any;
  classrooms?: any[];
  students: any[];
  notify: (msg: string) => void;
}> = ({ classroom, classrooms = [], students, notify }) => {
  const [records, setRecords] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>(students);
  const [categories, setCategories] = useState<string[]>([
    'Classroom Behaviour', 'Participation', 'Punctuality',
    'Homework Discipline', 'Positive Contribution',
    'Area Requiring Improvement', 'Important Observation',
  ]);
  const [filterClass, setFilterClass] = useState('');
  const [filterStudent, setFilterStudent] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Form
  const [studentId, setStudentId] = useState(students[0]?.student_user_id ? String(students[0].student_user_id) : '');
  const [category, setCategory] = useState('Classroom Behaviour');
  const [obsType, setObsType] = useState('positive');
  const [note, setNote] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams();
      if (filterClass) p.set('classroom_id', filterClass);
      if (filterStudent) p.set('student_user_id', filterStudent);
      if (filterCategory) p.set('category', filterCategory);
      const [recRes, catRes]: any = await Promise.all([
        request(`independent/behaviours/?${p.toString()}`),
        request('independent/teacher/behaviour-categories/'),
      ]);
      setRecords(recRes?.records || []);
      if (Array.isArray(recRes?.students)) {
        setAllStudents(recRes.students);
      } else {
        setAllStudents(students);
      }
      if (catRes?.all_categories) setCategories(catRes.all_categories);
    } catch (err: any) {
      notify(err?.message || 'Failed to load observation records.');
    }
  }, [filterClass, filterStudent, filterCategory, students, notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!studentId && students.length > 0) setStudentId(String(students[0].student_user_id));
  }, [students, studentId]);

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    const res: any = await request('independent/teacher/behaviour-categories/', {
      method: 'POST',
      body: JSON.stringify({ category: newCategoryName.trim(), action: 'add' }),
    });
    if (res?.all_categories) setCategories(res.all_categories);
    setCategory(newCategoryName.trim());
    setNewCategoryName('');
    notify('Custom category added!');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;
    const targetClassroomId = filterClass || classroom.id;
    await request(`independent/classrooms/${targetClassroomId}/behaviours/`, {
      method: 'POST',
      body: JSON.stringify({
        student_user_id: studentId,
        category,
        type: obsType,
        badge_icon: obsType === 'positive' ? 'star' : 'note',
        note,
        is_private: isPrivate,
      }),
    });
    notify(isPrivate ? 'Private teacher observation saved.' : 'Observation recorded!');
    setShowAddModal(false);
    setNote('');
    setIsPrivate(false);
    load();
  };

  const typeBadge = (t: string) => {
    const map: Record<string, { bg: string; fg: string; label: string }> = {
      positive: { bg: '#dcfce7', fg: '#166534', label: 'Positive' },
      participation: { bg: '#dbeafe', fg: '#1d4ed8', label: 'Participation' },
      punctuality: { bg: '#e0f2fe', fg: '#0369a1', label: 'Punctuality' },
      homework_discipline: { bg: '#ede9fe', fg: '#5b21b6', label: 'Homework' },
      improvement_area: { bg: '#fef3c7', fg: '#92400e', label: 'Needs Improvement' },
      warning: { bg: '#fee2e2', fg: '#991b1b', label: 'Alert / Warning' },
      neutral: { bg: '#f1f5f9', fg: '#334155', label: 'Observation' },
    };
    return map[t] || map.neutral;
  };

  return (
    <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
            Student Behaviour &amp; Observation Records
          </h3>
          <div style={{ fontSize: 12, color: '#7b8794', marginTop: 2 }}>
            Track participation, punctuality, homework discipline, positive contributions &amp; private teacher-only notes (no public rankings).
          </div>
        </div>
        <button
          disabled={students.length === 0}
          onClick={() => setShowAddModal(true)}
          style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Plus size={14} /> Add Observation
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <select
          value={filterClass}
          onChange={e => { setFilterClass(e.target.value); setFilterStudent(''); }}
          style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}
        >
          <option value="">All Classes</option>
          {classrooms.map(c => (
            <option key={c.id} value={String(c.id)}>
              {c.name}{c.subject ? ` (${c.subject})` : ''}
            </option>
          ))}
        </select>
        <select value={filterStudent} onChange={e => setFilterStudent(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}>
          <option value="">All Students</option>
          {allStudents.map(s => <option key={s.student_user_id} value={s.student_user_id}>{s.name}</option>)}
        </select>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {records.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 36, color: '#7b8794', fontSize: 13 }}>
          No observations recorded yet for this filter.
        </div>
      ) : (
        <div className="ind-grid-cards">
          {records.map(r => {
            const b = typeBadge(r.type);
            return (
              <div key={r.id} style={{ border: r.is_private ? '1px solid #cbd5e1' : '1px solid #e2e8f0', background: r.is_private ? '#f8fafc' : '#ffffff', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, background: b.bg, color: b.fg, padding: '2px 8px', borderRadius: 999 }}>{b.label}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {r.is_private && (
                      <span title="Private teacher-only observation" style={{ fontSize: 10.5, fontWeight: 800, background: '#1e293b', color: '#ffffff', padding: '2px 7px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Lock size={10} /> Private
                      </span>
                    )}
                    <button
                      onClick={async () => {
                        await request(`independent/behaviours/${r.id}/`, { method: 'DELETE' });
                        notify('Observation deleted.');
                        load();
                      }}
                      style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 2 }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{r.student_name}</div>
                {r.classroom_name && (
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#0e7490', background: '#ecfeff', padding: '2px 7px', borderRadius: 6, alignSelf: 'flex-start' }}>
                    {r.classroom_name}
                  </div>
                )}
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)' }}>{r.category}</div>
                {r.note && <p style={{ margin: 0, fontSize: 12.5, color: '#4b5563', lineHeight: 1.45 }}>{r.note}</p>}
                <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 'auto' }}>{r.created_at.slice(0, 10)}</div>
              </div>
            );
          })}
        </div>
      )}

      {showAddModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 480 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Record Student Observation</h3>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Student *</label>
                <select required value={studentId} onChange={e => setStudentId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                  {students.map(s => <option key={s.student_user_id} value={s.student_user_id}>{s.name}</option>)}
                </select>
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Observation Type</label>
                  <select value={obsType} onChange={e => setObsType(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                    <option value="positive">Positive Contribution</option>
                    <option value="participation">Participation</option>
                    <option value="punctuality">Punctuality</option>
                    <option value="homework_discipline">Homework Discipline</option>
                    <option value="improvement_area">Area Requiring Improvement</option>
                    <option value="neutral">General Observation</option>
                    <option value="warning">Behaviour Alert</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Category</label>
                  <select value={category} onChange={e => setCategory(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input type="text" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="Add custom category…" style={{ flex: 1, border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontSize: 12 }} />
                <button type="button" onClick={handleAddCategory} style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>+ Category</button>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Observation Notes *</label>
                <textarea required rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="Detailed observation over time…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, background: '#f7f8fc', padding: '10px 12px', borderRadius: 8, border: '1px solid #eef0f6' }}>
                <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} />
                <span><Lock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Private Teacher-Only Note (hidden from student &amp; parent portals)</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 800 }}>Save Observation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. SEATING ARRANGEMENT MANAGER (Drag & Drop Classroom Layout)
// ============================================================================
export const SeatingArrangementTab: React.FC<{
  classroom: any;
  students: any[];
  notify: (msg: string) => void;
}> = ({ classroom, students, notify }) => {
  const [plans, setPlans] = useState<any[]>([]);
  const [activePlanId, setActivePlanId] = useState<number | null>(null);
  const [planName, setPlanName] = useState('Standard Classroom Layout');
  const [lessonTopic, setLessonTopic] = useState('');
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(5);
  const [seats, setSeats] = useState<{ row: number; col: number; student_user_id: number; student_name: string }[]>([]);
  const [dragPayload, setDragPayload] = useState<{ student_user_id: number; student_name: string; fromRow?: number; fromCol?: number } | null>(null);

  const loadPlans = useCallback(async () => {
    try {
      const res: any = await request(`independent/classrooms/${classroom.id}/seating-plans/`);
      setPlans(res || []);
      if (res && res.length > 0 && !activePlanId) {
        const p = res.find((x: any) => x.is_active) || res[0];
        setActivePlanId(p.id);
        setPlanName(p.name);
        setLessonTopic(p.lesson_topic || '');
        setRows(p.rows || 4);
        setCols(p.cols || 5);
        setSeats(p.layout_json || []);
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to load seating plans.');
    }
  }, [classroom.id, activePlanId, notify]);

  useEffect(() => { loadPlans(); }, [loadPlans]);

  const selectPlan = (p: any) => {
    setActivePlanId(p.id);
    setPlanName(p.name);
    setLessonTopic(p.lesson_topic || '');
    setRows(p.rows || 4);
    setCols(p.cols || 5);
    setSeats(p.layout_json || []);
  };

  const seatedIds = new Set(seats.map(s => s.student_user_id));
  const unseatedStudents = students.filter(s => !seatedIds.has(s.student_user_id));

  const handleDropOnSeat = (targetRow: number, targetCol: number) => {
    if (!dragPayload) return;
    setSeats(prev => {
      const next = prev.filter(s => !(s.row === targetRow && s.col === targetCol) && s.student_user_id !== dragPayload.student_user_id);
      const displaced = prev.find(s => s.row === targetRow && s.col === targetCol);
      if (displaced && dragPayload.fromRow !== undefined && dragPayload.fromCol !== undefined) {
        next.push({ row: dragPayload.fromRow, col: dragPayload.fromCol, student_user_id: displaced.student_user_id, student_name: displaced.student_name });
      }
      next.push({ row: targetRow, col: targetCol, student_user_id: dragPayload.student_user_id, student_name: dragPayload.student_name });
      return next;
    });
    setDragPayload(null);
  };

  const handleAutoFill = () => {
    const next: typeof seats = [];
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (i < students.length) {
          next.push({ row: r, col: c, student_user_id: students[i].student_user_id, student_name: students[i].name });
          i++;
        }
      }
    }
    setSeats(next);
  };

  const handleSavePlan = async (asNew = false) => {
    try {
      if (activePlanId && !asNew) {
        await request(`independent/seating-plans/${activePlanId}/`, {
          method: 'PATCH',
          body: JSON.stringify({ name: planName, lesson_topic: lessonTopic, rows, cols, layout_json: seats, is_active: true }),
        });
        notify('Seating arrangement updated!');
      } else {
        const created: any = await request(`independent/classrooms/${classroom.id}/seating-plans/`, {
          method: 'POST',
          body: JSON.stringify({ name: planName, lesson_topic: lessonTopic, rows, cols, layout_json: seats, is_active: true }),
        });
        setActivePlanId(created.id);
        notify('New seating arrangement saved!');
      }
      loadPlans();
    } catch (err: any) {
      notify(err?.message || 'Failed to save seating plan.');
    }
  };

  return (
    <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
            Seating Arrangement Manager
          </h3>
          <div style={{ fontSize: 12, color: '#7b8794' }}>
            Drag and drop students onto seats, swap positions, and save different seating arrangements per lesson.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={handleAutoFill} style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Shuffle size={13} /> Auto-Fill
          </button>
          <button onClick={() => handleSavePlan(false)} style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Save size={13} /> Save Plan
          </button>
          <button onClick={() => handleSavePlan(true)} style={{ background: '#10b981', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
            + Save As New
          </button>
        </div>
      </div>

      {/* Saved plans selector + layout config */}
      <div className="ind-grid-kpi" style={{ marginBottom: 16, background: '#f7f8fc', padding: 12, borderRadius: 10, border: '1px solid #eef0f6' }}>
        <div>
          <label style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', display: 'block', marginBottom: 3 }}>Saved Arrangements ({plans.length})</label>
          <select value={activePlanId || ''} onChange={e => { const p = plans.find(x => String(x.id) === e.target.value); if (p) selectPlan(p); }} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12.5 }}>
            <option value="">New Unsaved Plan</option>
            {plans.map(p => <option key={p.id} value={p.id}>{p.name}{p.lesson_topic ? ` (${p.lesson_topic})` : ''}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', display: 'block', marginBottom: 3 }}>Arrangement Name</label>
          <input type="text" value={planName} onChange={e => setPlanName(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12.5 }} />
        </div>
        <div>
          <label style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', display: 'block', marginBottom: 3 }}>Lesson / Context</label>
          <input type="text" value={lessonTopic} onChange={e => setLessonTopic(e.target.value)} placeholder="e.g. Lab Group Work" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12.5 }} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', display: 'block', marginBottom: 3 }}>Rows</label>
            <input type="number" min="1" max="10" value={rows} onChange={e => setRows(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12.5 }} />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', display: 'block', marginBottom: 3 }}>Cols</label>
            <input type="number" min="1" max="10" value={cols} onChange={e => setCols(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12.5 }} />
          </div>
        </div>
      </div>

      {/* Unseated Student Chips */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4b5563', marginBottom: 6 }}>
          Unseated Students ({unseatedStudents.length}) — drag onto any desk below:
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {unseatedStudents.length === 0 ? (
            <span style={{ fontSize: 12, color: '#10b981', fontWeight: 700 }}>All enrolled students are seated.</span>
          ) : unseatedStudents.map(s => (
            <div
              key={s.student_user_id}
              draggable
              onDragStart={() => setDragPayload({ student_user_id: s.student_user_id, student_name: s.name })}
              style={{ background: 'var(--brand-primary-light, #eef2ff)', color: 'var(--brand-primary, #4f46e5)', border: '1px solid var(--brand-primary-border, #c7d2fe)', borderRadius: 8, padding: '5px 11px', fontSize: 12, fontWeight: 700, cursor: 'grab' }}
            >
              {s.name}
            </div>
          ))}
        </div>
      </div>

      {/* Classroom Front / Whiteboard Indicator */}
      <div style={{ textAlign: 'center', background: '#1e293b', color: '#ffffff', fontSize: 11, fontWeight: 800, letterSpacing: 1, padding: '6px 12px', borderRadius: 8, marginBottom: 12 }}>
        FRONT OF CLASSROOM / WHITEBOARD
      </div>

      {/* Seating Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(105px, 1fr))`, gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => {
            const seat = seats.find(s => s.row === r && s.col === c);
            return (
              <div
                key={`${r}-${c}`}
                draggable={Boolean(seat)}
                onDragStart={() => seat && setDragPayload({ student_user_id: seat.student_user_id, student_name: seat.student_name, fromRow: r, fromCol: c })}
                onDragOver={e => e.preventDefault()}
                onDrop={() => handleDropOnSeat(r, c)}
                style={{
                  minHeight: 68,
                  borderRadius: 10,
                  border: seat ? '1.5px solid var(--brand-primary, #4f46e5)' : '1.5px dashed #cbd5e1',
                  background: seat ? 'var(--brand-primary-light, #eef2ff)' : '#f8fafc',
                  padding: '8px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  cursor: seat ? 'grab' : 'default',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8' }}>R{r + 1}-C{c + 1}</span>
                  {seat && (
                    <button
                      onClick={() => setSeats(prev => prev.filter(s => !(s.row === r && s.col === c)))}
                      style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
                      title="Unseat student"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: seat ? 'var(--portal-text-color, #0f172a)' : '#cbd5e1', textAlign: 'center' }}>
                  {seat ? seat.student_name : 'Empty Desk'}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 3. CLASSROOM GROUP & PROJECT MANAGER
// ============================================================================
export const GroupProjectManagerTab: React.FC<{
  classroom: any;
  students: any[];
  notify: (msg: string) => void;
}> = ({ classroom, students, notify }) => {
  const [groups, setGroups] = useState<any[]>([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);

  // Group Form
  const [groupName, setGroupName] = useState('');
  const [leaderId, setLeaderId] = useState('');
  const [memberIds, setMemberIds] = useState<number[]>([]);

  // Project Form
  const [projGroupId, setProjGroupId] = useState('');
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDueDate, setProjDueDate] = useState('');

  // Edit contribution / project state
  const [editingContribGroup, setEditingContribGroup] = useState<any>(null);
  const [editingProj, setEditingProj] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const res: any = await request(`independent/classrooms/${classroom.id}/groups/`);
      setGroups(res || []);
    } catch (err: any) {
      notify(err?.message || 'Failed to load groups.');
    }
  }, [classroom.id, notify]);

  useEffect(() => { load(); }, [load]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    await request(`independent/classrooms/${classroom.id}/groups/`, {
      method: 'POST',
      body: JSON.stringify({ name: groupName, leader_user_id: leaderId || null, member_ids: memberIds }),
    });
    notify('Student group created!');
    setShowGroupModal(false);
    setGroupName(''); setLeaderId(''); setMemberIds([]);
    load();
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projGroupId || !projTitle.trim()) return;
    await request(`independent/classrooms/${classroom.id}/projects/`, {
      method: 'POST',
      body: JSON.stringify({ group_id: projGroupId, title: projTitle, description: projDesc, due_date: projDueDate || null }),
    });
    notify('Project assigned to group!');
    setShowProjectModal(false);
    setProjTitle(''); setProjDesc(''); setProjDueDate('');
    load();
  };

  const handleSaveProjectProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProj) return;
    await request(`independent/projects/${editingProj.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({
        progress_percent: Number(editingProj.progress_percent),
        status: editingProj.status,
        teacher_feedback: editingProj.teacher_feedback,
      }),
    });
    notify('Project progress & feedback saved!');
    setEditingProj(null);
    load();
  };

  const handleSaveContributions = async () => {
    if (!editingContribGroup) return;
    await request(`independent/groups/${editingContribGroup.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ contributions_json: editingContribGroup.contributions_json }),
    });
    notify('Individual contributions updated!');
    setEditingContribGroup(null);
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
            Classroom Group &amp; Project Manager
          </h3>
          <div style={{ fontSize: 12, color: '#7b8794' }}>
            Organize student groups, assign group leaders, track projects &amp; deadlines, and record individual contributions.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setShowGroupModal(true)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Plus size={14} /> New Group
          </button>
          <button
            disabled={groups.length === 0}
            onClick={() => { setProjGroupId(String(groups[0]?.id || '')); setShowProjectModal(true); }}
            style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <FolderKanban size={14} /> Assign Project
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div style={{ background: '#fff', border: '1.5px dashed #cbd5e1', borderRadius: 14, padding: 36, textAlign: 'center', color: '#7b8794' }}>
          No student groups created yet. Click <b>New Group</b> to get started.
        </div>
      ) : (
        <div className="ind-grid-cards">
          {groups.map(g => (
            <div key={g.id} style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{g.name}</h4>
                <button
                  onClick={async () => {
                    await request(`independent/groups/${g.id}/`, { method: 'DELETE' });
                    notify('Group removed.');
                    load();
                  }}
                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {g.leader_name && (
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)' }}>
                  Group Leader: {g.leader_name}
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {g.members?.map((m: any) => (
                  <span key={m.student_user_id} style={{ fontSize: 11.5, fontWeight: 600, background: '#f1f5f9', color: '#334155', padding: '3px 8px', borderRadius: 6 }}>
                    {m.student_name}
                  </span>
                ))}
              </div>
              <button
                onClick={() => setEditingContribGroup(JSON.parse(JSON.stringify(g)))}
                style={{ alignSelf: 'flex-start', background: '#f7f8fc', border: '1px solid #cbd5e1', borderRadius: 7, padding: '4px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
              >
                Individual Contributions
              </button>

              {/* Group Projects */}
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase' }}>
                  Projects ({g.projects?.length || 0})
                </div>
                {g.projects?.map((p: any) => (
                  <div key={p.id} style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 8, padding: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 13, color: '#0f172a' }}>{p.title}</strong>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand-primary, #4f46e5)' }}>{p.progress_percent}%</span>
                    </div>
                    <div style={{ height: 6, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden', margin: '6px 0' }}>
                      <div style={{ width: `${p.progress_percent}%`, height: '100%', background: 'var(--brand-primary, #4f46e5)' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#7b8794' }}>
                      <span>{p.status.replace('_', ' ')} {p.due_date ? `· Due ${p.due_date}` : ''}</span>
                      <button onClick={() => setEditingProj({ ...p })} style={{ background: 'none', border: 'none', color: 'var(--brand-primary, #4f46e5)', fontWeight: 700, cursor: 'pointer', fontSize: 11 }}>Update &amp; Feedback</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showGroupModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 460 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Create Student Group</h3>
            <form onSubmit={handleCreateGroup} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input required type="text" value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Group Name (e.g. Alpha Robotics)" style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Group Leader (Optional)</label>
                <select value={leaderId} onChange={e => setLeaderId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                  <option value="">Select Leader</option>
                  {students.map(s => <option key={s.student_user_id} value={s.student_user_id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>Select Members</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 170, overflowY: 'auto', border: '1px solid #eef0f6', borderRadius: 8, padding: 8 }}>
                  {students.map(s => (
                    <label key={s.student_user_id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                      <input
                        type="checkbox"
                        checked={memberIds.includes(s.student_user_id)}
                        onChange={e => {
                          if (e.target.checked) setMemberIds(prev => [...prev, s.student_user_id]);
                          else setMemberIds(prev => prev.filter(x => x !== s.student_user_id));
                        }}
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setShowGroupModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 800 }}>Create Group</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showProjectModal && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 460 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Assign Group Project</h3>
            <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <select required value={projGroupId} onChange={e => setProjGroupId(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <input required type="text" value={projTitle} onChange={e => setProjTitle(e.target.value)} placeholder="Project Title *" style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
              <textarea rows={3} value={projDesc} onChange={e => setProjDesc(e.target.value)} placeholder="Project deliverables & rubric…" style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
              <input type="date" value={projDueDate} onChange={e => setProjDueDate(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setShowProjectModal(false)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 800 }}>Assign Project</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingProj && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 440 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Project Progress: {editingProj.title}</h3>
            <form onSubmit={handleSaveProjectProgress} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Progress ({editingProj.progress_percent}%)</label>
                <input type="range" min="0" max="100" step="5" value={editingProj.progress_percent} onChange={e => setEditingProj({ ...editingProj, progress_percent: Number(e.target.value) })} style={{ width: '100%' }} />
              </div>
              <select value={editingProj.status} onChange={e => setEditingProj({ ...editingProj, status: e.target.value })} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="review">Under Review</option>
                <option value="completed">Completed</option>
              </select>
              <textarea rows={3} value={editingProj.teacher_feedback || ''} onChange={e => setEditingProj({ ...editingProj, teacher_feedback: e.target.value })} placeholder="Teacher feedback for group…" style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13 }} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setEditingProj(null)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 800 }}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingContribGroup && (
        <div className="ind-modal-overlay">
          <div className="ind-modal-card" style={{ maxWidth: 520 }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800 }}>Individual Contributions: {editingContribGroup.name}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 320, overflowY: 'auto' }}>
              {editingContribGroup.members?.map((m: any) => {
                const key = String(m.student_user_id);
                const cur = editingContribGroup.contributions_json?.[key] || { role: '', note: '' };
                return (
                  <div key={key} style={{ border: '1px solid #eef0f6', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <strong style={{ fontSize: 13 }}>{m.student_name}</strong>
                    <input
                      type="text"
                      placeholder="Member role (e.g. Research / Slides)"
                      value={cur.role || ''}
                      onChange={e => {
                        const next = { ...(editingContribGroup.contributions_json || {}) };
                        next[key] = { ...cur, role: e.target.value };
                        setEditingContribGroup({ ...editingContribGroup, contributions_json: next });
                      }}
                      style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}
                    />
                    <input
                      type="text"
                      placeholder="Contribution summary…"
                      value={cur.note || ''}
                      onChange={e => {
                        const next = { ...(editingContribGroup.contributions_json || {}) };
                        next[key] = { ...cur, note: e.target.value };
                        setEditingContribGroup({ ...editingContribGroup, contributions_json: next });
                      }}
                      style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}
                    />
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <button onClick={() => setEditingContribGroup(null)} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px' }}>Cancel</button>
              <button onClick={handleSaveContributions} style={{ background: 'var(--brand-primary, #4f46e5)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontWeight: 800 }}>Save Contributions</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

