import React, { useMemo, useState } from 'react';
import {
  AlertCircle, AlertTriangle, Award, BookOpen, Calendar, Check, CheckCircle2,
  Clock, Copy, Crown, DollarSign, Eye, GraduationCap, Key, Mail, Pencil,
  Phone, RefreshCw, Search, ShieldCheck, Trash2, UserCheck, Users, X
} from 'lucide-react';
import { request, getPortalLoginUrl } from './api';

export interface IndependentTeachersAdminTabProps {
  teachers: any[];
  kpis: any | null;
  loading: boolean;
  onRefresh: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PLAN_LABELS: Record<string, string> = {
  free: '30-Day Free Trial',
  standard: 'Standard Tutor',
  premium: 'Premium Academy',
  custom: 'Custom Plan',
};

const STATUS_STYLE_MAP: Record<string, { bg: string; color: string; border: string }> = {
  active: { bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' },
  trial: { bg: '#fffbeb', color: '#d97706', border: '#fde68a' },
  past_due: { bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
  limited: { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
  suspended: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
};

export const IndependentTeachersAdminTab: React.FC<IndependentTeachersAdminTabProps> = ({
  teachers,
  kpis,
  loading,
  onRefresh,
  notify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [verifyFilter, setVerifyFilter] = useState('all');

  // Detail modal state
  const [selectedTeacher, setSelectedTeacher] = useState<any | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'classrooms' | 'students' | 'academics' | 'billing'>('overview');
  const [studentSearch, setStudentSearch] = useState('');

  // Inline plan control state inside detail modal
  const [planCode, setPlanCode] = useState('free');
  const [subStatus, setSubStatus] = useState('active');
  const [paidUntilInput, setPaidUntilInput] = useState('');
  const [maxStudentsInput, setMaxStudentsInput] = useState('');
  const [adminNotesInput, setAdminNotesInput] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  // Edit teacher modal state
  const [editTeacher, setEditTeacher] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete teacher modal state
  const [deleteTeacher, setDeleteTeacher] = useState<any | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Student action state
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [studentEditForm, setStudentEditForm] = useState<Record<string, any>>({});
  const [savingStudent, setSavingStudent] = useState(false);
  const [resetReceipt, setResetReceipt] = useState<any | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const syncPlanForm = (sub: any) => {
    setPlanCode(sub?.plan_code || 'free');
    setSubStatus(sub?.status || 'active');
    setPaidUntilInput(sub?.paid_until ? String(sub.paid_until).substring(0, 10) : '');
    setMaxStudentsInput(sub?.max_students ? String(sub.max_students) : '');
    setAdminNotesInput(sub?.admin_notes || '');
  };

  const openTeacherDetails = async (t: any, keepTab = false) => {
    setSelectedTeacher(t);
    if (!keepTab) {
      setDetailTab('overview');
      setStudentSearch('');
    }
    syncPlanForm(t);
    setLoadingDetail(true);
    try {
      const res = await request<any>(`platform-admin/independent-teachers/${t.teacher_id}/`);
      setDetailData(res);
      syncPlanForm(res?.subscription || t);
    } catch (err: any) {
      notify(err?.message || 'Could not load teacher full details', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSavePlanControl = async (extendDays?: number) => {
    if (!selectedTeacher) return;
    setSavingPlan(true);
    try {
      const payload: Record<string, any> = {
        plan_code: planCode,
        status: subStatus,
        paid_until: paidUntilInput.trim() || null,
        max_students: maxStudentsInput.trim() ? Number(maxStudentsInput.trim()) : null,
        admin_notes: adminNotesInput,
      };
      if (extendDays) {
        payload.extend_days = extendDays;
      }
      await request(`platform-admin/independent-teachers/${selectedTeacher.teacher_id}/update/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      notify('Teacher plan & subscription updated.', 'success');
      await openTeacherDetails(selectedTeacher, true);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to update teacher plan', 'error');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleQuickToggleFlag = async (field: 'is_verified' | 'is_publicly_discoverable' | 'is_active', nextVal: boolean) => {
    if (!selectedTeacher) return;
    try {
      await request(`platform-admin/independent-teachers/${selectedTeacher.teacher_id}/update/`, {
        method: 'POST',
        body: JSON.stringify({ [field]: nextVal }),
      });
      notify('Teacher status updated.', 'success');
      await openTeacherDetails(selectedTeacher, true);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to update teacher flag', 'error');
    }
  };

  const openEditModal = (t: any) => {
    setEditTeacher(t);
    setEditForm({
      first_name: t.first_name || '',
      last_name: t.last_name || '',
      username: t.username || '',
      email: t.email || '',
      new_password: '',
      is_active: t.is_active !== false,
      headline: t.headline || '',
      qualification: t.qualification || '',
      phone_number: t.phone_number || '',
      whatsapp_number: t.whatsapp_number || '',
      mode: t.mode || 'both',
      currency: t.currency || 'USD',
      hourly_rate: t.hourly_rate || '',
      monthly_rate: t.monthly_rate || '',
      is_verified: Boolean(t.is_verified),
      is_publicly_discoverable: Boolean(t.is_publicly_discoverable),
      plan_code: t.plan_code || 'free',
      status: t.status || 'active',
      paid_until: t.paid_until ? String(t.paid_until).substring(0, 10) : '',
      max_students: t.max_students ? String(t.max_students) : '',
      admin_notes: t.admin_notes || '',
    });
  };

  const handleSaveEditTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTeacher) return;
    setSavingEdit(true);
    try {
      const payload: Record<string, any> = {
        ...editForm,
        paid_until: editForm.paid_until?.trim() || null,
        max_students: editForm.max_students?.trim() ? Number(editForm.max_students) : null,
      };
      if (!payload.new_password) delete payload.new_password;
      await request(`platform-admin/independent-teachers/${editTeacher.teacher_id}/update/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      notify(`Updated teacher '${editForm.first_name} ${editForm.last_name}'.`, 'success');
      setEditTeacher(null);
      if (selectedTeacher?.teacher_id === editTeacher.teacher_id) {
        await openTeacherDetails(selectedTeacher, true);
      }
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to update teacher', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDeleteTeacher = async () => {
    if (!deleteTeacher) return;
    setDeleteError('');
    setDeletingTeacher(true);
    try {
      const result = await request<{ warnings?: string[] }>(`platform-admin/independent-teachers/${deleteTeacher.teacher_id}/delete/`, {
        method: 'DELETE',
      });
      notify(`Deleted independent teacher '${deleteTeacher.name}'.`, 'success');
      result.warnings?.forEach((warning) => notify(warning, 'info'));
      if (selectedTeacher?.teacher_id === deleteTeacher.teacher_id) {
        setSelectedTeacher(null);
        setDetailData(null);
      }
      setDeleteTeacher(null);
      onRefresh();
    } catch (err: any) {
      const message = err?.message || 'Failed to delete teacher';
      setDeleteError(message);
      notify(message, 'error');
    } finally {
      setDeletingTeacher(false);
    }
  };

  const handleClassroomAction = async (cls: any, action: 'archive' | 'unarchive' | 'delete') => {
    if (!selectedTeacher) return;
    if (action === 'delete' && !window.confirm(`Permanently delete classroom "${cls.name}" (${cls.code}) and all its records?`)) {
      return;
    }
    try {
      const res = await request<any>(
        `platform-admin/independent-teachers/${selectedTeacher.teacher_id}/classrooms/${cls.id}/action/`,
        { method: 'POST', body: JSON.stringify({ action }) }
      );
      notify(res?.message || 'Classroom updated.', 'success');
      await openTeacherDetails(selectedTeacher, true);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to update classroom', 'error');
    }
  };

  const handleStudentAction = async (st: any, action: string, extraBody: Record<string, any> = {}) => {
    if (!selectedTeacher) return;
    if (action === 'remove' && !window.confirm(`Remove student "${st.student_name}" from "${st.classroom_name}"?`)) {
      return;
    }
    try {
      const res = await request<any>(
        `platform-admin/independent-teachers/${selectedTeacher.teacher_id}/students/${st.enrollment_id}/action/`,
        { method: 'POST', body: JSON.stringify({ action, ...extraBody }) }
      );
      if (action === 'reset_password' && res?.receipt) {
        setResetReceipt(res.receipt);
      }
      notify(res?.message || 'Student updated.', 'success');
      await openTeacherDetails(selectedTeacher, true);
      onRefresh();
    } catch (err: any) {
      notify(err?.message || 'Failed to update student', 'error');
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingStudent(true);
    try {
      await handleStudentAction(editingStudent, 'update', studentEditForm);
      setEditingStudent(null);
    } finally {
      setSavingStudent(false);
    }
  };

  const filteredTeachers = useMemo(() => {
    return teachers.filter(t => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          t.name, t.username, t.email, t.phone_number, t.headline,
          t.qualification, ...(Array.isArray(t.subjects_offered) ? t.subjects_offered : []),
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (planFilter !== 'all' && t.plan_code !== planFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (verifyFilter === 'verified' && !t.is_verified) return false;
      if (verifyFilter === 'unverified' && t.is_verified) return false;
      if (verifyFilter === 'public' && !t.is_publicly_discoverable) return false;
      return true;
    });
  }, [teachers, searchQuery, planFilter, statusFilter, verifyFilter]);

  const filteredModalStudents = useMemo(() => {
    const list = detailData?.students || [];
    if (!studentSearch.trim()) return list;
    const q = studentSearch.toLowerCase();
    return list.filter((s: any) =>
      [s.student_name, s.username, s.admission_number, s.classroom_name, s.classroom_code, s.guardian_name, s.guardian_phone]
        .filter(Boolean).join(' ').toLowerCase().includes(q)
    );
  }, [detailData, studentSearch]);

  return (
    <div>
      {/* KPI Summary Strip for Independent Teacher System */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
        gap: 12,
        marginBottom: 18,
      }}>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Independent Teachers</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#312e81', marginTop: 4 }}>
            {kpis?.total_teachers ?? teachers.length}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            {kpis?.verified_teachers ?? 0} verified • {kpis?.public_teachers ?? 0} public
          </div>
        </div>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Teacher Classrooms</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0284c7', marginTop: 4 }}>
            {kpis?.total_classrooms ?? 0}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            {kpis?.total_assessments ?? 0} assessments • {kpis?.total_homeworks ?? 0} homeworks
          </div>
        </div>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Enrolled Students</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#059669', marginTop: 4 }}>
            {kpis?.total_unique_students ?? 0}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            {kpis?.total_enrollments ?? 0} active class enrollments
          </div>
        </div>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Account States</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginTop: 6, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ color: '#059669' }}>{kpis?.active_teachers ?? 0} Active</span>
            <span style={{ color: '#d97706' }}>{kpis?.trial_teachers ?? 0} Trial</span>
            <span style={{ color: '#dc2626' }}>{kpis?.suspended_teachers ?? 0} Suspended</span>
          </div>
        </div>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Verified Teacher Plan Revenue</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
            ${Number(kpis?.total_teacher_plan_revenue_usd || 0).toLocaleString()} USD
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Confirmed Paddle teacher-plan transactions only
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div style={{
        background: '#ffffff',
        borderRadius: 12,
        padding: '16px 20px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
      }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search teacher name, @username, email, phone, qualification, or subject..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              fontSize: 13,
              outline: 'none',
              background: '#f8fafc',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select
            value={planFilter}
            onChange={e => setPlanFilter(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#ffffff' }}
          >
            <option value="all">All Plans ({teachers.length})</option>
            <option value="free">30-Day Free Trial</option>
            <option value="standard">Standard Tutor</option>
            <option value="premium">Premium Academy</option>
            <option value="custom">Custom Plan</option>
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#ffffff' }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="trial">Trial</option>
            <option value="past_due">Past Due</option>
            <option value="limited">Limited (Read-Only)</option>
            <option value="suspended">Suspended</option>
          </select>

          <select
            value={verifyFilter}
            onChange={e => setVerifyFilter(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#ffffff' }}
          >
            <option value="all">All Verification</option>
            <option value="verified">Verified Only</option>
            <option value="unverified">Unverified</option>
            <option value="public">Publicly Listed</option>
          </select>
        </div>
      </div>

      {/* Teachers Table */}
      <div style={{
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Independent Teacher</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Contact &amp; Profile</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Classes &amp; Students</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Plan</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Status</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Days / Expiry</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Teacher Plan Revenue (USD)</th>
                <th style={{ padding: '14px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && teachers.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                    <RefreshCw size={22} className="spin" style={{ margin: '0 auto 8px', display: 'block' }} />
                    Loading independent teachers...
                  </td>
                </tr>
              ) : filteredTeachers.map((t) => {
                const stStyle = STATUS_STYLE_MAP[t.status] || STATUS_STYLE_MAP.active;
                return (
                  <tr
                    key={t.teacher_id}
                    style={{ borderBottom: '1px solid #f1f5f9' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: t.is_verified ? '#e0e7ff' : '#f1f5f9',
                          color: t.is_verified ? '#4338ca' : '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: 14,
                          flexShrink: 0,
                        }}>
                          {(t.name || t.username || 'T').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{t.name}</span>
                            {t.is_verified && (
                              <span style={{ fontSize: 10, fontWeight: 700, background: '#dcfce7', color: '#15803d', padding: '1px 6px', borderRadius: 8 }}>
                                VERIFIED
                              </span>
                            )}
                            {t.is_publicly_discoverable && (
                              <span style={{ fontSize: 10, fontWeight: 700, background: '#e0f2fe', color: '#0369a1', padding: '1px 6px', borderRadius: 8 }}>
                                PUBLIC
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                            <span style={{ fontFamily: 'monospace' }}>@{t.username}</span>
                            {t.headline ? ` • ${t.headline.slice(0, 42)}${t.headline.length > 42 ? '…' : ''}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: 12, color: '#1e293b', fontWeight: 500 }}>{t.email || 'No email'}</div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {t.phone_number || 'No phone'}{t.qualification ? ` • ${t.qualification}` : ''}
                      </div>
                      {t.date_joined && (
                        <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                          Reg: {t.date_joined.substring(0, 10)}
                          {t.last_login ? ` • Last login: ${t.last_login.substring(0, 10)}` : ''}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {t.active_students} <span style={{ fontWeight: 400, fontSize: 11, color: '#64748b' }}>
                          {t.max_students ? `/ ${t.max_students} max` : 'students'}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {t.classrooms_count} classes • {t.assessments_count} exams
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '4px 10px',
                        borderRadius: 12,
                        fontSize: 12,
                        fontWeight: 600,
                        background: t.plan_code === 'premium' ? '#ede9fe' : t.plan_code === 'standard' ? '#e0f2fe' : '#fffbeb',
                        color: t.plan_code === 'premium' ? '#6d28d9' : t.plan_code === 'standard' ? '#0284c7' : '#b45309',
                        border: `1px solid ${t.plan_code === 'premium' ? '#ddd6fe' : t.plan_code === 'standard' ? '#bae6fd' : '#fde68a'}`,
                      }}>
                        {t.plan_code === 'premium' ? <Crown size={12} /> : t.plan_code === 'standard' ? <BookOpen size={12} /> : <Calendar size={12} />}
                        {t.plan_name || PLAN_LABELS[t.plan_code] || 'Free Trial'}
                      </span>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 9px',
                        borderRadius: 10,
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        background: stStyle.bg,
                        color: stStyle.color,
                        border: `1px solid ${stStyle.border}`,
                      }}>
                        {t.status_display || t.status}
                      </span>
                      {!t.is_active && (
                        <div style={{ fontSize: 10, color: '#dc2626', fontWeight: 700, marginTop: 3 }}>LOGIN DISABLED</div>
                      )}
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: 12, color: '#334155', fontWeight: 500 }}>
                        <Clock size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
                        {t.days_passed}d active
                      </div>
                      {t.paid_until ? (
                        <div style={{ fontSize: 11, fontWeight: 600, color: t.is_expired ? '#dc2626' : '#059669' }}>
                          {t.is_expired ? 'Expired' : `${t.days_remaining}d left`} ({t.paid_until.substring(0, 10)})
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>No expiry set</div>
                      )}
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 700, color: '#059669' }}>
                        ${Number(t.teacher_plan_revenue_usd || 0).toLocaleString()} USD
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>
                        Paddle plan payments
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => openTeacherDetails(t)}
                          style={{
                            background: '#f8fafc', color: '#334155', border: '1px solid #cbd5e1',
                            padding: '6px 10px', borderRadius: 6, fontSize: 12, fontWeight: 500,
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
                          }}
                        >
                          <Eye size={13} /> Manage
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          style={{
                            background: '#f0f9ff', color: '#0284c7', border: '1px solid #bae6fd',
                            padding: '6px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
                          }}
                        >
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTeacher(t);
                          }}
                          style={{
                            background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca',
                            padding: '6px 9px', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredTeachers.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '42px 20px', color: '#64748b' }}>
                    <GraduationCap size={28} color="#94a3b8" style={{ margin: '0 auto 8px', display: 'block' }} />
                    No independent teachers match your current search or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============================================================== */}
      {/* TEACHER FULL INSPECTION & MANAGEMENT MODAL */}
      {/* ============================================================== */}
      {selectedTeacher && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
        }}>
          <div style={{
            background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 980, maxHeight: '92vh',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #e2e8f0',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '18px 24px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                    {detailData?.teacher?.name || selectedTeacher.name}
                  </h3>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: '#e0e7ff', color: '#4338ca', fontFamily: 'monospace' }}>
                    @{detailData?.teacher?.username || selectedTeacher.username}
                  </span>
                  {(detailData?.profile?.is_verified ?? selectedTeacher.is_verified) && (
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: '#dcfce7', color: '#15803d' }}>
                      Verified Tutor
                    </span>
                  )}
                </div>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
                  {detailData?.profile?.headline || selectedTeacher.headline || 'Independent Educator'} • {detailData?.teacher?.email || selectedTeacher.email || 'No email'}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTeacher(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            {/* Sub-tabs */}
            <div style={{ display: 'flex', gap: 6, padding: '10px 24px 0', borderBottom: '1px solid #e2e8f0', background: '#ffffff', flexWrap: 'wrap' }}>
              {[
                { id: 'overview', label: 'Overview & Plan Control' },
                { id: 'classrooms', label: `Classrooms (${detailData?.classrooms?.length ?? selectedTeacher.classrooms_count ?? 0})` },
                { id: 'students', label: `Students (${detailData?.students?.length ?? selectedTeacher.active_students ?? 0})` },
                { id: 'academics', label: `Exams & Homework (${(detailData?.assessments?.length || 0) + (detailData?.homeworks?.length || 0)})` },
                { id: 'billing', label: `Tuition Invoices & Bookings (${(detailData?.invoices?.length || 0) + (detailData?.bookings?.length || 0)})` },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id as any)}
                  style={{
                    padding: '8px 14px',
                    fontSize: 13,
                    fontWeight: 600,
                    border: 'none',
                    borderBottom: detailTab === tab.id ? '2px solid #4338ca' : '2px solid transparent',
                    background: 'transparent',
                    color: detailTab === tab.id ? '#4338ca' : '#64748b',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {loadingDetail && !detailData ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
                  <RefreshCw size={24} className="spin" style={{ margin: '0 auto 10px' }} />
                  Loading teacher record, classrooms, students, and plan...
                </div>
              ) : (
                <>
                  {detailTab === 'overview' && (
                    <>
                      {/* Quick Toggles Row */}
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', background: '#f8fafc', padding: '12px 16px', borderRadius: 10, border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginRight: 6 }}>Quick Controls:</span>
                        <button
                          type="button"
                          onClick={() => handleQuickToggleFlag('is_verified', !(detailData?.profile?.is_verified ?? selectedTeacher.is_verified))}
                          style={{
                            padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                            border: '1px solid #cbd5e1',
                            background: (detailData?.profile?.is_verified ?? selectedTeacher.is_verified) ? '#dcfce7' : '#ffffff',
                            color: (detailData?.profile?.is_verified ?? selectedTeacher.is_verified) ? '#15803d' : '#334155',
                          }}
                        >
                          {(detailData?.profile?.is_verified ?? selectedTeacher.is_verified) ? '✓ Verified Tutor' : 'Mark as Verified'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickToggleFlag('is_publicly_discoverable', !(detailData?.profile?.is_publicly_discoverable ?? selectedTeacher.is_publicly_discoverable))}
                          style={{
                            padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                            border: '1px solid #cbd5e1',
                            background: (detailData?.profile?.is_publicly_discoverable ?? selectedTeacher.is_publicly_discoverable) ? '#e0f2fe' : '#ffffff',
                            color: (detailData?.profile?.is_publicly_discoverable ?? selectedTeacher.is_publicly_discoverable) ? '#0369a1' : '#334155',
                          }}
                        >
                          {(detailData?.profile?.is_publicly_discoverable ?? selectedTeacher.is_publicly_discoverable) ? '✓ Listed in Public Directory' : 'Publish to Tutor Directory'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickToggleFlag('is_active', !(detailData?.teacher?.is_active ?? selectedTeacher.is_active))}
                          style={{
                            padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                            border: '1px solid #fecaca',
                            background: (detailData?.teacher?.is_active ?? selectedTeacher.is_active) ? '#ffffff' : '#fef2f2',
                            color: (detailData?.teacher?.is_active ?? selectedTeacher.is_active) ? '#dc2626' : '#991b1b',
                          }}
                        >
                          {(detailData?.teacher?.is_active ?? selectedTeacher.is_active) ? 'Disable Teacher Login' : 'Enable Teacher Login'}
                        </button>
                      </div>

                      {/* Plan & Subscription Control Card */}
                      <div style={{ background: '#ffffff', border: '1px solid #c7d2fe', borderRadius: 12, padding: '16px 18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Crown size={16} color="#4338ca" />
                            <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a', textTransform: 'uppercase' }}>
                              Teacher Plan, Access Status &amp; Capacity Control
                            </h4>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {[7, 30, 90, 365].map(d => (
                              <button
                                key={d}
                                type="button"
                                disabled={savingPlan}
                                onClick={() => handleSavePlanControl(d)}
                                style={{
                                  padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                                  background: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe', cursor: 'pointer',
                                }}
                              >
                                +{d}d
                              </button>
                            ))}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                          <div>
                            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Plan Tier</label>
                            <select
                              value={planCode}
                              onChange={e => setPlanCode(e.target.value)}
                              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                            >
                              <option value="free">30-Day Free Trial</option>
                              <option value="standard">Standard Tutor</option>
                              <option value="premium">Premium Academy</option>
                              <option value="custom">Custom Plan</option>
                            </select>
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Access Status</label>
                            <select
                              value={subStatus}
                              onChange={e => setSubStatus(e.target.value)}
                              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                            >
                              <option value="active">Active (Full Access)</option>
                              <option value="trial">Trial (Full Access)</option>
                              <option value="past_due">Past Due (Read-Only)</option>
                              <option value="limited">Limited (Read-Only)</option>
                              <option value="suspended">Suspended (Blocked)</option>
                            </select>
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Paid Until / Expiry</label>
                            <input
                              type="date"
                              value={paidUntilInput}
                              onChange={e => setPaidUntilInput(e.target.value)}
                              style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Max Students Cap</label>
                            <input
                              type="number"
                              min={1}
                              placeholder="Unlimited"
                              value={maxStudentsInput}
                              onChange={e => setMaxStudentsInput(e.target.value)}
                              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                            />
                          </div>
                        </div>

                        <div style={{ marginTop: 12 }}>
                          <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Platform Owner Notes</label>
                          <textarea
                            rows={2}
                            value={adminNotesInput}
                            onChange={e => setAdminNotesInput(e.target.value)}
                            placeholder="Internal notes about teacher's plan, payments, or verification..."
                            style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, resize: 'vertical' }}
                          />
                        </div>

                        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            disabled={savingPlan}
                            onClick={() => handleSavePlanControl()}
                            style={{
                              padding: '8px 18px', borderRadius: 8, border: 'none', background: '#4338ca',
                              color: '#ffffff', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                              display: 'flex', alignItems: 'center', gap: 6,
                            }}
                          >
                            {savingPlan ? <RefreshCw size={14} className="spin" /> : <Check size={14} />} Save Plan &amp; Access Settings
                          </button>
                        </div>
                      </div>

                      {/* Profile & Registration Details */}
                      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '16px 18px' }}>
                        <h4 style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 700, color: '#0f172a', textTransform: 'uppercase' }}>
                          Teacher Account &amp; Profile Details
                        </h4>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, fontSize: 13 }}>
                          <div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Email</div>
                            <div style={{ fontWeight: 600 }}>{detailData?.teacher?.email || '—'}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Phone / WhatsApp</div>
                            <div style={{ fontWeight: 600 }}>{detailData?.profile?.phone_number || '—'} / {detailData?.profile?.whatsapp_number || '—'}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Qualification</div>
                            <div style={{ fontWeight: 600 }}>{detailData?.profile?.qualification || '—'}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Teaching Mode &amp; Rates</div>
                            <div style={{ fontWeight: 600 }}>
                              {detailData?.profile?.mode || 'both'} • {detailData?.profile?.currency || 'USD'} {detailData?.profile?.hourly_rate || '—'}/hr • {detailData?.profile?.monthly_rate || '—'}/mo
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Registered On</div>
                            <div style={{ fontWeight: 600 }}>{detailData?.teacher?.date_joined ? new Date(detailData.teacher.date_joined).toLocaleString() : '—'}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Last Login</div>
                            <div style={{ fontWeight: 600 }}>{detailData?.teacher?.last_login ? new Date(detailData.teacher.last_login).toLocaleString() : 'Never'}</div>
                          </div>
                        </div>
                        {detailData?.profile?.bio && (
                          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f1f5f9', fontSize: 13, color: '#334155' }}>
                            <strong>Bio:</strong> {detailData.profile.bio}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {detailTab === 'classrooms' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {(detailData?.classrooms || []).length === 0 ? (
                        <div style={{ textAlign: 'center', padding: 32, color: '#64748b', fontSize: 13 }}>
                          This teacher has not created any classrooms yet.
                        </div>
                      ) : detailData.classrooms.map((c: any) => (
                        <div key={c.id} style={{
                          border: '1px solid #e2e8f0', borderRadius: 10, padding: '14px 16px',
                          background: c.archived ? '#f8fafc' : '#ffffff',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap',
                        }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span>{c.name}</span>
                              <span style={{ fontFamily: 'monospace', fontSize: 11, background: '#f1f5f9', padding: '2px 6px', borderRadius: 6 }}>{c.code}</span>
                              {c.archived && <span style={{ fontSize: 10, background: '#fee2e2', color: '#dc2626', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>ARCHIVED</span>}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                              {c.subject} {c.grade ? `• ${c.grade}` : ''} {c.curriculum ? `• ${c.curriculum}` : ''} {c.schedule ? `• ${c.schedule}` : ''}
                            </div>
                            <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>
                              <strong>{c.active_students}</strong> / {c.capacity} active students • {c.assessments_count} assessments • {c.homeworks_count} homeworks • {c.attendance_count} attendance logs
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              onClick={() => handleClassroomAction(c, c.archived ? 'unarchive' : 'archive')}
                              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#ffffff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                            >
                              {c.archived ? 'Restore' : 'Archive'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleClassroomAction(c, 'delete')}
                              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {detailTab === 'students' && (
                    <div>
                      <div style={{ marginBottom: 12, position: 'relative' }}>
                        <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                        <input
                          type="text"
                          placeholder="Search enrolled student name, @username, classroom, or guardian..."
                          value={studentSearch}
                          onChange={e => setStudentSearch(e.target.value)}
                          style={{ width: '100%', padding: '8px 12px 8px 34px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                        />
                      </div>
                      {filteredModalStudents.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: 32, color: '#64748b', fontSize: 13 }}>
                          No enrolled students found for this teacher.
                        </div>
                      ) : (
                        <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
                            <thead>
                              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                                <th style={{ padding: '10px 12px' }}>Student</th>
                                <th style={{ padding: '10px 12px' }}>Classroom</th>
                                <th style={{ padding: '10px 12px' }}>Guardian</th>
                                <th style={{ padding: '10px 12px' }}>Perf. &amp; Fee</th>
                                <th style={{ padding: '10px 12px' }}>Status</th>
                                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredModalStudents.map((st: any) => (
                                <tr key={st.enrollment_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <td style={{ padding: '10px 12px' }}>
                                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{st.student_name}</div>
                                    <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                                      @{st.username} • {st.admission_number}
                                    </div>
                                  </td>
                                  <td style={{ padding: '10px 12px' }}>
                                    <div style={{ fontWeight: 600 }}>{st.classroom_name}</div>
                                    <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>{st.classroom_code}</div>
                                  </td>
                                  <td style={{ padding: '10px 12px' }}>
                                    <div>{st.guardian_name || '—'}</div>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>{st.guardian_phone || st.guardian_email || ''}</div>
                                  </td>
                                  <td style={{ padding: '10px 12px' }}>
                                    <div>Att: {st.attendance_rate !== null ? `${st.attendance_rate}%` : '—'} • Avg: {st.grade_average !== null ? `${st.grade_average}%` : '—'}</div>
                                    <div style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>Fee: {st.monthly_fee}/mo</div>
                                  </td>
                                  <td style={{ padding: '10px 12px' }}>
                                    <span style={{
                                      padding: '2px 8px', borderRadius: 8, fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                                      background: st.status === 'active' ? '#ecfdf5' : '#fef2f2',
                                      color: st.status === 'active' ? '#059669' : '#dc2626',
                                    }}>
                                      {st.status}
                                    </span>
                                  </td>
                                  <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                                    <div style={{ display: 'inline-flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingStudent(st);
                                          setStudentEditForm({
                                            student_name: st.student_name || '',
                                            guardian_name: st.guardian_name || '',
                                            guardian_phone: st.guardian_phone || '',
                                            guardian_email: st.guardian_email || '',
                                            monthly_fee: st.monthly_fee || '0.00',
                                            status: st.status || 'active',
                                            notes: st.notes || '',
                                          });
                                        }}
                                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #bae6fd', background: '#f0f9ff', color: '#0284c7', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleStudentAction(st, 'set_status', { status: st.status === 'active' ? 'suspended' : 'active' })}
                                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                      >
                                        {st.status === 'active' ? 'Suspend' : 'Activate'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleStudentAction(st, 'reset_password')}
                                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #ddd6fe', background: '#f5f3ff', color: '#6d28d9', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                      >
                                        Reset Pwd
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleStudentAction(st, 'remove')}
                                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {detailTab === 'academics' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
                      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                        <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700 }}>Recent Assessments ({detailData?.assessments?.length || 0})</h4>
                        {(detailData?.assessments || []).length === 0 ? (
                          <div style={{ fontSize: 12, color: '#64748b' }}>No assessments yet.</div>
                        ) : detailData.assessments.map((a: any) => (
                          <div key={a.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                            <div style={{ fontWeight: 600 }}>{a.title} ({a.assessment_type})</div>
                            <div style={{ color: '#64748b', fontSize: 11 }}>{a.classroom_name} • {a.date} • Max {a.max_marks} • {a.published ? 'Published' : 'Draft'}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                        <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700 }}>Recent Homework ({detailData?.homeworks?.length || 0})</h4>
                        {(detailData?.homeworks || []).length === 0 ? (
                          <div style={{ fontSize: 12, color: '#64748b' }}>No homework assigned yet.</div>
                        ) : detailData.homeworks.map((h: any) => (
                          <div key={h.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                            <div style={{ fontWeight: 600 }}>{h.title}</div>
                            <div style={{ color: '#64748b', fontSize: 11 }}>{h.classroom_name} • Due {h.due_date} • {h.submissions_count} submissions</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {detailTab === 'billing' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                        <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700 }}>Student Tuition Invoices ({detailData?.invoices?.length || 0})</h4>
                        {(detailData?.invoices || []).length === 0 ? (
                          <div style={{ fontSize: 12, color: '#64748b' }}>No tuition invoices issued yet.</div>
                        ) : (
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                            <thead>
                              <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                                <th style={{ padding: '6px 8px' }}>Invoice #</th>
                                <th style={{ padding: '6px 8px' }}>Student</th>
                                <th style={{ padding: '6px 8px' }}>Classroom</th>
                                <th style={{ padding: '6px 8px' }}>Amount</th>
                                <th style={{ padding: '6px 8px' }}>Status</th>
                                <th style={{ padding: '6px 8px' }}>Due</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detailData.invoices.map((inv: any) => (
                                <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <td style={{ padding: '6px 8px', fontWeight: 600 }}>{inv.invoice_number}</td>
                                  <td style={{ padding: '6px 8px' }}>{inv.student_name}</td>
                                  <td style={{ padding: '6px 8px' }}>{inv.classroom_name}</td>
                                  <td style={{ padding: '6px 8px', fontWeight: 600 }}>{inv.currency} {inv.amount}</td>
                                  <td style={{ padding: '6px 8px', textTransform: 'uppercase', fontWeight: 700, color: inv.status === 'paid' ? '#059669' : '#d97706' }}>{inv.status}</td>
                                  <td style={{ padding: '6px 8px' }}>{inv.due_date}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>

                      <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                        <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700 }}>Tutor Trial Bookings ({detailData?.bookings?.length || 0})</h4>
                        {(detailData?.bookings || []).length === 0 ? (
                          <div style={{ fontSize: 12, color: '#64748b' }}>No tutor booking inquiries yet.</div>
                        ) : detailData.bookings.map((b: any) => (
                          <div key={b.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                            <div style={{ fontWeight: 600 }}>{b.student_name} — {b.subject} ({b.status})</div>
                            <div style={{ color: '#64748b', fontSize: 11 }}>Preferred: {b.preferred_time} {b.message ? `• "${b.message}"` : ''}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div style={{
              padding: '14px 24px', borderTop: '1px solid #e2e8f0', background: '#f8fafc',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <button
                type="button"
                onClick={() => {
                  const t = selectedTeacher;
                  setSelectedTeacher(null);
                  setDeleteError('');
                  setDeleteTeacher(t);
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
                  border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                }}
              >
                <Trash2 size={13} /> Delete Teacher Account
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    const t = selectedTeacher;
                    setSelectedTeacher(null);
                    openEditModal(t);
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
                    border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  <Pencil size={13} /> Edit Full Profile
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTeacher(null)}
                  style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff', color: '#64748b', fontSize: 12, cursor: 'pointer' }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* EDIT TEACHER, CREDENTIALS & PLAN MODAL */}
      {/* ============================================================== */}
      {editTeacher && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1010, padding: 16,
        }}>
          <div style={{
            background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 680, maxHeight: '90vh',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #e2e8f0',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
          }}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Edit Independent Teacher &amp; Plan</h3>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>@{editTeacher.username}</p>
              </div>
              <button type="button" onClick={() => setEditTeacher(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEditTeacher} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>First Name *</label>
                    <input type="text" required value={editForm.first_name || ''} onChange={e => setEditForm({ ...editForm, first_name: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Last Name *</label>
                    <input type="text" required value={editForm.last_name || ''} onChange={e => setEditForm({ ...editForm, last_name: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Username *</label>
                    <input type="text" required value={editForm.username || ''} onChange={e => setEditForm({ ...editForm, username: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Email *</label>
                    <input type="email" required value={editForm.email || ''} onChange={e => setEditForm({ ...editForm, email: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Reset Password (optional)</label>
                    <input type="password" placeholder="Leave blank to keep existing" value={editForm.new_password || ''} onChange={e => setEditForm({ ...editForm, new_password: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Qualification</label>
                    <input type="text" value={editForm.qualification || ''} onChange={e => setEditForm({ ...editForm, qualification: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Headline</label>
                  <input type="text" value={editForm.headline || ''} onChange={e => setEditForm({ ...editForm, headline: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Phone</label>
                    <input type="text" value={editForm.phone_number || ''} onChange={e => setEditForm({ ...editForm, phone_number: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Hourly Rate ({editForm.currency || 'USD'})</label>
                    <input type="text" value={editForm.hourly_rate || ''} onChange={e => setEditForm({ ...editForm, hourly_rate: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Monthly Rate ({editForm.currency || 'USD'})</label>
                    <input type="text" value={editForm.monthly_rate || ''} onChange={e => setEditForm({ ...editForm, monthly_rate: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>Plan</label>
                    <select value={editForm.plan_code || 'free'} onChange={e => setEditForm({ ...editForm, plan_code: e.target.value })} style={{ width: '100%', padding: '7px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}>
                      <option value="free">Free Trial</option>
                      <option value="standard">Standard</option>
                      <option value="premium">Premium</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>Status</label>
                    <select value={editForm.status || 'active'} onChange={e => setEditForm({ ...editForm, status: e.target.value })} style={{ width: '100%', padding: '7px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}>
                      <option value="active">Active</option>
                      <option value="trial">Trial</option>
                      <option value="past_due">Past Due</option>
                      <option value="limited">Limited</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>Paid Until</label>
                    <input type="date" value={editForm.paid_until || ''} onChange={e => setEditForm({ ...editForm, paid_until: e.target.value })} style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, marginBottom: 4 }}>Max Students</label>
                    <input type="number" min={1} placeholder="Unlimited" value={editForm.max_students || ''} onChange={e => setEditForm({ ...editForm, max_students: e.target.value })} style={{ width: '100%', padding: '7px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }} />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', paddingTop: 4 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                    <input type="checkbox" checked={Boolean(editForm.is_verified)} onChange={e => setEditForm({ ...editForm, is_verified: e.target.checked })} />
                    Verified Tutor
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                    <input type="checkbox" checked={Boolean(editForm.is_publicly_discoverable)} onChange={e => setEditForm({ ...editForm, is_publicly_discoverable: e.target.checked })} />
                    Publicly Discoverable
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                    <input type="checkbox" checked={Boolean(editForm.is_active)} onChange={e => setEditForm({ ...editForm, is_active: e.target.checked })} />
                    Login Active
                  </label>
                </div>
              </div>

              <div style={{ padding: '14px 24px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => setEditTeacher(null)} style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#ffffff', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingEdit} style={{ padding: '8px 20px', borderRadius: 8, border: 'none', background: '#4338ca', color: '#ffffff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* EDIT STUDENT ENROLLMENT MODAL */}
      {/* ============================================================== */}
      {editingStudent && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1020, padding: 16,
        }}>
          <div style={{ background: '#ffffff', borderRadius: 14, width: '100%', maxWidth: 480, overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Edit Student Enrollment</h3>
              <button type="button" onClick={() => setEditingStudent(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveStudentEdit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Student Name</label>
                <input type="text" required value={studentEditForm.student_name || ''} onChange={e => setStudentEditForm({ ...studentEditForm, student_name: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Guardian Name</label>
                  <input type="text" value={studentEditForm.guardian_name || ''} onChange={e => setStudentEditForm({ ...studentEditForm, guardian_name: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Guardian Phone</label>
                  <input type="text" value={studentEditForm.guardian_phone || ''} onChange={e => setStudentEditForm({ ...studentEditForm, guardian_phone: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Monthly Fee</label>
                  <input type="text" value={studentEditForm.monthly_fee || '0.00'} onChange={e => setStudentEditForm({ ...studentEditForm, monthly_fee: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Status</label>
                  <select value={studentEditForm.status || 'active'} onChange={e => setStudentEditForm({ ...studentEditForm, status: e.target.value })} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" onClick={() => setEditingStudent(null)} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingStudent} style={{ padding: '8px 18px', borderRadius: 8, border: 'none', background: '#4338ca', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  {savingStudent ? 'Saving...' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* STUDENT RESET PASSWORD RECEIPT MODAL */}
      {/* ============================================================== */}
      {resetReceipt && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.75)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1030, padding: 16,
        }}>
          <div style={{ background: '#ffffff', borderRadius: 14, width: '100%', maxWidth: 440, padding: 22, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>New Student Credentials</h3>
              <button type="button" onClick={() => { setResetReceipt(null); setCopiedReceipt(false); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div><strong>Student:</strong> {resetReceipt.student_name}</div>
              <div><strong>Class:</strong> {resetReceipt.class_name} ({resetReceipt.campus_code})</div>
              <div><strong>Username:</strong> <code>{resetReceipt.username}</code></div>
              <div><strong>Temporary Password:</strong> <code>{resetReceipt.temporary_password}</code></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`Username: ${resetReceipt.username}\nPassword: ${resetReceipt.temporary_password}\nLogin: ${getPortalLoginUrl(resetReceipt.login_url || '/login')}`);
                  setCopiedReceipt(true);
                }}
                style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
              >
                <Copy size={13} /> {copiedReceipt ? 'Copied!' : 'Copy Credentials'}
              </button>
              <button type="button" onClick={() => { setResetReceipt(null); setCopiedReceipt(false); }} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#4338ca', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* DELETE TEACHER CONFIRMATION MODAL */}
      {/* ============================================================== */}
      {deleteTeacher && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1010, padding: 16,
        }}>
          <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 480, border: '1px solid #fee2e2', overflow: 'hidden' }}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid #fecaca', background: '#fef2f2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} color="#dc2626" />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#991b1b' }}>Delete Independent Teacher</h3>
              </div>
              <button type="button" onClick={() => { setDeleteTeacher(null); setDeleteError(''); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#991b1b' }}><X size={18} /></button>
            </div>
            <div style={{ padding: '20px 24px' }}>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#334155' }}>
                Permanently delete <strong>{deleteTeacher.name}</strong> (<code>@{deleteTeacher.username}</code>) and all their independent classrooms, enrollments, grades, attendance, and invoices?
              </p>
              {deleteError && (
                <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 14, padding: '10px 12px', borderRadius: 8, border: '1px solid #fecaca', background: '#fef2f2', color: '#991b1b', fontSize: 12, lineHeight: 1.5 }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{deleteError}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => { setDeleteTeacher(null); setDeleteError(''); }} style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="button" disabled={deletingTeacher} onClick={handleConfirmDeleteTeacher} style={{ padding: '8px 18px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  {deletingTeacher ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
