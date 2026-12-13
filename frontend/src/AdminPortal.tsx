import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity, Building2, Users, DollarSign, Calendar, Clock, Crown, BookOpen,
  ShieldCheck, CheckCircle2, AlertCircle, XCircle, Search, RefreshCw,
  X, ChevronRight, BarChart3, TrendingUp, Layers, Check, FileText,
  ArrowRight, Eye, ShieldAlert, Key, Mail, Lock, LogOut, ExternalLink,
  SlidersHorizontal, Percent, CreditCard, Sparkles, AlertTriangle,
  Pencil, Trash2, Plus, UserPlus, History, Info, UserCheck, RotateCcw, Home,
  GraduationCap, Palette, Menu, Orbit, Wallet, Coins
} from 'lucide-react';
import { request, login, type User } from './api';
import { AdminPublicDirectoryTab } from './public-directory/AdminPublicDirectoryTab';
import { IndependentTeachersAdminTab } from './IndependentTeachersAdminTab';
import { LandingAndPlansAdminTab } from './LandingAndPlansAdminTab';
import { OwnerThemeStudio, useOwnerTheme } from './OwnerThemeStudio';
import './adminPortal.css';

export interface AdminPortalProps {
  user: User;
  notify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onSignOut?: () => void;
  onGoToApp?: () => void;
}

type TabType = 'directory' | 'teachers' | 'finance' | 'orders' | 'refunds' | 'security' | 'public_directory' | 'landing_plans';

export default function AdminPortal({ user, notify, onSignOut, onGoToApp }: AdminPortalProps) {
  const [activeTab, setActiveTab] = useState<TabType>('directory');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [themeStudioOpen, setThemeStudioOpen] = useState(false);
  const {
    themeState,
    activeProfile,
    setAudience,
    setFill,
    selectPalette,
    setCustomColor,
    resetTheme,
    saveStatus,
    saveError,
  } = useOwnerTheme();
  const [schools, setSchools] = useState<any[]>([]);
  const [loadingSchools, setLoadingSchools] = useState(false);
  const [independentTeachers, setIndependentTeachers] = useState<any[]>([]);
  const [independentTeacherKpis, setIndependentTeacherKpis] = useState<any | null>(null);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersFilter, setOrdersFilter] = useState<string>('all');
  const [currencyMode, setCurrencyMode] = useState<'USD' | 'PKR'>('USD');

  // Search & Filter state for Directory
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // School Inspection / Detail
  const [detailsModalSchool, setDetailsModalSchool] = useState<any | null>(null);
  const [schoolDetailData, setSchoolDetailData] = useState<any | null>(null);
  const [loadingSchoolDetail, setLoadingSchoolDetail] = useState(false);

  // Edit School Modal
  const [editModalSchool, setEditModalSchool] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editOrgName, setEditOrgName] = useState('');
  const [editAdminName, setEditAdminName] = useState('');
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminUsername, setEditAdminUsername] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete School Modal
  const [deleteModalSchool, setDeleteModalSchool] = useState<any | null>(null);
  const [deletingSchool, setDeletingSchool] = useState(false);

  const [receiptModalOrder, setReceiptModalOrder] = useState<any | null>(null);
  const [orderActionModal, setOrderActionModal] = useState<{ order: any; type: 'approve' | 'reject' } | null>(null);
  const [orderActionNote, setOrderActionNote] = useState('');
  const [processingOrderAction, setProcessingOrderAction] = useState(false);

  // Refund Requests Tab State
  const [refundRequests, setRefundRequests] = useState<any[]>([]);
  const [loadingRefunds, setLoadingRefunds] = useState(false);
  const [refundActionModal, setRefundActionModal] = useState<{ req: any; type: 'approve' | 'reject' } | null>(null);
  const [refundAdminNotes, setRefundAdminNotes] = useState('');
  const [refundTxRef, setRefundTxRef] = useState('');
  const [processingRefundAction, setProcessingRefundAction] = useState(false);

  // Security tab state (Support grants & Invitations)
  const [grants, setGrants] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('teacher');
  const [generatedInviteLink, setGeneratedInviteLink] = useState('');

  const sendNotification = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (notify) notify(msg, type);
    else alert(msg);
  }, [notify]);

  // Load Schools Directory
  const loadSchools = useCallback(async () => {
    setLoadingSchools(true);
    try {
      const res = await request<{ results: any[] }>('platform-admin/billing/schools/');
      setSchools(res?.results || []);
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Could not fetch school subscribers', 'error');
    } finally {
      setLoadingSchools(false);
    }
  }, [sendNotification]);

  // Load Independent Teachers Directory
  const loadIndependentTeachers = useCallback(async () => {
    setLoadingTeachers(true);
    try {
      const res = await request<{ results: any[]; kpis?: any }>('platform-admin/independent-teachers/');
      setIndependentTeachers(res?.results || []);
      setIndependentTeacherKpis(res?.kpis || null);
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Could not fetch independent teachers', 'error');
    } finally {
      setLoadingTeachers(false);
    }
  }, [sendNotification]);

  // Load Financial Analytics
  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const res = await request<any>('platform-admin/billing/finance-analytics/');
      setAnalytics(res);
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Could not fetch financial analytics', 'error');
    } finally {
      setLoadingAnalytics(false);
    }
  }, [sendNotification]);

  // Load Orders Queue
  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const qs = ordersFilter !== 'all' ? `?status=${ordersFilter}` : '';
      const res = await request<{ results: any[] }>(`platform-admin/billing/orders/${qs}`);
      setOrders(res?.results || []);
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Could not fetch orders', 'error');
    } finally {
      setLoadingOrders(false);
    }
  }, [ordersFilter, sendNotification]);

  // Load Refund Requests
  const loadRefundRequests = useCallback(async () => {
    setLoadingRefunds(true);
    try {
      const res = await request<{ results: any[] }>('platform-admin/billing/refund-requests/');
      setRefundRequests(res?.results || []);
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Could not fetch refund requests', 'error');
    } finally {
      setLoadingRefunds(false);
    }
  }, [sendNotification]);

  // Process Refund Action (Approve / Reject)
  const handleExecuteRefundAction = async () => {
    if (!refundActionModal) return;
    setProcessingRefundAction(true);
    try {
      const res = await request<any>(`platform-admin/billing/refund-requests/${refundActionModal.req.id}/action/`, {
        method: 'POST',
        body: JSON.stringify({
          action: refundActionModal.type,
          admin_notes: refundAdminNotes.trim(),
          refund_transaction_reference: refundTxRef.trim(),
        }),
      });
      sendNotification(res?.message || 'Refund action processed successfully.', 'success');
      setRefundActionModal(null);
      setRefundAdminNotes('');
      setRefundTxRef('');
      refreshAll();
    } catch (err: any) {
      sendNotification(err?.message || 'Failed to process refund action', 'error');
    } finally {
      setProcessingRefundAction(false);
    }
  };

  // Load Security Grants & Invites
  const loadSecurity = useCallback(async () => {
    try {
      const [grantsRes, invitesRes] = await Promise.all([
        request<any>('platform/support-grants/').catch(() => ({ results: [] })),
        request<any>('invitations/').catch(() => ({ results: [] })),
      ]);
      setGrants(grantsRes.results || []);
      setInvites(invitesRes.results || []);
    } catch {}
  }, []);

  const refreshAll = useCallback(() => {
    loadSchools();
    loadIndependentTeachers();
    loadAnalytics();
    loadOrders();
    loadRefundRequests();
    loadSecurity();
  }, [loadSchools, loadIndependentTeachers, loadAnalytics, loadOrders, loadRefundRequests, loadSecurity]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Open Full School Details & Timeline
  const handleOpenSchoolDetails = async (school: any) => {
    setDetailsModalSchool(school);
    setSchoolDetailData(null);
    setLoadingSchoolDetail(true);
    try {
      const schId = school.school_id || school.id;
      const res = await request<any>(`platform-admin/billing/schools/${schId}/`);
      setSchoolDetailData(res);
    } catch (err) {
      // Fallback: keep basic table data in detailsModalSchool
    } finally {
      setLoadingSchoolDetail(false);
    }
  };

  // Open Edit School Modal
  const handleOpenEditModal = (school: any) => {
    setEditModalSchool(school);
    setEditName(school.school_name || '');
    setEditCode(school.school_code || '');
    setEditCity(school.city || '');
    setEditOrgName(school.organisation_name || '');
    setEditAdminName(school.admin_name || '');
    setEditAdminEmail(school.admin_email || '');
    setEditAdminUsername(school.admin_username || '');
  };

  // Save School Edit
  const handleSaveEditSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalSchool) return;
    setSavingEdit(true);
    try {
      const payload: any = {
        name: editName,
        code: editCode,
        city: editCity,
        organisation_name: editOrgName,
        admin_name: editAdminName,
        admin_email: editAdminEmail,
        admin_username: editAdminUsername,
      };
      const schId = editModalSchool.school_id || editModalSchool.id;
      await request(`platform-admin/billing/schools/${schId}/update/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      sendNotification(`School '${editName}' updated successfully!`, 'success');
      setEditModalSchool(null);
      loadSchools();
      loadAnalytics();
      if (detailsModalSchool && (detailsModalSchool.school_id === schId || detailsModalSchool.id === schId)) {
        handleOpenSchoolDetails({ ...detailsModalSchool, school_name: editName, school_code: editCode, city: editCity });
      }
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Failed to update school', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete School
  const handleConfirmDeleteSchool = async () => {
    if (!deleteModalSchool) return;
    setDeletingSchool(true);
    try {
      const schId = deleteModalSchool.school_id || deleteModalSchool.id;
      await request(`platform-admin/billing/schools/${schId}/delete/`, {
        method: 'POST',
      });
      sendNotification(`School '${deleteModalSchool.school_name}' deleted successfully.`, 'success');
      if (detailsModalSchool && (detailsModalSchool.school_id === schId || detailsModalSchool.id === schId)) {
        setDetailsModalSchool(null);
      }
      setDeleteModalSchool(null);
      loadSchools();
      loadAnalytics();
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Failed to delete school', 'error');
    } finally {
      setDeletingSchool(false);
    }
  };

  // Approve or Reject Order
  const handleConfirmOrderAction = async () => {
    if (!orderActionModal) return;
    const { order, type } = orderActionModal;
    setProcessingOrderAction(true);
    try {
      const endpoint = `platform-admin/billing/orders/${order.id}/${type}/`;
      await request(endpoint, {
        method: 'POST',
        body: JSON.stringify({ review_note: orderActionNote || `Order ${type}d by platform owner` }),
      });
      sendNotification(`Order #${order.order_number} has been ${type}d successfully.`, 'success');
      setOrderActionModal(null);
      setOrderActionNote('');
      loadOrders();
      loadSchools();
      loadAnalytics();
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : `Failed to ${type} order`, 'error');
    } finally {
      setProcessingOrderAction(false);
    }
  };

  // Issue New Invitation
  const handleIssueInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await request<any>('invitations/', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      sendNotification(`Invitation link generated for ${res.email}`, 'success');
      setGeneratedInviteLink(`${window.location.origin}${res.invite_url}`);
      setInviteEmail('');
      loadSecurity();
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Failed to generate invitation', 'error');
    }
  };

  // Revoke Support Grant
  const handleRevokeGrant = async (id: number) => {
    try {
      await request(`platform/support-grants/${id}/revoke/`, { method: 'POST' });
      sendNotification('Support access grant revoked.', 'success');
      loadSecurity();
    } catch (err) {
      sendNotification(err instanceof Error ? err.message : 'Failed to revoke grant', 'error');
    }
  };

  // Filtered Schools Directory
  const filteredSchools = useMemo(() => {
    return schools.filter(s => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = s.school_name?.toLowerCase().includes(q);
        const matchesCode = s.school_code?.toLowerCase().includes(q);
        const matchesCity = s.city?.toLowerCase().includes(q);
        const matchesOrg = s.organisation_name?.toLowerCase().includes(q);
        const matchesEmail = s.admin_email?.toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesCity && !matchesOrg && !matchesEmail) {
          return false;
        }
      }
      // Plan filter
      if (planFilter !== 'all') {
        if (planFilter === 'free' && !s.is_trial) return false;
        if (planFilter === 'standard' && (s.plan_code !== 'standard' || s.is_trial)) return false;
        if (planFilter === 'premium' && (s.plan_code !== 'premium' || s.is_trial)) return false;
      }
      // Status filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'trial' && !s.is_trial) return false;
        if (statusFilter === 'active' && (s.status !== 'active' || s.is_trial)) return false;
        if (statusFilter === 'past_due' && s.status !== 'past_due') return false;
        if (statusFilter === 'suspended' && s.status !== 'suspended') return false;
      }
      return true;
    });
  }, [schools, searchQuery, planFilter, statusFilter]);

  // Aggregate KPI summary
  const summaryKpis = useMemo(() => {
    const totalSchoolsCount = schools.length;
    const totalStudentsCount = schools.reduce((acc, s) => acc + (s.active_students || 0), 0);
    const freeCount = schools.filter(s => s.is_trial).length;
    const standardCount = schools.filter(s => !s.is_trial && s.plan_code === 'standard').length;
    const premiumCount = schools.filter(s => !s.is_trial && s.plan_code === 'premium').length;
    const pastDueCount = schools.filter(s => s.status === 'past_due').length;

    const totalRevUsd = analytics?.kpis?.total_revenue_usd || '0.00';
    const totalRevPkr = analytics?.kpis?.total_revenue_pkr || '0.00';
    const mrrUsd = analytics?.kpis?.monthly_run_rate_usd || '0.00';
    const mrrPkr = analytics?.kpis?.monthly_run_rate_pkr || '0.00';

    return {
      totalSchoolsCount,
      totalStudentsCount,
      freeCount,
      standardCount,
      premiumCount,
      pastDueCount,
      totalRevUsd,
      totalRevPkr,
      mrrUsd,
      mrrPkr,
    };
  }, [schools, analytics]);

  const pendingOrdersCount = orders.filter(o => o.status === 'pending').length;
  const pendingRefundsCount = refundRequests.filter(r => r.status === 'pending').length;
  const paidSchoolsCount = Math.max(0, summaryKpis.totalSchoolsCount - summaryKpis.freeCount);
  const trialPct = summaryKpis.totalSchoolsCount > 0
    ? Math.round((summaryKpis.totalSchoolsCount / Math.max(summaryKpis.totalSchoolsCount, 1)) * 100)
    : 0;

  const tabMeta: Record<TabType, { crumb: string; title: string; subtitle: string }> = {
    directory: {
      crumb: 'Overview',
      title: 'Campuses & institutions',
      subtitle: 'Manage registrations, trial status and institution-level details.',
    },
    teachers: {
      crumb: 'Teachers & Tutors',
      title: 'Independent teachers & tutors',
      subtitle: 'Individual educator workspaces, student rosters and direct subscription oversight.',
    },
    finance: {
      crumb: 'Revenue Analytics',
      title: 'Platform revenue & analytics',
      subtitle: 'A consolidated view of collections, recurring revenue and conversion opportunities.',
    },
    orders: {
      crumb: 'Orders & Approvals',
      title: 'Subscription orders & approvals',
      subtitle: 'Review incoming payment verification and subscription provisioning activity.',
    },
    refunds: {
      crumb: 'Plans & Refunds',
      title: 'Plan changes & refund requests',
      subtitle: 'Review institution tier changes, account credits and refund activity.',
    },
    security: {
      crumb: 'Support Grants',
      title: 'Governance & support grants',
      subtitle: 'Manage education waivers, institutional support and trial extensions.',
    },
    public_directory: {
      crumb: 'Public Directory',
      title: 'Public leaderboard & directory',
      subtitle: 'Manage public institution visibility and directory presentation.',
    },
    landing_plans: {
      crumb: 'Plans & Pricing',
      title: 'Landing page & plan pricing',
      subtitle: 'Manage public subscription tiers, theme colors, and landing CMS content.',
    },
  };

  const activeMeta = tabMeta[activeTab];
  const handleSelectTab = (tab: TabType) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="admin-portal-root">
      <div
        className={`mobile-backdrop${sidebarOpen ? ' show' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <div className="app-shell">
        {/* Left Sidebar */}
        <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
          <div className="sidebar-brand">
            <div className="brand-mark">
              <Orbit size={22} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="display" style={{ fontWeight: 800, color: '#0f172a', fontSize: 15, letterSpacing: '-0.02em' }}>
                Optimus <span style={{ color: 'var(--brand-primary)' }}>Orien</span>
              </div>
              <div style={{ fontSize: 9, color: '#94a3b8', letterSpacing: '0.15em', textTransform: 'uppercase', marginTop: 2 }}>
                Owner console
              </div>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Main navigation">
            <div className="nav-label">Operations</div>
            <button
              type="button"
              className={`nav-link${activeTab === 'directory' ? ' active' : ''}`}
              onClick={() => handleSelectTab('directory')}
            >
              <Building2 />
              <span>Campuses &amp; Schools</span>
              <span className="nav-count">{schools.length}</span>
            </button>
            <button
              type="button"
              className={`nav-link${activeTab === 'teachers' ? ' active' : ''}`}
              onClick={() => handleSelectTab('teachers')}
            >
              <GraduationCap />
              <span>Teachers &amp; Tutors</span>
              <span className="nav-count-muted">{independentTeachers.length}</span>
            </button>

            <div className="nav-label">Finance</div>
            <button
              type="button"
              className={`nav-link${activeTab === 'finance' ? ' active' : ''}`}
              onClick={() => handleSelectTab('finance')}
            >
              <BarChart3 />
              <span>Revenue analytics</span>
            </button>
            <button
              type="button"
              className={`nav-link${activeTab === 'orders' ? ' active' : ''}`}
              onClick={() => handleSelectTab('orders')}
            >
              <CreditCard />
              <span>Orders &amp; approvals</span>
              {pendingOrdersCount > 0 && <span className="nav-count-alert">{pendingOrdersCount}</span>}
            </button>
            <button
              type="button"
              className={`nav-link${activeTab === 'refunds' ? ' active' : ''}`}
              onClick={() => handleSelectTab('refunds')}
            >
              <RotateCcw />
              <span>Plans &amp; refunds</span>
              {pendingRefundsCount > 0 && <span className="nav-count-warn">{pendingRefundsCount}</span>}
            </button>

            <div className="nav-label">Governance</div>
            <button
              type="button"
              className={`nav-link${activeTab === 'security' ? ' active' : ''}`}
              onClick={() => handleSelectTab('security')}
            >
              <Key />
              <span>Support grants</span>
            </button>
            <button
              type="button"
              className={`nav-link${activeTab === 'public_directory' ? ' active' : ''}`}
              onClick={() => handleSelectTab('public_directory')}
            >
              <ShieldCheck />
              <span>Public directory</span>
            </button>
            <button
              type="button"
              className={`nav-link${activeTab === 'landing_plans' ? ' active' : ''}`}
              onClick={() => handleSelectTab('landing_plans')}
            >
              <SlidersHorizontal />
              <span>Plans &amp; pricing</span>
            </button>
          </nav>

          <div className="sidebar-foot">
            <button
              type="button"
              className="theme-launcher"
              onClick={() => setThemeStudioOpen(true)}
              aria-haspopup="dialog"
            >
              <span className="launcher-icon">
                <Palette size={15} />
              </span>
              <span>Theme &amp; colours</span>
              <span className="launcher-dot" aria-hidden="true" />
            </button>

            <div className="sidebar-owner">
              <span className="sidebar-owner-avatar">
                {(user?.name || user?.username || 'OO').slice(0, 2).toUpperCase()}
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 10.5, fontWeight: 800, color: '#334155' }}>
                  {user?.name || 'Platform owner'}
                </span>
                <span style={{ display: 'block', fontSize: 9.5, color: '#94a3b8' }}>
                  Administrator
                </span>
              </span>
              <span
                style={{
                  marginLeft: 'auto',
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#10b981',
                }}
              />
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="main-area">
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="mobile-menu"
                aria-label="Open navigation"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu size={16} />
              </button>
              <div>
                <div className="eyebrow">
                  Optimus Orien <span style={{ margin: '0 4px', color: '#cbd5e1' }}>/</span>{' '}
                  <span>{activeMeta.crumb}</span>
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>
                  Central command for your education network
                </div>
              </div>
            </div>

            <div className="topbar-actions">
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#047857',
                  background: '#ecfdf5',
                  border: '1px solid #d1fae5',
                  borderRadius: 999,
                  padding: '6px 12px',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
                System healthy
              </span>

              {onGoToApp && (
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={() => {
                    try { if (onGoToApp) onGoToApp(); } catch {}
                    window.location.href = '/app';
                  }}
                >
                  <ExternalLink size={14} />
                  <span>School workspace</span>
                </button>
              )}

              <button
                type="button"
                className="btn-quiet"
                onClick={() => {
                  window.history.pushState(null, '', '/');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                title="Go to Landing Page (Home)"
              >
                <Home size={14} />
                <span>Home</span>
              </button>

              <button type="button" className="btn-quiet" onClick={refreshAll}>
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>

              {onSignOut && (
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={onSignOut}
                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              )}

              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 800,
                  fontSize: 12,
                  background: 'var(--brand-soft)',
                  border: '1px solid var(--brand-border)',
                  color: 'var(--brand-primary)',
                }}
              >
                {(user?.name || user?.username || 'OO').slice(0, 2).toUpperCase()}
              </div>
            </div>
          </header>

          {/* Page Intro */}
          <section className="page-intro">
            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                {formattedDate} <span style={{ margin: '0 4px' }}>·</span> Owner overview
              </div>
              <h1 className="page-title">
                Welcome to your <span style={{ color: 'var(--brand-primary)' }}>command center.</span>
              </h1>
              <p style={{ fontSize: 13, color: '#64748b', marginTop: 6, marginBottom: 0 }}>
                Your platform, at a glance.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setThemeStudioOpen(true)}
            >
              <Sparkles size={15} />
              Owner Theme Studio
            </button>
          </section>

          {/* Hero Panel */}
          <section className="hero-panel">
            <div className="hero-orb" />
            <div className="hero-inner">
              <div>
                <div className="hero-badge">
                  <Activity size={12} /> Network snapshot
                </div>
                <h2
                  className="display"
                  style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.04em', marginTop: 12, marginBottom: 0 }}
                >
                  Education network.
                  <br />
                  <span style={{ color: 'var(--brand-primary)' }}>One clear view.</span>
                </h2>
              </div>
              <div className="hero-metrics">
                <div className="hero-stat">
                  <strong>{String(summaryKpis.totalSchoolsCount).padStart(2, '0')}</strong>
                  <span>Institutions</span>
                </div>
                <div className="hero-stat">
                  <strong>{String(independentTeachers.length).padStart(2, '0')}</strong>
                  <span>Educators</span>
                </div>
                <div className="hero-stat">
                  <strong>
                    30<span style={{ fontSize: 14 }}>d</span>
                  </strong>
                  <span>Trial window</span>
                </div>
              </div>
            </div>
          </section>

          {/* 4 KPI Cards */}
          <section className="kpi-grid" aria-label="Platform key metrics">
            <article className="kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="kpi-label">Registered campuses</div>
                  <div className="kpi-value">{String(summaryKpis.totalSchoolsCount).padStart(2, '0')}</div>
                </div>
                <div className="kpi-icon">
                  <Building2 />
                </div>
              </div>
              <div className="kpi-foot">
                <span>All institutions registered</span>
                <span style={{ fontWeight: 700 }}>100%</span>
              </div>
            </article>

            <article className="kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="kpi-label">Active students</div>
                  <div className="kpi-value">{summaryKpis.totalStudentsCount.toLocaleString()}</div>
                </div>
                <div className="kpi-icon" style={{ background: '#eaf8f4', color: '#18a681' }}>
                  <Users />
                </div>
              </div>
              <div className="kpi-foot">
                <span>Enrolled learners</span>
                <span style={{ color: '#159775', fontWeight: 700 }}>Live</span>
              </div>
            </article>

            <article className="kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="kpi-label">Monthly run-rate</div>
                  <div className="kpi-value">${summaryKpis.mrrUsd}</div>
                </div>
                <div className="kpi-icon" style={{ background: '#fff5e8', color: '#c8872b' }}>
                  <TrendingUp />
                </div>
              </div>
              <div className="kpi-foot">
                <span>{summaryKpis.freeCount} campuses in trial</span>
                <span style={{ color: '#bf8739', fontWeight: 700 }}>
                  Rs {Number(summaryKpis.mrrPkr).toLocaleString()}
                </span>
              </div>
            </article>

            <article className="kpi-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="kpi-label">Collected revenue</div>
                  <div className="kpi-value">${summaryKpis.totalRevUsd}</div>
                </div>
                <div className="kpi-icon" style={{ background: '#eaf7f2', color: '#159775' }}>
                  <Wallet />
                </div>
              </div>
              <div className="kpi-foot">
                <span>Gross platform ledger</span>
                <span style={{ color: '#159775', fontWeight: 700 }}>
                  Rs {Number(summaryKpis.totalRevPkr).toLocaleString()}
                </span>
              </div>
            </article>
          </section>

          {/* 2-Column Overview Cards */}
          <section className="overview-split">
            <article className="soft-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div className="eyebrow">Onboarding pipeline</div>
                  <h3 className="display" style={{ fontSize: 15, fontWeight: 800, marginTop: 4, marginBottom: 0 }}>
                    Institution activation
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 4, marginBottom: 0 }}>
                    A quick view of your current campus rollout.
                  </p>
                </div>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: 'var(--brand-primary)',
                    background: 'var(--brand-soft)',
                    border: '1px solid var(--brand-border)',
                    borderRadius: 8,
                    padding: '5px 10px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {summaryKpis.freeCount} active trials
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 20 }}>
                <div>
                  <div className="display" style={{ fontSize: 22, fontWeight: 800 }}>
                    {String(summaryKpis.totalSchoolsCount).padStart(2, '0')}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2 }}>Registered</div>
                </div>
                <div>
                  <div className="display" style={{ fontSize: 22, fontWeight: 800 }}>
                    {String(summaryKpis.freeCount).padStart(2, '0')}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2 }}>In trial</div>
                </div>
                <div>
                  <div className="display" style={{ fontSize: 22, fontWeight: 800 }}>
                    {String(paidSchoolsCount).padStart(2, '0')}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2 }}>Paid plans</div>
                </div>
              </div>
              <div className="mini-bar" style={{ marginTop: 16 }}>
                <span style={{ width: `${trialPct}%` }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginTop: 8 }}>
                <span>Campus registration complete</span>
                <span>
                  {summaryKpis.totalSchoolsCount} / {summaryKpis.totalSchoolsCount}
                </span>
              </div>
            </article>

            <article className="soft-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <div className="eyebrow">Revenue snapshot</div>
                  <h3 className="display" style={{ fontSize: 15, fontWeight: 800, marginTop: 4, marginBottom: 0 }}>
                    Platform collection
                  </h3>
                </div>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: '#eaf8f4',
                    color: '#18a681',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Coins size={16} />
                </div>
              </div>
              <div style={{ marginTop: 14, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <div>
                  <div className="display" style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>
                    ${summaryKpis.totalRevUsd}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2 }}>Total collected to date</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#334155' }}>${summaryKpis.mrrUsd}</div>
                  <div style={{ fontSize: 9.5, color: '#94a3b8' }}>Current MRR</div>
                </div>
              </div>
              <div className="chart-bars" aria-label="Revenue history">
                {[24, 35, 30, 52, 45, 68, 58, 83, 72, 94, 82, 100].map((h, i) => (
                  <span key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: '#94a3b8', marginTop: 8 }}>
                <span>Collection trend</span>
                <span>12 periods</span>
              </div>
            </article>
          </section>

          {/* Management Workspace Container */}
          <section className="soft-card" style={{ overflow: 'hidden' }} id="workspacePanel">
            <div className="workspace-head">
              <div>
                <div className="eyebrow">Management workspace</div>
                <h2 className="display" style={{ fontSize: 17, fontWeight: 800, marginTop: 4, marginBottom: 0 }}>
                  {activeMeta.title}
                </h2>
                <p style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3, marginBottom: 0 }}>
                  {activeMeta.subtitle}
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'directory' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('directory')}
                >
                  <Building2 /> Campuses
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'teachers' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('teachers')}
                >
                  <GraduationCap /> Educators
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'finance' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('finance')}
                >
                  <BarChart3 /> Revenue
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'orders' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('orders')}
                >
                  <CreditCard /> Orders
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'refunds' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('refunds')}
                >
                  <RotateCcw /> Refunds
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'security' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('security')}
                >
                  <Key /> Grants
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'public_directory' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('public_directory')}
                >
                  <ShieldCheck /> Directory
                </button>
                <button
                  type="button"
                  className={`module-tab${activeTab === 'landing_plans' ? ' active' : ''}`}
                  onClick={() => handleSelectTab('landing_plans')}
                >
                  <Palette /> Pricing &amp; CMS
                </button>
              </div>
            </div>

            <div style={{ padding: 20 }}>

        {/* ============================================================== */}
        {/* TAB 1: CAMPUSES & SCHOOLS DIRECTORY (TRACKING & MANAGEMENT) */}
        {/* ============================================================== */}
        {activeTab === 'directory' && (
          <div>
            {/* Filter and Search Bar */}
            <div style={{
              background: '#ffffff',
              borderRadius: 12,
              padding: '16px 20px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 14,
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 20,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 260 }}>
                <div style={{ position: 'relative', width: '100%' }}>
                  <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    placeholder="Search school name, campus code, city, organisation, or admin email..."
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
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>Plan:</span>
                  <select
                    value={planFilter}
                    onChange={e => setPlanFilter(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      background: '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="all">All Plans ({schools.length})</option>
                    <option value="free">30-Day Free Trial ({summaryKpis.freeCount})</option>
                    <option value="standard">Standard Plan ({summaryKpis.standardCount})</option>
                    <option value="premium">Premium Plan ({summaryKpis.premiumCount})</option>
                  </select>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>Status:</span>
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      background: '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="trial">30-Day Trial</option>
                    <option value="past_due">Past Due</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Schools Table */}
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
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>School / Campus</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Organisation & Registrant</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Students</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Current Plan</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Days Passed / Left</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Monthly Revenue</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Total Collected</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSchools.map((s) => {
                      const isTrial = s.is_trial;
                      const isStandard = !isTrial && s.plan_code === 'standard';
                      const isPremium = !isTrial && s.plan_code === 'premium';

                      return (
                        <tr
                          key={s.school_id}
                          style={{
                            borderBottom: '1px solid #f1f5f9',
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 34,
                                height: 34,
                                borderRadius: 8,
                                background: isPremium ? '#ede9fe' : (isStandard ? '#e0f2fe' : '#fef3c7'),
                                color: isPremium ? '#6d28d9' : (isStandard ? '#0284c7' : '#d97706'),
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: 13,
                              }}>
                                {s.school_name ? s.school_name.charAt(0).toUpperCase() : 'S'}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, color: '#0f172a' }}>{s.school_name}</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#64748b', marginTop: 2 }}>
                                  <span style={{ fontFamily: 'monospace', background: '#f1f5f9', padding: '1px 5px', borderRadius: 4 }}>{s.school_code}</span>
                                  {s.principal_name && <span style={{ color: '#4338ca', fontWeight: 600 }}>• Principal: {s.principal_name}</span>}
                                  {s.city && <span>• {s.city}</span>}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontWeight: 600, color: '#1e293b' }}>{s.organisation_name || 'Independent'}</div>
                            <div style={{ fontSize: 11, color: '#4338ca', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <UserCheck size={11} /> {s.admin_name || s.registered_by?.name || 'Administrator'}
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {s.admin_email || s.registered_by?.email || 'No email on file'}
                            </div>
                            {s.registered_at && (
                              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                                Reg: {s.registered_at.substring(0, 10)}
                              </div>
                            )}
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                              <strong style={{ color: '#0f172a', fontSize: 14 }}>{s.active_students}</strong>
                              <span style={{ fontSize: 11, color: '#64748b' }}>active</span>
                            </div>
                            <div style={{ fontSize: 11, color: '#94a3b8' }}>{s.classes_count} classes • {s.staff_count} staff</div>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            {isPremium ? (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 12,
                                fontSize: 12,
                                fontWeight: 600,
                                background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
                                color: '#6d28d9',
                                border: '1px solid #ddd6fe',
                              }}>
                                <Crown size={13} color="#7c3aed" /> Premium ($7.20)
                              </span>
                            ) : isStandard ? (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 12,
                                fontSize: 12,
                                fontWeight: 600,
                                background: '#f0f9ff',
                                color: '#0284c7',
                                border: '1px solid #bae6fd',
                              }}>
                                <BookOpen size={13} color="#0284c7" /> Standard ($3.60)
                              </span>
                            ) : (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 12,
                                fontSize: 12,
                                fontWeight: 600,
                                background: '#fffbeb',
                                color: '#b45309',
                                border: '1px solid #fde68a',
                              }}>
                                <Calendar size={13} color="#b45309" /> 30-Day Free Trial
                              </span>
                            )}
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '3px 9px',
                              borderRadius: 10,
                              fontSize: 11,
                              fontWeight: 600,
                              textTransform: 'uppercase',
                              background: s.status === 'active' ? '#ecfdf5' : (s.status === 'past_due' ? '#fef2f2' : (s.status === 'suspended' ? '#f1f5f9' : '#fffbeb')),
                              color: s.status === 'active' ? '#059669' : (s.status === 'past_due' ? '#dc2626' : (s.status === 'suspended' ? '#64748b' : '#d97706')),
                              border: `1px solid ${s.status === 'active' ? '#a7f3d0' : (s.status === 'past_due' ? '#fecaca' : (s.status === 'suspended' ? '#cbd5e1' : '#fde68a'))}`,
                            }}>
                              {s.status_display}
                            </span>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              <span style={{ fontSize: 12, color: '#334155', fontWeight: 500 }}>
                                <Clock size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
                                {s.days_passed} days passed
                              </span>
                              {s.paid_until ? (
                                <span style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: s.is_expired ? '#dc2626' : (s.days_remaining <= 7 ? '#d97706' : '#059669')
                                }}>
                                  {s.is_expired ? 'Expired' : `${s.days_remaining} days left`} (until {s.paid_until.substring(0, 10)})
                                </span>
                              ) : (
                                <span style={{ fontSize: 11, color: '#94a3b8' }}>Trial term (no expiry set)</span>
                              )}
                            </div>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>
                              ${s.monthly_revenue_usd} <span style={{ fontSize: 11, color: '#64748b', fontWeight: 400 }}>/ mo</span>
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              Rs {Number(s.monthly_revenue_pkr).toLocaleString()}
                            </div>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontWeight: 600, color: '#059669' }}>
                              ${s.total_paid_usd}
                            </div>
                            <div style={{ fontSize: 11, color: '#94a3b8' }}>
                              {s.orders_count} orders
                            </div>
                          </td>

                          <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                              <button
                                type="button"
                                title="View School Details & Full Activity Timeline"
                                onClick={() => handleOpenSchoolDetails(s)}
                                style={{
                                  background: '#f8fafc',
                                  color: '#334155',
                                  border: '1px solid #cbd5e1',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  fontSize: 12,
                                  fontWeight: 500,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Eye size={13} /> View
                              </button>
                              <button
                                type="button"
                                title="Edit School & Admin Profile"
                                onClick={() => handleOpenEditModal(s)}
                                style={{
                                  background: '#f0f9ff',
                                  color: '#0284c7',
                                  border: '1px solid #bae6fd',
                                  padding: '6px 10px',
                                  borderRadius: 6,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Pencil size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                title="Delete School and Associated Records"
                                onClick={() => setDeleteModalSchool(s)}
                                style={{
                                  background: '#fef2f2',
                                  color: '#dc2626',
                                  border: '1px solid #fecaca',
                                  padding: '6px 9px',
                                  borderRadius: 6,
                                  fontSize: 12,
                                  fontWeight: 500,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredSchools.length === 0 && (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                          <AlertCircle size={24} color="#94a3b8" style={{ margin: '0 auto 8px', display: 'block' }} />
                          No registered schools match your search or filter criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 1B: INDEPENDENT TEACHERS & TUTORS ECOSYSTEM */}
        {/* ============================================================== */}
        {activeTab === 'teachers' && (
          <IndependentTeachersAdminTab
            teachers={independentTeachers}
            kpis={independentTeacherKpis}
            loading={loadingTeachers}
            onRefresh={loadIndependentTeachers}
            notify={sendNotification}
          />
        )}

        {/* ============================================================== */}
        {/* TAB 2: PLATFORM REVENUE & CHARTS (MONEY MANAGEMENT & FINANCE) */}
        {/* ============================================================== */}
        {activeTab === 'finance' && (
          <div>
            {/* Top Controls & Currency Toggle */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0f172a' }}>Platform Financial Overview</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                  Live aggregate SaaS income, recurring run rate, plan distribution, and per-school earnings.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#ffffff', padding: '4px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', padding: '0 8px' }}>Currency:</span>
                <button
                  type="button"
                  onClick={() => setCurrencyMode('USD')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    border: 'none',
                    background: currencyMode === 'USD' ? '#4338ca' : 'transparent',
                    color: currencyMode === 'USD' ? '#ffffff' : '#64748b',
                    cursor: 'pointer',
                  }}
                >
                  USD ($)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrencyMode('PKR')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    border: 'none',
                    background: currencyMode === 'PKR' ? '#4338ca' : 'transparent',
                    color: currencyMode === 'PKR' ? '#ffffff' : '#64748b',
                    cursor: 'pointer',
                  }}
                >
                  PKR (Rs)
                </button>
              </div>
            </div>

            {/* Financial KPI Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
              marginBottom: 24,
            }}>
              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>All-Time Approved Revenue</span>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <DollarSign size={18} color="#059669" />
                  </div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 700, color: '#059669', marginTop: 12 }}>
                  {currencyMode === 'USD' ? `$${summaryKpis.totalRevUsd}` : `Rs ${Number(summaryKpis.totalRevPkr).toLocaleString()}`}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  {analytics?.kpis?.approved_orders_count || 0} approved transaction orders
                </div>
              </div>

              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Monthly Recurring (MRR)</span>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <TrendingUp size={18} color="#2563eb" />
                  </div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 700, color: '#2563eb', marginTop: 12 }}>
                  {currencyMode === 'USD' ? `$${summaryKpis.mrrUsd}` : `Rs ${Number(summaryKpis.mrrPkr).toLocaleString()}`}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  Expected monthly value from active subscribers
                </div>
              </div>

              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Pending Review In Queue</span>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: '#fffbeb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Clock size={18} color="#d97706" />
                  </div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 700, color: '#d97706', marginTop: 12 }}>
                  {currencyMode === 'USD'
                    ? `$${analytics?.kpis?.pending_orders_usd || '0.00'}`
                    : `Rs ${Number(analytics?.kpis?.pending_orders_pkr || 0).toLocaleString()}`}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  {analytics?.kpis?.pending_orders_count || 0} orders awaiting approval
                </div>
              </div>

              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Subscribed vs Trial</span>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: '#f5f3ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Layers size={18} color="#7c3aed" />
                  </div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 700, color: '#7c3aed', marginTop: 12 }}>
                  {summaryKpis.standardCount + summaryKpis.premiumCount} <span style={{ fontSize: 14, fontWeight: 500, color: '#64748b' }}>paid / {summaryKpis.freeCount} trial</span>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  {summaryKpis.totalSchoolsCount} total active educational campuses
                </div>
              </div>
            </div>

            {/* Visual Charts Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 20, marginBottom: 24 }}>
              {/* Chart 1: Monthly Revenue Trend Bar Chart */}
              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: '#0f172a' }}>Platform Revenue Trend (Last 6 Months)</h3>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>Approved subscriber payments over time ({currencyMode})</p>
                  </div>
                  <BarChart3 size={18} color="#6366f1" />
                </div>

                {/* SVG Bar Chart */}
                <div style={{ height: 200, display: 'flex', alignItems: 'flex-end', gap: 16, padding: '10px 0', borderBottom: '1px solid #e2e8f0' }}>
                  {(analytics?.revenue_by_month || []).map((m: any, idx: number) => {
                    const val = currencyMode === 'USD' ? Number(m.usd) : Number(m.pkr);
                    // calculate relative height (max min 100 for scale)
                    const maxVal = Math.max(...(analytics?.revenue_by_month || []).map((x: any) => currencyMode === 'USD' ? Number(x.usd) : Number(x.pkr)), 100);
                    const barHeightPct = Math.max(12, Math.round((val / maxVal) * 160));

                    return (
                      <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#334155' }}>
                          {currencyMode === 'USD' ? `$${val}` : `${Math.round(val / 1000)}k`}
                        </span>
                        <div
                          style={{
                            width: '100%',
                            maxWidth: 42,
                            height: `${barHeightPct}px`,
                            background: 'linear-gradient(180deg, #6366f1 0%, #4338ca 100%)',
                            borderRadius: '6px 6px 0 0',
                            transition: 'height 0.3s ease',
                          }}
                          title={`${m.month}: ${currencyMode === 'USD' ? `$${m.usd}` : `Rs ${m.pkr}`} (${m.orders_count} orders)`}
                        />
                        <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{m.month.split(' ')[0]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Chart 2: Plan & Status Distribution (Visual Rings & Pills) */}
              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: '#0f172a' }}>Subscription Plan Distribution</h3>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>Active schools by tier and status</p>
                  </div>
                  <Crown size={18} color="#7c3aed" />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '10px 0' }}>
                  {/* Visual Donut representation */}
                  <div style={{ position: 'relative', width: 130, height: 130, flexShrink: 0 }}>
                    <svg viewBox="0 0 36 36" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                      {/* Background circle */}
                      <circle cx="18" cy="18" r="15.9155" fill="transparent" stroke="#f1f5f9" strokeWidth="4.5" />
                      {/* Free trial circle */}
                      <circle
                        cx="18"
                        cy="18"
                        r="15.9155"
                        fill="transparent"
                        stroke="#f59e0b"
                        strokeWidth="4.5"
                        strokeDasharray={`${summaryKpis.totalSchoolsCount ? (summaryKpis.freeCount / summaryKpis.totalSchoolsCount) * 100 : 0} 100`}
                        strokeDashoffset="0"
                      />
                      {/* Standard circle */}
                      <circle
                        cx="18"
                        cy="18"
                        r="15.9155"
                        fill="transparent"
                        stroke="#0284c7"
                        strokeWidth="4.5"
                        strokeDasharray={`${summaryKpis.totalSchoolsCount ? (summaryKpis.standardCount / summaryKpis.totalSchoolsCount) * 100 : 0} 100`}
                        strokeDashoffset={`-${summaryKpis.totalSchoolsCount ? (summaryKpis.freeCount / summaryKpis.totalSchoolsCount) * 100 : 0}`}
                      />
                      {/* Premium circle */}
                      <circle
                        cx="18"
                        cy="18"
                        r="15.9155"
                        fill="transparent"
                        stroke="#7c3aed"
                        strokeWidth="4.5"
                        strokeDasharray={`${summaryKpis.totalSchoolsCount ? (summaryKpis.premiumCount / summaryKpis.totalSchoolsCount) * 100 : 0} 100`}
                        strokeDashoffset={`-${summaryKpis.totalSchoolsCount ? ((summaryKpis.freeCount + summaryKpis.standardCount) / summaryKpis.totalSchoolsCount) * 100 : 0}`}
                      />
                    </svg>
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <span style={{ fontSize: 20, fontWeight: 700, color: '#0f172a' }}>{summaryKpis.totalSchoolsCount}</span>
                      <span style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase' }}>Schools</span>
                    </div>
                  </div>

                  {/* Legend & Breakdown */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: '#334155' }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#7c3aed' }} />
                        Premium Plan ($7.20)
                      </span>
                      <strong style={{ fontSize: 13, color: '#7c3aed' }}>
                        {summaryKpis.premiumCount} ({summaryKpis.totalSchoolsCount ? Math.round((summaryKpis.premiumCount / summaryKpis.totalSchoolsCount) * 100) : 0}%)
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: '#334155' }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#0284c7' }} />
                        Standard Plan ($3.60)
                      </span>
                      <strong style={{ fontSize: 13, color: '#0284c7' }}>
                        {summaryKpis.standardCount} ({summaryKpis.totalSchoolsCount ? Math.round((summaryKpis.standardCount / summaryKpis.totalSchoolsCount) * 100) : 0}%)
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: '#334155' }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b' }} />
                        30-Day Free Trial
                      </span>
                      <strong style={{ fontSize: 13, color: '#d97706' }}>
                        {summaryKpis.freeCount} ({summaryKpis.totalSchoolsCount ? Math.round((summaryKpis.freeCount / summaryKpis.totalSchoolsCount) * 100) : 0}%)
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Per-School Earnings Table */}
            <div style={{
              background: '#ffffff',
              borderRadius: 12,
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
            }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: '#0f172a' }}>Per-School Revenue & Recurring Value Breakdown</h3>
                <span style={{ fontSize: 12, color: '#64748b' }}>Showing top revenue contributors</span>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      <th style={{ padding: '12px 16px', fontWeight: 600 }}>School</th>
                      <th style={{ padding: '12px 16px', fontWeight: 600 }}>Current Plan</th>
                      <th style={{ padding: '12px 16px', fontWeight: 600 }}>Active Students</th>
                      <th style={{ padding: '12px 16px', fontWeight: 600 }}>Monthly Value (MRR)</th>
                      <th style={{ padding: '12px 16px', fontWeight: 600 }}>Total Collected (All-Time)</th>
                      <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(analytics?.per_school_ranking || []).map((s: any) => (
                      <tr key={s.school_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '12px 16px' }}>
                          <strong>{s.school_name}</strong>
                          <span style={{ fontSize: 11, color: '#64748b', marginLeft: 6 }}>({s.school_code})</span>
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: 10,
                            fontSize: 11,
                            fontWeight: 600,
                            background: s.plan_code === 'premium' ? '#f5f3ff' : (s.plan_code === 'standard' ? '#f0f9ff' : '#fffbeb'),
                            color: s.plan_code === 'premium' ? '#7c3aed' : (s.plan_code === 'standard' ? '#0284c7' : '#d97706'),
                          }}>
                            {s.plan_name}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <strong>{s.active_students}</strong> students
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>
                            ${s.monthly_revenue_usd}
                          </span>
                          <span style={{ fontSize: 11, color: '#64748b', marginLeft: 4 }}>
                            (Rs {Number(s.monthly_revenue_pkr).toLocaleString()})
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ fontWeight: 700, color: '#059669' }}>
                            ${s.total_paid_usd}
                          </span>
                          <span style={{ fontSize: 11, color: '#64748b', marginLeft: 4 }}>
                            (Rs {Number(s.total_paid_pkr).toLocaleString()})
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => {
                              const target = schools.find(x => (x.school_id || x.id) === s.school_id);
                              if (target) handleOpenSchoolDetails(target);
                            }}
                            style={{
                              background: '#f1f5f9',
                              color: '#334155',
                              border: '1px solid #cbd5e1',
                              padding: '5px 10px',
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: SUBSCRIPTION ORDERS & REVIEW QUEUE (APPROVE / REJECT) */}
        {/* ============================================================== */}
        {activeTab === 'orders' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0f172a' }}>Subscription Orders & Approvals</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                  Review subscriber orders, verify card / manual bank payments, and activate subscription terms.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>Filter Orders:</span>
                <select
                  value={ordersFilter}
                  onChange={e => setOrdersFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    background: '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <option value="all">All Orders</option>
                  <option value="pending">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="paid">Paid</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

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
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Order #</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>School</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Plan & Term</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Headcount</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Amount</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Date</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: '#334155' }}>
                          #{o.order_number}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <strong>{o.school_name}</strong>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <span style={{ fontWeight: 600, color: '#4338ca' }}>{o.plan_name}</span>
                          <span style={{ fontSize: 11, color: '#64748b', marginLeft: 6 }}>
                            ({o.billing_months} {o.billing_months === 1 ? 'Month' : 'Months'}
                            {Number(o.discount_percentage) > 0 ? ` • ${o.discount_percentage}% off` : ''})
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <strong>{o.student_count}</strong> seats
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <strong style={{ color: '#059669', fontSize: 14 }}>
                            {o.currency === 'USD' ? `$${o.amount}` : `Rs ${Number(o.amount).toLocaleString()}`}
                          </strong>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <span style={{
                            padding: '3px 9px',
                            borderRadius: 10,
                            fontSize: 11,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            background: (o.status === 'approved' || o.status === 'paid') ? '#ecfdf5' : (o.status === 'pending' ? '#fffbeb' : '#fef2f2'),
                            color: (o.status === 'approved' || o.status === 'paid') ? '#059669' : (o.status === 'pending' ? '#d97706' : '#dc2626'),
                            border: `1px solid ${(o.status === 'approved' || o.status === 'paid') ? '#a7f3d0' : (o.status === 'pending' ? '#fde68a' : '#fecaca')}`,
                          }}>
                            {o.status}
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: 12, color: '#64748b' }}>
                          {new Date(o.created_at).toLocaleDateString()}
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                            {o.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setOrderActionModal({ order: o, type: 'approve' })}
                                  style={{
                                    background: '#059669',
                                    color: '#ffffff',
                                    border: 'none',
                                    padding: '5px 10px',
                                    borderRadius: 6,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setOrderActionModal({ order: o, type: 'reject' })}
                                  style={{
                                    background: '#ef4444',
                                    color: '#ffffff',
                                    border: 'none',
                                    padding: '5px 10px',
                                    borderRadius: 6,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setReceiptModalOrder(o)}
                              style={{
                                background: '#f1f5f9',
                                color: '#334155',
                                border: '1px solid #cbd5e1',
                                padding: '5px 10px',
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 500,
                                cursor: 'pointer',
                              }}
                            >
                              Receipt
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                          No orders found matching this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: PLAN CHANGE & 2-DAY REFUND REQUESTS */}
        {/* ============================================================== */}
        {activeTab === 'refunds' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  Plan Change & 2-Day Refund Policy Queue
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                  Review subscriber refund requests submitted within 48 hours of purchase. Verify destination bank details, execute payout, and approve to reset subscription.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={loadRefundRequests}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={14} className={loadingRefunds ? 'spin' : ''} /> Refresh Queue
                </button>
              </div>
            </div>

            {/* Quick KPI Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
              marginBottom: 20
            }}>
              <div style={{ background: '#ffffff', padding: '16px 20px', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Total Refund Requests</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>{refundRequests.length}</div>
              </div>
              <div style={{ background: '#ffffff', padding: '16px 20px', borderRadius: 12, border: '1px solid #fde68a' }}>
                <div style={{ fontSize: 12, color: '#d97706', fontWeight: 600, textTransform: 'uppercase' }}>Pending Admin Review</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#d97706', marginTop: 4 }}>
                  {refundRequests.filter(r => r.status === 'pending').length}
                </div>
              </div>
              <div style={{ background: '#ffffff', padding: '16px 20px', borderRadius: 12, border: '1px solid #a7f3d0' }}>
                <div style={{ fontSize: 12, color: '#059669', fontWeight: 600, textTransform: 'uppercase' }}>Approved & Refunded</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#059669', marginTop: 4 }}>
                  {refundRequests.filter(r => r.status === 'approved').length}
                </div>
              </div>
              <div style={{ background: '#ffffff', padding: '16px 20px', borderRadius: 12, border: '1px solid #fecaca' }}>
                <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 600, textTransform: 'uppercase' }}>Rejected</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#dc2626', marginTop: 4 }}>
                  {refundRequests.filter(r => r.status === 'rejected').length}
                </div>
              </div>
            </div>

            {/* Refund Requests Table */}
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
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>School</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Order #</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Plan & Amount</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Intended Change</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Reason</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Receiving Bank / Wallet</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600 }}>Date</th>
                      <th style={{ padding: '14px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refundRequests.map((r) => (
                      <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '14px 16px' }}>
                          <strong>{r.school_name}</strong>
                          <span style={{ fontSize: 11, color: '#64748b', marginLeft: 6 }}>({r.school_code})</span>
                        </td>
                        <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: '#334155' }}>
                          #{r.order_number}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <span style={{ fontWeight: 600, color: '#4338ca' }}>{r.plan_name}</span>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#059669', marginTop: 2 }}>
                            {r.order_amount} {r.currency}
                          </div>
                        </td>
                        <td style={{ padding: '14px 16px', maxWidth: 180 }}>
                          <span style={{ fontSize: 12, color: '#1e293b', fontWeight: 500 }}>
                            {r.intended_change || 'Package cancellation / switch'}
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', maxWidth: 200 }}>
                          <span style={{ fontSize: 12, color: '#475569' }} title={r.reason}>
                            {r.reason}
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', background: '#f8fafc', borderRadius: 8 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{r.bank_name || 'Bank Account'}</div>
                          <div style={{ fontSize: 11, color: '#475569', marginTop: 1 }}>Title: {r.account_title}</div>
                          <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#2563eb', marginTop: 1 }}>{r.account_number}</div>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <span style={{
                            padding: '3px 9px',
                            borderRadius: 10,
                            fontSize: 11,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            background: r.status === 'approved' ? '#ecfdf5' : (r.status === 'pending' ? '#fffbeb' : '#fef2f2'),
                            color: r.status === 'approved' ? '#059669' : (r.status === 'pending' ? '#d97706' : '#dc2626'),
                            border: `1px solid ${r.status === 'approved' ? '#a7f3d0' : (r.status === 'pending' ? '#fde68a' : '#fecaca')}`,
                          }}>
                            {r.status === 'approved' ? 'Approved & Refunded' : r.status === 'pending' ? 'Pending Review' : 'Rejected'}
                          </span>
                          {r.refund_transaction_reference && (
                            <div style={{ fontSize: 10, color: '#059669', fontFamily: 'monospace', marginTop: 3 }}>
                              Ref: {r.refund_transaction_reference}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px', fontSize: 12, color: '#64748b' }}>
                          {new Date(r.created_at).toLocaleDateString()}
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                          {r.status === 'pending' ? (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundActionModal({ req: r, type: 'approve' });
                                  setRefundAdminNotes('');
                                  setRefundTxRef('');
                                }}
                                style={{
                                  background: '#059669',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '5px 12px',
                                  borderRadius: 6,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Approve Refund
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundActionModal({ req: r, type: 'reject' });
                                  setRefundAdminNotes('');
                                  setRefundTxRef('');
                                }}
                                style={{
                                  background: '#ef4444',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: 11, color: '#94a3b8' }}>Processed</span>
                          )}
                        </td>
                      </tr>
                    ))}

                    {refundRequests.length === 0 && (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                          No plan change or refund requests in queue.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 5: GOVERNANCE & SECURITY (SUPPORT ACCESS & INVITATIONS) */}
        {/* ============================================================== */}
        {activeTab === 'security' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 20 }}>
              {/* Support Grants */}
              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: '#0f172a' }}>Audited Support-Access Grants</h3>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>Authorized temporary support sessions into tenant records</p>
                  </div>
                  <ShieldCheck size={18} color="#059669" />
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Tenant</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Support User</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Valid Until</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grants.map((g) => (
                        <tr key={g.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '8px 10px' }}><strong>{g.school_name || g.organisation_name}</strong></td>
                          <td style={{ padding: '8px 10px' }}>{g.granted_to}</td>
                          <td style={{ padding: '8px 10px' }}>{new Date(g.expires_at).toLocaleDateString()}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right' }}>
                            {g.is_valid && (
                              <button
                                type="button"
                                onClick={() => handleRevokeGrant(g.id)}
                                style={{ background: 'transparent', color: '#dc2626', border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 600 }}
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {grants.length === 0 && (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', padding: '24px 10px', color: '#94a3b8' }}>
                            No active support grants on record.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* User Invitations */}
              <div style={{
                background: '#ffffff',
                borderRadius: 12,
                padding: '20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: '#0f172a' }}>Admin Invitations</h3>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748b' }}>Generate secure onboarding links for administrators and teachers</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setGeneratedInviteLink(''); setInviteModal(true); }}
                    style={{
                      background: '#4338ca',
                      color: '#ffffff',
                      border: 'none',
                      padding: '6px 12px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    + Issue Invitation
                  </button>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Email</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Role</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invites.map((inv) => (
                        <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '8px 10px' }}><strong>{inv.email}</strong></td>
                          <td style={{ padding: '8px 10px' }}>
                            <span style={{ padding: '2px 6px', borderRadius: 4, background: '#e0e7ff', color: '#4338ca', fontSize: 10, fontWeight: 600 }}>
                              {inv.role}
                            </span>
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <span style={{ color: inv.is_used ? '#059669' : '#d97706', fontWeight: 600 }}>
                              {inv.is_used ? 'Accepted' : 'Pending'}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {invites.length === 0 && (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', padding: '24px 10px', color: '#94a3b8' }}>
                            No invitations issued.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 6: PUBLIC DIRECTORY & LEADERBOARD GOVERNANCE               */}
        {/* ============================================================== */}
        {activeTab === 'public_directory' && (
          <AdminPublicDirectoryTab notify={sendNotification} />
        )}

        {activeTab === 'landing_plans' && (
          <LandingAndPlansAdminTab notify={sendNotification} />
        )}
            </div>
          </section>

          <footer style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 20, fontSize: 10, color: '#94a3b8' }}>
            <span>© {new Date().getFullYear()} Optimus Orien · Owner Console</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={12} /> Restricted administrative workspace
            </span>
          </footer>
        </main>
      </div>

      <OwnerThemeStudio
        isOpen={themeStudioOpen}
        onClose={() => setThemeStudioOpen(false)}
        themeState={themeState}
        activeProfile={activeProfile}
        onSetAudience={setAudience}
        onSetFill={setFill}
        onSelectPalette={selectPalette}
        onSetCustomColor={setCustomColor}
        onReset={resetTheme}
        saveStatus={saveStatus}
        saveError={saveError}
      />

      {/* ============================================================== */}
      {/* MODAL 2: VIEW SCHOOL DETAILS & ACTIVITY TIMELINE MODAL */}
      {/* ============================================================== */}
      {detailsModalSchool && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 720,
            maxHeight: '90vh',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                    {detailsModalSchool.school_name}
                  </h3>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 10,
                    background: '#e0e7ff',
                    color: '#4338ca',
                  }}>
                    {detailsModalSchool.school_code}
                  </span>
                </div>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
                  {detailsModalSchool.organisation_name || 'Independent'} • {detailsModalSchool.city || 'No Location Specified'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsModalSchool(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b', padding: 4 }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
              {loadingSchoolDetail ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
                  <RefreshCw size={24} className="spin" style={{ margin: '0 auto 10px' }} />
                  <div>Loading full school inspection and audit events...</div>
                </div>
              ) : (
                <>
                  {/* KPI Quick Badges */}
                  <div style={{
                    background: '#f8fafc',
                    borderRadius: 12,
                    padding: '14px 18px',
                    border: '1px solid #e2e8f0',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: 12,
                    textAlign: 'center',
                  }}>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Enrolled Students</div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                        {schoolDetailData?.school?.active_students ?? detailsModalSchool.active_students ?? 0}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Classes</div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                        {schoolDetailData?.school?.classes_count ?? detailsModalSchool.classes_count ?? 0}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Staff</div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                        {schoolDetailData?.school?.staff_count ?? detailsModalSchool.staff_count ?? 0}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Plan Tier</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#4338ca', marginTop: 6 }}>
                        {schoolDetailData?.subscription?.plan_name ?? detailsModalSchool.plan_name}
                      </div>
                    </div>
                  </div>

                  {/* Registrant & Account Contact Card */}
                  <div style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: '16px 18px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <Users size={16} color="#4338ca" />
                      <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        Registrant & Administrator Details
                      </h4>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Registered By (Name)</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                          {schoolDetailData?.registered_by?.name || detailsModalSchool.admin_name || 'Not Available'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Admin Username</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                          @{schoolDetailData?.registered_by?.username || detailsModalSchool.admin_username || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Official Contact Email</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                          {schoolDetailData?.registered_by?.email || detailsModalSchool.admin_email || 'No email on record'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Account Role & Date Registered</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                          {schoolDetailData?.registered_by?.role || 'Administrator'} • {
                            (schoolDetailData?.registered_by?.date_joined || detailsModalSchool.registered_at)
                              ? new Date(schoolDetailData?.registered_by?.date_joined || detailsModalSchool.registered_at).toLocaleDateString()
                              : 'Recent'
                          }
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Subscription & Term Status */}
                  <div style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: '16px 18px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <Crown size={16} color="#7c3aed" />
                      <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        Package & Subscription Details
                      </h4>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Assigned Package</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#4338ca', marginTop: 2 }}>
                          {schoolDetailData?.subscription?.plan_name || detailsModalSchool.plan_name}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Subscription Status</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: 8,
                            fontSize: 11,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            background: detailsModalSchool.status === 'active' ? '#ecfdf5' : '#fffbeb',
                            color: detailsModalSchool.status === 'active' ? '#059669' : '#d97706',
                          }}>
                            {schoolDetailData?.subscription?.status || detailsModalSchool.status_display}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Paid Until / Expiry</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
                          {detailsModalSchool.paid_until ? detailsModalSchool.paid_until.substring(0, 10) : 'Open Trial Term'}
                          {detailsModalSchool.days_remaining !== undefined && !detailsModalSchool.is_expired && (
                            <span style={{ fontSize: 11, color: '#059669', marginLeft: 4 }}>
                              ({detailsModalSchool.days_remaining}d remaining)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Activity Timeline ("What he did like pkg etc") */}
                  <div style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: '16px 18px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <History size={16} color="#0284c7" />
                        <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                          Activity History & Package Timeline ({schoolDetailData?.events?.length || detailsModalSchool.events_count || 0} Events)
                        </h4>
                      </div>
                    </div>

                    {(!schoolDetailData?.events || schoolDetailData.events.length === 0) ? (
                      <div style={{ fontSize: 12, color: '#64748b', fontStyle: 'italic', padding: '10px 0' }}>
                        No audit events recorded for this campus yet.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {schoolDetailData.events.map((ev: any) => (
                          <div key={ev.id} style={{
                            display: 'flex',
                            gap: 12,
                            padding: '10px 12px',
                            background: '#f8fafc',
                            borderRadius: 8,
                            border: '1px solid #e2e8f0',
                            fontSize: 12,
                          }}>
                            <div style={{ flexShrink: 0, marginTop: 2 }}>
                              <CheckCircle2 size={15} color="#4338ca" />
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>
                                  {ev.event_type_display || ev.event_type}
                                </span>
                                <span style={{ fontSize: 11, color: '#64748b' }}>
                                  {new Date(ev.created_at).toLocaleString()}
                                </span>
                              </div>
                              <div style={{ color: '#334155', marginTop: 3 }}>
                                {ev.notes || 'Event recorded'}
                              </div>
                              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                                Actor: <strong>{ev.actor_name || 'System'}</strong> {ev.actor_email && `(${ev.actor_email})`}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Offline Subscription Orders (if any) */}
                  {schoolDetailData?.orders && schoolDetailData.orders.length > 0 && (
                    <div style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: 12,
                      padding: '16px 18px',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                        <CreditCard size={16} color="#059669" />
                        <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                          Subscription Orders & Invoices ({schoolDetailData.orders.length})
                        </h4>
                      </div>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                              <th style={{ padding: '6px 8px' }}>Order #</th>
                              <th style={{ padding: '6px 8px' }}>Plan</th>
                              <th style={{ padding: '6px 8px' }}>Duration</th>
                              <th style={{ padding: '6px 8px' }}>Amount</th>
                              <th style={{ padding: '6px 8px' }}>Status</th>
                              <th style={{ padding: '6px 8px' }}>Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {schoolDetailData.orders.map((o: any) => (
                              <tr key={o.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '8px', fontWeight: 600 }}>#{o.order_number}</td>
                                <td style={{ padding: '8px' }}>{o.plan_name}</td>
                                <td style={{ padding: '8px' }}>{o.billing_months} mos</td>
                                <td style={{ padding: '8px', fontWeight: 600, color: '#059669' }}>{o.currency} {o.amount}</td>
                                <td style={{ padding: '8px' }}>
                                  <span style={{
                                    padding: '2px 6px',
                                    borderRadius: 6,
                                    fontSize: 10,
                                    fontWeight: 600,
                                    textTransform: 'uppercase',
                                    background: o.status === 'approved' ? '#ecfdf5' : (o.status === 'pending' ? '#fffbeb' : '#fef2f2'),
                                    color: o.status === 'approved' ? '#059669' : (o.status === 'pending' ? '#d97706' : '#dc2626'),
                                  }}>
                                    {o.status}
                                  </span>
                                </td>
                                <td style={{ padding: '8px', color: '#64748b' }}>{new Date(o.created_at).toLocaleDateString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Action Buttons Footer */}
            <div style={{
              padding: '16px 24px',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <button
                type="button"
                onClick={() => {
                  const s = detailsModalSchool;
                  setDetailsModalSchool(null);
                  setDeleteModalSchool(s);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={13} /> Delete School
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    const s = detailsModalSchool;
                    setDetailsModalSchool(null);
                    handleOpenEditModal(s);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Pencil size={13} /> Edit Details
                </button>

                <button
                  type="button"
                  onClick={() => setDetailsModalSchool(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#64748b',
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2B: EDIT SCHOOL & ADMIN MODAL */}
      {/* ============================================================== */}
      {editModalSchool && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 640,
            maxHeight: '90vh',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                  Edit School & Admin Profile
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
                  Update details for {editModalSchool.school_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalSchool(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEditSchool} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                      School / Campus Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                      Campus Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={editCode}
                      onChange={e => setEditCode(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                      City / Region
                    </label>
                    <input
                      type="text"
                      value={editCity}
                      onChange={e => setEditCity(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                      Organisation Name
                    </label>
                    <input
                      type="text"
                      value={editOrgName}
                      onChange={e => setEditOrgName(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4338ca', textTransform: 'uppercase', marginBottom: 10 }}>
                    Primary Administrator Credentials
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Admin Full Name
                      </label>
                      <input
                        type="text"
                        value={editAdminName}
                        onChange={e => setEditAdminName(e.target.value)}
                        placeholder="John Doe"
                        style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Admin Username
                      </label>
                      <input
                        type="text"
                        value={editAdminUsername}
                        onChange={e => setEditAdminUsername(e.target.value)}
                        placeholder="admin_john"
                        style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                      Admin Official Email
                    </label>
                    <input
                      type="email"
                      value={editAdminEmail}
                      onChange={e => setEditAdminEmail(e.target.value)}
                      placeholder="admin@school.edu"
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                </div>
              </div>

              <div style={{
                padding: '16px 24px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
              }}>
                <button
                  type="button"
                  onClick={() => setEditModalSchool(null)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  style={{
                    padding: '8px 20px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#4338ca',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {savingEdit ? <RefreshCw size={14} className="spin" /> : <Check size={14} />} Save School Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2C: DELETE SCHOOL CONFIRMATION MODAL */}
      {/* ============================================================== */}
      {deleteModalSchool && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 500,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #fee2e2',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #fecaca',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#fef2f2',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} color="#dc2626" />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#991b1b' }}>
                  Delete Institution & Campus
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalSchool(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#991b1b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 24px' }}>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: '#334155', lineHeight: 1.5 }}>
                Are you sure you want to permanently delete <strong>{deleteModalSchool.school_name}</strong> ({deleteModalSchool.school_code})?
              </p>

              <div style={{
                background: '#fff1f2',
                borderRadius: 8,
                padding: '12px 14px',
                border: '1px solid #fecdd3',
                fontSize: 12,
                color: '#9f1239',
                marginBottom: 16,
                lineHeight: 1.5,
              }}>
                <strong>Warning:</strong> This action will permanently remove:
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  <li>All classes, subjects, timetables, and academic enrollments</li>
                  <li>All student & staff profiles and user accounts</li>
                  <li>Attendance logs, exams, and grade history</li>
                  <li>Subscription orders, receipts, and feature configurations</li>
                </ul>
                <div style={{ marginTop: 8, fontWeight: 700 }}>This action is immediate and cannot be undone.</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setDeleteModalSchool(null)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingSchool}
                  onClick={handleConfirmDeleteSchool}
                  style={{
                    padding: '8px 20px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {deletingSchool ? <RefreshCw size={14} className="spin" /> : <Trash2 size={14} />} Confirm Permanent Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: ORDER APPROVE / REJECT CONFIRMATION */}
      {/* ============================================================== */}
      {orderActionModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 500,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: orderActionModal.type === 'approve' ? '#ecfdf5' : '#fef2f2',
            }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: orderActionModal.type === 'approve' ? '#065f46' : '#991b1b' }}>
                {orderActionModal.type === 'approve' ? 'Approve Subscription Order' : 'Reject Subscription Order'}
              </h3>
              <button
                type="button"
                onClick={() => setOrderActionModal(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 24px' }}>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: '#334155' }}>
                Are you sure you want to <strong>{orderActionModal.type}</strong> order #{orderActionModal.order.order_number} for <strong>{orderActionModal.order.school_name}</strong>?
              </p>

              <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 8, fontSize: 12, color: '#475569', marginBottom: 16 }}>
                <div><strong>Plan:</strong> {orderActionModal.order.plan_name} ({orderActionModal.order.billing_months} months)</div>
                <div><strong>Amount:</strong> {orderActionModal.order.currency} {orderActionModal.order.amount}</div>
                <div><strong>Students:</strong> {orderActionModal.order.student_count}</div>
              </div>

              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                Audit Note:
              </label>
              <input
                type="text"
                placeholder={orderActionModal.type === 'approve' ? 'e.g. Bank slip verified against official statement' : 'e.g. Invalid payment reference or receipt unreadable'}
                value={orderActionNote}
                onChange={e => setOrderActionNote(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                  marginBottom: 20,
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setOrderActionModal(null)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOrderAction}
                  disabled={processingOrderAction}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: orderActionModal.type === 'approve' ? '#059669' : '#dc2626',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {processingOrderAction ? 'Processing...' : `Confirm ${orderActionModal.type.toUpperCase()}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3B: PLAN REFUND APPROVE / REJECT MODAL */}
      {/* ============================================================== */}
      {refundActionModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 520,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: refundActionModal.type === 'approve' ? '#ecfdf5' : '#fef2f2',
            }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: refundActionModal.type === 'approve' ? '#065f46' : '#991b1b' }}>
                {refundActionModal.type === 'approve' ? 'Approve & Confirm Plan Refund' : 'Reject Refund Request'}
              </h3>
              <button
                type="button"
                onClick={() => setRefundActionModal(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 24px' }}>
              <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10, fontSize: 12, color: '#475569', marginBottom: 16 }}>
                <div><strong>School:</strong> {refundActionModal.req.school_name} ({refundActionModal.req.school_code})</div>
                <div><strong>Order #:</strong> #{refundActionModal.req.order_number}</div>
                <div><strong>Refund Amount:</strong> {refundActionModal.req.order_amount} {refundActionModal.req.currency}</div>
                <div><strong>Reason:</strong> {refundActionModal.req.reason}</div>
                {refundActionModal.req.intended_change && (
                  <div><strong>Intended Change:</strong> {refundActionModal.req.intended_change}</div>
                )}
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #cbd5e1' }}>
                  <strong>Destination Account:</strong> {refundActionModal.req.bank_name} • {refundActionModal.req.account_title} ({refundActionModal.req.account_number})
                </div>
              </div>

              {refundActionModal.type === 'approve' ? (
                <>
                  <div style={{
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    padding: '10px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    color: '#92400e',
                    marginBottom: 14,
                    lineHeight: 1.4,
                  }}>
                    <strong>Payout Action Required:</strong> Please manually transfer <strong>{refundActionModal.req.order_amount} {refundActionModal.req.currency}</strong> from your bank/wallet (JazzCash / EasyPaisa / Bank Account) to the customer account above, then enter the transaction reference ID below.
                  </div>

                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 5 }}>
                    Bank / Wallet Transfer Reference ID *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TID-202611-99824 or Wire Ref 004812"
                    value={refundTxRef}
                    onChange={e => setRefundTxRef(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      marginBottom: 14,
                      boxSizing: 'border-box',
                    }}
                  />

                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 5 }}>
                    Admin Notes (Optional):
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Dispatched via Meezan Online Banking / JazzCash"
                    value={refundAdminNotes}
                    onChange={e => setRefundAdminNotes(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      marginBottom: 20,
                      boxSizing: 'border-box',
                    }}
                  />
                </>
              ) : (
                <>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 5 }}>
                    Rejection Reason / Notes *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Explain why this request is being rejected..."
                    value={refundAdminNotes}
                    onChange={e => setRefundAdminNotes(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13,
                      marginBottom: 20,
                      boxSizing: 'border-box',
                    }}
                  />
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setRefundActionModal(null)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteRefundAction}
                  disabled={processingRefundAction || (refundActionModal.type === 'approve' && !refundTxRef.trim()) || (refundActionModal.type === 'reject' && !refundAdminNotes.trim())}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: refundActionModal.type === 'approve' ? '#059669' : '#dc2626',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: processingRefundAction ? 'not-allowed' : 'pointer',
                  }}
                >
                  {processingRefundAction ? 'Processing...' : (refundActionModal.type === 'approve' ? 'Confirm & Approve Refund' : 'Confirm Rejection')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: ORDER RECEIPT VIEWER */}
      {/* ============================================================== */}
      {receiptModalOrder && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 520,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
            }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                Subscription Receipt #{receiptModalOrder.order_number}
              </h3>
              <button
                type="button"
                onClick={() => setReceiptModalOrder(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div style={{ fontSize: 28, fontWeight: 800, color: '#059669' }}>
                  {receiptModalOrder.currency === 'USD' ? `$${receiptModalOrder.amount}` : `Rs ${Number(receiptModalOrder.amount).toLocaleString()}`}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  Status: <strong>{receiptModalOrder.status.toUpperCase()}</strong> • Issued on {new Date(receiptModalOrder.created_at).toLocaleDateString()}
                </div>
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', padding: '14px 0', fontSize: 13, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>School / Campus:</span>
                  <strong>{receiptModalOrder.school_name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Subscription Tier:</span>
                  <strong>{receiptModalOrder.plan_name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Duration:</span>
                  <strong>{receiptModalOrder.billing_months} Months</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Enrolled Headcount:</span>
                  <strong>{receiptModalOrder.student_count} Students</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Subtotal:</span>
                  <span>{receiptModalOrder.currency} {receiptModalOrder.subtotal}</span>
                </div>
                {Number(receiptModalOrder.discount_amount) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669' }}>
                    <span>Term Discount ({receiptModalOrder.discount_percentage}%):</span>
                    <span>-{receiptModalOrder.currency} {receiptModalOrder.discount_amount}</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                <button
                  type="button"
                  onClick={() => setReceiptModalOrder(null)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#4338ca',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Close Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: ISSUE INVITATION MODAL */}
      {/* ============================================================== */}
      {inviteModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16,
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 480,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
          }}>
            <div style={{
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
            }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>Issue Admin / Staff Invitation</h3>
              <button
                type="button"
                onClick={() => setInviteModal(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleIssueInvitation} style={{ padding: '20px 24px' }}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                  User Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="admin@school.org"
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                  }}
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                  System Role *
                </label>
                <select
                  value={inviteRole}
                  onChange={e => setInviteRole(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    background: '#ffffff',
                  }}
                >
                  <option value="organisation_admin">Organisation Administrator</option>
                  <option value="school_admin">School Campus Admin</option>
                  <option value="principal">Principal</option>
                  <option value="teacher">Teacher</option>
                </select>
              </div>

              {generatedInviteLink && (
                <div style={{ marginBottom: 16, padding: '12px', background: '#eff6ff', borderRadius: 8, border: '1px solid #bfdbfe' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#1e40af' }}>Share this onboarding link:</div>
                  <input
                    type="text"
                    readOnly
                    value={generatedInviteLink}
                    style={{ width: '100%', fontSize: 11, padding: '6px', marginTop: 4, borderRadius: 4, border: '1px solid #93c5fd' }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setInviteModal(false)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '8px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#4338ca',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Generate Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminLogin({
  onLogin,
  currentUser,
  onGoToApp
}: {
  onLogin: (user: User) => void;
  currentUser?: User | null;
  onGoToApp?: () => void;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const u = await login(username, password);
      const isOwner = Boolean(
        u && (
          u.is_superuser ||
          ['platform_admin', 'owner'].includes(u.role) ||
          (u.is_staff && !u.school && !(u as any).organisation)
        )
      );
      if (!isOwner) {
        setError('Access denied: This account is not a registered Platform Administrator or Website Owner.');
        return;
      }
      onLogin(u);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid owner credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at 50% 20%, #1e1b4b 0%, #0f172a 100%)',
      padding: '24px 16px',
      fontFamily: 'Inter, system-ui, sans-serif',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 440,
        background: '#ffffff',
        borderRadius: 20,
        padding: '36px 32px',
        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.1)',
      }}>
        {/* Top Navigation Row: Home */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <button
            type="button"
            onClick={() => {
              window.history.pushState(null, '', '/');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              padding: '6px 12px',
              fontSize: '0.82rem',
              fontWeight: 600,
              color: '#334155',
              cursor: 'pointer',
            }}
            title="Go to Landing Page (Home)"
          >
            <Home size={14} color="#4338ca" />
            <span>Home (Landing Page)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              window.history.pushState(null, '', '/login');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '0.82rem',
              color: '#6366f1',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            School Login →
          </button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{
            width: 54,
            height: 54,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #312e81 0%, #4338ca 100%)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 16px rgba(67, 56, 202, 0.3)',
            marginBottom: 14,
          }}>
            <ShieldCheck size={30} color="#fbbf24" />
          </div>
          <div style={{
            display: 'inline-block',
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            background: '#e0e7ff',
            color: '#4338ca',
            padding: '3px 10px',
            borderRadius: 12,
            marginBottom: 8,
          }}>
            Website Owner Console
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: '#0f172a' }}>Platform Administration</h2>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b' }}>
            Sign in with website owner credentials to monitor schools, revenues, and manage institutions.
          </p>
        </div>

        {currentUser && (
          <div style={{
            background: '#fef3c7',
            border: '1px solid #fde68a',
            borderRadius: 10,
            padding: '12px 14px',
            marginBottom: 20,
            fontSize: 12,
            color: '#92400e',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0 }} />
              <span>Signed in to school portal as <strong>{currentUser.username}</strong> ({currentUser.role}).</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
              <span style={{ fontSize: 11, color: '#78350f' }}>Website Owner credentials are required for this section.</span>
              {onGoToApp && (
                <button
                  type="button"
                  onClick={onGoToApp}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #d97706',
                    color: '#b45309',
                    padding: '4px 10px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Go to Workspace (/app) →
                </button>
              )}
            </div>
          </div>
        )}

        {error && (
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            padding: '12px 14px',
            borderRadius: 10,
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 20,
          }}>
            <AlertCircle size={16} color="#dc2626" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
              Owner Username / Email
            </label>
            <input
              type="text"
              required
              placeholder="e.g. admin or owner@optimusorien.com"
              value={username}
              onChange={e => setUsername(e.target.value)}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                fontSize: 14,
                outline: 'none',
                background: '#f8fafc',
              }}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
              Security Password
            </label>
            <input
              type="password"
              required
              placeholder="••••••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                fontSize: 14,
                outline: 'none',
                background: '#f8fafc',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: 10,
              border: 'none',
              background: 'linear-gradient(135deg, #312e81 0%, #4338ca 100%)',
              color: '#ffffff',
              fontSize: 14,
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 14px rgba(67, 56, 202, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transition: 'opacity 0.15s ease',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? <RefreshCw size={16} className="spin" /> : <Lock size={16} />}
            {loading ? 'Authenticating...' : 'Sign In as Website Owner'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 24, borderTop: '1px solid #f1f5f9', paddingTop: 18, display: 'flex', justifyContent: 'center', gap: 16 }}>
          <button
            type="button"
            onClick={() => { window.location.href = '/'; }}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748b',
              fontSize: 12,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            ← Public Homepage
          </button>
          {onGoToApp && (
            <button
              type="button"
              onClick={onGoToApp}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#4338ca',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              School Workspace (/app) →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminUnauthorized({ user, onSignOut, onGoToApp }: { user: User; onSignOut: () => void; onGoToApp: () => void }) {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#f8fafc',
      padding: '24px 16px',
      fontFamily: 'Inter, system-ui, sans-serif',
    }}>
      <div style={{
        maxWidth: 480,
        background: '#ffffff',
        borderRadius: 20,
        padding: '36px 32px',
        boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.1)',
        border: '1px solid #e2e8f0',
        textAlign: 'center',
      }}>
        <div style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          background: '#fef2f2',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16,
        }}>
          <ShieldAlert size={30} color="#dc2626" />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: '#0f172a' }}>Platform Owner Access Restricted</h2>
        <p style={{ margin: '10px 0 20px', fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
          You are currently signed in as <strong>{user.username}</strong> ({user.role}). This section is strictly reserved for Website Owners and Platform Administrators.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            onClick={onSignOut}
            style={{
              padding: '12px',
              borderRadius: 10,
              border: 'none',
              background: '#4338ca',
              color: '#ffffff',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Sign In with Website Owner Account
          </button>

          <button
            type="button"
            onClick={() => {
              try { if (onGoToApp) onGoToApp(); } catch {}
              window.location.href = '/app';
            }}
            style={{
              padding: '11px',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Return to School Workspace (/app)
          </button>

          <button
            type="button"
            onClick={() => {
              window.history.pushState(null, '', '/');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
            style={{
              padding: '11px',
              borderRadius: 10,
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#475569',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <Home size={15} color="#4338ca" />
            <span>Go to Landing Page (Home)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

