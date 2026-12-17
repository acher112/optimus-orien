import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Award, Banknote, BarChart3, Bell, BookOpen,
  Briefcase,
  Building2, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft,
  ClipboardCheck, ClipboardList, Download, FileBarChart, GraduationCap,
  HeartHandshake, LayoutDashboard, LogOut, Mail, Megaphone, Menu, MessageSquare, MoreHorizontal,
  Pencil, Plus, Receipt, RefreshCw, Search, Settings2, ShieldCheck, ShieldAlert, SlidersHorizontal,
  Sparkles, Sun, Moon, Trash2, TrendingUp, Upload, UploadCloud, UserCheck, UserRound, Users,
  Wallet, X, AlertCircle, Clock, FileSpreadsheet, KeyRound, PhoneCall, AlertTriangle,
  CreditCard, Lock, Crown, Globe, Home, Palette, Share2, Trophy, Eye,
  FolderOpen, Grid, HelpCircle, Star, Timer, FileText, FolderKanban, DollarSign
} from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, Line, ComposedChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import {
  request, login, register, registerIndependentTeacher, verifyIndependentTeacherEmail, resendIndependentTeacherVerification, logout, list, create, update, destroy,
  createAccount, registerCampus, schoolUsers, updateProfile, forgotPassword, resetPassword,
  type User, type Dashboard, type Resource
} from './api';
import { queryCache } from './queryCache';
import { getCurrencySymbol, formatMoney } from './currency';
import { AVATAR_PRESETS, DEFAULT_AVATAR_URI, getEffectiveAvatar } from './avatarPresets';
import { Avatar } from './components/Avatar';
import { AvatarPicker } from './components/AvatarPicker';
import PlanAndBilling from './PlanAndBilling';
import PaymentResultPage from './PaymentResultPage';
import FeatureLockedScreen from './FeatureLockedScreen';
import RegistrationPlanSelection from './RegistrationPlanSelection';
import PublicHome from './PublicHome';
import { navigate } from './navigation';
const PublicInfoPage = React.lazy(() => import('./landing/PublicInfoPage'));
const SchoolSetup = React.lazy(() => import('./SchoolSetup'));
const Reports = React.lazy(() => import('./Reports'));
import Staff from './Staff';
const RecordPage = React.lazy(() => import('./Record'));
const TeacherPerformancePage = React.lazy(() => import('./TeacherPerformance'));
const Finance = React.lazy(() => import('./Finance'));
const Fees = React.lazy(() => import('./Fees'));
const Salaries = React.lazy(() => import('./Salaries'));
const Examinations = React.lazy(() => import('./Examinations'));
const GradingScalePage = React.lazy(() => import('./GradingScalePage'));
const AcademicQualityIndex = React.lazy(() => import('./AcademicQualityIndex'));
const PlatformOwner = React.lazy(() => import('./PlatformOwner'));
import AdminPortal, { AdminLogin, AdminUnauthorized } from './AdminPortal';
const DataImport = React.lazy(() => import('./DataImport'));
const PublicSchoolsPage = React.lazy(() => import('./public-directory/PublicSchoolsPage'));
const PublicSchoolProfilePage = React.lazy(() => import('./public-directory/PublicSchoolProfilePage'));
const PublicSchoolComparePage = React.lazy(() => import('./public-directory/PublicSchoolComparePage').then(m => ({ default: m.PublicSchoolComparePage })));
const PublicMethodologyPage = React.lazy(() => import('./public-directory/PublicMethodologyPage').then(m => ({ default: m.PublicMethodologyPage })));
const PublicTutorsPage = React.lazy(() => import('./public-directory/PublicTutorsPage'));
const IndependentTeacherLanding = React.lazy(() => import('./landing/IndependentTeacherLanding'));
const LeaderboardView = React.lazy(() => import('./communication/LeaderboardView'));
const CommunityView = React.lazy(() => import('./communication/CommunityView'));
const InboxView = React.lazy(() => import('./communication/InboxView'));
const OnlineAssessmentsView = React.lazy(() => import('./communication/OnlineAssessmentsView'));
const QADiscussionView = React.lazy(() => import('./communication/QADiscussionView').then(m => ({ default: m.QADiscussionView })));
const AchievementsView = React.lazy(() => import('./achievements/AchievementsView'));
import { communicationApi } from './communication/communicationApi';
import MyPerformance from './MyPerformance';
import Communication from './Communication';
import Announcements from './Announcements';
import Timetable from './Timetable';
import StudyMaterials from './StudyMaterials';
import ExportMenu from './ExportMenu';
import Settings from './Settings';
import Permissions from './Permissions';
const StudentsAtRisk = React.lazy(() => import('./StudentsAtRisk'));
const DashboardFinanceChart = React.lazy(() => import('./DashboardFinanceChart'));
import PrincipalHome from './PrincipalHome';
import TeacherHome from './TeacherHome';
import TeacherMyClass from './TeacherMyClass';
import TeacherMySubjects from './TeacherMySubjects';
import { FilterBar, type FilterConfig } from './FilterBar';
import { getStoredTheme, applyTheme, type ThemeMode } from './theme';
import ErrorBoundary from './ErrorBoundary';
import PasswordField from './PasswordField';
import { trackNewTeacherRegistration } from './googleAds';
const AttendanceModule = React.lazy(() => import('./AttendanceModule'));
import { CredentialsReceiptModal, type CredentialsReceiptData } from './CredentialsReceiptModal';
import { UserCredentialsModal } from './UserCredentialsModal';
import { FirstPasswordChangeModal } from './FirstPasswordChangeModal';
import { ALL_CURRICULA } from './CurriculumSelect';
import CurriculumSingleSelect from './CurriculumSingleSelect';
import { StudentHome } from './StudentHome';
import { StudentAttendance } from './StudentAttendance';
import { StudentResults } from './StudentResults';
import { StudentDiscussion } from './StudentDiscussion';
import { StudentProfile } from './StudentProfile';
import StudentProfileModal from './StudentProfileModal';
const PsychologicalEvaluation = React.lazy(() => import('./PsychologicalEvaluation'));
import LongitudinalPerformanceTrends from './LongitudinalPerformanceTrends';
import { IndependentTeacherWorkspace } from './IndependentTeacherWorkspace';
import { IndependentStudentPortal } from './IndependentStudentPortal';
import ParentPortal from './ParentPortal';

function isPurePlatformOwner(u: User | null | undefined): boolean {
  if (!u) return false;
  return Boolean(
    u.is_superuser ||
    ['platform_admin', 'owner'].includes(u.role) ||
    (u.is_staff && !u.school && !(u as any).organisation)
  );
}

const ViewLoadingSkeleton = () => (
  <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
    <div style={{ height: '32px', width: '220px', background: 'var(--border, #e2e8f0)', borderRadius: '6px', opacity: 0.6 }} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
      <div style={{ height: '90px', background: 'var(--border, #e2e8f0)', borderRadius: '8px', opacity: 0.5 }} />
      <div style={{ height: '90px', background: 'var(--border, #e2e8f0)', borderRadius: '8px', opacity: 0.5 }} />
      <div style={{ height: '90px', background: 'var(--border, #e2e8f0)', borderRadius: '8px', opacity: 0.5 }} />
    </div>
    <div style={{ height: '260px', background: 'var(--border, #e2e8f0)', borderRadius: '8px', opacity: 0.4 }} />
  </div>
);
import './style.css';
import './communication/communication.css';
import { getNavColorConfig } from './sidebarColors';

const WORKSPACE_NAV = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Campuses', icon: Building2, adminOnly: true },
  { name: 'Campus setup', icon: Settings2, adminOnly: true },
  { name: 'Academic years', icon: CalendarDays, adminOnly: true },
  { name: 'Classes', icon: Users },
  { name: 'Subjects', icon: BookOpen },
  { name: 'Students', icon: GraduationCap },
  { name: 'Attendance', icon: ClipboardCheck },
  { name: 'Homework', icon: ClipboardList },
  { name: 'Academics', icon: FileBarChart },
  { name: 'Grading Scale', icon: SlidersHorizontal, roles: ['organisation_admin', 'school_admin', 'principal'] },
  { name: 'Examinations', icon: Award, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  { name: 'Academic Quality Index', icon: TrendingUp, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student'] },
  { name: 'Study materials', icon: BookOpen, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student'] },
  { name: 'Student fees', icon: Receipt, roles: ['organisation_admin', 'school_admin'] },
  { name: 'Fee overview', icon: Receipt, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Fee structure', icon: FileSpreadsheet, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Collect fee', icon: UserCheck, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Vouchers', icon: ShieldAlert, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Defaulters', icon: AlertCircle, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Concessions', icon: Sparkles, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Receipts', icon: Receipt, childOf: 'Student fees', roles: ['organisation_admin', 'school_admin'] },
  { name: 'Timetable', icon: CalendarDays, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student'] },
  { name: 'Students at Risk', icon: AlertCircle, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  { name: 'At-risk list', icon: AlertCircle, childOf: 'Students at Risk', roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  { name: 'Risk criteria', icon: SlidersHorizontal, childOf: 'Students at Risk', roles: ['organisation_admin', 'school_admin', 'principal'] },
  { name: 'Review cases', icon: ShieldAlert, childOf: 'Students at Risk', roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  { name: 'Leaderboard', icon: Trophy, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student', 'parent', 'platform_admin', 'owner'] },
  { name: 'Community', icon: Globe, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student', 'parent', 'platform_admin', 'owner'] },
  { name: 'Inbox', icon: MessageSquare, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student', 'parent', 'platform_admin', 'owner'] },
  { name: 'Discussion', icon: MessageSquare, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student', 'parent', 'platform_admin', 'owner'] },
  { name: 'Online Assessments & Quiz Competitions', icon: ClipboardCheck, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student', 'parent', 'platform_admin', 'owner'] },
  { name: 'Achievements', icon: Award, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student', 'parent', 'platform_admin', 'owner'] },
  { name: 'Staff', icon: BriefcaseIcon, roles: ['organisation_admin', 'school_admin', 'principal'] },
  { name: 'Staff Salaries', icon: Banknote, roles: ['organisation_admin', 'school_admin', 'teacher'] },
  { name: 'Finance', icon: Wallet, roles: ['organisation_admin', 'school_admin', 'principal'] },
  { name: 'Announcements', icon: Megaphone, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher', 'student'] },
  { name: 'Data import', icon: UploadCloud, roles: ['organisation_admin', 'school_admin', 'principal'] },
  // Record Group (Spec Part A §A2)
  { name: 'Record', icon: FileSpreadsheet, roles: ['organisation_admin', 'school_admin', 'principal'] },
  // Teacher Performance (Divided into Set Criteria and Evaluation)
  { name: 'Teacher Performance', icon: Award, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  { name: 'Set Criteria', icon: SlidersHorizontal, childOf: 'Teacher Performance', roles: ['organisation_admin', 'school_admin', 'principal'] },
  { name: 'Evaluation', icon: Award, childOf: 'Teacher Performance', roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  // Independent Classroom Ecosystem
  { name: 'Independent Classrooms', icon: Sparkles, roles: ['teacher', 'organisation_admin', 'school_admin', 'principal', 'platform_admin', 'owner'] },
  { name: 'My Independent Classes', icon: BookOpen, roles: ['student'] },
  { name: 'Parent Portal', icon: Users, roles: ['parent', 'organisation_admin', 'school_admin', 'principal', 'platform_admin', 'owner'] },
];

function BriefcaseIcon(props: any) {
  return <Users {...props} />;
}

export function scrollToPageTop() {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    try {
      window.scrollTo(0, 0);
    } catch {}
  }
  try {
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const shell = document.querySelector('.main-shell');
    if (shell) shell.scrollTop = 0;
    const content = document.querySelector('.content');
    if (content) content.scrollTop = 0;
    const app = document.querySelector('.app');
    if (app) app.scrollTop = 0;
  } catch {}
}

export function formatCleanDateTime(val: any): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'string') {
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(val)) {
      try {
        const d = new Date(val);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          }) + ', ' + d.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });
        }
      } catch {
        return val;
      }
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      try {
        const d = new Date(val + 'T00:00:00');
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          });
        }
      } catch {
        return val;
      }
    }
  }
  return String(val);
}

const SYSTEM_NAV = [
  { name: 'Reports', icon: BarChart3, roles: ['organisation_admin', 'school_admin', 'principal', 'teacher'] },
  { name: 'My performance', icon: TrendingUp, roles: ['student'] },
  { name: 'Platform owner', icon: ShieldCheck, superuserOnly: true },
  { name: 'Permissions', icon: KeyRound, roles: ['organisation_admin', 'school_admin', 'principal'] },
  { name: 'Audit log', icon: ShieldCheck, adminOnly: true },
  { name: 'Notifications', icon: Bell },
  { name: 'Settings', icon: Settings2 },
];

const FORBIDDEN_TEACHER_PAGES = [
  'Finance', 'Plan & Billing', 'Student fees', 'Fee overview', 'Fee structure', 'Collect fee',
  'Vouchers', 'Defaulters', 'Concessions', 'Receipts', 'Fees',
  'Staff', 'Staff Salaries', 'Salaries',
  'Campuses', 'Campus setup', 'Academic years',
  'Audit log', 'Permissions', 'Data import', 'Platform owner',
  'Reports', 'Risk criteria', 'Students at Risk', 'At-risk list',
  'Set Criteria', 'Teacher Criteria'
];

const NAV_GROUPS = [
  { sublabel: 'ORGANISATION & CAMPUSES', items: ['Overview', 'Campuses', 'Announcements'] },
  { sublabel: 'ACADEMIC CONFIGURATION', adminLabel: true, items: ['Campus setup', 'Academic years'] },
  { sublabel: 'ACADEMIC STRUCTURE', items: ['Classes', 'Subjects'] },
  {
    sublabel: 'STUDENTS & LEARNING',
    items: [
      'Students', 'Attendance', 'Homework', 'Academics', 'Grading Scale', 'Examinations', 'Academic Quality Index',
      'Study materials', 'Student fees', 'Fee overview', 'Fee structure',
      'Collect fee', 'Vouchers', 'Defaulters', 'Concessions', 'Receipts',
      'Timetable'
    ]
  },
  { sublabel: 'STUDENT SUPPORT', items: ['Students at Risk', 'At-risk list', 'Risk criteria', 'Review cases'] },
  { sublabel: 'RECORD & ARCHIVE', items: ['Record'] },
  { sublabel: 'FACULTY & PERFORMANCE', items: ['Teacher Performance', 'Set Criteria', 'Evaluation'] },
  { sublabel: 'COMMUNICATION & NETWORKING', items: ['Leaderboard', 'Community', 'Inbox', 'Discussion', 'Online Assessments & Quiz Competitions', 'Achievements'] },
  { sublabel: 'PEOPLE & HR', items: ['Staff', 'Staff Salaries'] },
  { sublabel: 'FINANCE & BILLING', items: ['Finance'] },
  { sublabel: 'DATA MANAGEMENT', items: ['Data import'] },
];

// Mapping from navigation page names to minimum required subscription tier
const NAV_ITEM_TIERS: Record<string, 'free' | 'standard' | 'premium'> = {
  // Free tier
  'Overview': 'free',
  'Campuses': 'free',
  'Campus setup': 'free',
  'Academic years': 'free',
  'Classes': 'free',
  'Subjects': 'free',
  'Students': 'free',
  'My Students': 'free',
  'Attendance': 'free',
  'My Attendance': 'free',
  'Academics': 'free',
  'Announcements': 'free',
  'Staff': 'free',
  'Notifications': 'free',
  'Settings': 'free',
  'My Profile': 'free',
  'Profile': 'free',
  'Profile & Security': 'free',
  'Plan & Billing': 'free',
  'My performance': 'free',
  'Platform owner': 'free',
  'My Class': 'free',
  'My Subjects': 'free',
  'My Dashboard': 'free',
  'Results & Progress': 'free',

  // Standard tier additions
  'Communication': 'standard',
  'Leaderboard': 'standard',
  'Community': 'standard',
  'Inbox': 'standard',
  'Discussion': 'standard',
  'Online Assessments & Quiz Competitions': 'standard',
  'Achievements': 'standard',
  'Homework': 'standard',
  'Grading Scale': 'standard',
  'Examinations': 'standard',
  'Academics / Exams': 'standard',
  'Study materials': 'standard',
  'Study Materials': 'standard',
  'Timetable': 'standard',
  'Student fees': 'standard',
  'Fee overview': 'standard',
  'Fee structure': 'standard',
  'Collect fee': 'standard',
  'Vouchers': 'standard',
  'Defaulters': 'standard',
  'Concessions': 'standard',
  'Receipts': 'standard',
  'Fees': 'standard',
  'Student Fees': 'standard',
  'Data import': 'standard',
  'Staff Salaries': 'standard',
  'Finance': 'standard',
  'Reports': 'standard',
  'Permissions': 'standard',

  // Premium tier additions
  'Academic Quality Index': 'premium',
  'Academic Quality (AQI)': 'premium',
  'Psychological Evaluation': 'premium',
  'My Development Profile': 'premium',
  'Students at Risk': 'premium',
  'At-risk list': 'premium',
  'Risk criteria': 'premium',
  'Review cases': 'premium',
  'Review Cases': 'premium',
  'Interventions': 'premium',
  'Audit log': 'premium',

  // Record Module (Part A §A10)
  'Record': 'standard',
  'Record Overview': 'standard',
  'Staff Record': 'standard',
  'Student Record': 'standard',
  'Fees Record': 'standard',
  'Income & Expenses Record': 'premium',
  'Salaries Record': 'premium',

  // Teacher Performance (Part B §B1)
  'Teacher Performance': 'premium',
  'Set Criteria': 'premium',
  'Evaluation': 'premium',
  'Teacher Evaluation': 'premium',
  'Teacher Criteria': 'premium',
};

const NAV_ITEM_FEATURE_KEYS: Record<string, string> = {
  'Homework': 'homework',
  'Grading Scale': 'examinations',
  'Examinations': 'examinations',
  'Academics / Exams': 'examinations',
  'Study materials': 'study_materials',
  'Study Materials': 'study_materials',
  'Timetable': 'timetable',
  'Student fees': 'student_fees',
  'Fee overview': 'student_fees',
  'Fee structure': 'student_fees',
  'Collect fee': 'student_fees',
  'Vouchers': 'student_fees',
  'Defaulters': 'student_fees',
  'Concessions': 'student_fees',
  'Receipts': 'student_fees',
  'Fees': 'student_fees',
  'Student Fees': 'student_fees',
  'Data import': 'data_import',
  'Communication': 'communication_network',
  'Leaderboard': 'leaderboard',
  'Community': 'community',
  'Inbox': 'inbox_chat',
  'Discussion': 'qa_discussions',
  'Online Assessments & Quiz Competitions': 'online_assessments',
  'Achievements': 'achievements_badges',
  'Staff Salaries': 'staff_salaries',
  'Finance': 'finance',
  'Reports': 'reports_standard',
  'Permissions': 'permissions_basic',
  'Academic Quality Index': 'academic_quality_index',
  'Academic Quality (AQI)': 'academic_quality_index',
  'Psychological Evaluation': 'psychological_evaluation',
  'My Development Profile': 'psychological_evaluation',
  'Students at Risk': 'students_at_risk',
  'At-risk list': 'students_at_risk',
  'Risk criteria': 'students_at_risk',
  'Review cases': 'students_at_risk',
  'Review Cases': 'students_at_risk',
  'Interventions': 'interventions',
  'Audit log': 'audit_log',

  // Record Module Feature Keys
  'Record': 'records_overview',
  'Record Overview': 'records_overview',
  'Staff Record': 'records_staff',
  'Student Record': 'records_students',
  'Fees Record': 'records_fees',
  'Income & Expenses Record': 'accounts_ledger',
  'Salaries Record': 'hr_payroll',

  // Teacher Performance Feature Key
  'Teacher Performance': 'teacher_insights',
  'Set Criteria': 'teacher_insights',
  'Evaluation': 'teacher_insights',
  'Teacher Evaluation': 'teacher_insights',
  'Teacher Criteria': 'teacher_insights',
};

// Global toggle to hide plan selection & payment methods from the UI while keeping underlying packages intact
const HIDE_PAYMENT_AND_PLANS = true;

const initials = (name: string) => name.split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
const fmt = (n: number | null | undefined, suffix = '%') => n === null || n === undefined ? '—' : `${n}${suffix}`;
const nice = (s: string) => s.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());

const resourceInfo: Record<string, { api: string; title: string; desc: string; columns: { key: string; label: string }[]; fields: { key: string; label: string; type?: string; required?: boolean }[] }> = {
  Students: {
    api: 'students',
    title: 'Student directory',
    desc: 'A unified view of learners across your authorised campuses.',
    columns: [
      { key: 'name', label: 'Student' },
      { key: 'admission_number', label: 'Admission ID' },
      { key: 'class_name', label: 'Class' },
      { key: 'school_name', label: 'Campus' },
      { key: 'father_name', label: 'Father Name' },
      { key: 'gender', label: 'Gender' },
      { key: 'active', label: 'Status' }
    ],
    fields: [
      { key: 'school', label: 'Campus', required: true },
      { key: 'school_class', label: 'Class', required: true },
      { key: 'first_name', label: 'First name', required: true },
      { key: 'last_name', label: 'Last name', required: true },
      { key: 'admission_number', label: 'Admission number', required: true },
      { key: 'gender', label: 'Gender', required: true },
      { key: 'father_name', label: 'Father name', required: true },
      { key: 'mother_name', label: 'Mother name' },
      { key: 'dob', label: 'Date of birth', type: 'date' },
      { key: 'enrolled_on', label: 'Enrolment date', type: 'date', required: true },
      { key: 'guardian_phone', label: 'Guardian phone' }
    ]
  },
  'Academic years': {
    api: 'years',
    title: 'Academic calendar years',
    desc: 'Define and track campus academic sessions, date spans and cycle states.',
    columns: [
      { key: 'name', label: 'Academic Year' },
      { key: 'school_name', label: 'Campus' },
      { key: 'start_date', label: 'Start date' },
      { key: 'end_date', label: 'End date' },
      { key: 'active', label: 'Status' }
    ],
    fields: [
      { key: 'school', label: 'Campus', required: true },
      { key: 'name', label: 'Academic year name (e.g. 2026-2027)', required: true },
      { key: 'start_date', label: 'Start date', type: 'date', required: true },
      { key: 'end_date', label: 'End date', type: 'date', required: true }
    ]
  },
  Classes: {
    api: 'classes',
    title: 'Classes & cohorts',
    desc: 'Classroom groups, teaching assignments and academic structure.',
    columns: [
      { key: 'name', label: 'Class' },
      { key: 'section', label: 'Section' },
      { key: 'grade_level', label: 'Grade' },
      { key: 'curriculum', label: 'Curriculum' },
      { key: 'teacher_name', label: 'Class teacher' },
      { key: 'school_name', label: 'Campus' },
      { key: 'academic_year_name', label: 'Academic Year' },
      { key: 'active', label: 'Status' }
    ],
    fields: [
      { key: 'name', label: 'Class name', required: true },
      { key: 'section', label: 'Section (e.g. A, B)' },
      { key: 'school', label: 'Campus', required: true },
      { key: 'academic_year', label: 'Academic year', required: true },
      { key: 'grade_level', label: 'Grade level (e.g. Grade 8)' },
      { key: 'curriculum', label: 'Curriculum' },
      { key: 'teacher', label: 'Class teacher' }
    ]
  },
  Subjects: {
    api: 'subjects',
    title: 'Curriculum subjects',
    desc: 'Curriculum learning areas and subject course codes per campus.',
    columns: [
      { key: 'name', label: 'Subject' },
      { key: 'code', label: 'Code' },
      { key: 'school_name', label: 'Campus' },
      { key: 'assigned_class_names', label: 'Assigned Classes' },
      { key: 'active', label: 'Status' }
    ],
    fields: [
      { key: 'school', label: 'Campus', required: true },
      { key: 'code', label: 'Subject code (e.g. ENG, MATH)', required: true },
      { key: 'name', label: 'Subject name', required: true }
    ]
  },
  Academics: {
    api: 'assessments',
    title: 'Academic assessments',
    desc: 'Track tests, marks and assessment publication states.',
    columns: [
      { key: 'title', label: 'Assessment' },
      { key: 'subject_name', label: 'Subject' },
      { key: 'class_name', label: 'Class' },
      { key: 'max_marks', label: 'Max marks' },
      { key: 'published', label: 'Published' }
    ],
    fields: [
      { key: 'title', label: 'Assessment title', required: true },
      { key: 'school_class', label: 'Class', required: true },
      { key: 'subject', label: 'Subject', required: true },
      { key: 'date', label: 'Assessment date', type: 'date', required: true },
      { key: 'max_marks', label: 'Max marks', type: 'number', required: true },
      { key: 'weight', label: 'Weight', type: 'number' }
    ]
  },

  Homework: {
    api: 'homework',
    title: 'Homework & tasks',
    desc: 'Keep assignments and completion review in one place.',
    columns: [
      { key: 'title', label: 'Assignment' },
      { key: 'school_name', label: 'Campus' },
      { key: 'school_class', label: 'Class' },
      { key: 'subject', label: 'Subject' },
      { key: 'due_date', label: 'Due date' }
    ],
    fields: [
      { key: 'school', label: 'Campus', required: true },
      { key: 'school_class', label: 'Class', required: true },
      { key: 'subject', label: 'Subject', required: true },
      { key: 'title', label: 'Title', required: true },
      { key: 'due_date', label: 'Due date', type: 'date', required: true },
      { key: 'description', label: 'Description' }
    ]
  },
  Interventions: {
    api: 'cases',
    title: 'Student support cases',
    desc: 'Turn transparent indicators into compassionate follow-up.',
    columns: [
      { key: 'title', label: 'Case' },
      { key: 'student_name', label: 'Student' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Progress' }
    ],
    fields: [
      { key: 'title', label: 'Case title', required: true },
      { key: 'student', label: 'Student ID', type: 'number', required: true },
      { key: 'reason', label: 'Evidence / reason', required: true },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' }
    ]
  },
  Notifications: {
    api: 'notifications',
    title: 'Notifications',
    desc: 'Updates that matter, without unnecessary noise.',
    columns: [
      { key: 'title', label: 'Message' },
      { key: 'body', label: 'Description' },
      { key: 'read', label: 'Read' },
      { key: 'created_at', label: 'Created' }
    ],
    fields: []
  },
};

export function getNotificationCategory(n: any): {
  id: 'attendance' | 'announcements' | 'billing' | 'academic' | 'community' | 'system';
  label: string;
  badgeColor: string;
  badgeBg: string;
  badgeBorder: string;
  icon: any;
} {
  const t = (n?.title || '').toLowerCase();
  const b = (n?.body || '').toLowerCase();

  if (t.includes('connection') || b.includes('connection request') || b.includes('community')) {
    return {
      id: 'community',
      label: 'Community',
      badgeColor: '#0f766e',
      badgeBg: '#ccfbf1',
      badgeBorder: '#99f6e4',
      icon: Users
    };
  }
  if (t.includes('attendance') || b.includes('attendance') || t.includes('absent') || t.includes('leave')) {
    return {
      id: 'attendance',
      label: 'Attendance',
      badgeColor: '#b45309',
      badgeBg: '#fef3c7',
      badgeBorder: '#fde68a',
      icon: ClipboardCheck
    };
  }
  if (t.includes('payment') || t.includes('plan') || t.includes('fee') || t.includes('billing') || t.includes('receipt') || t.includes('voucher') || b.includes('payment') || b.includes('invoice')) {
    return {
      id: 'billing',
      label: 'Fees & Billing',
      badgeColor: '#15803d',
      badgeBg: '#dcfce7',
      badgeBorder: '#bbf7d0',
      icon: Receipt
    };
  }
  if (t.includes('announcement') || t.includes('important') || t.includes('urgent') || t.includes('broadcast') || b.includes('announcement')) {
    return {
      id: 'announcements',
      label: 'Announcement',
      badgeColor: '#7c3aed',
      badgeBg: '#ede9fe',
      badgeBorder: '#ddd6fe',
      icon: Megaphone
    };
  }
  if (t.includes('exam') || t.includes('result') || t.includes('grade') || t.includes('assessment') || t.includes('academic') || t.includes('test') || t.includes('quiz') || b.includes('marks')) {
    return {
      id: 'academic',
      label: 'Academic & Exam',
      badgeColor: '#2563eb',
      badgeBg: '#dbeafe',
      badgeBorder: '#bfdbfe',
      icon: Award
    };
  }
  return {
    id: 'system',
    label: 'System & General',
    badgeColor: '#475569',
    badgeBg: '#f1f5f9',
    badgeBorder: '#e2e8f0',
    icon: Bell
  };
}

function getSingularTitle(p: string): string {
  if (p === 'Homework') return 'homework';
  if (p === 'Interventions') return 'support case';
  if (p === 'Academic years') return 'academic year';
  if (p === 'Classes') return 'class';
  if (p === 'Subjects') return 'subject';
  if (p === 'Students') return 'student';
  if (p === 'Academics') return 'assessment';
  if (p.endsWith('s')) return p.slice(0, -1).toLowerCase();
  return p.toLowerCase();
}

function getResourceFilterConfigs(
  pageName: string,
  user?: User | null,
  teacherScope?: any,
  refClasses?: any[],
  campuses?: Array<{ id: number; name: string; code?: string; city?: string; principal_name?: string }>
): FilterConfig[] {
  const campusFilter: FilterConfig | null = campuses && campuses.length > 0 ? {
    key: 'school',
    label: 'Campus',
    placeholder: 'All Campuses',
    options: campuses.map(c => ({
      label: `${c.name}${c.principal_name ? ` (Principal: ${c.principal_name})` : ''}`,
      value: String(c.id)
    }))
  } : null;

  switch (pageName) {
    case 'Students': {
      const classOpts = user?.role === 'teacher' && teacherScope?.classes
        ? teacherScope.classes.map((c: any) => ({ label: c.display_name || c.name, value: String(c.id) }))
        : (refClasses || []).map((c: any) => ({ label: c.name, value: String(c.id) }));
      const filters: FilterConfig[] = [];
      if (campusFilter) {
        filters.push(campusFilter);
      }
      if (classOpts.length > 0) {
        filters.push({
          key: 'school_class',
          label: 'Class',
          options: classOpts
        });
      }
      filters.push(
        {
          key: 'gender',
          label: 'Gender',
          options: [
            { label: 'Boy', value: 'male' },
            { label: 'Girl', value: 'female' },
          ]
        },
        {
          key: 'active',
          label: 'Status',
          options: [
            { label: 'Active', value: 'true' },
            { label: 'Inactive', value: 'false' },
          ]
        }
      );
      return filters;
    }
    case 'Classes':
      return [
        ...(campusFilter ? [campusFilter] : []),
        {
          key: 'grade_level',
          label: 'Grade Level',
          options: [
            { label: 'Grade 1', value: 'Grade 1' },
            { label: 'Grade 2', value: 'Grade 2' },
            { label: 'Grade 3', value: 'Grade 3' },
            { label: 'Grade 4', value: 'Grade 4' },
            { label: 'Grade 5', value: 'Grade 5' },
            { label: 'Grade 6', value: 'Grade 6' },
            { label: 'Grade 7', value: 'Grade 7' },
            { label: 'Grade 8', value: 'Grade 8' },
            { label: 'Grade 9', value: 'Grade 9' },
            { label: 'Grade 10', value: 'Grade 10' },
          ]
        },
        {
          key: 'active',
          label: 'Status',
          options: [
            { label: 'Active Session', value: 'true' },
            { label: 'Closed Session', value: 'false' },
          ]
        }
      ];
    case 'Academic years':
      return [
        ...(campusFilter ? [campusFilter] : []),
        {
          key: 'active',
          label: 'Status',
          options: [
            { label: 'Active Session', value: 'true' },
            { label: 'Closed Session', value: 'false' },
          ]
        }
      ];
    case 'Subjects':
      return [
        ...(campusFilter ? [campusFilter] : []),
        {
          key: 'active',
          label: 'Status',
          options: [
            { label: 'Active (Assigned)', value: 'true' },
            { label: 'Inactive (Unassigned)', value: 'false' },
          ]
        }
      ];
    case 'Academics':
      return [
        ...(campusFilter ? [campusFilter] : []),
        {
          key: 'published',
          label: 'Status',
          options: [
            { label: 'Published', value: 'true' },
            { label: 'Draft', value: 'false' },
          ]
        }
      ];
    case 'Attendance':
      return [
        ...(campusFilter ? [campusFilter] : []),
        {
          key: 'status',
          label: 'Status',
          options: [
            { label: 'Present', value: 'present' },
            { label: 'Absent', value: 'absent' },
            { label: 'Late', value: 'late' },
            { label: 'Excused', value: 'excused' },
          ]
        },
        {
          key: 'date',
          label: 'Date',
          type: 'date',
        }
      ];
    case 'Interventions':
      return [
        ...(campusFilter ? [campusFilter] : []),
        {
          key: 'priority',
          label: 'Priority',
          options: [
            { label: 'High Priority', value: 'high' },
            { label: 'Medium Priority', value: 'medium' },
            { label: 'Low Priority', value: 'low' },
          ]
        },
        {
          key: 'status',
          label: 'Progress',
          options: [
            { label: 'Open', value: 'open' },
            { label: 'In Progress', value: 'in_progress' },
            { label: 'Resolved', value: 'resolved' },
            { label: 'Closed', value: 'closed' },
          ]
        }
      ];
    case 'Homework': {
      const classOpts = (refClasses || []).map((c: any) => ({
        label: c.display_name || (c.section ? `${c.name} – ${c.section}` : c.name),
        value: String(c.id)
      }));
      return [
        ...(campusFilter ? [campusFilter] : []),
        ...(classOpts.length > 0 ? [{ key: 'school_class', label: 'Class', options: classOpts }] : [])
      ];
    }
    default:
      return campusFilter ? [campusFilter] : [];
  }
}

const Pill = ({ value }: { value: string | boolean | undefined }) => {
  const text = typeof value === 'boolean' ? (value ? 'Active' : 'Inactive') : nice(String(value || '—'));
  const tone = /resolved|completed|present|active|published|true/i.test(text) ? 'green' : /high|absent|overdue|false/i.test(text) ? 'red' : /medium|in progress|late|monitoring/i.test(text) ? 'amber' : 'purple';
  return <span className={'pill ' + tone}><span className="pill-dot" />{text}</span>;
};

function App() {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem('optimus_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [currentPathname, setCurrentPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : ''
  );
  const [currentSearch, setCurrentSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );

  useEffect(() => {
    const handleLocationChange = () => {
      const p = window.location.pathname.toLowerCase();
      setCurrentPathname(window.location.pathname);
      setCurrentSearch(window.location.search);
      if (p.includes('billing/success')) setPage('PaymentSuccess');
      else if (p.includes('billing/failed')) setPage('PaymentFailed');
      else if (p.includes('billing/cancel')) setPage('PaymentCancelled');
      else if (p.includes('billing')) setPage('Plan & Billing');
      else if (p.includes('leaderboard')) setPage('Leaderboard');
      else if (p.includes('community')) setPage('Community');
      else if (p.includes('inbox') || p.includes('messages')) setPage('Inbox');
      else if (p.includes('discussion') || p.includes('qa')) setPage('Discussion');
      else if (p.includes('assessment') || p.includes('quiz')) setPage('Online Assessments & Quiz Competitions');
      else if (p.includes('achievement') || p.includes('badge')) setPage('Achievements');
      else if (p.includes('communication')) setPage('Leaderboard');
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('optimus_navigate', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('optimus_navigate', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      try {
        localStorage.removeItem('optimus_user');
        localStorage.removeItem('optimus_active_campus_id');
        localStorage.removeItem('optimus_subscription');
        localStorage.removeItem('optimus_entitlements');
        sessionStorage.clear();
        queryCache.clear();
      } catch {}
      setUser(null);
      setError('');
      if (typeof window !== 'undefined') {
        const path = window.location.pathname;
        // Only redirect to login if user is inside protected internal workspace (/app)
        if (path === '/app' || path.startsWith('/app/')) {
          window.history.replaceState(null, '', '/login');
          setCurrentPathname('/login');
          setCurrentSearch('');
        }
      }
    };
    window.addEventListener('optimus:session-expired', handleSessionExpired);
    return () => window.removeEventListener('optimus:session-expired', handleSessionExpired);
  }, []);

  const [teacherScope, setTeacherScope] = useState<any>(null);

  useEffect(() => {
    if (user?.role === 'teacher') {
      request<any>('teacher/scope/').then(res => {
        setTeacherScope(res);
      }).catch(() => {});
    } else {
      setTeacherScope(null);
    }
  }, [user]);

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const path = window.location.pathname;
    const search = window.location.search;
    const isAuth = path === '/login' || path === '/register' || path === '/signin' ||
      search.includes('tab=register') || search.includes('tab=signin') || search.includes('tab=forgot');
    if (isAuth) return false;
    const isAdmin = path === '/admin' || path.startsWith('/admin');
    if (isAdmin) return false;
    const isPublic = path === '/' || path === '' ||
      path.startsWith('/about') || path.startsWith('/privacy') || path.startsWith('/terms') ||
      path.startsWith('/contact') || path.startsWith('/platform') || path.startsWith('/portals') ||
      path.startsWith('/schools');
    if (isPublic) return false;
    try {
      if (localStorage.getItem('optimus_user')) return false;
    } catch {}
    return true;
  });
  const [page, setPage] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase();
        if (p.includes('billing/success')) return 'PaymentSuccess';
        if (p.includes('billing/failed')) return 'PaymentFailed';
        if (p.includes('billing/cancel')) return 'PaymentCancelled';
        if (p.includes('billing')) return 'Plan & Billing';
        if (p.includes('leaderboard')) return 'Leaderboard';
        if (p.includes('community')) return 'Community';
        if (p.includes('inbox') || p.includes('messages')) return 'Inbox';
        if (p.includes('discussion') || p.includes('qa')) return 'Discussion';
        if (p.includes('assessment') || p.includes('quiz')) return 'Online Assessments & Quiz Competitions';
        if (p.includes('achievement') || p.includes('badge')) return 'Achievements';
        if (p.includes('communication')) return 'Leaderboard';
      }
      const storedUserStr = localStorage.getItem('optimus_user');
      if (storedUserStr) {
        const u = JSON.parse(storedUserStr);
        if (HIDE_PAYMENT_AND_PLANS && u?.id) {
          try { localStorage.removeItem(`optimus_pending_plan_${u.id}`); } catch {}
        } else if (u?.id && localStorage.getItem(`optimus_pending_plan_${u.id}`) === 'true') {
          return 'PlanSelection';
        }
      }
    } catch {}
    return 'Overview';
  });
  const [inboxUnreadCount, setInboxUnreadCount] = useState<number>(0);

  const [dash, setDash] = useState<Dashboard | null>(null);
  const [records, setRecords] = useState<Resource[]>([]);
  const [resourceFilters, setResourceFilters] = useState<Record<string, any>>({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [receiptData, setReceiptData] = useState<CredentialsReceiptData | null>(null);
  const [credentialsStudentId, setCredentialsStudentId] = useState<number | null>(null);
  const [credentialsUserId, setCredentialsUserId] = useState<number | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(Boolean(user?.must_change_password && user?.role !== 'student'));

  useEffect(() => {
    if (user?.must_change_password && user?.role !== 'student') {
      setMustChangePassword(true);
    } else {
      setMustChangePassword(false);
    }
  }, [user]);
  const [modal, setModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Resource | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const [dark, setDark] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [campusDropdownOpen, setCampusDropdownOpen] = useState(false);
  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({});
  const [subjectAssignedClasses, setSubjectAssignedClasses] = useState<number[]>([]);
  const [assignClassSubjectsModalOpen, setAssignClassSubjectsModalOpen] = useState(false);
  const [selectedClassForSubjects, setSelectedClassForSubjects] = useState<number | null>(null);
  const [selectedClassCampusId, setSelectedClassCampusId] = useState<number | null>(null);
  const [classAssignedSubjectIds, setClassAssignedSubjectIds] = useState<number[]>([]);
  const [classAvailableSubjects, setClassAvailableSubjects] = useState<Array<{ id: number; name: string; code?: string }>>([]);
  const [loadingClassSubjects, setLoadingClassSubjects] = useState(false);
  const [savingClassSubjects, setSavingClassSubjects] = useState(false);
  const [subjectFilterQuery, setSubjectFilterQuery] = useState('');

  const toggleDropdown = (name: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setOpenDropdowns(prev => ({
      ...prev,
      [name]: !prev[name]
    }));
  };
  const isSingleCampusRole = !!user && ['principal', 'school_admin', 'teacher', 'student'].includes(user.role);
  const [campuses, setCampuses] = useState<Array<{ id: number; name: string; code?: string; city?: string; principal_name?: string }>>([]);
  const [activeCampusId, setActiveCampusId] = useState<number | null>(() => {
    if (user && ['principal', 'school_admin', 'teacher', 'student'].includes(user.role)) {
      return user.school || null;
    }
    try {
      const saved = localStorage.getItem('optimus_active_campus_id');
      if (saved) {
        const id = Number(saved);
        if (!isNaN(id) && id > 0) return id;
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    if (user && isSingleCampusRole && user.school && activeCampusId !== user.school) {
      setActiveCampusId(user.school);
    }
  }, [isSingleCampusRole, user, activeCampusId]);

  const [subscription, setSubscription] = useState<any>(() => {
    try {
      const cached = localStorage.getItem('optimus_subscription');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [entitlements, setEntitlements] = useState<any>(() => {
    try {
      const cached = localStorage.getItem('optimus_entitlements');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const fetchSubscription = useCallback(async () => {
    if (!user) return;
    try {
      const campusQs = activeCampusId ? `?school=${activeCampusId}` : '';
      const [subRes, entRes] = await Promise.all([
        request<any>(`subscription/current/${campusQs}`).catch(() => null),
        request<any>(`subscription/entitlements/${campusQs}`).catch(() => null)
      ]);
      if (subRes) {
        setSubscription(subRes);
        try { localStorage.setItem('optimus_subscription', JSON.stringify(subRes)); } catch {}
      }
      if (entRes) {
        setEntitlements(entRes);
        try { localStorage.setItem('optimus_entitlements', JSON.stringify(entRes)); } catch {}
      }
    } catch {
      // unscoped or platform admin
    }
  }, [user, activeCampusId]);

  useEffect(() => {
    if (user) {
      fetchSubscription();
    }
  }, [user, fetchSubscription]);

  const [billingFocusPlan, setBillingFocusPlan] = useState<'all' | 'premium'>('all');

  const orgPlan = useMemo<'free' | 'standard' | 'premium' | 'custom'>(() => {
    if (HIDE_PAYMENT_AND_PLANS) return 'custom';
    if (user?.role === 'platform_admin' && !user?.school && !activeCampusId) return 'custom';
    const subStatus = (subscription?.status || entitlements?.status || '').toLowerCase();
    if (subStatus === 'expired' || subStatus === 'suspended' || subStatus === 'cancelled' || subStatus === 'no_plan') {
      return 'free';
    }
    // Date-based expiry check for future trials or expired subscriptions
    if (subscription?.trial_ends_at && new Date(subscription.trial_ends_at) < new Date()) {
      return 'free';
    }
    if (subscription?.trial_until && new Date(subscription.trial_until) < new Date()) {
      return 'free';
    }
    if (subscription?.paid_until && new Date(subscription.paid_until) < new Date() && subStatus !== 'past_due') {
      return 'free';
    }
    const tier = (entitlements?.effective_tier || entitlements?.plan || subscription?.plan?.code || '').toLowerCase();
    if (tier.includes('custom')) return 'custom';
    if (tier.includes('premium')) return 'premium';
    if (tier.includes('standard')) return 'standard';
    return 'free';
  }, [user, entitlements, subscription, activeCampusId]);
  const isFreePlan = HIDE_PAYMENT_AND_PLANS ? false : (orgPlan === 'free');

  useEffect(() => {
    if (!user) return;
    if (!user.is_independent && orgPlan === 'free' && !(user.role === 'platform_admin' && !user.school && !activeCampusId)) {
      setInboxUnreadCount(0);
      return;
    }
    const updateInboxUnread = () => {
      communicationApi.getInboxUnreadCount()
        .then(res => setInboxUnreadCount(res.unread_count || 0))
        .catch(() => {});
    };
    updateInboxUnread();
    const interval = setInterval(updateInboxUnread, 12000);
    window.addEventListener('optimus:refresh-inbox-unread', updateInboxUnread);
    return () => {
      clearInterval(interval);
      window.removeEventListener('optimus:refresh-inbox-unread', updateInboxUnread);
    };
  }, [user, orgPlan, activeCampusId]);

  const isFeatureUnlocked = useCallback((key: string) => {
    // When plans/payments are hidden, all features remain unlocked without paywall gates
    if (HIDE_PAYMENT_AND_PLANS) {
      return true;
    }

    // 1. Platform superadmin without school assignment bypasses tenant feature gating
    if (user?.role === 'platform_admin' && !user?.school && !activeCampusId) {
      return true;
    }

    // 2. CRITICAL HIERARCHY RULE: Premium and Custom plans have 100% UNRESTRICTED access to ALL features (Standard + Premium + Free)
    if (orgPlan === 'custom' || orgPlan === 'premium') {
      return true;
    }

    // 3. Standard plan has access to all standard and free features, but NOT premium-only features
    const premiumOnlyKeys = [
      'finance_dashboard', 'salary_exports', 'academic_quality_index', 'aqi', 'aqi_history',
      'psychological_evaluation', 'psych_eval', 'students_at_risk', 'interventions', 'early_intervention',
      'audit_log', 'audit_log_viewer',
      'permissions_custom_roles', 'reports_drilldown_exports'
    ];

    if (orgPlan === 'standard') {
      if (premiumOnlyKeys.includes(key)) {
        return false;
      }
      return true;
    }

    // 4. Server-provided entitlements check (for free/trial accounts)
    if (entitlements && entitlements.features) {
      const feat = entitlements.features[key];
      if (feat !== undefined) {
        return Boolean(feat.is_unlocked);
      }
      const ALIASES: Record<string, string> = {
        'finance': 'accounts_ledger',
        'accounts_ledger': 'finance',
        'staff_salaries': 'hr_payroll',
        'hr_payroll': 'staff_salaries',
      };
      const aliasKey = ALIASES[key];
      if (aliasKey && entitlements.features[aliasKey] !== undefined) {
        return Boolean(entitlements.features[aliasKey].is_unlocked);
      }
    }

    // 5. Basic access list allowed on no_plan or free trial
    const basicList = [
      'school_setup', 'people_accounts', 'authentication', 'password_change',
      'profile_view', 'subscription_management', 'order_submission',
      'support_contact', 'compliance_export', 'english_urdu',
      'overview', 'campuses', 'campus_setup', 'academic_years', 'classes',
      'subjects', 'students', 'attendance_basic', 'academics_basic',
      'announcements', 'staff_basic', 'reports_basic', 'notifications',
      'settings', 'plan_billing'
    ];
    return basicList.includes(key);
  }, [user, entitlements, subscription, activeCampusId, orgPlan]);

  const getNavBadge = useCallback((name: string): { tier: 'standard' | 'premium'; label: string } | null => {
    if (HIDE_PAYMENT_AND_PLANS) {
      return null;
    }
    // Only platform superadmin without any school assignment bypasses tenant feature gating
    if (user?.role === 'platform_admin' && !user?.school && !activeCampusId) {
      return null;
    }
    // Custom or premium plans unlock all features across the system
    if (orgPlan === 'custom' || orgPlan === 'premium') {
      return null;
    }

    const featKey = NAV_ITEM_FEATURE_KEYS[name];
    if (featKey && isFeatureUnlocked(featKey)) {
      return null;
    }

    const requiredTier = NAV_ITEM_TIERS[name] || 'free';
    if (requiredTier === 'free') {
      return null;
    }

    // If user is on standard plan:
    if (orgPlan === 'standard') {
      // Standard features are unlocked; only premium features show paid Crown + Premium
      if (requiredTier === 'premium') {
        return { tier: 'premium', label: 'Premium' };
      }
      return null;
    }

    // If user is on free plan:
    // Both standard and premium features show their required tier badge with paid Crown icon
    if (requiredTier === 'premium') {
      return { tier: 'premium', label: 'Premium' };
    }
    if (requiredTier === 'standard') {
      return { tier: 'standard', label: 'Standard' };
    }

    return null;
  }, [user, activeCampusId, orgPlan, isFeatureUnlocked]);

  const handleSignOut = useCallback(async () => {
    try {
      localStorage.removeItem('optimus_active_campus_id');
      localStorage.removeItem('optimus_user');
      localStorage.removeItem('optimus_auth_scope');
      localStorage.removeItem('optimus_subscription');
      localStorage.removeItem('optimus_entitlements');
      sessionStorage.clear();
      queryCache.clear();
    } catch {}

    // Complete state reset across users for zero cross-tenant/account leakage
    setActiveCampusId(null);
    setCampuses([]);
    setSubscription(null);
    setEntitlements(null);
    setProfileMenuOpen(false);
    setCampusDropdownOpen(false);
    setOpenDropdowns({});
    setShowNotifications(false);
    setPage('Overview');
    setModal(false);
    setEditModal(false);
    setEditingRecord(null);

    try {
      await logout();
    } catch {}
    setUser(null);
  }, []);

  const [form, setForm] = useState<Record<string, string>>({});
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState('All');
  const [saving, setSaving] = useState(false);
  const [dueDateMode, setDueDateMode] = useState<'standard' | 'custom'>('standard');
  const [customDueDate, setCustomDueDate] = useState<string>('');
  const [dynamicCharges, setDynamicCharges] = useState<Array<{ id: string; name: string; amount: string }>>([]);
  const [editDueDateMode, setEditDueDateMode] = useState<'standard' | 'custom'>('standard');
  const [editCustomDueDate, setEditCustomDueDate] = useState<string>('');
  const [editDynamicCharges, setEditDynamicCharges] = useState<Array<{ id: string; name: string; amount: string }>>([]);
  const [setupSchool, setSetupSchool] = useState<number | null>(null);
  const [refData, setRefData] = useState<{
    schools: Array<{ id: number; name: string }>;
    years: Array<{ id: number; name: string; school?: number }>;
    teachers: Array<{ id: number; name: string; school_id?: number }>;
    classes: Array<{ id: number; name: string; school?: number }>;
    subjects: Array<{ id: number; name: string; code?: string; school?: number }>;
  }>({ schools: [], years: [], teachers: [], classes: [], subjects: [] });

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const campusDropdownRef = useRef<HTMLDivElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const [accentHex, setAccentHex] = useState(() => getStoredTheme().colorHex);
  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ hex?: string; mode?: ThemeMode; isDark?: boolean }>;
      if (ce.detail?.hex) setAccentHex(ce.detail.hex);
      if (typeof ce.detail?.isDark === 'boolean') {
        setDark(ce.detail.isDark);
      } else if (ce.detail?.mode) {
        const isD = ce.detail.mode === 'dark' || (ce.detail.mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        setDark(isD);
      }
    };
    window.addEventListener('optimus_theme_change', handler);
    return () => window.removeEventListener('optimus_theme_change', handler);
  }, []);

  const [viewStudentId, setViewStudentId] = useState<number | null>(null);
  const [campusPromptModal, setCampusPromptModal] = useState<{
    isOpen: boolean;
    targetPage: string;
    cardLabel: string;
  } | null>(null);

  const handleCardClick = (targetPage: string, cardLabel?: string) => {
    if (isSingleCampusRole) {
      switchPage(targetPage);
      return;
    }
    if (campuses.length > 0) {
      setCampusPromptModal({
        isOpen: true,
        targetPage,
        cardLabel: cardLabel || targetPage
      });
      return;
    }
    switchPage(targetPage);
  };

  useEffect(() => {
    const handleViewStudent = (e: Event) => {
      const ce = e as CustomEvent<{ studentId?: number | string }>;
      if (ce.detail?.studentId) {
        setViewStudentId(Number(ce.detail.studentId));
      }
    };
    window.addEventListener('optimus_view_student_profile', handleViewStudent);
    return () => window.removeEventListener('optimus_view_student_profile', handleViewStudent);
  }, []);

  useEffect(() => {
    const handleNav = (e: Event) => {
      const ce = e as CustomEvent<{ page?: string; focusPlan?: string }>;
      if (ce.detail?.page) {
        if (ce.detail.page === 'Plan & Billing') {
          setBillingFocusPlan(ce.detail.focusPlan === 'premium' ? 'premium' : 'all');
        }
        setPage(ce.detail.page);
        scrollToPageTop();
      }
    };
    window.addEventListener('optimus_navigate', handleNav);
    return () => window.removeEventListener('optimus_navigate', handleNav);
  }, []);

  // Close menus and sidebar when clicking outside
  useEffect(() => {
    const clickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (campusDropdownRef.current && !campusDropdownRef.current.contains(e.target as Node)) {
        setCampusDropdownOpen(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (sidebarRef.current && !sidebarRef.current.contains(e.target as Node)) {
        setSidebar(false);
        setOpenDropdowns({});
      }
    };
    document.addEventListener('mousedown', clickOutside);
    return () => document.removeEventListener('mousedown', clickOutside);
  }, []);

  const [popNotifs, setPopNotifs] = useState<Array<{ id: string | number; title: string; body: string; created_at?: string; is_announcement?: boolean; priority?: string }>>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  const fetchHeaderNotifications = useCallback(async () => {
    if (!user) return;
    setLoadingNotifs(true);
    try {
      const [notifList, annList] = await Promise.all([
        list<any>('notifications/').catch(() => []),
        request<any>('announcements/').then(r => r?.results || []).catch(() => [])
      ]);

      const items: Array<{ id: string | number; title: string; body: string; created_at?: string; is_announcement?: boolean; priority?: string }> = [];

      (annList || []).slice(0, 5).forEach((a: any) => {
        items.push({
          id: `ann-${a.id}`,
          title: a.title,
          body: a.content || '',
          created_at: a.created_at,
          is_announcement: true,
          priority: a.priority
        });
      });

      (notifList || []).slice(0, 15).forEach((n: any) => {
        const isAnn = n.title?.toLowerCase().includes('announcement');
        if (!items.some(it => it.title === n.title || it.title === n.title.replace(/^\[.*?\]\s*(Announcement:\s*)?/i, ''))) {
          items.push({
            id: n.id,
            title: n.title,
            body: n.body,
            created_at: n.created_at,
            is_announcement: isAnn,
            priority: n.title?.includes('[URGENT]') ? 'urgent' : n.title?.includes('[IMPORTANT]') ? 'important' : undefined
          });
        }
      });

      items.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
      setPopNotifs(items);
    } catch {
      // ignore
    } finally {
      setLoadingNotifs(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetchHeaderNotifications();
    const timer = window.setInterval(() => {
      fetchHeaderNotifications();
    }, 25000);
    const onFocus = () => fetchHeaderNotifications();
    const onRefresh = () => fetchHeaderNotifications();
    window.addEventListener('focus', onFocus);
    window.addEventListener('optimus:refresh-notifications', onRefresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('optimus:refresh-notifications', onRefresh);
    };
  }, [user, fetchHeaderNotifications]);

  const dynColor = useMemo(() => [accentHex, '#23b7a0', '#f29d50', '#6c9eff', '#e477a1', '#b4a0e9'], [accentHex]);
  const notify = useCallback((msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); }, []);

  useEffect(() => {
    const { mode, color } = getStoredTheme();
    setDark(mode === 'dark' || (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
    applyTheme(mode, color);
    request<User>('auth/me/').then(u => {
      setUser(u);
      try {
        localStorage.setItem('optimus_user', JSON.stringify(u));
      } catch {}
      const scope = (() => { try { return localStorage.getItem('optimus_auth_scope'); } catch { return null; } })();
      if (isPurePlatformOwner(u) && scope === 'admin' && !window.location.pathname.startsWith('/admin')) {
        return;
      }
      if (['principal', 'school_admin', 'teacher', 'student'].includes(u.role)) {
        if (u.school) {
          setActiveCampusId(u.school);
          localStorage.setItem('optimus_active_campus_id', String(u.school));
        } else {
          setActiveCampusId(null);
          localStorage.removeItem('optimus_active_campus_id');
        }
      }
      list<{ id: number; name: string; code?: string; city?: string; principal_name?: string }>('schools').then(scs => {
        setCampuses(scs);
        const saved = localStorage.getItem('optimus_active_campus_id');
        const savedId = saved ? Number(saved) : null;
        if (savedId && scs.some(s => s.id === savedId)) {
          setActiveCampusId(savedId);
        } else if (u.role !== 'organisation_admin' && u.school && scs.some(s => s.id === u.school)) {
          setActiveCampusId(u.school);
          localStorage.setItem('optimus_active_campus_id', String(u.school));
        } else if (scs.length === 1) {
          setActiveCampusId(scs[0].id);
          localStorage.setItem('optimus_active_campus_id', String(scs[0].id));
        } else {
          setActiveCampusId(null);
          localStorage.removeItem('optimus_active_campus_id');
        }
      }).catch(() => {});
      Promise.all([
        list<{ id: number; name: string; school?: number }>('classes/').catch(() => []),
        list<{ id: number; name: string; code?: string; school?: number }>('subjects/').catch(() => [])
      ]).then(([cl, sb]) => {
        setRefData(prev => ({ ...prev, classes: cl, subjects: sb }));
      }).catch(() => {});
    }).catch(() => {
      try {
        localStorage.removeItem('optimus_user');
        localStorage.removeItem('optimus_active_campus_id');
        localStorage.removeItem('optimus_subscription');
        localStorage.removeItem('optimus_entitlements');
      } catch {}
      setUser(null);
      setError('');
      if (typeof window !== 'undefined') {
        const p = window.location.pathname;
        if (p === '/app' || p.startsWith('/app/')) {
          window.history.replaceState(null, '', '/login');
          setCurrentPathname('/login');
          setCurrentSearch('');
        }
      }
    }).finally(() => setLoading(false));
  }, []);

  const load = useCallback(async () => {
    if (!user) return;
    setError('');
    const params = new URLSearchParams();
    const targetSchoolVal = resourceFilters.school;
    const effectiveCampusId = targetSchoolVal !== undefined && targetSchoolVal !== ''
      ? (targetSchoolVal === 'all' ? null : Number(targetSchoolVal))
      : activeCampusId;
    const safeCampusId = (effectiveCampusId && campuses.some(c => c.id === effectiveCampusId)) ? effectiveCampusId : null;
    if (safeCampusId && user.role !== 'student') params.set('school', String(safeCampusId));
    Object.entries(resourceFilters).forEach(([k, v]) => {
      if (k !== 'school' && v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      if (page === 'Overview') {
        if (user.role !== 'teacher' && !user.is_independent) {
          const campusQs = safeCampusId ? `?school=${safeCampusId}` : '';
          try {
            setDash(await request<Dashboard>(`dashboard/${campusQs}`));
          } catch (dashErr: any) {
            console.error('Failed to load dashboard:', dashErr);
            setDash(prev => prev || {
              counts: { students: 0, schools: campuses.length, classes: 0, open_cases: 0, teachers: 0, employees: 0 },
              stats: { academic_average: null, grade_records: 0, attendance_rate: null, attendance_records: 0 },
              schools: [],
              recent_cases: [],
              recent_students: [],
              attention: 0,
              recent_notifications: []
            });
          }
        }
      } else if (['Reports', 'Campuses', 'Campus setup', 'Audit log', 'Permissions', 'Staff', 'Finance', 'Plan & Billing', 'Student fees', 'Fee overview', 'Fee structure', 'Collect fee', 'Vouchers', 'Defaulters', 'Concessions', 'Receipts', 'Study materials', 'My performance', 'Communication', 'Settings', 'Theme & Colors', 'Examinations', 'Grading Scale', 'Academic Quality Index', 'Timetable', 'Data import', 'Platform owner', 'Students at Risk', 'At-risk list', 'Risk criteria', 'Review cases', 'My Class', 'My Subjects'].includes(page)) {
        // subcomponents handle own data
      } else if (resourceInfo[page]) {
        setRecords(await list<Resource>(`${resourceInfo[page].api}/${qs}`));
      }
      // Also refresh campus list for school-affiliated users
      if (!user.is_independent) {
        list<{ id: number; name: string; code?: string; city?: string; principal_name?: string }>('schools').then(setCampuses).catch(() => {});
      }
    } catch (e: any) {
      const msg = e instanceof Error ? e.message : 'Could not load data';
      if (
        msg.toLowerCase().includes('authentication') ||
        msg.toLowerCase().includes('session') ||
        msg.toLowerCase().includes('not authenticated')
      ) {
        try {
          localStorage.removeItem('optimus_user');
          localStorage.removeItem('optimus_active_campus_id');
          localStorage.removeItem('optimus_subscription');
          localStorage.removeItem('optimus_entitlements');
          queryCache.clear();
        } catch {}
        setUser(null);
        setError('');
        if (typeof window !== 'undefined') {
          const p = window.location.pathname;
          if (p === '/app' || p.startsWith('/app/')) {
            window.history.replaceState(null, '', '/login');
            setCurrentPathname('/login');
            setCurrentSearch('');
          }
        }
        return;
      }
      setError(msg);
    }
  }, [page, user, activeCampusId, campuses, resourceFilters]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    scrollToPageTop();
    const frameId = requestAnimationFrame(() => {
      scrollToPageTop();
    });
    const timerId = setTimeout(() => {
      scrollToPageTop();
    }, 60);
    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
    };
  }, [page]);

  const switchPage = (p: string, initialFilters?: Record<string, any>) => {
    let target = p;
    if (target === 'Fees' || target === 'Student Fees') target = 'Student fees';
    if (target === 'Plan & Billing') {
      setBillingFocusPlan(initialFilters?.focusPlan === 'premium' ? 'premium' : 'all');
    }
    setPage(target);
    setSearch('');
    setFilter('All');
    const filters: Record<string, any> = { ...(initialFilters || {}) };
    if (activeCampusId && filters.school === undefined) {
      filters.school = String(activeCampusId);
    }
    setResourceFilters(filters);
    setSidebar(false);
    scrollToPageTop();
    if (typeof window !== 'undefined') {
      const slugMap: Record<string, string> = {
        'Leaderboard': 'leaderboard',
        'Community': 'community',
        'Inbox': 'inbox',
        'Discussion': 'discussion',
        'Online Assessments & Quiz Competitions': 'assessments',
        'Achievements': 'achievements',
        'Communication': 'communication'
      };
      if (slugMap[target]) {
        try { window.history.pushState(null, '', `/app/${slugMap[target]}`); } catch {}
      }
    }
  };

  const handleResourceFilterChange = useCallback((newFilters: Record<string, any>) => {
    setResourceFilters(newFilters);
    if ('school' in newFilters) {
      if (newFilters.school && newFilters.school !== 'all') {
        const cid = Number(newFilters.school);
        if (!isNaN(cid)) {
          setActiveCampusId(cid);
          try { localStorage.setItem('optimus_active_campus_id', String(cid)); } catch {}
        }
      } else {
        setActiveCampusId(null);
        try { localStorage.removeItem('optimus_active_campus_id'); } catch {}
      }
    } else if (resourceFilters.school && !('school' in newFilters)) {
      setActiveCampusId(null);
      try { localStorage.removeItem('optimus_active_campus_id'); } catch {}
    }
  }, [resourceFilters]);

  const handleResourceFilterClear = useCallback(() => {
    setResourceFilters({});
    if (['organisation_admin', 'school_admin'].includes(user?.role || '')) {
      setActiveCampusId(null);
      try { localStorage.removeItem('optimus_active_campus_id'); } catch {}
    }
  }, [user]);

  const fetchClassSubjects = async (classId: number) => {
    setLoadingClassSubjects(true);
    try {
      const res: any = await request(`classes/${classId}/subjects/`);
      setClassAssignedSubjectIds(res.assigned_subject_ids || []);
      setClassAvailableSubjects(res.available_subjects || []);
    } catch {
      const currentCampus = selectedClassCampusId || activeCampusId;
      const subs = await list<{ id: number; name: string; code?: string }>(`subjects/${currentCampus ? `?school=${currentCampus}` : ''}`).catch(() => []);
      setClassAvailableSubjects(subs);
    } finally {
      setLoadingClassSubjects(false);
    }
  };

  const openAssignSubjectsModal = async (classId?: number, _className?: string, schoolId?: number) => {
    const currentCampus = schoolId || activeCampusId || campuses[0]?.id || null;
    setSelectedClassCampusId(currentCampus);
    setSubjectFilterQuery('');
    setAssignClassSubjectsModalOpen(true);

    if (refData.classes.length === 0) {
      try {
        const cls = await list<{ id: number; name: string; school?: number }>('classes');
        setRefData(prev => ({ ...prev, classes: cls }));
      } catch {}
    }

    const targetClassId = classId || (refData.classes.find(c => !currentCampus || !c.school || c.school === currentCampus)?.id ?? null);
    setSelectedClassForSubjects(targetClassId);
    if (targetClassId) {
      await fetchClassSubjects(targetClassId);
    }
  };

  const handleSaveClassSubjects = async () => {
    if (!selectedClassForSubjects) return;
    setSavingClassSubjects(true);
    try {
      await request(`classes/${selectedClassForSubjects}/subjects/`, {
        method: 'POST',
        body: JSON.stringify({ subject_ids: classAssignedSubjectIds })
      });
      notify('Subjects assigned to class successfully!');
      setAssignClassSubjectsModalOpen(false);
      await load();
    } catch (err: any) {
      notify(err?.message || 'Could not assign subjects to class');
    } finally {
      setSavingClassSubjects(false);
    }
  };

  const [indTeacherSection, setIndTeacherSection] = useState<{ view: string; classTab: string }>(() => {
    try {
      const raw = localStorage.getItem('optimus_ind_teacher_nav');
      if (raw) return JSON.parse(raw);
    } catch {}
    return { view: 'classroom_detail', classTab: 'analytics' };
  });
  const [indStudentTab, setIndStudentTab] = useState<string>(() => {
    try {
      return localStorage.getItem('optimus_ind_student_nav') || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  useEffect(() => {
    const onT = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) setIndTeacherSection({ view: detail.view || 'classroom_detail', classTab: detail.classTab || 'analytics' });
    };
    const onS = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.tab) setIndStudentTab(detail.tab);
    };
    window.addEventListener('optimus-ind-teacher-synced', onT);
    window.addEventListener('optimus-ind-student-synced', onS);
    return () => {
      window.removeEventListener('optimus-ind-teacher-synced', onT);
      window.removeEventListener('optimus-ind-student-synced', onS);
    };
  }, []);

  const goIndTeacherSection = (viewName: string, classTabName = 'analytics') => {
    try { localStorage.setItem('optimus_ind_teacher_nav', JSON.stringify({ view: viewName, classTab: classTabName })); } catch {}
    setIndTeacherSection({ view: viewName, classTab: classTabName });
    switchPage('Overview');
    window.dispatchEvent(new CustomEvent('optimus-ind-teacher-nav', { detail: { view: viewName, classTab: classTabName } }));
  };

  const goIndStudentTab = (tabName: string) => {
    try { localStorage.setItem('optimus_ind_student_nav', tabName); } catch {}
    setIndStudentTab(tabName);
    switchPage('Overview');
    window.dispatchEvent(new CustomEvent('optimus-ind-student-nav', { detail: { tab: tabName } }));
  };

  const renderNavButton = useCallback((
    targetPage: string,
    label: string,
    IconComponent: any,
    extraBadge?: React.ReactNode
  ) => {
    const isSelected = page === targetPage || (targetPage === 'Online Assessments & Quiz Competitions' && ['Online Assessments & Quiz Competitions', 'Online Assessments', 'Assessments'].includes(page)) || (targetPage === 'Achievements' && ['Achievements', 'Badges', 'Achievements & Badges'].includes(page));
    const navColor = getNavColorConfig(targetPage);
    return (
      <button
        key={targetPage}
        type="button"
        onClick={() => switchPage(targetPage)}
        className={'nav-item ' + (isSelected ? 'selected' : '')}
        style={{
          '--nav-color': navColor.color,
          '--nav-bg': navColor.bg,
          '--nav-border': navColor.border,
          '--nav-grad-start': navColor.gradStart,
          '--nav-grad-end': navColor.gradEnd,
          '--nav-glow': navColor.glow,
        } as React.CSSProperties}
      >
        <span className="nav-icon-badge">
          <IconComponent size={17} strokeWidth={1.8} />
        </span>
        <span className="nav-item-title">{label}</span>
        {extraBadge}
      </button>
    );
  }, [page]);

  const isItemUnlocked = useCallback((name: string): boolean => {
    if (HIDE_PAYMENT_AND_PLANS) return true;
    if (user?.role === 'platform_admin' && !user?.school && !activeCampusId) return true;
    if (orgPlan === 'premium' || orgPlan === 'custom') return true;
    const tier = NAV_ITEM_TIERS[name] || 'free';
    if (tier === 'free') return true;
    if (orgPlan === 'standard') {
      return tier === 'standard';
    }
    return false;
  }, [user, activeCampusId, orgPlan]);

  const changeTheme = () => {
    const nextMode = dark ? 'light' : 'dark';
    setDark(!dark);
    const { color } = getStoredTheme();
    applyTheme(nextMode, color);
  };

  const config = resourceInfo[page];
  const effectiveColumns = useMemo(() => {
    if (!config) return [];
    if (page === 'Students' && user?.role === 'teacher' && !teacherScope?.can_view_my_class) {
      return config.columns.filter(c => c.key !== 'father_name');
    }
    return config.columns;
  }, [config, page, user, teacherScope]);

  const [notifCategoryFilter, setNotifCategoryFilter] = useState<'all' | 'attendance' | 'announcements' | 'billing' | 'academic' | 'system'>('all');

  const notifCounts = useMemo(() => {
    if (page !== 'Notifications') return { all: 0, attendance: 0, announcements: 0, billing: 0, academic: 0, system: 0 };
    const counts: Record<string, number> = { all: records.length, attendance: 0, announcements: 0, billing: 0, academic: 0, system: 0 };
    for (const r of records) {
      const cat = getNotificationCategory(r);
      counts[cat.id] = (counts[cat.id] || 0) + 1;
    }
    return counts;
  }, [page, records]);

  const filtered = useMemo(() => {
    if (page === 'Notifications' && notifCategoryFilter !== 'all') {
      return records.filter(r => getNotificationCategory(r).id === notifCategoryFilter);
    }
    return records;
  }, [page, records, notifCategoryFilter]);

  const activeCampus = useMemo(() => {
    return campuses.find(c => c.id === activeCampusId) || (campuses.length === 1 ? campuses[0] : null);
  }, [campuses, activeCampusId]);

  const effectiveResourceFilters = useMemo(() => {
    if (activeCampusId && !resourceFilters.school) {
      return { ...resourceFilters, school: String(activeCampusId) };
    }
    return resourceFilters;
  }, [activeCampusId, resourceFilters]);

  const openCreateModal = async () => {
    const initialForm: Record<string, string> = {
      enrolled_on: new Date().toISOString().slice(0, 10),
      date: new Date().toISOString().slice(0, 10),
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      status: page === 'Attendance' ? 'present' : page === 'Interventions' ? 'open' : '',
      priority: page === 'Interventions' ? 'medium' : ''
    };
    if (activeCampusId) {
      initialForm.school = String(activeCampusId);
    } else if (user?.school) {
      initialForm.school = String(user.school);
    }
    setDueDateMode('standard');
    setCustomDueDate(new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
    setDynamicCharges([]);
    if (page === 'Students') {
      initialForm.admission_fee = '0';
    }
    if (page === 'Subjects') {
      setSubjectAssignedClasses([]);
    }
    setForm(initialForm);
    setModal(true);
    try {
      const qs = activeCampusId ? `?school=${activeCampusId}` : '';
      const [sc, yr, tc, cl, sb] = await Promise.all([
        list<{ id: number; name: string }>('schools').catch(() => []),
        list<{ id: number; name: string; school?: number }>(`years/${qs}`).catch(() => []),
        request<{ results: Array<{ id: number; name: string; school_id?: number }> }>(`teachers/${qs}`).then(r => r.results).catch(() => []),
        list<{ id: number; name: string; school?: number }>(`classes/${qs}`).catch(() => []),
        list<{ id: number; name: string; code?: string; school?: number }>(`subjects/${qs}`).catch(() => [])
      ]);
      setRefData({ schools: sc, years: yr, teachers: tc, classes: cl, subjects: sb });
      if (!initialForm.school && sc.length > 0) {
        setForm(prev => ({ ...prev, school: String(activeCampusId || sc[0].id) }));
      }
    } catch {}
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      const data: Record<string, unknown> = {};
      for (const f of config.fields) {
        const val = form[f.key];
        if (val !== undefined && val !== '') {
          const isNum = ['school', 'academic_year', 'teacher', 'school_class', 'subject', 'student', 'max_marks', 'weight', 'attendance_alert_threshold'].includes(f.key) || f.type === 'number';
          data[f.key] = isNum ? Number(val) : val;
        }
      }
      if (page === 'Subjects') {
        data.classes = subjectAssignedClasses;
      }
      if (page === 'Students') {
        const selectedCampus = form.school || (user?.school ? String(user.school) : (activeCampusId ? String(activeCampusId) : ''));
        if (!selectedCampus) {
          notify('Please select a campus.');
          setSaving(false);
          return;
        }
        data.school = Number(selectedCampus);

        if (!form.school_class) {
          notify('Class is mandatory. Please select a class.');
          setSaving(false);
          return;
        }
        data.school_class = Number(form.school_class);

        if (!form.monthly_fee || Number(form.monthly_fee) <= 0) {
          notify('Monthly tuition fee is mandatory and must be greater than zero.');
          setSaving(false);
          return;
        }

        const admFeeStr = form.admission_fee !== undefined ? String(form.admission_fee).trim() : '';
        if (admFeeStr === '') {
          notify('Enter the admission fee (0 if there is none)');
          setSaving(false);
          return;
        }
        const admFeeNum = Number(admFeeStr);
        if (isNaN(admFeeNum) || admFeeNum < 0) {
          notify('Fee cannot be negative');
          setSaving(false);
          return;
        }

        if (form.extra_charges && Number(form.extra_charges) > 0 && !form.extra_charges_reason?.trim()) {
          notify('Please provide a reason for the extra charges.');
          setSaving(false);
          return;
        }
      }

      const created: any = await create(config.api, data);
      if (page === 'Students' && created && created.receipt) {
        setReceiptData(created.receipt);
      }
      if (page === 'Students' && created && created.id) {
        if (form.monthly_fee || form.admission_fee !== undefined) {
          try {
            await request('fees/student-voucher/', {
              method: 'POST',
              body: JSON.stringify({
                student: created.id,
                monthly_fee: Number(form.monthly_fee || 0),
                admission_fee: Number(form.admission_fee !== undefined ? form.admission_fee : 0),
                annual_fee: form.annual_fee ? Number(form.annual_fee) : 0,
                extra_charges: form.extra_charges ? Number(form.extra_charges) : 0,
                extra_charges_reason: form.extra_charges_reason || '',
                custom_charges: dynamicCharges
                  .filter(c => c.name.trim() && Number(c.amount) > 0)
                  .map(c => ({ name: c.name.trim(), amount: Number(c.amount) })),
                due_date: dueDateMode === 'custom' && customDueDate ? customDueDate : undefined,
                school_class: Number(form.school_class),
                reference: `CHALLAN-${created.admission_number || created.id}`
              })
            });
          } catch (feeErr) {
            console.error('Student fee voucher error:', feeErr);
          }
        }
      }
      setModal(false);
      setForm({});
      notify(page === 'Students' ? 'Student registered & fee record created successfully' : 'Record created successfully');
      queryCache.clear();
      await load();
      list<any>('schools').then(setCampuses).catch(() => {});
      request<Dashboard>('dashboard/').then(setDash).catch(() => {});
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not save record');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (r: Resource) => {
    if (!config) return;
    setEditingRecord(r);
    const initial: Record<string, string> = {};
    for (const f of config.fields) {
      let val = r[f.key];
      if (f.key === 'teacher') {
        val = (r as any).teacher !== undefined ? (r as any).teacher : (r as any).teacher_id;
      }
      if (f.key === 'school_class' && !val && (r as any).school_class_id) {
        val = (r as any).school_class_id;
      }
      if (f.key === 'dob' && !val && (r as any).date_of_birth) {
        val = (r as any).date_of_birth;
      }
      if (f.key === 'school' && !val) {
        val = (r as any).school || (r as any).school_id || (r as any).campus;
        if (!val && (r as any).school_class) {
          const matchedClass = refData.classes.find(c => String(c.id) === String((r as any).school_class));
          if (matchedClass && matchedClass.school) val = matchedClass.school;
        }
      }
      initial[f.key] = val !== undefined && val !== null ? String(val) : '';
    }
    const campusId = (r as any).school || (r as any).school_id || (r as any).campus || activeCampusId;
    if (campusId) {
      list<{ id: number; name: string; school_id?: number }>('teachers', { school: campusId }).then(tchs => {
        setRefData(prev => ({ ...prev, teachers: tchs || [] }));
      }).catch(() => {});
      list<{ id: number; name: string; school?: number; section?: string; display_name?: string }>('classes', { school: campusId }).then(cls => {
        if (cls && cls.length > 0) {
          setRefData(prev => {
            const merged = [...prev.classes];
            cls.forEach(c => {
              const idx = merged.findIndex(m => m.id === c.id);
              if (idx >= 0) merged[idx] = c;
              else merged.push(c);
            });
            return { ...prev, classes: merged };
          });
        }
      }).catch(() => {});
    }
    if (page === 'Subjects') {
      const assigned = Array.isArray((r as any).assigned_classes)
        ? (r as any).assigned_classes
        : [];
      setSubjectAssignedClasses(assigned);
    }
    if (page === 'Students') {
      setEditDueDateMode('standard');
      setEditCustomDueDate(new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
      setEditDynamicCharges([]);
      initial.monthly_fee = '';
      initial.admission_fee = '0';
      initial.annual_fee = '';
      initial.extra_charges = '';
      initial.extra_charges_reason = '';

      request<{ fee_lines?: any[] }>(`fees/ledger/${r.id}/`).then(ledger => {
        if (ledger && Array.isArray(ledger.fee_lines)) {
          let foundMonthly = false;
          let foundAdmission = false;
          let foundAnnual = false;
          const dynCharges: Array<{ id: string; name: string; amount: string }> = [];

          for (const line of ledger.fee_lines) {
            const hName = (line.head_name || '').toLowerCase();
            const amtStr = String(line.amount_due || '0');
            if (line.due_date) {
              setEditCustomDueDate(line.due_date);
              setEditDueDateMode('custom');
            }
            if (!foundMonthly && (hName.includes('monthly') || hName.includes('tuition'))) {
              foundMonthly = true;
              setEditForm(prev => ({ ...prev, monthly_fee: amtStr }));
            } else if (!foundAdmission && hName.includes('admission')) {
              foundAdmission = true;
              setEditForm(prev => ({ ...prev, admission_fee: amtStr }));
            } else if (!foundAnnual && hName.includes('annual')) {
              foundAnnual = true;
              setEditForm(prev => ({ ...prev, annual_fee: amtStr }));
            } else if (hName.includes('extra')) {
              const parts = (line.head_name || '').split(' - ');
              setEditForm(prev => ({
                ...prev,
                extra_charges: amtStr,
                extra_charges_reason: parts[1] || 'Extra charges'
              }));
            } else {
              dynCharges.push({
                id: String(line.id || Math.random().toString(36).slice(2)),
                name: line.head_name || 'Fee Head',
                amount: amtStr
              });
            }
          }
          if (dynCharges.length > 0) {
            setEditDynamicCharges(dynCharges);
          }
          const classId = (r as any).school_class_id || (r as any).school_class;
          if (!foundMonthly && classId) {
            request<{ results?: any[] }>(`fees/structures/?school_class=${classId}`).then(st => {
              const res = st?.results || (Array.isArray(st) ? st : []);
              const mStruct = res.find((s: any) => (s.head_name || '').toLowerCase().includes('monthly') || (s.head_name || '').toLowerCase().includes('tuition'));
              if (mStruct) {
                setEditForm(prev => ({ ...prev, monthly_fee: String(mStruct.amount) }));
              }
            }).catch(() => {});
          }
        }
      }).catch(() => {});
    }
    setEditForm(initial);
    setEditModal(true);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || !editingRecord) return;
    setSaving(true);
    try {
      const data: Record<string, unknown> = {};
      for (const f of config.fields) {
        const val = editForm[f.key];
        if (val !== undefined && val !== '') {
          const isNum = ['school', 'academic_year', 'teacher', 'school_class', 'subject', 'student', 'max_marks', 'weight', 'attendance_alert_threshold'].includes(f.key) || f.type === 'number';
          data[f.key] = isNum ? Number(val) : val;
        } else if (f.key === 'teacher' && config.api === 'classes') {
          data[f.key] = null;
        }
      }
      if (page === 'Subjects') {
        data.classes = subjectAssignedClasses;
      }
      if (page === 'Students') {
        const selectedCampus = editForm.school || (user?.school ? String(user.school) : (activeCampusId ? String(activeCampusId) : ''));
        if (!selectedCampus) {
          notify('Please select a campus.');
          setSaving(false);
          return;
        }
        data.school = Number(selectedCampus);

        if (!editForm.school_class) {
          notify('Class is mandatory. Please select a class.');
          setSaving(false);
          return;
        }
        data.school_class = Number(editForm.school_class);

        if (!editForm.monthly_fee || Number(editForm.monthly_fee) <= 0) {
          notify('Monthly tuition fee is mandatory and must be greater than zero.');
          setSaving(false);
          return;
        }

        const admFeeStr = editForm.admission_fee !== undefined ? String(editForm.admission_fee).trim() : '';
        if (admFeeStr === '') {
          notify('Enter the admission fee (0 if there is none)');
          setSaving(false);
          return;
        }
        const admFeeNum = Number(admFeeStr);
        if (isNaN(admFeeNum) || admFeeNum < 0) {
          notify('Fee cannot be negative');
          setSaving(false);
          return;
        }

        if (editForm.extra_charges && Number(editForm.extra_charges) > 0 && !editForm.extra_charges_reason?.trim()) {
          notify('Please provide a reason for the extra charges.');
          setSaving(false);
          return;
        }
      }
      await update(config.api, editingRecord.id, data);
      if (page === 'Students') {
        try {
          await request('fees/student-voucher/', {
            method: 'POST',
            body: JSON.stringify({
              student: editingRecord.id,
              monthly_fee: Number(editForm.monthly_fee || 0),
              admission_fee: Number(editForm.admission_fee !== undefined ? editForm.admission_fee : 0),
              annual_fee: editForm.annual_fee ? Number(editForm.annual_fee) : 0,
              extra_charges: editForm.extra_charges ? Number(editForm.extra_charges) : 0,
              extra_charges_reason: editForm.extra_charges_reason || '',
              custom_charges: editDynamicCharges
                .filter(c => c.name.trim() && Number(c.amount) > 0)
                .map(c => ({ name: c.name.trim(), amount: Number(c.amount) })),
              due_date: editDueDateMode === 'custom' && editCustomDueDate ? editCustomDueDate : undefined,
              school_class: Number(editForm.school_class || (editingRecord as any).school_class_id || (editingRecord as any).school_class),
              reference: `CHALLAN-${(editingRecord as any).admission_number || editingRecord.id}`
            })
          });
        } catch (feeErr) {
          console.error('Update student fee error:', feeErr);
        }
      }
      setEditModal(false);
      setEditingRecord(null);
      notify('Record updated successfully');
      queryCache.clear();
      await load();
      list<any>('schools').then(setCampuses).catch(() => {});
      request<Dashboard>('dashboard/').then(setDash).catch(() => {});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update record');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (r: Resource) => {
    if (!config) return;
    const name = String(r.name || r.title || r.full_name || `#${r.id}`);
    if (!window.confirm(`Permanently delete "${name}"? This action cannot be undone.`)) return;
    try {
      await destroy(config.api, r.id);
      notify('Record deleted successfully');
      queryCache.clear();
      await load();
      list<any>('schools').then(setCampuses).catch(() => {});
      request<Dashboard>('dashboard/').then(setDash).catch(() => {});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete record');
    }
  };

  const handleProfilePicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('Photo must be less than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const maxDim = 400;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          try {
            const updated = await updateProfile({ avatar_image: dataUrl });
            setUser(updated);
            notify('Profile picture updated successfully!');
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Could not save picture');
          }
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    try {
      const updated = await updateProfile({ avatar_image: '' });
      setUser(updated);
      notify('Profile photo removed');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove photo');
    }
  };

  const isAuthRoute =
    currentPathname === '/login' ||
    currentPathname === '/register' ||
    currentPathname === '/signin' ||
    currentSearch.includes('tab=register') ||
    currentSearch.includes('tab=signin') ||
    currentSearch.includes('tab=forgot');

  const isPublicHomeRoute = (currentPathname === '/' || currentPathname === '') && !isAuthRoute;
  const isPublicSchoolsRoute = currentPathname.startsWith('/schools') && !isAuthRoute;
  const isPublicTutorsRoute = currentPathname.startsWith('/tutors') && !isAuthRoute && !user;
  const isPublicForTeachersRoute = currentPathname.startsWith('/for-teachers') && !isAuthRoute;
  const isPublicInfoRoute =
    (currentPathname.startsWith('/about') ||
    currentPathname.startsWith('/privacy') ||
    currentPathname.startsWith('/terms') ||
    currentPathname.startsWith('/contact') ||
    currentPathname.startsWith('/platform') ||
    currentPathname.startsWith('/portals')) && !isAuthRoute;

  const isAdminRoute = currentPathname === '/admin' || currentPathname.startsWith('/admin');

  if (isAdminRoute) {
    const isPlatformAdmin = Boolean(
      user && (
        user.is_superuser ||
        ['platform_admin', 'owner'].includes(user.role) ||
        (user.is_staff && !user.school && !(user as any).organisation)
      )
    );

    if (!user || !isPlatformAdmin) {
      return (
        <AdminLogin
          currentUser={user}
          onLogin={(u) => {
            try {
              localStorage.setItem('optimus_user', JSON.stringify(u));
              localStorage.setItem('optimus_auth_scope', 'admin');
            } catch {}
            setUser(u);
            window.history.replaceState(null, '', '/admin');
            setCurrentPathname('/admin');
          }}
          onGoToApp={() => {
            try { localStorage.setItem('optimus_auth_scope', 'app'); } catch {}
            window.history.pushState(null, '', '/app');
            setCurrentPathname('/app');
            setPage('Overview');
            window.location.href = '/app';
          }}
        />
      );
    }

    return (
      <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Website Owner Console…</div></div>}>
        <AdminPortal
          user={user}
          notify={notify}
          onSignOut={async () => {
            await handleSignOut();
            window.history.replaceState(null, '', '/admin');
            setCurrentPathname('/admin');
          }}
          onGoToApp={() => {
            try { localStorage.setItem('optimus_auth_scope', 'app'); } catch {}
            window.history.pushState(null, '', '/app');
            setCurrentPathname('/app');
            setPage('Overview');
            window.location.href = '/app';
          }}
        />
      </React.Suspense>
    );
  }

  const authScope = (() => { try { return localStorage.getItem('optimus_auth_scope'); } catch { return null; } })();
  const isAdminOnlySession = Boolean(isPurePlatformOwner(user) && authScope === 'admin');
  const appUser = isAdminOnlySession ? null : user;

  if (isPublicHomeRoute) {
    return <PublicHome authenticated={Boolean(appUser)} />;
  }

  if (isPublicForTeachersRoute) {
    return (
      <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading...</div></div>}>
        <IndependentTeacherLanding authenticated={Boolean(appUser)} />
      </React.Suspense>
    );
  }

  if (isPublicInfoRoute) {
    return (
      <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading...</div></div>}>
        <PublicInfoPage initialPath={currentPathname} authenticated={Boolean(appUser)} />
      </React.Suspense>
    );
  }

  if (isPublicSchoolsRoute) {
    const subpath = currentPathname.replace(/^\/schools\/?/, '').trim();
    const handleNav = (p: string) => {
      window.history.pushState(null, '', p);
      setCurrentPathname(p);
      window.scrollTo(0, 0);
    };

    if (subpath === 'compare') {
      return (
        <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Campus Comparison…</div></div>}>
          <PublicSchoolComparePage onNavigate={handleNav} />
        </React.Suspense>
      );
    }

    if (subpath === 'methodology') {
      return (
        <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Ranking Methodology…</div></div>}>
          <PublicMethodologyPage onNavigate={handleNav} />
        </React.Suspense>
      );
    }

    if (subpath && !subpath.includes('/')) {
      return (
        <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Campus Profile…</div></div>}>
          <PublicSchoolProfilePage slug={subpath} onNavigate={handleNav} authenticated={Boolean(appUser)} />
        </React.Suspense>
      );
    }

    return (
      <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Campus Directory…</div></div>}>
        <PublicSchoolsPage onNavigate={handleNav} authenticated={Boolean(appUser)} />
      </React.Suspense>
    );
  }

  if (isPublicTutorsRoute) {
    const handleNav = (p: string) => {
      window.history.pushState(null, '', p);
      setCurrentPathname(p);
      window.scrollTo(0, 0);
    };
    return (
      <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Tutor Directory…</div></div>}>
        <PublicTutorsPage onNavigate={handleNav} authenticated={Boolean(appUser)} />
      </React.Suspense>
    );
  }

  if (!appUser && (isAuthRoute || currentPathname === '/login' || currentPathname === '/register' || !loading)) {
    return (
      <Login
        onLogin={(u, isNewRegistration) => {
          try {
            localStorage.setItem('optimus_user', JSON.stringify(u));
            localStorage.setItem('optimus_auth_scope', 'app');
          } catch {}
          window.history.replaceState(null, '', '/app');
          localStorage.removeItem('optimus_active_campus_id');
          setActiveCampusId(null);
          setCampuses([]);
          setSubscription(null);
          setEntitlements(null);
          setProfileMenuOpen(false);
          setCampusDropdownOpen(false);
          setOpenDropdowns({});
          setShowNotifications(false);
          if (isNewRegistration && !HIDE_PAYMENT_AND_PLANS && !u.is_independent) {
            try {
              localStorage.setItem(`optimus_pending_plan_${u.id}`, 'true');
            } catch {}
            setPage('PlanSelection');
          } else {
            try {
              localStorage.removeItem(`optimus_pending_plan_${u.id}`);
            } catch {}
            setPage('Overview');
          }
          try { queryCache.clear(); } catch {}
          const { mode, color } = getStoredTheme();
          const isD = mode === 'dark' || (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
          setDark(isD);
          applyTheme(mode, color);
          setUser(u);
        }}
      />
    );
  }

  if (loading) return <div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Preparing your workspace…</div></div>;

  if (!appUser || !user) return (
    <Login
      onLogin={(u, isNewRegistration) => {
        try {
          localStorage.setItem('optimus_user', JSON.stringify(u));
          localStorage.setItem('optimus_auth_scope', 'app');
        } catch {}
        window.history.replaceState(null, '', '/app');
        localStorage.removeItem('optimus_active_campus_id');
        setActiveCampusId(null);
        setCampuses([]);
        setSubscription(null);
        setEntitlements(null);
        setProfileMenuOpen(false);
        setCampusDropdownOpen(false);
        setOpenDropdowns({});
        setShowNotifications(false);
        if (isNewRegistration && !HIDE_PAYMENT_AND_PLANS && !u.is_independent) {
          try {
            localStorage.setItem(`optimus_pending_plan_${u.id}`, 'true');
          } catch {}
          setPage('PlanSelection');
        } else {
          try {
            localStorage.removeItem(`optimus_pending_plan_${u.id}`);
          } catch {}
          setPage('Overview');
        }
        try { queryCache.clear(); } catch {}
        const { mode, color } = getStoredTheme();
        const isD = mode === 'dark' || (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        setDark(isD);
        applyTheme(mode, color);
        setUser(u);
      }}
    />
  );

  if (user && page === 'PlanSelection') {
    if (HIDE_PAYMENT_AND_PLANS) {
      try {
        localStorage.removeItem(`optimus_pending_plan_${user.id}`);
      } catch {}
      setPage('Overview');
      return null;
    }
    return (
      <div className={dark ? 'dark' : ''}>
        <ErrorBoundary
          fallbackTitle="Plan Selection"
          actionSlot={
            <button
              type="button"
              className="outline-btn"
              onClick={() => {
                try {
                  localStorage.removeItem(`optimus_pending_plan_${user.id}`);
                } catch {}
                fetchSubscription();
                setPage('Overview');
              }}
            >
              Continue to Dashboard
            </button>
          }
        >
          <RegistrationPlanSelection
            user={user}
            activeCampusId={activeCampusId}
            notify={notify}
            onContinueTrial={() => {
              try {
                localStorage.removeItem(`optimus_pending_plan_${user.id}`);
              } catch {}
              fetchSubscription();
              setPage('Overview');
              notify('Welcome to Optimus Orien! You are exploring with the Free Trial. Standard and Premium features are marked with lock icons.');
            }}
            onPlanUpgraded={(newPlan) => {
              try {
                localStorage.removeItem(`optimus_pending_plan_${user.id}`);
              } catch {}
              fetchSubscription();
              setPage('Overview');
              const planLabel = newPlan === 'premium' ? 'Premium' : newPlan === 'custom' ? 'Custom' : 'Standard';
              notify(`🎉 Welcome! Your ${planLabel} plan is now active. All corresponding institutional modules are unlocked.`);
            }}
          />
        </ErrorBoundary>
      </div>
    );
  }

  const isIndTeacherShell = Boolean(user?.is_independent && user?.role === 'teacher');
  const isIndStudentShell = Boolean(user?.is_independent && user?.role === 'student');

  return (
    <div className={'app ' + (dark ? 'dark ' : '') + (isIndTeacherShell ? 'ind-teacher-shell ' : '') + (isIndStudentShell ? 'ind-student-shell ' : '')}>
      <button className="sticky-settings-btn" title="Theme &amp; Settings" aria-label="Theme & Settings" onClick={() => switchPage('Theme & Colors')}>
        <Settings2 size={19} />
      </button>

      <div
        className={'sidebar-backdrop ' + (sidebar ? 'open' : '')}
        onClick={() => setSidebar(false)}
        aria-hidden="true"
      />
      <aside ref={sidebarRef} className={'sidebar ' + (sidebar ? 'open' : '')}>
        <div
          className="brand"
          onClick={() => {
            window.history.pushState(null, '', '/');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
          style={{ cursor: 'pointer' }}
          title="Go to Landing Page (Home)"
        >
          <span className="brand-copy">
            {isIndTeacherShell ? (
              <>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><GraduationCap size={19} /> TEACHER <span>STUDIO</span></strong>
                <small>INDEPENDENT EDUCATOR</small>
              </>
            ) : isIndStudentShell ? (
              <>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><GraduationCap size={19} /> STUDENT <span>HUB</span></strong>
                <small>PERSONAL LEARNING</small>
              </>
            ) : (
              <>
                <strong>OPTIMUS <span>ORIEN</span></strong>
                <small>EDUCATION INTELLIGENCE</small>
              </>
            )}
          </span>
          <button className="mobile-x" onClick={(e) => { e.stopPropagation(); setSidebar(false); }}><X size={19} /></button>
        </div>

        {/* Dynamic Campus Selector */}
        <div className="workspace-pill-wrap" ref={campusDropdownRef}>
          {user?.role === 'teacher' && teacherScope?.campuses && teacherScope.campuses.length > 1 ? (
            <>
              <button
                className="workspace-pill interactive"
                title="Switch campus"
                onClick={() => setCampusDropdownOpen(v => !v)}
              >
                <span className="workspace-icon"><Building2 size={19} /></span>
                <span className="workspace-name">
                  <b>{campuses.find(c => c.id === activeCampusId)?.name || 'Assigned Campus'}</b>
                  <small>{campuses.find(c => c.id === activeCampusId)?.principal_name ? `Principal: ${campuses.find(c => c.id === activeCampusId)?.principal_name} • ` : ''}Teaching Campus</small>
                </span>
                <ChevronDown size={15} style={{ transform: campusDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
              </button>
              {campusDropdownOpen && (
                <div className="campus-dropdown-menu">
                  <div className="campus-dropdown-title">Your Assigned Campuses</div>
                  {teacherScope.campuses.map((c: any) => {
                    const isSelected = activeCampusId === c.id;
                    const campObj = campuses.find(sc => sc.id === c.id) || c;
                    return (
                      <button
                        key={c.id}
                        className={`campus-dropdown-item ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          setActiveCampusId(c.id);
                          localStorage.setItem('optimus_active_campus_id', String(c.id));
                          setCampusDropdownOpen(false);
                          notify(`Switched to campus: ${c.name}`);
                        }}
                      >
                        <div className="campus-item-icon"><Building2 size={15} /></div>
                        <div className="campus-item-info">
                          <b>{c.name}</b>
                          <small>{campObj.principal_name ? `Principal: ${campObj.principal_name} • ` : ''}Teaching Branch</small>
                        </div>
                        {isSelected && <Check size={16} color="var(--brand-primary, #06b6d4)" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : user.is_independent ? (
            <div className="workspace-pill" style={{ cursor: 'default' }} title="Independent Educator & Learner Ecosystem">
              <span className="workspace-icon"><Sparkles size={19} /></span>
              <span className="workspace-name">
                <b>{user.role === 'teacher' ? 'Independent Educator' : 'Independent Learner'}</b>
                <small>{user.role === 'teacher' ? 'Classrooms & Network' : 'My Classes & Network'}</small>
              </span>
            </div>
          ) : isSingleCampusRole ? (
            <div className="workspace-pill" style={{ cursor: 'default' }} title="Your assigned campus">
              <span className="workspace-icon"><Building2 size={19} /></span>
              <span className="workspace-name">
                <b>{activeCampus ? activeCampus.name : (campuses[0]?.name || 'Assigned Campus')}</b>
                <small>{((activeCampus || campuses[0]) as any)?.principal_name ? `Principal: ${((activeCampus || campuses[0]) as any).principal_name} • ` : ''}{activeCampus?.city ? `${activeCampus.city} · Campus` : 'Assigned Campus'}</small>
              </span>
            </div>
          ) : (
            <button
              className="workspace-pill interactive"
              title="Switch campus or branch"
              onClick={() => setCampusDropdownOpen(v => !v)}
            >
              <span className="workspace-icon"><Building2 size={19} /></span>
              <span className="workspace-name">
                <b>{activeCampus ? activeCampus.name : 'All Campuses'}</b>
                <small>{activeCampus ? `${activeCampus.principal_name ? `Principal: ${activeCampus.principal_name} • ` : ''}${activeCampus.city ? `${activeCampus.city} · Branch` : 'Selected Campus'}` : `${campuses.length} Campuses · Multi-branch`}</small>
              </span>
              <ChevronDown size={15} style={{ transform: campusDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
            </button>
          )}

          {!user.is_independent && !isSingleCampusRole && campusDropdownOpen && (
            <div className="campus-dropdown-menu">
              <div className="campus-dropdown-title">Branch & Campus Selector</div>
              <button
                className={`campus-dropdown-item ${activeCampusId === null ? 'active' : ''}`}
                onClick={() => {
                  setActiveCampusId(null);
                  localStorage.removeItem('optimus_active_campus_id');
                  setCampusDropdownOpen(false);
                  notify('Showing data across all campuses');
                }}
              >
                <div className="campus-item-icon"><Building2 size={15} /></div>
                <div className="campus-item-info">
                  <b>All Campuses</b>
                  <small>Network-wide aggregated view</small>
                </div>
                {activeCampusId === null && <Check size={16} color="var(--brand-primary, #06b6d4)" />}
              </button>

              {campuses.map(c => {
                const isSelected = activeCampusId === c.id;
                return (
                  <button
                    key={c.id}
                    className={`campus-dropdown-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setActiveCampusId(c.id);
                      localStorage.setItem('optimus_active_campus_id', String(c.id));
                      setCampusDropdownOpen(false);
                      notify(`Switched to campus: ${c.name}`);
                    }}
                  >
                    <div className="campus-item-icon"><Building2 size={15} /></div>
                    <div className="campus-item-info">
                      <b>{c.name}</b>
                      <small>{c.principal_name ? `Principal: ${c.principal_name} • ` : ''}{c.code || 'Campus'} {c.city ? `• ${c.city}` : ''}</small>
                    </div>
                    {isSelected && <Check size={16} color="var(--brand-primary, #06b6d4)" />}
                  </button>
                );
              })}

              {['organisation_admin', 'school_admin'].includes(user.role) && (
                <>
                  <div className="campus-dropdown-divider" />
                  <button
                    className="campus-dropdown-add-btn"
                    onClick={() => {
                      setCampusDropdownOpen(false);
                      switchPage('Campuses');
                    }}
                  >
                    <Plus size={15} /> <span>+ Register / Manage Campuses</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {user.role === 'teacher' ? (
          user.is_independent ? (
            <>
              <div className="nav-label">STUDIO WORKSPACE</div>
              <nav>
                <div className="nav-sublabel">CLASSROOM &amp; SUBJECTS</div>
                {[
                  { key: 'classrooms', viewName: 'classrooms', tabName: 'analytics', label: 'My Classes & Subjects', icon: BookOpen },
                  { key: 'analytics', viewName: 'classroom_detail', tabName: 'analytics', label: 'Overview & Analytics', icon: Sparkles },
                  { key: 'progress_grid', viewName: 'classroom_detail', tabName: 'progress_grid', label: 'Class Progress Grid', icon: Grid },
                  { key: 'homework_insights', viewName: 'classroom_detail', tabName: 'homework_insights', label: 'Homework Insights', icon: ClipboardList },
                  { key: 'gaps', viewName: 'classroom_detail', tabName: 'gaps', label: 'Knowledge Gaps', icon: ShieldAlert },
                  { key: 'students', viewName: 'classroom_detail', tabName: 'students', label: 'Students', icon: Users },
                  { key: 'all_students', viewName: 'all_students', tabName: 'analytics', label: 'All Enrolled Students', icon: GraduationCap },
                  { key: 'attendance', viewName: 'classroom_detail', tabName: 'attendance', label: 'Attendance', icon: ClipboardCheck },
                  { key: 'assessments', viewName: 'classroom_detail', tabName: 'assessments', label: 'Tests & Marks', icon: Award },
                  { key: 'homework', viewName: 'classroom_detail', tabName: 'homework', label: 'Homework', icon: FileText },
                  { key: 'assign_stickers', viewName: 'classroom_detail', tabName: 'assign_stickers', label: 'Assign Stickers', icon: Award },
                  { key: 'stickers', viewName: 'classroom_detail', tabName: 'stickers', label: 'Behaviour & Notes', icon: Star },
                  { key: 'groups', viewName: 'classroom_detail', tabName: 'groups', label: 'Groups & Projects', icon: FolderKanban },
                  { key: 'discussions', viewName: 'classroom_detail', tabName: 'discussions', label: 'Doubt Board', icon: MessageSquare },
                  { key: 'worksheets', viewName: 'classroom_detail', tabName: 'worksheets', label: 'Worksheets', icon: BookOpen },
                ].map(item => {
                  const Icon = item.icon;
                  const active = page === 'Overview' && (
                    item.viewName === 'classroom_detail'
                      ? indTeacherSection.view === 'classroom_detail' && indTeacherSection.classTab === item.tabName
                      : item.viewName === 'classrooms'
                      ? indTeacherSection.view === 'classrooms' || indTeacherSection.view === 'class_detail'
                      : indTeacherSection.view === item.viewName
                  );
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => goIndTeacherSection(item.viewName, item.tabName)}
                      className={'nav-item ' + (active ? 'selected' : '')}
                    >
                      <span className="nav-icon-badge"><Icon size={16} strokeWidth={1.9} /></span>
                      <span className="nav-item-title">{item.label}</span>
                    </button>
                  );
                })}

                <div className="nav-sublabel" style={{ marginTop: 14 }}>WORKSPACE TOOLS</div>
                {[
                  { key: 'homework_hub', viewName: 'homework_hub', tabName: 'analytics', label: 'Homework Hub', icon: ClipboardList },
                  { key: 'test_scheduler', viewName: 'test_scheduler', tabName: 'analytics', label: 'Test Scheduler', icon: CalendarDays },
                  { key: 'meetings', viewName: 'meetings', tabName: 'analytics', label: 'Parent Meetings', icon: Users },
                  { key: 'resources', viewName: 'resources', tabName: 'analytics', label: 'Resource Library', icon: FolderOpen },
                  { key: 'announcements', viewName: 'announcements', tabName: 'analytics', label: 'Announcements', icon: Megaphone },
                  { key: 'exam_criteria', viewName: 'exam_criteria', tabName: 'analytics', label: 'Set Exam Criteria', icon: SlidersHorizontal },
                  { key: 'performance', viewName: 'performance', tabName: 'analytics', label: 'Performance', icon: TrendingUp },
                  { key: 'tutor_profile', viewName: 'tutor_profile', tabName: 'analytics', label: 'Tutor Profile & Fees', icon: Award },
                  { key: 'billing', viewName: 'billing', tabName: 'analytics', label: 'Tuition & Billing', icon: DollarSign },
                ].map(item => {
                  const Icon = item.icon;
                  const active = page === 'Overview' && indTeacherSection.view === item.viewName;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => goIndTeacherSection(item.viewName, item.tabName)}
                      className={'nav-item ' + (active ? 'selected' : '')}
                    >
                      <span className="nav-icon-badge"><Icon size={16} strokeWidth={1.9} /></span>
                      <span className="nav-item-title">{item.label}</span>
                    </button>
                  );
                })}

                <div className="nav-sublabel" style={{ marginTop: 14 }}>COMMUNICATION & NETWORKING</div>
                <button
                  type="button"
                  onClick={() => {
                    setSidebar(false);
                    switchPage('Tutor Directory');
                  }}
                  className={'nav-item ' + (page === 'Tutor Directory' ? 'selected' : '')}
                >
                  <span className="nav-icon-badge"><GraduationCap size={16} strokeWidth={1.9} /></span>
                  <span className="nav-item-title">Tutor Directory</span>
                </button>
                {renderNavButton('Leaderboard', 'Leaderboard', Trophy)}
                {renderNavButton('Community', 'Community', Globe)}
                {renderNavButton('Inbox', 'Inbox & Direct Chat', MessageSquare, inboxUnreadCount > 0 ? <em>{inboxUnreadCount}</em> : null)}
                {renderNavButton('Discussion', 'Discussion', MessageSquare)}
                {renderNavButton('Online Assessments & Quiz Competitions', 'Online Assessments', ClipboardCheck)}
                {renderNavButton('Achievements', 'Achievements', Award)}
              </nav>

              <div className="nav-label nav-lower">PREFERENCES</div>
              <nav>
                {renderNavButton('Notifications', 'Notifications', Bell)}
                {renderNavButton('Settings', 'My Profile', Settings2)}
                {renderNavButton('Theme & Colors', 'Theme & Colors', Palette)}
              </nav>
            </>
          ) : (
            <>
              <div className="nav-label">TEACHER PORTAL</div>
              <nav>
                <div className="nav-sublabel">CLASSROOM & INSTRUCTION</div>
                {renderNavButton('Overview', 'My Home', LayoutDashboard)}
                {renderNavButton('Announcements', 'Announcements', Megaphone)}
                {teacherScope?.can_view_my_class && renderNavButton('My Class', 'My Class', Users)}
                {teacherScope?.can_view_my_subjects && renderNavButton('My Subjects', 'My Subjects', BookOpen)}
                {renderNavButton('Students', 'My Students', GraduationCap)}
                {renderNavButton('Attendance', 'Attendance', ClipboardCheck)}
                {isItemUnlocked('Homework') && renderNavButton('Homework', 'Homework', ClipboardList)}
                {isItemUnlocked('Examinations') && renderNavButton('Examinations', 'Academics / Exams', Award)}
                {isItemUnlocked('Academic Quality Index') && renderNavButton('Academic Quality Index', 'Academic Quality (AQI)', TrendingUp)}
                {isItemUnlocked('Study materials') && renderNavButton('Study materials', 'Study Materials', BookOpen)}
                {isItemUnlocked('Timetable') && renderNavButton('Timetable', 'Timetable', CalendarDays)}
                {isItemUnlocked('Teacher Performance') && renderNavButton('Evaluation', 'My Performance', Award)}
                {teacherScope?.can_view_my_class && isItemUnlocked('Review cases') && renderNavButton('Review cases', 'Review Cases', ShieldAlert)}

                <div className="nav-sublabel" style={{ marginTop: 14 }}>COMMUNICATION & NETWORKING</div>
                <button
                  type="button"
                  onClick={() => {
                    setSidebar(false);
                    switchPage('Tutor Directory');
                  }}
                  className={'nav-item ' + (page === 'Tutor Directory' ? 'selected' : '')}
                >
                  <span className="nav-icon-badge"><GraduationCap size={16} strokeWidth={1.9} /></span>
                  <span className="nav-item-title">Tutor Directory</span>
                </button>
                {renderNavButton('Leaderboard', 'Leaderboard', Trophy)}
                {renderNavButton('Community', 'Community', Globe)}
                {renderNavButton('Inbox', 'Inbox & Direct Chat', MessageSquare, inboxUnreadCount > 0 ? <em>{inboxUnreadCount}</em> : null)}
                {renderNavButton('Discussion', 'Discussion', MessageSquare)}
                {renderNavButton('Online Assessments & Quiz Competitions', 'Online Assessments', ClipboardCheck)}
                {renderNavButton('Achievements', 'Achievements', Award)}
              </nav>

              <div className="nav-label nav-lower">ACCOUNT & SYSTEM</div>
              <nav>
                {renderNavButton('Notifications', 'Notifications', Bell)}
                {renderNavButton('Settings', 'My Profile', Settings2)}
              </nav>
            </>
          )
        ) : user.role === 'student' ? (
          user.is_independent ? (
            <>
              <div className="nav-label">MY LEARNING</div>
              <nav>
                <div className="nav-sublabel">STUDENT DASHBOARD</div>
                {[
                  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                  { id: 'routine', label: 'Study Routine & Timer', icon: Timer },
                  { id: 'schedule', label: 'Schedule & Calendar', icon: CalendarDays },
                  { id: 'grades', label: 'Grades', icon: Award },
                  { id: 'homework', label: 'Homework', icon: ClipboardList },
                  { id: 'exams', label: 'Exams', icon: FileText },
                  { id: 'performance', label: 'Performance', icon: TrendingUp },
                  { id: 'classes', label: 'Classes & Groups', icon: BookOpen },
                  { id: 'meetings', label: 'Parent Meetings', icon: Users },
                  { id: 'announcements', label: 'Noticeboard', icon: Megaphone },
                  { id: 'resources', label: 'Resources', icon: FolderOpen },
                  { id: 'doubts', label: 'Doubt Board', icon: HelpCircle },
                  { id: 'stickers', label: 'Rewards & Stickers', icon: Star },
                ].map(item => {
                  const Icon = item.icon;
                  const active = page === 'Overview' && indStudentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goIndStudentTab(item.id)}
                      className={'nav-item ' + (active ? 'selected' : '')}
                    >
                      <span className="nav-icon-badge"><Icon size={16} strokeWidth={1.9} /></span>
                      <span className="nav-item-title">{item.label}</span>
                    </button>
                  );
                })}

                <div className="nav-sublabel" style={{ marginTop: 14 }}>COMMUNICATION & NETWORKING</div>
                <button
                  type="button"
                  onClick={() => {
                    setSidebar(false);
                    switchPage('Tutor Directory');
                  }}
                  className={'nav-item ' + (page === 'Tutor Directory' ? 'selected' : '')}
                >
                  <span className="nav-icon-badge"><GraduationCap size={16} strokeWidth={1.9} /></span>
                  <span className="nav-item-title">Tutor Directory</span>
                </button>
                {renderNavButton('Leaderboard', 'Leaderboard', Trophy)}
                {renderNavButton('Community', 'Community', Globe)}
                {renderNavButton('Inbox', 'Inbox & Direct Chat', MessageSquare, inboxUnreadCount > 0 ? <em>{inboxUnreadCount}</em> : null)}
                {renderNavButton('Discussion', 'Discussion', MessageSquare)}
                {renderNavButton('Online Assessments & Quiz Competitions', 'Online Assessments', ClipboardCheck)}
                {renderNavButton('Achievements', 'Achievements & Badges', Award)}
              </nav>

              <div className="nav-label nav-lower">ACCOUNT & SECURITY</div>
              <nav>
                {renderNavButton('Notifications', 'Notifications', Bell)}
                {renderNavButton('Profile', 'Profile & Security', Settings2)}
              </nav>
            </>
          ) : (
            <>
              <div className="nav-label">STUDENT PORTAL</div>
              <nav>
                <div className="nav-sublabel">LEARNING & PROGRESS</div>
                {renderNavButton('Overview', 'My Dashboard', LayoutDashboard)}
                {renderNavButton('Announcements', 'Announcements', Megaphone)}
                {renderNavButton('Attendance', 'My Attendance', ClipboardCheck)}
                {renderNavButton('Results & Progress', 'Results & Progress', TrendingUp)}
                {isItemUnlocked('Homework') && renderNavButton('Homework', 'Homework', ClipboardList)}
                {isItemUnlocked('Study materials') && renderNavButton('Study materials', 'Study Materials', BookOpen)}
                {isItemUnlocked('Examinations') && renderNavButton('Examinations', 'Examinations', Award)}
                {isItemUnlocked('Timetable') && renderNavButton('Timetable', 'Timetable', CalendarDays)}
                <div className="nav-sublabel" style={{ marginTop: 14 }}>COMMUNICATION & NETWORKING</div>
                <button
                  type="button"
                  onClick={() => {
                    setSidebar(false);
                    switchPage('Tutor Directory');
                  }}
                  className={'nav-item ' + (page === 'Tutor Directory' ? 'selected' : '')}
                >
                  <span className="nav-icon-badge"><GraduationCap size={16} strokeWidth={1.9} /></span>
                  <span className="nav-item-title">Tutor Directory</span>
                </button>
                {renderNavButton('Leaderboard', 'Leaderboard', Trophy)}
                {renderNavButton('Community', 'Community', Globe)}
                {renderNavButton('Inbox', 'Inbox & Direct Chat', MessageSquare, inboxUnreadCount > 0 ? <em>{inboxUnreadCount}</em> : null)}
                {renderNavButton('Discussion', 'Discussion', MessageSquare)}
                {renderNavButton('Online Assessments & Quiz Competitions', 'Online Assessments', ClipboardCheck)}
                {renderNavButton('Achievements', 'Achievements & Badges', Award)}
              </nav>

              <div className="nav-label nav-lower">ACCOUNT & SECURITY</div>
              <nav>
                {renderNavButton('Notifications', 'Notifications', Bell)}
                {renderNavButton('Profile', 'Profile & Security', Settings2)}
              </nav>
            </>
          )
        ) : (
          <>
            <nav>
              {NAV_GROUPS.map(group => {
                const isAdmin = group.adminLabel;
                if (isAdmin && !['organisation_admin', 'school_admin'].includes(user.role)) return null;
                const navItems = WORKSPACE_NAV.filter(item => group.items.includes(item.name) && (
                  user.is_superuser ||
                  ['platform_admin', 'owner'].includes(user.role) ||
                  ((item as any).roles ? (item as any).roles.includes(user.role) : (!item.adminOnly || ['organisation_admin', 'school_admin'].includes(user.role)))
                ));
                // Filter out items that are currently locked (they are moved to Paid Features dropdown)
                const visibleNavItems = navItems.filter((item: any) => {
                  if (item.childOf) {
                    return isItemUnlocked(item.childOf) && isItemUnlocked(item.name);
                  }
                  return isItemUnlocked(item.name);
                });
                if (!visibleNavItems.length) return null;
                return (
                  <React.Fragment key={group.sublabel}>
                    <div className={'nav-sublabel' + (isAdmin ? ' nav-sublabel-admin' : '')}>{group.sublabel}</div>
                    {visibleNavItems.map((item: any) => {
                      const { name, icon: Icon, childOf } = item;
                      if (childOf) return null; // rendered inside parent dropdown

                      const children = visibleNavItems.filter((c: any) => c.childOf === name);
                      const isDropdown = children.length > 0;
                      const isChildActive = isDropdown && children.some((c: any) => c.name === page);
                      const isSelfActive = page === name || (name === 'Student fees' && ['Fees', 'Student Fees'].includes(page)) || (name === 'Teacher Performance' && ['Evaluation', 'Set Criteria', 'Teacher Evaluation', 'Teacher Criteria'].includes(page));
                      const isOpen = openDropdowns[name] !== undefined ? openDropdowns[name] : isChildActive;

                      if (isDropdown) {
                        const parentColor = getNavColorConfig(name);
                        return (
                          <div key={name} className="nav-dropdown-group">
                            <button
                              type="button"
                              onClick={() => {
                                if (isSelfActive) {
                                  toggleDropdown(name);
                                } else {
                                  setOpenDropdowns(prev => ({ ...prev, [name]: true }));
                                  switchPage(name);
                                }
                              }}
                              className={'nav-item nav-dropdown-btn ' + (isSelfActive || isChildActive ? 'selected ' : '') + (isOpen ? 'dropdown-open' : '')}
                              style={{
                                '--nav-color': parentColor.color,
                                '--nav-bg': parentColor.bg,
                                '--nav-border': parentColor.border,
                                '--nav-grad-start': parentColor.gradStart,
                                '--nav-grad-end': parentColor.gradEnd,
                                '--nav-glow': parentColor.glow,
                              } as React.CSSProperties}
                            >
                              <span className="nav-icon-badge">
                                <Icon size={17} strokeWidth={1.8} />
                              </span>
                              <span className="nav-item-title">{name}</span>
                              <span
                                className={'nav-chevron-wrap' + (isOpen ? ' open' : '')}
                                onClick={(e) => toggleDropdown(name, e)}
                                title={isOpen ? 'Collapse' : 'Expand'}
                              >
                                <ChevronDown size={15} strokeWidth={1.8} />
                              </span>
                            </button>
                            {isOpen && (
                              <div className="nav-dropdown-children">
                                {children.map((child: any) => {
                                  const ChildIcon = child.icon;
                                  const isChildSelected = page === child.name || (child.name === 'Online Assessments & Quiz Competitions' && ['Online Assessments & Quiz Competitions', 'Online Assessments', 'Assessments'].includes(page)) || (child.name === 'Achievements' && ['Achievements', 'Badges', 'Achievements & Badges'].includes(page));
                                  const childColor = getNavColorConfig(child.name);
                                  let childExtraClass = '';
                                  if (child.name === 'Leaderboard') childExtraClass = ' nav-child-leaderboard';
                                  else if (child.name === 'Community') childExtraClass = ' nav-child-community';
                                  else if (child.name.includes('Assessments') || child.name.includes('Quiz')) childExtraClass = ' nav-child-assessments';
                                  return (
                                    <button
                                      key={child.name}
                                      type="button"
                                      onClick={() => switchPage(child.name)}
                                      className={'nav-item nav-child' + childExtraClass + ' ' + (isChildSelected ? 'selected' : '')}
                                      style={{
                                        '--nav-color': childColor.color,
                                        '--nav-bg': childColor.bg,
                                        '--nav-border': childColor.border,
                                        '--nav-grad-start': childColor.gradStart,
                                        '--nav-grad-end': childColor.gradEnd,
                                        '--nav-glow': childColor.glow,
                                      } as React.CSSProperties}
                                    >
                                      <span className="nav-icon-badge nav-icon-badge-sm">
                                        <ChildIcon size={14} strokeWidth={1.8} />
                                      </span>
                                      <span className="nav-item-title">{child.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return renderNavButton(
                        name,
                        name === 'Online Assessments & Quiz Competitions' ? 'Online Assessments' : name === 'Inbox' ? 'Inbox & Direct Chat' : name,
                        Icon,
                        name === 'Interventions' && !!dash?.counts?.open_cases ? <em>{dash.counts.open_cases}</em> : name === 'Inbox' && inboxUnreadCount > 0 ? <em>{inboxUnreadCount}</em> : null
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </nav>

            <div className="nav-label nav-lower">INSIGHTS & SYSTEM</div>
            <nav>
              {SYSTEM_NAV.filter(item => {
                if ((item as any).superuserOnly && !user.is_superuser) return false;
                if ((item as any).roles) return (item as any).roles.includes(user.role);
                if (item.adminOnly && !['organisation_admin', 'school_admin', 'principal'].includes(user.role)) return false;
                return isItemUnlocked(item.name);
              }).map(({ name, icon: Icon }) => renderNavButton(name, name, Icon))}
            </nav>
          </>
        )}

        <div className="sidebar-bottom">
          {['organisation_admin', 'school_admin', 'principal', 'owner'].includes(user.role) && (
            <div className="sidebar-upgrade-wrap">
              <button
                type="button"
                onClick={() => switchPage('Plan & Billing')}
                className={'sidebar-upgrade-btn ' + (page === 'Plan & Billing' ? 'selected' : '')}
                title={HIDE_PAYMENT_AND_PLANS ? 'View Payment History' : 'View Plans & Billing'}
              >
                <div className="upgrade-btn-icon-wrap">
                  <CreditCard size={17} />
                </div>
                <div className="upgrade-btn-text">
                  <strong>{HIDE_PAYMENT_AND_PLANS ? 'Payment History' : 'Plans & Billing'}</strong>
                  <small>
                    {HIDE_PAYMENT_AND_PLANS
                      ? 'Orders, receipts & refunds'
                      : orgPlan === 'premium' || orgPlan === 'custom'
                      ? 'Paddle · Cards, Apple Pay, PayPal'
                      : orgPlan === 'standard'
                        ? 'Standard · Pay with Paddle'
                        : 'Pay with Paddle'}
                  </small>
                </div>
                <ArrowRight size={15} className="upgrade-btn-arrow" />
              </button>
            </div>
          )}

          <div className="account">
            <div className="avatar" style={{ overflow: 'hidden', background: user.avatar_color ? `${user.avatar_color}22` : '#e9e1ff', color: user.avatar_color || '#06b6d4' }}>
              <img src={getEffectiveAvatar(user.avatar_image, (user as any).gender, user.name, user.role)} alt={user.name} className="avatar-img-round" />
            </div>
            <div>
              <b>{user.name}</b>
              <small>{user.role === 'organisation_admin' ? 'Super Owner' : nice(user.role)}</small>
            </div>
            <button
              type="button"
              aria-label="Home"
              title="Go to Landing Page (Home)"
              onClick={() => {
                window.history.pushState(null, '', '/');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              style={{ marginRight: 4 }}
            >
              <Home size={17} />
            </button>
            <button aria-label="Sign out" title="Sign out" onClick={handleSignOut}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setSidebar(true)} aria-label="Open menu"><Menu size={21} /></button>
            <div className="breadcrumb">
              <strong className="breadcrumb-page-title">
                {page === 'Overview'
                  ? (user.is_independent
                      ? (user.role === 'teacher' ? 'Teacher Studio' : 'Student Hub')
                      : (user.role === 'teacher' ? 'My Home' : page))
                  : page === 'Plan & Billing'
                    ? (HIDE_PAYMENT_AND_PLANS ? 'Payment History' : 'Upgrade Plans')
                    : page}
              </strong>
              {activeCampus && (
                <span
                  className="breadcrumb-campus-pill"
                  style={{
                    padding: '3px 10px',
                    background: 'var(--brand-primary-light, rgba(6, 182, 212, 0.12))',
                    color: 'var(--brand-primary-text, var(--brand-primary, #06b6d4))',
                    border: '1px solid var(--brand-primary-border, rgba(6, 182, 212, 0.28))',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700
                  }}
                >
                  {activeCampus.name}
                </span>
              )}
              {user.role === 'teacher' && teacherScope?.badges && teacherScope.badges.map((b: any, idx: number) => (
                <span key={idx} style={{
                  marginLeft: 6,
                  padding: '2px 8px',
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 600,
                  background: b.type === 'class_teacher' ? '#ecfdf5' : '#eff6ff',
                  color: b.type === 'class_teacher' ? '#047857' : '#1d4ed8',
                  border: `1px solid ${b.type === 'class_teacher' ? '#a7f3d0' : '#bfdbfe'}`
                }}>
                  {b.label}
                </span>
              ))}
            </div>
            {campuses.length > 1 && ['organisation_admin', 'school_admin'].includes(user.role) && (
              <div
                className="topbar-campus-filter"
                style={{
                  marginLeft: 12,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--bg-subtle, #f8fafc)',
                  padding: '4px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color, #e2e8f0)',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                }}
              >
                <Building2 size={15} color="var(--brand-primary, #06b6d4)" />
                <select
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--text-primary, #334155)',
                    cursor: 'pointer',
                    outline: 'none'
                  }}
                  value={activeCampusId === null ? 'all' : String(activeCampusId)}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === 'all') {
                      setActiveCampusId(null);
                      localStorage.removeItem('optimus_active_campus_id');
                      notify('Showing data across all campuses');
                    } else {
                      const cid = Number(val);
                      setActiveCampusId(cid);
                      localStorage.setItem('optimus_active_campus_id', String(cid));
                      const matched = campuses.find(c => c.id === cid);
                      notify(`Switched to campus: ${matched?.name || 'selected campus'}`);
                    }
                  }}
                >
                  <option value="all">All Campuses</option>
                  {campuses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.city ? `(${c.city})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="topbar-right">
            <span className="today">
              <CalendarDays size={16} />
              {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date())}
            </span>
            <button
              type="button"
              className="icon-button"
              title={dark ? 'Switch to Light mode' : 'Switch to Dark mode'}
              aria-label="Toggle theme"
              onClick={changeTheme}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            {/* Notifications Menu */}
            <div className="notif-wrap" ref={notifWrapRef}>
              <button
                className="icon-button notification-trigger"
                title="Notifications and announcements"
                onClick={() => {
                  setShowNotifications(v => {
                    const next = !v;
                    if (next) fetchHeaderNotifications();
                    return next;
                  });
                }}
              >
                <Bell size={19} />
                {popNotifs.length > 0 && <i />}
              </button>
              {showNotifications && (
                <div className="notification-menu">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid #f1f5f9' }}>
                    <b style={{ fontSize: 13, color: '#1e293b' }}>Recent notifications & announcements</b>
                    {loadingNotifs && <RefreshCw size={13} className="spin" style={{ color: 'var(--brand-primary, #06b6d4)' }} />}
                  </div>
                  {popNotifs.length > 0 ? (
                    <div style={{ maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                      {popNotifs.map(n => (
                        <div key={n.id} className="notification-row" style={{ alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid #f8fafc' }}>
                          <div style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            background: n.is_announcement ? '#fef3c7' : '#eff6ff',
                            color: n.is_announcement ? '#d97706' : '#4f46e5',
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                            marginTop: 2
                          }}>
                            {n.is_announcement ? <Megaphone size={15} /> : <Bell size={15} />}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 }}>
                              {(() => {
                                const nCat = getNotificationCategory(n);
                                return (
                                  <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: nCat.badgeBg, color: nCat.badgeColor, border: `1px solid ${nCat.badgeBorder}`, textTransform: 'uppercase' }}>
                                    {nCat.label}
                                  </span>
                                );
                              })()}
                              {n.is_announcement && (
                                <span style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', background: '#fef3c7', color: '#b45309', padding: '1px 6px', borderRadius: 4 }}>
                                  Announcement
                                </span>
                              )}
                              {n.priority === 'urgent' && (
                                <span style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', background: '#fee2e2', color: '#b91c1c', padding: '1px 6px', borderRadius: 4 }}>
                                  Urgent
                                </span>
                              )}
                              <strong style={{ fontSize: 13, color: '#1e293b' }}>{n.title}</strong>
                            </div>
                            <small style={{ fontSize: 12, color: '#64748b', display: 'block', lineHeight: 1.4 }}>{n.body}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ color: '#94a3b8', fontSize: 13, margin: '14px 0', textAlign: 'center' }}>Your workspace is up to date.</p>
                  )}
                  <button
                    style={{ marginTop: 10, width: '100%', justifyContent: 'center' }}
                    onClick={() => { setShowNotifications(false); switchPage('Notifications'); }}
                  >
                    View all notifications <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Clickable Profile Avatar with Dropdown */}
            <div className="profile-wrap" ref={profileMenuRef}>
              <button
                className="profile-btn"
                title="User profile & options"
                aria-label="User profile"
                onClick={() => setProfileMenuOpen(v => !v)}
              >
                <div className="avatar small" style={{ background: user.avatar_color ? `${user.avatar_color}22` : '#e9e1ff', color: user.avatar_color || '#06b6d4', overflow: 'hidden' }}>
                  <img src={getEffectiveAvatar(user.avatar_image, (user as any).gender, user.name, user.role)} alt={user.name} className="avatar-img-round" />
                </div>
                <ChevronDown size={14} color="#8890a4" />
              </button>

              {profileMenuOpen && (
                <div className="profile-dropdown-menu">
                  <div className="profile-dropdown-header">
                    <div className="profile-large-avatar" style={{ background: user.avatar_color || '#06b6d4' }}>
                      <img src={getEffectiveAvatar(user.avatar_image, (user as any).gender, user.name, user.role)} alt={user.name} className="avatar-img-round" />
                      <label className="profile-upload-overlay" title="Upload custom photo">
                        <Camera size={20} />
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleProfilePicUpload} />
                      </label>
                    </div>
                    <div className="profile-name">{user.name}</div>
                    <span className="profile-role-badge">{user.role === 'organisation_admin' ? 'Super Owner' : nice(user.role)}</span>
                    <div className="profile-email">{user.email || `@${user.username}`}</div>

                    {/* 3D Character Avatar Selector (Compact: shows 2-3 presets + More modal) */}
                    <div style={{ marginTop: 12, width: '100%' }}>
                      <AvatarPicker
                        compact
                        value={user.avatar_image}
                        gender={(user as any).gender}
                        name={user.name}
                        role={user.role}
                        onChange={async (newAvatarUri) => {
                          try {
                            const updated = await updateProfile({ avatar_image: newAvatarUri });
                            setUser(updated);
                            notify(newAvatarUri ? 'Profile picture updated!' : 'Profile picture reset to default.');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Could not set avatar');
                          }
                        }}
                        notify={notify}
                      />
                    </div>
                  </div>
                  <div className="profile-menu-items">
                    <button className="profile-menu-item" onClick={() => { switchPage('Theme & Colors'); setProfileMenuOpen(false); }}>
                      <Settings2 size={16} /> <span>Settings &amp; Theme Colors</span>
                    </button>
                    {campuses.length > 1 && (
                      <button className="profile-menu-item" onClick={() => { switchPage('Campuses'); setProfileMenuOpen(false); }}>
                        <Building2 size={16} /> <span>Manage Campuses ({campuses.length})</span>
                      </button>
                    )}
                    <button className="profile-menu-item" onClick={() => {
                      setProfileMenuOpen(false);
                      window.history.pushState(null, '', '/');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }}>
                      <Home size={16} /> <span>Public Website (Home)</span>
                    </button>
                    <button className="profile-menu-item" onClick={() => { changeTheme(); }}>
                      {dark ? <Sun size={16} /> : <Moon size={16} />} <span>{dark ? 'Switch to Light mode' : 'Switch to Dark mode'}</span>
                    </button>
                    <div className="campus-dropdown-divider" />
                    <button className="profile-menu-item danger" onClick={handleSignOut}>
                      <LogOut size={16} /> <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {!HIDE_PAYMENT_AND_PLANS && subscription?.is_limited && ['organisation_admin', 'school_admin', 'principal'].includes(user.role) && (
          <div style={{
            background: 'linear-gradient(90deg, #fffbeb, #fef3c7)',
            borderBottom: '1px solid #fde68a',
            padding: '12px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            fontSize: '0.88rem',
            color: '#92400e',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            zIndex: 10
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertTriangle size={20} color="#d97706" style={{ flexShrink: 0 }} />
              <span>
                <strong>Unpaid School (Limited Read-Only Mode):</strong> All record creation and premium analytics are locked until a subscription is activated.
              </span>
            </div>
            <button
              onClick={() => switchPage('Plan & Billing')}
              style={{
                padding: '6px 16px',
                background: '#d97706',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Choose Plan & Pay (Sandbox) &rarr;
            </button>
          </div>
        )}

        <main className="content">
          {/* Teacher Route Guard */}
          {user.role === 'teacher' && (
            FORBIDDEN_TEACHER_PAGES.includes(page) ||
            (page === 'My Class' && !teacherScope?.can_view_my_class) ||
            (page === 'My Subjects' && !teacherScope?.can_view_my_subjects)
          ) ? (
            <div className="panel" style={{ maxWidth: 560, margin: '48px auto', padding: '40px 24px', textAlign: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <ShieldAlert size={32} />
              </div>
              <h2 style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>Access Restricted</h2>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.5, marginBottom: 24 }}>
                You don't have access to this page. As a teacher, your portal is restricted to your assigned classes and student learning.
              </p>
              <button className="primary-btn" onClick={() => switchPage('Overview')}>
                Return to My Home
              </button>
            </div>
          ) : (
            <>
              {page === 'Campus setup' && <SchoolSetup user={user} initialSchool={setupSchool} onBack={() => switchPage('Campuses')} />}
              {error && <div className="error-bar"><AlertCircle size={18} />{error}<button onClick={() => load()}><RefreshCw size={15} /> Retry</button></div>}

              {page === 'Overview' && (
                user.role === 'principal' ? (
                  <PrincipalHome user={user} onNavigate={switchPage} notify={notify} />
                ) : user.role === 'teacher' ? (
                  user.is_independent ? (
                    <IndependentTeacherWorkspace user={user} notify={notify} onNavigate={switchPage} />
                  ) : (
                    <TeacherHome user={user} onNavigate={switchPage} notify={notify} />
                  )
                ) : user.role === 'student' ? (
                  user.is_independent ? (
                    <IndependentStudentPortal user={user} notify={notify} onNavigate={switchPage} />
                  ) : (
                    <StudentHome user={user} onNavigate={switchPage} notify={notify} />
                  )
                ) : user.role === 'parent' ? (
                  <ParentPortal user={user} notify={notify} initialPage={page} />
                ) : (
              <>
                <div className="welcome-row">
                <div>
                  <h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {user.name.split(' ')[0]} <span className="wave">✳</span></h1>
                  <p>Here's what's happening across your learning community today.</p>
                </div>
              </div>

              <section className="hero-banner">
                <div className="hero-copy">
                  <span className="hero-kicker"><Sparkles size={15} /> THE BIGGER PICTURE</span>
                  <h2>Better insights.<br /><span>Brighter futures.</span></h2>
                  <p>Turn everyday campus data into meaningful actions that help every learner thrive.</p>
                  <button onClick={() => handleCardClick('Interventions', 'Student Support Interventions')}>Explore student support <ArrowRight size={17} /></button>
                </div>
                <div className="hero-art">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <div className="glass glass-a">
                    <div className="mini-orb">↗</div>
                    <span>Academic growth</span>
                    <strong>{fmt(dash?.stats?.academic_average)}</strong>
                    <div className="mini-bars"><i /><i /><i /><i /><i /></div>
                  </div>
                  <div className="glass glass-b"><CheckCircle2 size={18} /><span>Stronger together</span></div>
                  <div className="floating-star star-one">✦</div>
                  <div className="floating-star star-two">✧</div>
                </div>
              </section>

              <div className="section-heading">
                <div><h3>At a glance</h3><p>Your education ecosystem, in numbers</p></div>
                <span className="live-tag"><span /> Live workspace data</span>
              </div>

              <div className="stats-grid five-items">
                {/* 1: Active campuses */}
                <Stat icon={Building2} label="Active campuses" value={dash?.counts?.schools ?? campuses.length} foot="In your organisation" tone="mint" onClick={() => handleCardClick('Campuses', 'Campuses')} />
                {/* 2: Total students */}
                <Stat icon={GraduationCap} label="Total students" value={dash?.counts?.students ?? 0} foot="Across authorised campuses" tone="lavender" onClick={() => handleCardClick('Students', 'Students')} />
                {/* 3: Total Employees */}
                <Stat icon={Briefcase} label="Total Employees" value={(dash?.counts as any)?.employees ?? dash?.counts?.teachers ?? 0} foot="Staff & faculty members" tone="rose" onClick={() => handleCardClick('Staff', 'Staff Directory')} />
                {/* 4: Attendance rate */}
                <Stat icon={ClipboardCheck} label="Attendance rate" value={fmt(dash?.stats?.attendance_rate)} foot={`${dash?.stats?.attendance_records ?? 0} recorded sessions`} tone="blue" onClick={() => handleCardClick('Attendance', 'Attendance')} />
                {/* 5: Academic average */}
                <Stat icon={TrendingUp} label="Academic average" value={fmt(dash?.stats?.academic_average)} foot={`${dash?.stats?.grade_records ?? 0} recorded grades`} tone="peach" onClick={() => handleCardClick('Examinations', 'Examinations & Academics')} />
              </div>

              {/* SS1 Longitudinal Performance Trends */}
              <LongitudinalPerformanceTrends campuses={campuses} />

              <div className="dashboard-grid">
                <section className="panel chart-panel">
                  <div className="panel-head">
                    <div><h3>Campus performance</h3><p>Student performance average across campuses</p></div>
                    <div className="head-chip"><Activity size={15} /> Multi-campus comparison</div>
                  </div>
                  <div className="chart-wrap" style={{ minHeight: 280, height: 280 }}>
                    {!(dash?.schools || []).length ? (
                      <div className="chart-empty">
                        <BarChart3 size={32} />
                        <strong>No campus data available</strong>
                        <p>No campuses found in your active scope.</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={(dash?.schools || []).map(s => ({
                            name: s.name.length > 15 ? s.name.slice(0, 15) + '…' : s.name,
                            fullName: s.name,
                            academic_average: s.academic_average !== null && s.academic_average !== undefined ? Number(s.academic_average) : 0,
                            attendance_rate: s.attendance_rate !== null && s.attendance_rate !== undefined ? Number(s.attendance_rate) : 0,
                            students: s.students || 0
                          }))}
                          margin={{ top: 20, right: 15, left: -10, bottom: 0 }}
                        >
                          <CartesianGrid vertical={false} stroke="#edf0f6" strokeDasharray="4 6" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} dy={10} />
                          <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                          <Tooltip
                            contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}
                            formatter={(v: any, name: any) => [`${v}%`, name]}
                            labelFormatter={(label, payload) => payload?.[0]?.payload?.fullName || label}
                          />
                          <Legend
                            wrapperStyle={{ paddingTop: 10, fontSize: 12 }}
                            iconType="circle"
                          />
                          <Bar dataKey="academic_average" name="Academic Average (%)" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                          <Bar dataKey="attendance_rate" name="Attendance Rate (%)" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={40} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                  <div className="chart-footer">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6', display: 'inline-block' }} /> Blue: Academic Average
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 14 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} /> Red: Attendance Rate
                    </span>
                    <span className="foot-note" style={{ marginLeft: 'auto' }}>Comparing all campuses</span>
                  </div>
                </section>

                <section className="panel attention-panel">
                  <div className="panel-head">
                    <div><h3>Needs your attention</h3><p>Student support follow-ups</p></div>
                    <span className="attention-count">{dash?.counts?.open_cases ?? 0} open</span>
                  </div>
                  <div className="case-list">
                    {(dash?.recent_cases || []).length ? (dash?.recent_cases || []).slice(0, 4).map((c, i) => (
                      <div className="case-item" key={c.id}>
                        <div className={'case-badge c' + i}>{c.priority === 'high' ? <AlertCircle size={18} /> : <HeartHandshake size={18} />}</div>
                        <div className="case-text">
                          <strong>{c.title}</strong>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {c.student_name || `Student #${c.student_id}`}
                            {c.school_name && (
                              <span style={{ fontSize: 11, color: '#475569', background: '#f1f5f9', padding: '1px 6px', borderRadius: 4, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <Building2 size={10} /> {c.school_name}
                              </span>
                            )}
                          </span>
                        </div>
                        <Pill value={c.priority} />
                      </div>
                    )) : <Empty small text="No outstanding support cases." />}
                  </div>
                  <button className="view-link" onClick={() => handleCardClick('Interventions', 'Student Support Cases')}>Manage support cases <ArrowRight size={17} /></button>
                </section>
              </div>

              {/* Operating Income vs Expense Chart (Dashboard Requirement - Premium feature) */}
              {['organisation_admin', 'school_admin', 'principal'].includes(user.role) && isFeatureUnlocked('finance_dashboard') && (
                <React.Suspense fallback={<div style={{ height: 280, background: 'var(--panel, #ffffff)', borderRadius: 12, border: '1px solid var(--border, #e2e8f0)', marginBottom: 20 }} />}>
                  <DashboardFinanceChart user={user} notify={notify} campuses={campuses} onNavigate={switchPage} />
                </React.Suspense>
              )}

              {/* Operational Action Cards: Defaulters & Students at Risk */}
              <div className="dashboard-grid lower" style={{ marginBottom: 20 }}>
                {/* Fee Defaulters Summary Card */}
                {['organisation_admin', 'school_admin', 'principal'].includes(user.role) && (
                  <section className="panel attention-panel" style={{ borderLeft: '4px solid #f59e0b' }}>
                    <div className="panel-head">
                      <div>
                        <h3>Fee Collection & Defaulters</h3>
                        <p>Overdue student balances monitoring</p>
                      </div>
                      <span className="attention-count" style={{ background: '#fef3c7', color: '#b45309' }}>
                        Overdue Ledger
                      </span>
                    </div>
                    <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 44, height: 44, borderRadius: 10, background: '#fee2e2',
                          color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          <Receipt size={22} />
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                            Students with Overdue Balances
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            Ranked descending by total outstanding balance (1-30, 31-60, 61-90, 90+ days)
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', background: '#f8fafc', padding: '8px 12px', borderRadius: 6 }}>
                        Automated balance reminders with non-restrictive policy for student examinations and materials.
                      </div>
                    </div>
                    <button className="view-link" onClick={() => handleCardClick('Defaulters', 'Fee Defaulters')}>
                      Inspect Fee Defaulters <ArrowRight size={17} />
                    </button>
                  </section>
                )}

                {/* Students at Risk Summary Card */}
                {['organisation_admin', 'school_admin', 'principal', 'teacher'].includes(user.role) && (
                  <section className="panel attention-panel" style={{ borderLeft: '4px solid #ef4444' }}>
                    <div className="panel-head">
                      <div>
                        <h3>Students at Risk</h3>
                        <p>Objective academic & attendance indicators</p>
                      </div>
                      <span className="attention-count" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                        Active Monitoring
                      </span>
                    </div>
                    <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 44, height: 44, borderRadius: 10, background: '#fee2e2',
                          color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          <AlertCircle size={22} />
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                            Evidence-Based Early Support
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            Identified via objective criteria (grades, attendance, consecutive absences, homework)
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', background: '#f8fafc', padding: '8px 12px', borderRadius: 6 }}>
                        Minimum 3 recorded assessments required for active risk evaluation.
                      </div>
                    </div>
                    <button className="view-link" onClick={() => handleCardClick('Students at Risk', 'Students at Risk')}>
                      Inspect At-Risk Students <ArrowRight size={17} />
                    </button>
                  </section>
                )}
              </div>

              <div className="dashboard-grid lower">
                <section className="panel students-panel" style={{ gridColumn: '1 / -1' }}>
                  <div className="panel-head">
                    <div><h3>Recently added students</h3><p>Latest learners in your workspace</p></div>
                    <button className="text-link" onClick={() => handleCardClick('Students', 'Students')}>View all <ArrowRight size={16} /></button>
                  </div>
                  <div className="simple-table">
                    <div className="simple-tr table-title"><span>STUDENT</span><span>ADMISSION ID</span><span>CAMPUS</span></div>
                    {(dash?.recent_students || []).length > 0 ? (
                      (dash?.recent_students || []).map((s, i) => (
                        <div className="simple-tr" key={s.id}>
                          <span className="student-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <Avatar
                              src={(s as any).avatar_image}
                              gender={(s as any).gender}
                              name={`${s.first_name} ${s.last_name}`}
                              role="student"
                              size={28}
                            />
                            <b>{s.first_name} {s.last_name}</b>
                          </span>
                          <span>{s.admission_number}</span>
                          <span>{s.school__name}</span>
                        </div>
                      ))
                    ) : (
                      <div className="simple-tr">
                        <span style={{ gridColumn: '1 / -1', color: '#9ba2b4', padding: '16px 0', textAlign: 'center' }}>
                          No learners registered yet. Go to Students to enroll your first student.
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* Bottom Reports Action Bar (SS3) */}
              <div style={{
                marginTop: 20,
                marginBottom: 20,
                padding: '18px 24px',
                background: 'var(--panel, #ffffff)',
                borderRadius: 14,
                border: '1px solid var(--border-color, #edf0f6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
                boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 10, background: '#ede9fe', color: '#7c3aed', display: 'grid', placeItems: 'center' }}>
                    <FileBarChart size={22} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary, #1e293b)' }}>School Analytics & Official Transcripts</h4>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-secondary, #64748b)' }}>Export campus registers, student grades, and institutional summary reports</p>
                  </div>
                </div>
                <button className="primary-btn" onClick={() => handleCardClick('Reports', 'Reports')}>
                  <FileBarChart size={17} /> Reports <ArrowUpRight size={16} />
                </button>
              </div>
            </>
            )
          )}

          {config && (
            (page === 'Homework' && !isFeatureUnlocked('homework')) ? (
              <FeatureLockedScreen
                featureName="Homework & Tasks"
                description="Keep assignments, submissions, and completion reviews in one place across all subjects and classes."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
            <>
              <div className="page-header">
                <div>
                  <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span>WORKSPACE / {page.toUpperCase()}</span>
                    {(activeCampus || campuses.length > 0) && (
                      <>
                        <span style={{ color: '#cbd5e1' }}>•</span>
                        <span style={{ color: 'var(--brand-primary, #06b6d4)', fontWeight: 600 }}>
                          Campus: {activeCampus ? activeCampus.name : 'All Campuses'}
                        </span>
                        {activeCampus?.principal_name && (
                          <span style={{ color: '#64748b', fontWeight: 500, fontSize: 11 }}>
                            (Principal: {activeCampus.principal_name})
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <h1>{config.title}</h1>
                  <p>{config.desc}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  {campuses.length > 1 && ['organisation_admin', 'school_admin'].includes(user.role) ? (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 12px', borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.04)', maxWidth: '100%', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Building2 size={16} color="var(--brand-primary, #06b6d4)" />
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Campus:</span>
                      </div>
                      <select
                        style={{ border: 'none', background: 'transparent', fontSize: '13px', fontWeight: 600, color: '#1e293b', cursor: 'pointer', outline: 'none', maxWidth: 220 }}
                        value={activeCampusId === null ? 'all' : String(activeCampusId)}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === 'all') {
                            setActiveCampusId(null);
                            setResourceFilters(prev => {
                              const next = { ...prev };
                              delete next.school;
                              return next;
                            });
                            localStorage.removeItem('optimus_active_campus_id');
                            notify('Showing records across all campuses');
                          } else {
                            const cid = Number(val);
                            setActiveCampusId(cid);
                            setResourceFilters(prev => ({ ...prev, school: String(cid) }));
                            localStorage.setItem('optimus_active_campus_id', String(cid));
                            const matched = campuses.find(c => c.id === cid);
                            notify(`Filtered to ${matched?.name || 'selected campus'}`);
                          }
                        }}
                      >
                        <option value="all">All Campuses</option>
                        {campuses.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name}{c.principal_name ? ` (Principal: ${c.principal_name})` : ''}
                          </option>
                        ))}
                      </select>
                      {activeCampus?.principal_name && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: 6, fontSize: '12px', fontWeight: 600, border: '1px solid #bfdbfe' }}>
                          <Crown size={12} />
                          Principal: {activeCampus.principal_name}
                        </span>
                      )}
                    </div>
                  ) : (
                    (activeCampus || (campuses.length > 0 && campuses[0])) && (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '6px 14px', borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.04)', maxWidth: '100%', flexWrap: 'wrap' }}>
                        <Building2 size={16} color="var(--brand-primary, #06b6d4)" />
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                          Campus: {(activeCampus || campuses[0]).name}
                        </span>
                        {((activeCampus || campuses[0]).principal_name) && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: 6, fontSize: '12px', fontWeight: 600, border: '1px solid #bfdbfe' }}>
                            <Crown size={12} />
                            Principal: {(activeCampus || campuses[0]).principal_name}
                          </span>
                        )}
                      </div>
                    )
                  )}

                  {(page === 'Classes' || page === 'Subjects') && !['student', 'teacher'].includes(user.role) && (
                    <button
                      className="outline-btn"
                      onClick={() => openAssignSubjectsModal()}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <BookOpen size={16} /> Assign Subjects to Class
                    </button>
                  )}

                  {config.fields.length > 0 && !['student', 'teacher'].includes(user.role) && (
                    <button className="primary-btn" onClick={openCreateModal}>
                      <Plus size={17} /> Add {getSingularTitle(page)}
                    </button>
                  )}
                </div>
              </div>

              <div className="resource-hero-bar">
                <div className="resource-hero-left">
                  <div className="resource-hero-icon">
                    <LayersIcon page={page} />
                  </div>
                  <div className="resource-hero-stat">
                    <div className="resource-hero-label">
                      Total {page === 'Students' ? 'Students Enrolled' : page === 'Classes' ? 'Classes & Cohorts' : page === 'Subjects' ? 'Curriculum Subjects' : `${page}`}
                    </div>
                    <div className="resource-hero-num-wrap">
                      <span className="resource-hero-num">{records.length.toLocaleString()}</span>
                      <span className="resource-hero-badge">
                        {filtered.length !== records.length ? (
                          <span className="badge-filtered">{filtered.length} matching filter</span>
                        ) : (
                          <span className="badge-total">Registered records</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="resource-hero-center">
                  {(activeCampus || campuses.length > 0) && (
                    <div className="resource-scope-badge">
                      <Building2 size={14} className="scope-icon" />
                      <span className="scope-text">
                        Campus Scope: <strong>{activeCampus ? activeCampus.name : (campuses.length === 1 ? campuses[0].name : 'All Campuses')}</strong>
                      </span>
                      {(activeCampus?.principal_name || (campuses.length === 1 && campuses[0].principal_name)) && (
                        <span className="scope-principal-chip">
                          <Crown size={11} /> {activeCampus?.principal_name || campuses[0].principal_name}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="resource-hero-right">
                  <div className="resource-live-sync-pill">
                    <span className="sync-pulse-dot" />
                    <span>Live Synced</span>
                  </div>
                </div>
              </div>

              <section className="panel resource-panel">
                {page === 'Notifications' && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '12px 16px',
                    borderBottom: '1px solid #edf0f6',
                    background: '#f8fafc'
                  }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginRight: 4 }}>
                      Category:
                    </span>
                    {[
                      { id: 'all', label: 'All Records', count: notifCounts.all, icon: Bell },
                      { id: 'attendance', label: 'Attendance Alerts', count: notifCounts.attendance, icon: ClipboardCheck },
                      { id: 'billing', label: 'Fees & Billing', count: notifCounts.billing, icon: Receipt },
                      { id: 'announcements', label: 'Announcements & Admin', count: notifCounts.announcements, icon: Megaphone },
                      { id: 'academic', label: 'Academics & Exams', count: notifCounts.academic, icon: Award },
                      { id: 'system', label: 'System & General', count: notifCounts.system, icon: ShieldAlert }
                    ].map(cat => {
                      const active = notifCategoryFilter === cat.id;
                      const Icon = cat.icon;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setNotifCategoryFilter(cat.id as any)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 12px',
                            borderRadius: 8,
                            border: active ? '1.5px solid #6366f1' : '1px solid #e2e8f0',
                            background: active ? '#ffffff' : '#ffffff',
                            color: active ? '#4f46e5' : '#475569',
                            boxShadow: active ? '0 1px 3px rgba(99, 102, 241, 0.15)' : 'none',
                            fontSize: 12.5,
                            fontWeight: active ? 700 : 500,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <Icon size={14} color={active ? '#6366f1' : '#94a3b8'} />
                          <span>{cat.label}</span>
                          <span style={{
                            fontSize: 11,
                            padding: '1px 6px',
                            borderRadius: 10,
                            background: active ? '#eff6ff' : '#f1f5f9',
                            color: active ? '#2563eb' : '#64748b',
                            fontWeight: 700
                          }}>
                            {cat.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <FilterBar
                  searchPlaceholder={`Search ${page.toLowerCase()} (name, section, keyword)...`}
                  filters={getResourceFilterConfigs(page, user, teacherScope, refData.classes, campuses)}
                  values={effectiveResourceFilters}
                  onChange={handleResourceFilterChange}
                  onClear={handleResourceFilterClear}
                  rightActions={
                    <>
                      <span className="result-count">{filtered.length} records found</span>
                      <div className="filter-actions-group">
                        {page === 'Students' && ['organisation_admin', 'school_admin', 'principal', 'teacher'].includes(user.role) && (
                          <button
                            className="outline-btn"
                            onClick={() => setCredentialsStudentId(-1)}
                            title="Lookup credentials for any student or user"
                            style={{ borderColor: '#bae6fd', color: '#0369a1', background: '#f0f9ff' }}
                          >
                            <KeyRound size={14} />
                            <span className="btn-label-text"> Show Credentials</span>
                          </button>
                        )}
                        <button className="outline-btn" onClick={() => load()} title="Refresh records" aria-label="Refresh records">
                          <RefreshCw size={14} />
                          <span className="btn-label-text"> Refresh</span>
                        </button>
                        {!(user?.role === 'teacher' && teacherScope?.can_export === false) && (
                          <ExportMenu
                            title={`${page} Directory`}
                            filename={`${page.toLowerCase().replace(/\s+/g, '-')}-list`}
                            columns={effectiveColumns.map(c => ({ key: c.key, label: c.label }))}
                            rows={() => filtered.map(r => {
                              const obj: Record<string, any> = {};
                              for (const col of effectiveColumns) {
                                if (col.key === 'name') obj[col.key] = page === 'Students' ? (r.full_name || `${r.first_name || ''} ${r.last_name || ''}`.trim() || r.name || '—') : (r.name || r.title || r.full_name || '—');
                                else if (col.key === 'gender') obj[col.key] = r.gender === 'male' ? 'Boy' : r.gender === 'female' ? 'Girl' : (r.gender || '—');
                                else obj[col.key] = r[col.key] ?? '—';
                              }
                              return obj;
                            })}
                            notify={notify}
                          />
                        )}
                      </div>
                    </>
                  }
                />

                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {effectiveColumns.map(c => <th key={c.key}>{c.label}</th>)}
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((r, i) => (
                        <tr key={r.id}>
                          {effectiveColumns.map((c, j) => (
                            <td key={c.key}>
                              {j === 0 ? (
                                <div className="student-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                                  {page === 'Students' ? (
                                    <Avatar
                                      src={typeof r.avatar_image === 'string' ? r.avatar_image : undefined}
                                      gender={typeof r.gender === 'string' ? r.gender : undefined}
                                      name={String(r.full_name || `${r.first_name || ''} ${r.last_name || ''}`.trim() || r.name || 'Student')}
                                      role="student"
                                      size={32}
                                    />
                                  ) : (
                                    <span className="student-avatar" style={{ background: dynColor[i % dynColor.length] + '18', color: dynColor[i % dynColor.length] }}>
                                      {page === 'Notifications' ? (
                                        (() => {
                                          const CatIcon = getNotificationCategory(r).icon || Bell;
                                          return <CatIcon size={15} />;
                                        })()
                                      ) : (
                                        initials(
                                          String(
                                            r[c.key] || r.name || r.title || r.full_name || 'OO'
                                          )
                                        )
                                      )}
                                    </span>
                                  )}
                                  {page === 'Students' ? (
                                    <button
                                      type="button"
                                      className="student-name-link"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        window.dispatchEvent(new CustomEvent('optimus_view_student_profile', { detail: { studentId: r.id } }));
                                      }}
                                      style={{
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        font: 'inherit',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        textDecoration: 'underline',
                                        textUnderlineOffset: '3px'
                                      }}
                                      title="Click to view 360° student profile"
                                    >
                                      {String(r.full_name || `${r.first_name || ''} ${r.last_name || ''}`.trim() || r.name || '—')}
                                    </button>
                                  ) : page === 'Notifications' ? (
                                    (() => {
                                      let rawTitle = String(r[c.key] ?? r.name ?? r.title ?? '—');
                                      let priority = '';
                                      let sender = '';
                                      if (rawTitle.startsWith('[URGENT]')) {
                                        priority = 'URGENT';
                                        rawTitle = rawTitle.replace(/^\[URGENT\]\s*/i, '');
                                      } else if (rawTitle.startsWith('[IMPORTANT]')) {
                                        priority = 'IMPORTANT';
                                        rawTitle = rawTitle.replace(/^\[IMPORTANT\]\s*/i, '');
                                      }
                                      const fromMatch = rawTitle.match(/^\[From:\s*([^\]]+)\]\s*/i);
                                      if (fromMatch) {
                                        sender = fromMatch[1].trim();
                                        rawTitle = rawTitle.replace(/^\[From:\s*[^\]]+\]\s*/i, '');
                                      }
                                      const isAnnouncement = /^Announcement:\s*/i.test(rawTitle);
                                      if (isAnnouncement) {
                                        rawTitle = rawTitle.replace(/^Announcement:\s*/i, '');
                                      }
                                      const cat = getNotificationCategory(r);
                                      return (
                                        <div style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                          <span style={{
                                            fontSize: 10,
                                            fontWeight: 800,
                                            padding: '2px 7px',
                                            borderRadius: 6,
                                            background: cat.badgeBg,
                                            color: cat.badgeColor,
                                            border: `1px solid ${cat.badgeBorder}`,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.4px'
                                          }}>
                                            {cat.label}
                                          </span>
                                          {priority && (
                                            <span style={{
                                              fontSize: 10,
                                              fontWeight: 800,
                                              padding: '2px 7px',
                                              borderRadius: 6,
                                              background: priority === 'URGENT' ? '#fee2e2' : '#fef3c7',
                                              color: priority === 'URGENT' ? '#dc2626' : '#d97706',
                                              border: `1px solid ${priority === 'URGENT' ? '#fca5a5' : '#fcd34d'}`,
                                              textTransform: 'uppercase',
                                              letterSpacing: '0.4px'
                                            }}>
                                              {priority}
                                            </span>
                                          )}
                                          {sender ? (
                                            <span style={{
                                              fontSize: 11,
                                              fontWeight: 700,
                                              padding: '2px 8px',
                                              borderRadius: 6,
                                              background: '#ede9fe',
                                              color: '#6d28d9',
                                              border: '1px solid #ddd6fe',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: 4
                                            }}>
                                              <UserRound size={11} /> {sender}
                                            </span>
                                          ) : isAnnouncement ? (
                                            <span style={{
                                              fontSize: 11,
                                              fontWeight: 700,
                                              padding: '2px 8px',
                                              borderRadius: 6,
                                              background: '#f1f5f9',
                                              color: '#475569',
                                              border: '1px solid #e2e8f0',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: 4
                                            }}>
                                              <Megaphone size={11} /> School Broadcast
                                            </span>
                                          ) : null}
                                          <strong style={{ color: '#1e293b', fontWeight: 700, fontSize: 13 }}>
                                            {rawTitle}
                                          </strong>
                                        </div>
                                      );
                                    })()
                                  ) : (
                                    <strong>
                                      {String(r[c.key] ?? r.name ?? r.title ?? '—')}
                                    </strong>
                                  )}
                                </div>
                              ) : typeof r[c.key] === 'boolean' || ['status', 'priority'].includes(c.key) ? (
                                <Pill value={r[c.key] as string | boolean} />
                              ) : (
                                <span>
                                  {c.key === 'gender' ? (
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      padding: '2px 8px',
                                      borderRadius: 12,
                                      fontSize: 11,
                                      fontWeight: 700,
                                      background: r.gender === 'female' ? '#fce7f3' : r.gender === 'male' ? '#dbeafe' : '#f1f5f9',
                                      color: r.gender === 'female' ? '#db2777' : r.gender === 'male' ? '#2563eb' : '#64748b',
                                      border: `1px solid ${r.gender === 'female' ? '#fbcfe8' : r.gender === 'male' ? '#bfdbfe' : '#e2e8f0'}`
                                    }}>
                                      {r.gender === 'male' ? 'Boy' : r.gender === 'female' ? 'Girl' : '—'}
                                    </span>
                                  )
                                  : c.key === 'assigned_class_names' ? (
                                    Array.isArray(r.assigned_class_names) && r.assigned_class_names.length > 0 ? (
                                      <div className="classes-badge-list">
                                        {r.assigned_class_names.map((cn: string, idx: number) => (
                                          <span key={idx} className="class-chip-tag">{cn}</span>
                                        ))}
                                      </div>
                                    ) : (
                                      <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: 12 }}>Unassigned</span>
                                    )
                                  )
                                  : c.key === 'school_class' ? String(r.class_name || (refData.classes.find(cl => cl.id === r.school_class)?.name) || ((r.school_class as any)?.name) || r.school_class || '—')
                                  : c.key === 'subject' ? String(r.subject_name || (refData.subjects.find(sb => sb.id === r.subject)?.name) || ((r.subject as any)?.name) || r.subject || '—')
                                  : c.key === 'school' || c.key === 'school_name' ? String(r.school_name || (refData.schools.find(sc => sc.id === r.school)?.name) || (campuses.find(cp => cp.id === r.school)?.name) || ((r.school as any)?.name) || '—')
                                  : ['created_at', 'created', 'updated_at', 'timestamp', 'date', 'paid_on', 'paid_at'].includes(c.key) || (typeof r[c.key] === 'string' && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(r[c.key] as string))
                                    ? formatCleanDateTime(r[c.key])
                                    : String(r[c.key] ?? '—')}
                                </span>
                              )}
                            </td>
                          ))}
                          <td>
                            <div className="table-actions">
                              {page === 'Classes' && !['student', 'teacher'].includes(user.role) && (
                                <button
                                  className="action-btn-sm"
                                  title="Manage Subjects for this Class"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openAssignSubjectsModal(r.id, r.name ? String(r.name) : undefined, Number(r.school || (r as any).school_id));
                                  }}
                                  style={{
                                    background: '#f5f3ff',
                                    color: '#7c3aed',
                                    borderColor: '#ddd6fe',
                                    fontWeight: 600
                                  }}
                                >
                                  <BookOpen size={13} /> <span>Subjects</span>
                                </button>
                              )}
                              {page === 'Students' && (
                                <button
                                  className="action-btn-sm"
                                  title="View 360° Student Profile"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    window.dispatchEvent(new CustomEvent('optimus_view_student_profile', { detail: { studentId: r.id } }));
                                  }}
                                  style={{
                                    background: '#eff6ff',
                                    color: '#2563eb',
                                    borderColor: '#bfdbfe',
                                    fontWeight: 600
                                  }}
                                >
                                  <UserRound size={13} /> <span>Profile</span>
                                </button>
                              )}
                              {page === 'Students' && ['organisation_admin', 'school_admin', 'principal', 'teacher'].includes(user.role) && (
                                <>
                                  <button
                                    className="action-btn-sm"
                                    title="Show Student Credentials (Email, Username, Password)"
                                    style={{
                                      color: '#0284c7',
                                      borderColor: '#bae6fd',
                                      background: '#f0f9ff',
                                      fontWeight: 600
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCredentialsStudentId(r.id);
                                    }}
                                  >
                                    <Eye size={13} /> <span>Show Credentials</span>
                                  </button>
                                  <button
                                    className="action-btn-sm"
                                    title="Reset Student Password"
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      try {
                                        const res: any = await request(`students/${r.id}/reset-password/`, { method: 'POST' });
                                        if (res?.receipt) {
                                          setReceiptData(res.receipt);
                                          notify('Temporary credentials receipt generated successfully.');
                                        }
                                      } catch (err: any) {
                                        notify(err?.message || 'Could not reset student password.');
                                      }
                                    }}
                                  >
                                    <KeyRound size={13} /> <span>Reset Credentials</span>
                                  </button>
                                </>
                              )}
                              {['organisation_admin', 'school_admin', 'principal'].includes(user.role) && (
                                <>
                                  <button className="action-btn-sm edit-btn" title="Edit record" onClick={() => openEditModal(r)}>
                                    <Pencil size={13} /> <span>Edit</span>
                                  </button>
                                  <button className="action-btn-sm delete-btn" title="Delete record" onClick={() => handleDeleteRecord(r)}>
                                    <Trash2 size={13} /> <span>Delete</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!filtered.length && (
                    <Empty
                      title={
                        search || Object.keys(effectiveResourceFilters).length > 0
                          ? 'No matching records found'
                          : `No ${page.toLowerCase()} registered yet`
                      }
                      text={
                        search || Object.keys(effectiveResourceFilters).length > 0
                          ? 'No records match your active search and filter criteria. Try resetting filters to see all available records.'
                          : `There are currently no ${page.toLowerCase()} registered in the selected campus. Get started by adding your first record.`
                      }
                      icon={() => <LayersIcon page={page} />}
                      actionLabel={
                        search || Object.keys(effectiveResourceFilters).length > 0
                          ? 'Reset all filters'
                          : config.fields.length > 0 && !['student', 'teacher'].includes(user.role)
                          ? `Add ${getSingularTitle(page)}`
                          : undefined
                      }
                      onAction={
                        search || Object.keys(effectiveResourceFilters).length > 0
                          ? () => handleResourceFilterClear()
                          : config.fields.length > 0 && !['student', 'teacher'].includes(user.role)
                          ? () => openCreateModal()
                          : undefined
                      }
                    />
                  )}
                </div>

                <div className="table-footer">
                  <span>Showing {filtered.length} of {records.length} records</span>
                  <span>All authorised records <ShieldCheck size={15} /></span>
                </div>
              </section>
            </>
            )
          )}

          <React.Suspense fallback={<ViewLoadingSkeleton />}>
          {page === 'My Class' && <TeacherMyClass user={user} onNavigate={switchPage} notify={notify} />}
          {page === 'My Subjects' && <TeacherMySubjects user={user} onNavigate={switchPage} notify={notify} />}
          {page === 'Campuses' && (
            <CampusesPage
              user={user}
              notify={notify}
              onSetupSchool={(id) => { setSetupSchool(id); switchPage('Campus setup'); }}
              onCampusesChanged={() => { load(); }}
              onSelectCampusAndNavigate={(campusId: number, targetPage: string, initialFilters?: Record<string, any>) => {
                setActiveCampusId(campusId);
                localStorage.setItem('optimus_active_campus_id', String(campusId));
                switchPage(targetPage, { ...(initialFilters || {}), school: String(campusId) });
              }}
            />
          )}
          {page === 'Audit log' && (
            !isFeatureUnlocked('audit_log_viewer') ? (
              <FeatureLockedScreen
                featureName="Security Audit Log Viewer"
                description="Tamper-evident system audit log, administrative change history, and security compliance exports."
                requiredPlan="Premium"
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: 'premium' })}
              />
            ) : (
              <AuditLogView notify={notify} />
            )
          )}
          {page === 'Reports' && (
            !isFeatureUnlocked('basic_reports_csv') ? (
              <FeatureLockedScreen
                featureName="School Analytics & Reports"
                description="Comprehensive student reports, attendance registers, and academic transcripts."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <Reports user={user} activeCampusId={activeCampusId} campuses={campuses} />
            )
          )}
          {page === 'Staff' && <Staff user={user} notify={notify} activeCampusId={activeCampusId} campuses={campuses} />}
          {page === 'Finance' && (
            (isFreePlan || !isFeatureUnlocked('finance')) ? (
              <FeatureLockedScreen
                featureName="Institutional Finance & Ledger"
                description="General ledger, chart of accounts, income and expense entry, categories, and financial records."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <Finance
                user={user}
                notify={notify}
                plan={orgPlan}
                activeCampusId={activeCampusId}
                campuses={campuses}
                isPremiumUnlocked={isFeatureUnlocked('finance_dashboard')}
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: 'premium' })}
              />
            )
          )}
          {page === 'Plan & Billing' && (
            <PlanAndBilling
              user={user}
              activeCampusId={activeCampusId}
              notify={notify}
              focusPlan={billingFocusPlan}
              freeMode={HIDE_PAYMENT_AND_PLANS}
              onShowAllPlans={() => setBillingFocusPlan('all')}
              onPlanChanged={() => {
                load();
                fetchSubscription();
              }}
            />
          )}
          {(page === 'PaymentSuccess' || page === 'PaymentFailed' || page === 'PaymentCancelled') && (
            <PaymentResultPage
              mode={page === 'PaymentSuccess' ? 'success' : page === 'PaymentCancelled' ? 'cancel' : 'failed'}
              onGoToBilling={() => {
                try { window.history.pushState(null, '', '/app/billing'); } catch {}
                switchPage('Plan & Billing');
              }}
              onGoToDashboard={() => {
                try { window.history.pushState(null, '', '/app'); } catch {}
                switchPage('Overview');
              }}
              onPlanChanged={() => {
                load();
                fetchSubscription();
              }}
            />
          )}
          {page === 'Attendance' && (
            !isFeatureUnlocked('attendance_daily') ? (
              <FeatureLockedScreen
                featureName="Daily Attendance Tracking"
                description="Daily roll call, period attendance, SMS absence alerts, and monthly registers."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              user.role === 'student' ? <StudentAttendance user={user} notify={notify} /> : <AttendanceModule user={user} notify={notify} campuses={campuses} activeCampusId={activeCampusId} />
            )
          )}
          {page === 'Results & Progress' && (
            !isFeatureUnlocked('result_cards') ? (
              <FeatureLockedScreen
                featureName="Result Cards & Term Slips"
                description="Student report card generation, position ranking, printable grade slips, and performance transcripts."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <StudentResults user={user} notify={notify} />
            )
          )}
          {page === 'Class Discussion' && <StudentDiscussion user={user} notify={notify} />}
          {page === 'Profile' && <StudentProfile user={user} notify={notify} />}
          {['Student fees', 'Student Fees', 'Fees', 'Fee overview', 'Fee structure', 'Collect fee', 'Vouchers', 'Defaulters', 'Concessions', 'Receipts'].includes(page) && (
            !isFeatureUnlocked('fees_offline') ? (
              <FeatureLockedScreen
                featureName="Fee Management & Challans"
                description="Fee structures, monthly voucher generation, payment collection counter, fee concessions, and defaulter tracking."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <Fees user={user} notify={notify} initialTab={page} activeCampusId={activeCampusId} campuses={campuses} onSelectCampus={setActiveCampusId} />
            )
          )}
          {page === 'Study materials' && (
            !isFeatureUnlocked('tasks_homework') ? (
              <FeatureLockedScreen
                featureName="Study Materials & Digital Resources"
                description="Curriculum-aligned syllabus files, past papers, lecture notes, and teacher material uploads."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <StudyMaterials user={user} notify={notify} activeCampusId={activeCampusId} campuses={campuses} />
            )
          )}
          {page === 'Staff Salaries' && (
            (isFreePlan || !isFeatureUnlocked('staff_salaries')) ? (
              <FeatureLockedScreen
                featureName="Staff Salaries & HR Payroll"
                description="Staff salary schedules, deductions, allowances, payroll generation, and payslip printing."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <Salaries
                user={user}
                notify={notify}
                plan={orgPlan}
                isPremiumUnlocked={isFeatureUnlocked('salary_exports')}
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: isFreePlan ? 'all' : 'premium' })}
                activeCampusId={activeCampusId}
                campuses={campuses}
              />
            )
          )}
          {page === 'Grading Scale' && (
            <ErrorBoundary fallbackTitle="Grading Scale & Assessment Criteria">
              <GradingScalePage
                user={user}
                notify={notify}
                activeCampusId={activeCampusId}
                onSelectCampus={(newId) => {
                  setActiveCampusId(newId);
                  if (newId) {
                    localStorage.setItem('optimus_active_campus_id', String(newId));
                  } else {
                    localStorage.removeItem('optimus_active_campus_id');
                  }
                }}
                campuses={campuses}
                onNavigate={switchPage}
              />
            </ErrorBoundary>
          )}
          {page === 'Examinations' && (
            !isFeatureUnlocked('exams_datesheets') ? (
              <FeatureLockedScreen
                featureName="Examinations, Marks & Grading"
                description="Assessment schedule creation, date sheet generation, term examinations, and grading criteria configuration."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Examination & Academic Performance">
                <Examinations
                  user={user}
                  notify={notify}
                  activeCampusId={activeCampusId}
                  onSelectCampus={(newId) => {
                    setActiveCampusId(newId);
                    if (newId) {
                      localStorage.setItem('optimus_active_campus_id', String(newId));
                    } else {
                      localStorage.removeItem('optimus_active_campus_id');
                    }
                  }}
                  campuses={campuses}
                />
              </ErrorBoundary>
            )
          )}
          {page === 'Academic Quality Index' && (
            !isFeatureUnlocked('aqi') ? (
              <FeatureLockedScreen
                featureName="Academic Quality Index (AQI)"
                description="Multi-factor academic scoring, longitudinal term tracking, teacher effectiveness ratings, and predictive interventions."
                requiredPlan="Premium"
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: 'premium' })}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Academic Quality Index">
                <AcademicQualityIndex
                  user={user}
                  notify={notify}
                  activeCampusId={activeCampusId}
                  onSelectCampus={(newId) => {
                    setActiveCampusId(newId);
                    if (newId) {
                      localStorage.setItem('optimus_active_campus_id', String(newId));
                    } else {
                      localStorage.removeItem('optimus_active_campus_id');
                    }
                  }}
                  campuses={campuses}
                />
              </ErrorBoundary>
            )
          )}
          {page === 'Timetable' && (
            !isFeatureUnlocked('timetable') ? (
              <FeatureLockedScreen
                featureName="Class Timetable Scheduling"
                description="Master weekly timetables, teacher period allocation, and room conflict prevention."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <Timetable user={user} notify={notify} />
            )
          )}
          {page === 'Platform owner' && (
            <React.Suspense fallback={<div className="loader-screen"><div className="loader-brand-title">OPTIMUS <span>ORIEN</span></div><div>Loading Website Owner Console…</div></div>}>
              <AdminPortal user={user} notify={notify} onGoToApp={() => setPage('Overview')} />
            </React.Suspense>
          )}
          {page === 'Data import' && (
            !isFeatureUnlocked('csv_import') ? (
              <FeatureLockedScreen
                featureName="CSV Bulk Data Import"
                description="Bulk batch migration and CSV imports for students, staff, academic records, and parent rosters."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <DataImport user={user} notify={notify} />
            )
          )}
          {page === 'My performance' && <MyPerformance />}
          {page === 'Communication' && (
            (!user.is_independent && !isFeatureUnlocked('communication_network')) ? (
              <FeatureLockedScreen
                featureName="Communication & Networking Suite"
                description="Institutional community directory, verified leaderboards, direct chat, Q&A forums, online quizzes, and achievements."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <Communication
                user={user}
                notify={notify}
                activeCampusId={activeCampusId}
                campuses={campuses}
                onSelectCampus={(newId) => {
                  setActiveCampusId(newId);
                  if (newId) {
                    localStorage.setItem('optimus_active_campus_id', String(newId));
                  } else {
                    localStorage.removeItem('optimus_active_campus_id');
                  }
                }}
              />
            )
          )}
          {page === 'Announcements' && <Announcements user={user} notify={notify} />}
          {(page === 'Settings' || page === 'Theme & Colors') && (
            <Settings
              user={user}
              onUserUpdated={u => setUser(u)}
              notify={notify}
              initialTab={page === 'Theme & Colors' ? 'settings' : 'profile'}
            />
          )}
          {page === 'Permissions' && <Permissions user={user} notify={notify} />}
          {(page === 'Psychological Evaluation' || page === 'My Development Profile') && (
            !isFeatureUnlocked('psych_eval') ? (
              <FeatureLockedScreen
                featureName="Psychological Evaluation & Development Profile"
                description="Clinical evaluation templates, psychological dimension scoring, behavioural milestones, and developmental observation logs."
                requiredPlan="Premium"
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: 'premium' })}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Psychological Evaluation">
                <PsychologicalEvaluation
                  user={user}
                  notify={notify}
                  activeCampusId={activeCampusId}
                  initialMode={page === 'My Development Profile' ? 'student' : undefined}
                  onNavigate={switchPage}
                />
              </ErrorBoundary>
            )
          )}
          {['Students at Risk', 'At-risk list', 'Risk criteria', 'Review cases'].includes(page) && (
            !isFeatureUnlocked('early_intervention') ? (
              <FeatureLockedScreen
                featureName="Early Intervention & Support Cases"
                description="Student risk indicators, multi-tier intervention plans, case notes, and remediation tracking."
                requiredPlan="Premium"
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: 'premium' })}
              />
            ) : (
              <StudentsAtRisk user={user} notify={notify} initialTab={page} onNavigate={switchPage} activeCampusId={activeCampusId} campuses={campuses} />
            )
          )}
          {['Record', 'Record Overview', 'Staff Record', 'Student Record', 'Fees Record', 'Income & Expenses Record', 'Salaries Record'].includes(page) && (
            <ErrorBoundary fallbackTitle="School Record">
              <RecordPage
                page={page}
                user={user}
                notify={notify}
                activeCampusId={activeCampusId}
                campuses={campuses}
                onNavigate={switchPage}
              />
            </ErrorBoundary>
          )}
          {['Teacher Performance', 'Evaluation', 'Teacher Evaluation', 'Set Criteria', 'Teacher Criteria'].includes(page) && (
            !isFeatureUnlocked('teacher_insights') ? (
              <FeatureLockedScreen
                featureName="Teacher Performance & Instructional Insights"
                description="Evidence-based instructional analytics, class benchmark tracking, value-added intake growth, and supportive intervention plans."
                requiredPlan="Premium"
                onUpgrade={() => switchPage('Plan & Billing', { focusPlan: 'premium' })}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Teacher Performance">
                <TeacherPerformancePage
                  user={user}
                  notify={notify}
                  activeCampusId={activeCampusId}
                  campuses={campuses}
                  page={page}
                  initialTab={['Set Criteria', 'Teacher Criteria'].includes(page) ? 'criteria' : 'evaluation'}
                  onNavigateTab={(tab: string) => {
                    if (tab === 'criteria') switchPage('Set Criteria');
                    else switchPage('Evaluation');
                  }}
                />
              </ErrorBoundary>
            )
          )}
          {page === 'Leaderboard' && (
            (!user.is_independent && !isFeatureUnlocked('leaderboard')) ? (
              <FeatureLockedScreen
                featureName="Institutional & Global Leaderboards"
                description="Verified academic, campus, principal, teacher, and student achievement leaderboards."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Leaderboard">
                <LeaderboardView notify={notify} />
              </ErrorBoundary>
            )
          )}
          {page === 'Community' && (
            (!user.is_independent && !isFeatureUnlocked('community')) ? (
              <FeatureLockedScreen
                featureName="Educational Network & Community Directory"
                description="Connect with verified educators, campuses, principals, and institutional peers across the network."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Community">
                <CommunityView notify={notify} />
              </ErrorBoundary>
            )
          )}
          {page === 'Tutor Directory' && (
            <React.Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Loading Tutor Directory…</div>}>
              <PublicTutorsPage
                authenticated={true}
                onNavigate={(p) => {
                  window.history.pushState(null, '', p);
                  setCurrentPathname(p);
                }}
              />
            </React.Suspense>
          )}
          {['Inbox', 'Messages'].includes(page) && (
            (!user.is_independent && !isFeatureUnlocked('inbox_chat')) ? (
              <FeatureLockedScreen
                featureName="Inbox & Encrypted Direct Chat"
                description="Real-time end-to-end encrypted direct messaging across connected campus staff, teachers, parents, and students."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Inbox & Direct Messaging">
                <InboxView
                  currentUser={user}
                  notify={notify}
                />
              </ErrorBoundary>
            )
          )}
          {['Discussion', 'Discussions', 'Q&A Discussions', 'QA Discussions'].includes(page) && (
            (!user.is_independent && !isFeatureUnlocked('qa_discussions')) ? (
              <FeatureLockedScreen
                featureName="Academic Q&A Discussions"
                description="Moderated academic Q&A threads, accepted solutions, and cross-campus scholarly discussions."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Academic Q&A Discussions">
                <QADiscussionView
                  currentUser={user}
                  notify={notify}
                  campuses={campuses}
                  activeCampusId={activeCampusId}
                />
              </ErrorBoundary>
            )
          )}
          {['Online Assessments & Quiz Competitions', 'Online Assessments', 'Assessments'].includes(page) && (
            (!user.is_independent && !isFeatureUnlocked('online_assessments')) ? (
              <FeatureLockedScreen
                featureName="Online Assessments & Quiz Competitions"
                description="Host timed online quizzes, campus and global competitions, join-by-code contests, and instant peer standings."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Online Assessments">
                <OnlineAssessmentsView
                  notify={notify}
                  user={user}
                  activeCampusId={activeCampusId}
                  campuses={campuses}
                />
              </ErrorBoundary>
            )
          )}
          {['Achievements', 'Badges', 'Achievements & Badges'].includes(page) && (
            (!user.is_independent && !isFeatureUnlocked('achievements_badges')) ? (
              <FeatureLockedScreen
                featureName="Achievements, Badges & Recognition"
                description="Award verified academic merit badges, track student milestones, and showcase institutional honours."
                requiredPlan="Standard"
                onUpgrade={() => switchPage('Plan & Billing')}
              />
            ) : (
              <ErrorBoundary fallbackTitle="Achievements & Badges">
                <AchievementsView
                  currentUser={user}
                  notify={notify}
                />
              </ErrorBoundary>
            )
          )}
          {['Independent Classrooms', 'Classrooms & Tutoring', 'My Classrooms'].includes(page) && (
            user.is_independent && user.role === 'teacher' && user.email_verified === false ? (
              <IndependentEmailVerificationGate
                user={user}
                notify={notify}
                onVerified={(verifiedUser) => {
                  setUser(verifiedUser);
                  try { localStorage.setItem('optimus_user', JSON.stringify(verifiedUser)); } catch {}
                }}
              />
            ) : (
              <IndependentTeacherWorkspace
                user={user}
                notify={notify}
                onNavigate={switchPage}
              />
            )
          )}
          {['My Independent Classes', 'Student Learning Portal'].includes(page) && (
            <IndependentStudentPortal
              user={user}
              notify={notify}
              onNavigate={switchPage}
            />
          )}
          {['Parent Portal', 'Family Overview', 'Family Home'].includes(page) && (
            <ParentPortal
              user={user}
              notify={notify}
              initialPage={page}
            />
          )}
          </React.Suspense>

            </>
          )}
        </main>
        <footer className="footer">
          <span>© {new Date().getFullYear()} Optimus Orien. Made for better education.</span>
          <span><span className="online-indicator" /> Secure school intelligence platform</span>
        </footer>
      </div>

      {/* Create Modal */}
      {modal && config && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <div className="modal-icon"><Plus size={20} /></div>
              <div>
                <h3>Create {getSingularTitle(page)}</h3>
                <p>Complete the details below to add a new entry.</p>
              </div>
              <button onClick={() => setModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-fields">
                {page === 'Students' ? (() => {
                  const createModalCampus = campuses.find(c => String(c.id) === String(form.school)) || activeCampus;
                  const createModalCurSym = getCurrencySymbol((createModalCampus as any)?.currency || user?.currency || 'USD');
                  return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16, gridColumn: '1 / -1' }}>
                    {/* 1. Campus Selection */}
                    {!isSingleCampusRole ? (
                      <label>
                        Campus <span className="required">*</span>
                        <select
                          required
                          value={form.school || ''}
                          onChange={e => {
                            const sc = e.target.value;
                            setForm(s => ({ ...s, school: sc, school_class: '' }));
                            if (sc) {
                              list<{ id: number; name: string; school?: number; section?: string; display_name?: string }>('classes', { school: sc }).then(cls => {
                                if (cls && cls.length > 0) {
                                  setRefData(prev => {
                                    const merged = [...prev.classes];
                                    cls.forEach(c => {
                                      const idx = merged.findIndex(m => m.id === c.id);
                                      if (idx >= 0) merged[idx] = c;
                                      else merged.push(c);
                                    });
                                    return { ...prev, classes: merged };
                                  });
                                }
                              }).catch(() => {});
                            }
                          }}
                        >
                          <option value="">Select campus…</option>
                          {refData.schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </label>
                    ) : (
                      <div style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: 8, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #e2e8f0' }}>
                        <Building2 size={16} color="var(--brand-primary, #06b6d4)" />
                        <span>Assigned Campus: <strong>{activeCampus ? activeCampus.name : (campuses[0]?.name || 'Assigned Campus')}</strong></span>
                      </div>
                    )}

                    {/* 2. Class Selection (MANDATORY & AT TOP) */}
                    <label>
                      Class <span className="required">*</span>
                      <select
                        required
                        disabled={!form.school && !isSingleCampusRole}
                        value={form.school_class || ''}
                        onChange={e => setForm(s => ({ ...s, school_class: e.target.value }))}
                      >
                        <option value="">{form.school || isSingleCampusRole ? 'Select class…' : 'Select campus first'}</option>
                        {(() => {
                          const targetCampus = form.school || String(activeCampusId || '');
                          let cls = targetCampus ? refData.classes.filter(c => !c.school || String(c.school) === String(targetCampus)) : refData.classes;
                          if (cls.length === 0 && refData.classes.length > 0) cls = refData.classes;
                          return cls.map(c => (
                            <option key={c.id} value={c.id}>
                              {(c as any).display_name || ((c as any).section ? `${c.name} – ${(c as any).section}` : c.name)}
                            </option>
                          ));
                        })()}
                      </select>
                    </label>

                    {/* 3. Student Personal Details */}
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', letterSpacing: 0.8, borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                      Student Details
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                      <label>
                        First Name <span className="required">*</span>
                        <input
                          required
                          type="text"
                          placeholder="First name"
                          value={form.first_name || ''}
                          onChange={e => setForm(s => ({ ...s, first_name: e.target.value }))}
                        />
                      </label>
                      <label>
                        Last Name <span className="required">*</span>
                        <input
                          required
                          type="text"
                          placeholder="Last name"
                          value={form.last_name || ''}
                          onChange={e => setForm(s => ({ ...s, last_name: e.target.value }))}
                        />
                      </label>
                      <label>
                        Admission Number <span className="required">*</span>
                        <input
                          required
                          type="text"
                          placeholder="e.g. ADM-2026-001"
                          value={form.admission_number || ''}
                          onChange={e => setForm(s => ({ ...s, admission_number: e.target.value }))}
                        />
                      </label>
                      <label>
                        Gender <span className="required">*</span>
                        <select
                          required
                          value={form.gender || ''}
                          onChange={e => setForm(s => ({ ...s, gender: e.target.value }))}
                        >
                          <option value="">Select gender *</option>
                          <option value="male">Boy (Male)</option>
                          <option value="female">Girl (Female)</option>
                        </select>
                      </label>
                      <label>
                        Father Name <span className="required">*</span>
                        <input
                          required
                          type="text"
                          placeholder="Father name"
                          value={form.father_name || ''}
                          onChange={e => setForm(s => ({ ...s, father_name: e.target.value }))}
                        />
                      </label>
                      <label>
                        Mother Name
                        <input
                          type="text"
                          placeholder="Mother name (optional)"
                          value={form.mother_name || ''}
                          onChange={e => setForm(s => ({ ...s, mother_name: e.target.value }))}
                        />
                      </label>
                      <label>
                        Date of Birth
                        <input
                          type="date"
                          value={form.dob || ''}
                          onChange={e => setForm(s => ({ ...s, dob: e.target.value }))}
                        />
                      </label>
                      <label>
                        Enrolment Date <span className="required">*</span>
                        <input
                          required
                          type="date"
                          value={form.enrolled_on || ''}
                          onChange={e => setForm(s => ({ ...s, enrolled_on: e.target.value }))}
                        />
                      </label>
                    </div>

                    {/* 4. Guardian Details */}
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', letterSpacing: 0.8, borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                      Guardian Contact
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                      <label>
                        Guardian Phone
                        <input
                          type="tel"
                          placeholder="e.g. +92 300 1234567"
                          value={form.guardian_phone || ''}
                          onChange={e => setForm(s => ({ ...s, guardian_phone: e.target.value }))}
                        />
                      </label>
                    </div>

                    {/* 5. Fees Section */}
                    <div style={{ borderTop: '1px solid #edf0f8', paddingTop: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                        <div style={{ fontSize: 11, fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                          Student Fees & Billing Challan (Registration)
                        </div>
                        <div style={{ fontSize: 10, color: '#8892a5', fontWeight: 600 }}>
                          Monthly fee is required (&gt; 0) · Admission fee accepts 0 (for free admission)
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <label>
                          Monthly Tuition Fee ({createModalCurSym}) <span className="required">*</span>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            required
                            placeholder={`e.g. 5000 (Mandatory > 0)`}
                            value={form.monthly_fee || ''}
                            onChange={e => setForm(s => ({ ...s, monthly_fee: e.target.value }))}
                          />
                        </label>

                        <label>
                          New Admission Fee ({createModalCurSym}) <span className="required">*</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            placeholder={`e.g. 5000 (0 if free / waived)`}
                            value={form.admission_fee !== undefined ? form.admission_fee : ''}
                            onChange={e => setForm(s => ({ ...s, admission_fee: e.target.value }))}
                          />
                        </label>

                        <label>
                          Annual Fee ({createModalCurSym}) <span style={{ fontSize: 11, color: '#9ba2b4', fontWeight: 400 }}>(Optional)</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder={`e.g. 2500 (Optional)`}
                            value={form.annual_fee || ''}
                            onChange={e => setForm(s => ({ ...s, annual_fee: e.target.value }))}
                          />
                        </label>

                        <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '12px 14px', borderRadius: 10, border: '1px solid #e2e8f0', marginTop: 4 }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                            Extra Charges & Miscellaneous (Optional)
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
                            <label style={{ margin: 0 }}>
                              Extra Amount ({createModalCurSym})
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="e.g. 1500"
                                value={form.extra_charges || ''}
                                onChange={e => setForm(s => ({ ...s, extra_charges: e.target.value }))}
                              />
                            </label>
                            <label style={{ margin: 0 }}>
                              Reason for Extra Charges {Number(form.extra_charges) > 0 && <span className="required">*</span>}
                              <input
                                type="text"
                                placeholder="e.g. Uniform, Lab Security, Registration Books…"
                                value={form.extra_charges_reason || ''}
                                onChange={e => setForm(s => ({ ...s, extra_charges_reason: e.target.value }))}
                                required={Number(form.extra_charges) > 0}
                              />
                            </label>
                          </div>
                        </div>

                        {/* Due Date Options */}
                        <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '14px 16px', borderRadius: 10, border: '1px solid #e2e8f0', marginTop: 4 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 10 }}>
                            Fee Due Date Option
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: dueDateMode === 'custom' ? 12 : 0 }}>
                            <label style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              margin: 0,
                              padding: '10px 14px',
                              borderRadius: 8,
                              border: dueDateMode === 'standard' ? '1.5px solid #6366f1' : '1px solid #cbd5e1',
                              background: dueDateMode === 'standard' ? '#eef2ff' : '#ffffff',
                              cursor: 'pointer',
                              fontSize: 13,
                              fontWeight: 600,
                              color: dueDateMode === 'standard' ? '#4338ca' : '#475569'
                            }}>
                              <input
                                type="radio"
                                name="due_date_mode"
                                value="standard"
                                checked={dueDateMode === 'standard'}
                                onChange={() => setDueDateMode('standard')}
                                style={{ width: 16, height: 16, margin: 0, padding: 0, flexShrink: 0, cursor: 'pointer' }}
                              />
                              <span>Standard (Default 10 days)</span>
                            </label>
                            <label style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              margin: 0,
                              padding: '10px 14px',
                              borderRadius: 8,
                              border: dueDateMode === 'custom' ? '1.5px solid #6366f1' : '1px solid #cbd5e1',
                              background: dueDateMode === 'custom' ? '#eef2ff' : '#ffffff',
                              cursor: 'pointer',
                              fontSize: 13,
                              fontWeight: 600,
                              color: dueDateMode === 'custom' ? '#4338ca' : '#475569'
                            }}>
                              <input
                                type="radio"
                                name="due_date_mode"
                                value="custom"
                                checked={dueDateMode === 'custom'}
                                onChange={() => setDueDateMode('custom')}
                                style={{ width: 16, height: 16, margin: 0, padding: 0, flexShrink: 0, cursor: 'pointer' }}
                              />
                              <span>Custom due date for this student</span>
                            </label>
                          </div>
                          {dueDateMode === 'custom' && (
                            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                              <label style={{ margin: 0, maxWidth: 220, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, fontWeight: 700, color: '#475569' }}>
                                <span>Custom Due Date <span className="required" style={{ color: '#ef4444' }}>*</span></span>
                                <input
                                  type="date"
                                  required={dueDateMode === 'custom'}
                                  value={customDueDate}
                                  onChange={e => setCustomDueDate(e.target.value)}
                                  style={{ width: '100%', marginTop: 0 }}
                                />
                              </label>
                            </div>
                          )}
                        </div>

                        {/* Dynamic Custom Charges */}
                        <div style={{ gridColumn: '1 / -1', marginTop: 4 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                              New Categories of Charges
                            </div>
                            <button
                              type="button"
                              className="outline-btn"
                              style={{ fontSize: 12, padding: '4px 10px', height: 'auto', gap: 4 }}
                              onClick={() => setDynamicCharges(prev => [...prev, { id: Math.random().toString(36).slice(2), name: '', amount: '' }])}
                            >
                              <Plus size={13} /> Add Custom Charge
                            </button>
                          </div>

                          {dynamicCharges.length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {dynamicCharges.map((dc, idx) => (
                                <div key={dc.id} className="custom-charge-row">
                                  <input
                                    type="text"
                                    placeholder="Charges Name (e.g. Science Lab, Sports Kit, ID Card)"
                                    value={dc.name}
                                    onChange={e => {
                                      const val = e.target.value;
                                      setDynamicCharges(prev => prev.map((item, i) => i === idx ? { ...item, name: val } : item));
                                    }}
                                  />
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    placeholder={`Amount (${createModalCurSym})`}
                                    value={dc.amount}
                                    onChange={e => {
                                      const val = e.target.value;
                                      setDynamicCharges(prev => prev.map((item, i) => i === idx ? { ...item, amount: val } : item));
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    style={{ color: '#ef4444', padding: 6 }}
                                    title="Remove charge"
                                    onClick={() => setDynamicCharges(prev => prev.filter((_, i) => i !== idx))}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div style={{ gridColumn: '1 / -1', background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: '10px 14px', borderRadius: 8, fontSize: 11, lineHeight: 1.5 }}>
                          <strong>Challan Workflow:</strong> Saving this student registers them in the chosen class and generates their fee voucher. When admission fee is {createModalCurSym}0, a waived voucher ({createModalCurSym}0.00) is recorded without marking them as a defaulter.
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })() : (
                  config.fields.map(f => {
                    if (f.key === 'school') return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select
                          required={f.required}
                          value={form.school || String(activeCampusId || refData.schools[0]?.id || '')}
                          onChange={e => {
                            const sc = e.target.value;
                            setForm(s => ({ ...s, school: sc, school_class: '', subject: '' }));
                          }}
                        >
                          <option value="">Select campus…</option>
                          {refData.schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </label>
                    );
                    if (f.key === 'academic_year') {
                      const currentCampus = form.school || String(activeCampusId || '');
                      const yrs = currentCampus ? refData.years.filter(y => !y.school || String(y.school) === currentCampus) : refData.years;
                      return (
                        <label key={f.key}>
                          {f.label}{f.required && <span className="required"> *</span>}
                          <select required={f.required} value={form.academic_year || ''} onChange={e => setForm(s => ({ ...s, academic_year: e.target.value }))}>
                            <option value="">Select academic year…</option>
                            {yrs.map(y => <option key={y.id} value={y.id}>{y.name}</option>)}
                          </select>
                        </label>
                      );
                    }
                    if (f.key === 'teacher') {
                      const currentCampus = form.school || String(activeCampusId || '');
                      const tchs = currentCampus ? refData.teachers.filter(t => !t.school_id || String(t.school_id) === currentCampus) : refData.teachers;
                      return (
                        <label key={f.key}>
                          {f.label}{f.required && <span className="required"> *</span>}
                          <select value={form.teacher || ''} onChange={e => setForm(s => ({ ...s, teacher: e.target.value }))}>
                            <option value="">Select class teacher (optional)</option>
                            {tchs.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                          </select>
                        </label>
                      );
                    }
                    if (f.key === 'school_class') {
                      const currentCampus = form.school || String(activeCampusId || '');
                      const cls = currentCampus ? refData.classes.filter(c => !c.school || String(c.school) === currentCampus) : refData.classes;
                      return (
                        <label key={f.key}>
                          {f.label}{f.required && <span className="required"> *</span>}
                          <select required={f.required} value={form.school_class || ''} onChange={e => setForm(s => ({ ...s, school_class: e.target.value }))}>
                            <option value="">Select class…</option>
                            {cls.map(c => <option key={c.id} value={c.id}>{(c as any).display_name || ((c as any).section ? `${c.name} – ${(c as any).section}` : c.name)}</option>)}
                          </select>
                        </label>
                      );
                    }
                    if (f.key === 'subject') {
                      const currentCampus = form.school || String(activeCampusId || '');
                      const subs = currentCampus ? refData.subjects.filter(s => !s.school || String(s.school) === currentCampus) : refData.subjects;
                      return (
                        <label key={f.key}>
                          {f.label}{f.required && <span className="required"> *</span>}
                          <select required={f.required} value={form.subject || ''} onChange={e => setForm(s => ({ ...s, subject: e.target.value }))}>
                            <option value="">Select subject…</option>
                            {subs.map(sub => <option key={sub.id} value={sub.id}>{sub.name} {sub.code ? `(${sub.code})` : ''}</option>)}
                          </select>
                        </label>
                      );
                    }
                    if (f.key === 'curriculum') return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <CurriculumSingleSelect
                          value={form.curriculum || ''}
                          onChange={val => setForm(s => ({ ...s, curriculum: val }))}
                          placeholder="Select curriculum or type to search…"
                          required={f.required}
                        />
                      </label>
                    );
                  if (f.key === 'gender') return (
                      <label key={f.key}>
                        {f.label}<span className="required"> *</span>
                        <select required value={form.gender || ''} onChange={e => setForm(s => ({ ...s, gender: e.target.value }))}>
                          <option value="">Select gender *</option>
                          <option value="male">Boy (Male)</option>
                          <option value="female">Girl (Female)</option>
                        </select>
                      </label>
                    );
                    if (f.key === 'status' && page === 'Attendance') return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select required={f.required} value={form.status || 'present'} onChange={e => setForm(s => ({ ...s, status: e.target.value }))}>
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                          <option value="late">Late</option>
                          <option value="excused">Excused</option>
                        </select>
                      </label>
                    );
                    if (f.key === 'priority' && page === 'Interventions') return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select value={form.priority || 'medium'} onChange={e => setForm(s => ({ ...s, priority: e.target.value }))}>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </label>
                    );
                    if (f.key === 'status' && page === 'Interventions') return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select value={form.status || 'open'} onChange={e => setForm(s => ({ ...s, status: e.target.value }))}>
                          <option value="open">Open</option>
                          <option value="in_progress">In progress</option>
                          <option value="monitoring">Monitoring</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </label>
                    );
                    return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <input required={f.required} type={f.type || 'text'} value={form[f.key] || ''} onChange={e => setForm(s => ({ ...s, [f.key]: e.target.value }))} placeholder={f.label} />
                      </label>
                    );
                  })
                )}
                {page === 'Subjects' && (
                  <div style={{ gridColumn: '1 / -1', marginTop: 8, background: '#f8fafc', padding: 14, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                          Assign this Subject to Class(es)
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          Choose which classes in this campus will be taught this subject
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="outline-btn"
                          style={{ fontSize: 11, padding: '3px 8px', height: 'auto' }}
                          onClick={() => {
                            const curCampus = form.school || String(activeCampusId || refData.schools[0]?.id || '');
                            const campusCls = refData.classes.filter(c => !curCampus || !c.school || String(c.school) === curCampus);
                            setSubjectAssignedClasses(campusCls.map(c => c.id));
                          }}
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          className="outline-btn"
                          style={{ fontSize: 11, padding: '3px 8px', height: 'auto' }}
                          onClick={() => setSubjectAssignedClasses([])}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    {(() => {
                      const curCampus = form.school || String(activeCampusId || refData.schools[0]?.id || '');
                      const campusCls = refData.classes.filter(c => !curCampus || !c.school || String(c.school) === curCampus);
                      if (campusCls.length === 0) {
                        return (
                          <div style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic', padding: 8 }}>
                            No classes available for this campus. Please create a class first.
                          </div>
                        );
                      }
                      return (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxHeight: 180, overflowY: 'auto', padding: 2 }}>
                          {campusCls.map(cls => {
                            const isSelected = subjectAssignedClasses.includes(cls.id);
                            return (
                              <button
                                type="button"
                                key={cls.id}
                                className={`class-subject-pill ${isSelected ? 'selected' : ''}`}
                                onClick={() => {
                                  setSubjectAssignedClasses(prev =>
                                    isSelected ? prev.filter(id => id !== cls.id) : [...prev, cls.id]
                                  );
                                }}
                              >
                                {isSelected ? <Check size={13} color="#4338ca" /> : <Plus size={13} color="#94a3b8" />}
                                <span>{(cls as any).display_name || ((cls as any).section ? `${cls.name} (${(cls as any).section})` : cls.name)}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="outline-btn" onClick={() => setModal(false)}>Cancel</button>
                <button className="primary-btn" disabled={saving}>{saving ? 'Saving…' : 'Create record'} <ArrowRight size={16} /></button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editModal && config && editingRecord && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <div className="modal-icon"><Pencil size={20} /></div>
              <div>
                <h3>Edit {getSingularTitle(page)}</h3>
                <p>Modify record fields and save changes.</p>
              </div>
              <button onClick={() => setEditModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleEditSave}>
              <div className="modal-fields">
                {config.fields.map(f => {
                  if (f.key === 'school') return (
                    <label key={f.key}>
                      {f.label}{f.required && <span className="required"> *</span>}
                      <select
                        required={f.required}
                        value={editForm.school || ''}
                        onChange={e => {
                          const sc = e.target.value;
                          setEditForm(s => ({ ...s, school: sc, school_class: '', subject: '' }));
                          if (sc) {
                            list<{ id: number; name: string; school?: number; section?: string; display_name?: string }>('classes', { school: sc }).then(cls => {
                              if (cls && cls.length > 0) {
                                setRefData(prev => {
                                  const merged = [...prev.classes];
                                  cls.forEach(c => {
                                    const idx = merged.findIndex(m => m.id === c.id);
                                    if (idx >= 0) merged[idx] = c;
                                    else merged.push(c);
                                  });
                                  return { ...prev, classes: merged };
                                });
                              }
                            }).catch(() => {});
                          }
                        }}
                      >
                        <option value="">Select campus…</option>
                        {campuses.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </label>
                  );
                  if (f.key === 'school_class') {
                    const currentCampus = editForm.school || String(activeCampusId || '');
                    let cls = currentCampus ? refData.classes.filter(c => !c.school || String(c.school) === String(currentCampus)) : refData.classes;
                    if (cls.length === 0 && refData.classes.length > 0) {
                      cls = refData.classes;
                    }
                    return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select
                          required={f.required}
                          value={editForm.school_class || ''}
                          onChange={e => {
                            const scId = e.target.value;
                            const matchedClass = refData.classes.find(c => String(c.id) === scId);
                            setEditForm(s => ({
                              ...s,
                              school_class: scId,
                              school: s.school || (matchedClass?.school ? String(matchedClass.school) : s.school)
                            }));
                          }}
                        >
                          <option value="">Select class…</option>
                          {cls.map(c => <option key={c.id} value={c.id}>{(c as any).display_name || ((c as any).section ? `${c.name} – ${(c as any).section}` : c.name)}</option>)}
                        </select>
                      </label>
                    );
                  }
                  if (f.key === 'subject') {
                    const currentCampus = editForm.school || String(activeCampusId || '');
                    const subs = currentCampus ? refData.subjects.filter(s => !s.school || String(s.school) === currentCampus) : refData.subjects;
                    return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select required={f.required} value={editForm.subject || ''} onChange={e => setEditForm(s => ({ ...s, subject: e.target.value }))}>
                          <option value="">Select subject…</option>
                          {subs.map(sub => <option key={sub.id} value={sub.id}>{sub.name} {sub.code ? `(${sub.code})` : ''}</option>)}
                        </select>
                      </label>
                    );
                  }
                  if (f.key === 'teacher') {
                    const currentCampus = editForm.school || String(activeCampusId || (editingRecord as any).school || (editingRecord as any).school_id || '');
                    const tchs = currentCampus ? refData.teachers.filter(t => !t.school_id || String(t.school_id) === currentCampus) : refData.teachers;
                    return (
                      <label key={f.key}>
                        {f.label}{f.required && <span className="required"> *</span>}
                        <select
                          value={editForm.teacher || ''}
                          onChange={e => setEditForm(s => ({ ...s, teacher: e.target.value }))}
                        >
                          <option value="">Select class teacher (optional)</option>
                          {tchs.map(t => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }
                  if (f.key === 'curriculum') return (
                    <label key={f.key}>
                      {f.label}{f.required && <span className="required"> *</span>}
                      <CurriculumSingleSelect
                        value={editForm.curriculum || ''}
                        onChange={val => setEditForm(s => ({ ...s, curriculum: val }))}
                        placeholder="Select curriculum or type to search…"
                        required={f.required}
                      />
                    </label>
                  );
                  if (f.key === 'gender') return (
                    <label key={f.key}>
                      {f.label}<span className="required"> *</span>
                      <select required value={editForm.gender || ''} onChange={e => setEditForm(s => ({ ...s, gender: e.target.value }))}>
                        <option value="">Select gender *</option>
                        <option value="male">Boy (Male)</option>
                        <option value="female">Girl (Female)</option>
                      </select>
                    </label>
                  );
                  if (f.key === 'status' && page === 'Attendance') return (
                    <label key={f.key}>
                      {f.label}{f.required && <span className="required"> *</span>}
                      <select required={f.required} value={editForm.status || 'present'} onChange={e => setEditForm(s => ({ ...s, status: e.target.value }))}>
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="late">Late</option>
                        <option value="excused">Excused</option>
                      </select>
                    </label>
                  );
                  if (f.key === 'priority' && page === 'Interventions') return (
                    <label key={f.key}>
                      {f.label}{f.required && <span className="required"> *</span>}
                      <select value={editForm.priority || 'medium'} onChange={e => setEditForm(s => ({ ...s, priority: e.target.value }))}>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </label>
                  );
                  if (f.key === 'status' && page === 'Interventions') return (
                    <label key={f.key}>
                      {f.label}{f.required && <span className="required"> *</span>}
                      <select value={editForm.status || 'open'} onChange={e => setEditForm(s => ({ ...s, status: e.target.value }))}>
                        <option value="open">Open</option>
                        <option value="in_progress">In progress</option>
                        <option value="monitoring">Monitoring</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </label>
                  );
                  return (
                    <label key={f.key}>
                      {f.label}{f.required && <span className="required"> *</span>}
                      <input required={f.required} type={f.type || 'text'} value={editForm[f.key] || ''} onChange={e => setEditForm(s => ({ ...s, [f.key]: e.target.value }))} placeholder={f.label} />
                    </label>
                  );
                })}
                {page === 'Subjects' && (
                  <div style={{ gridColumn: '1 / -1', marginTop: 8, background: '#f8fafc', padding: 14, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                          Assign to Class(es)
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          Choose which classes in this campus will be taught this subject
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="outline-btn"
                          style={{ fontSize: 11, padding: '3px 8px', height: 'auto' }}
                          onClick={() => {
                            const curCampus = editForm.school || String(activeCampusId || (editingRecord as any)?.school || (editingRecord as any)?.school_id || '');
                            const campusCls = refData.classes.filter(c => !curCampus || !c.school || String(c.school) === curCampus);
                            setSubjectAssignedClasses(campusCls.map(c => c.id));
                          }}
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          className="outline-btn"
                          style={{ fontSize: 11, padding: '3px 8px', height: 'auto' }}
                          onClick={() => setSubjectAssignedClasses([])}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    {(() => {
                      const curCampus = editForm.school || String(activeCampusId || (editingRecord as any)?.school || (editingRecord as any)?.school_id || '');
                      const campusCls = refData.classes.filter(c => !curCampus || !c.school || String(c.school) === curCampus);
                      if (campusCls.length === 0) {
                        return (
                          <div style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic', padding: 8 }}>
                            No classes available for this campus. Please create a class first.
                          </div>
                        );
                      }
                      return (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxHeight: 180, overflowY: 'auto', padding: 2 }}>
                          {campusCls.map(cls => {
                            const isSelected = subjectAssignedClasses.includes(cls.id);
                            return (
                              <button
                                type="button"
                                key={cls.id}
                                className={`class-subject-pill ${isSelected ? 'selected' : ''}`}
                                onClick={() => {
                                  setSubjectAssignedClasses(prev =>
                                    isSelected ? prev.filter(id => id !== cls.id) : [...prev, cls.id]
                                  );
                                }}
                              >
                                {isSelected ? <Check size={13} color="#4338ca" /> : <Plus size={13} color="#94a3b8" />}
                                <span>{(cls as any).display_name || ((cls as any).section ? `${cls.name} (${(cls as any).section})` : cls.name)}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}
                {page === 'Students' && (() => {
                  const editModalCampus = campuses.find(c => String(c.id) === String(editForm.school || (editingRecord as any)?.school)) || activeCampus;
                  const editModalCurSym = getCurrencySymbol((editModalCampus as any)?.currency || user?.currency || 'USD');
                  return (
                    <div style={{ gridColumn: '1 / -1', borderTop: '1px solid #e2e8f0', marginTop: 12, paddingTop: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <Receipt size={18} color="#6366f1" />
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: '#1e293b' }}>
                          Fee Billing & Challan Information
                        </h4>
                      </div>
                      <p style={{ margin: '0 0 14px 0', fontSize: 12, color: '#64748b' }}>
                        Modify monthly tuition fee rate, admission charges, annual fee, and due dates.
                      </p>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                        <label>
                          Monthly Tuition Fee ({editModalCurSym}) <span className="required">*</span>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            required
                            placeholder="e.g. 5000 (Mandatory > 0)"
                            value={editForm.monthly_fee || ''}
                            onChange={e => setEditForm(s => ({ ...s, monthly_fee: e.target.value }))}
                          />
                        </label>

                        <label>
                          New Admission Fee ({editModalCurSym}) <span className="required">*</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            placeholder="e.g. 5000 (0 if free / waived)"
                            value={editForm.admission_fee !== undefined ? editForm.admission_fee : ''}
                            onChange={e => setEditForm(s => ({ ...s, admission_fee: e.target.value }))}
                          />
                        </label>

                        <label>
                          Annual Fee ({editModalCurSym}) <span style={{ fontSize: 11, color: '#9ba2b4', fontWeight: 400 }}>(Optional)</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 2500 (Optional)"
                            value={editForm.annual_fee || ''}
                            onChange={e => setEditForm(s => ({ ...s, annual_fee: e.target.value }))}
                          />
                        </label>

                        <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '12px 14px', borderRadius: 10, border: '1px solid #e2e8f0', marginTop: 4 }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                            Extra Charges & Miscellaneous (Optional)
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
                            <label style={{ margin: 0 }}>
                              Extra Amount ({editModalCurSym})
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="e.g. 1500"
                                value={editForm.extra_charges || ''}
                                onChange={e => setEditForm(s => ({ ...s, extra_charges: e.target.value }))}
                              />
                            </label>
                            <label style={{ margin: 0 }}>
                              Reason for Extra Charges {Number(editForm.extra_charges) > 0 && <span className="required">*</span>}
                              <input
                                type="text"
                                placeholder="e.g. Uniform, Lab Security, Registration Books…"
                                value={editForm.extra_charges_reason || ''}
                                onChange={e => setEditForm(s => ({ ...s, extra_charges_reason: e.target.value }))}
                                required={Number(editForm.extra_charges) > 0}
                              />
                            </label>
                          </div>
                        </div>

                        {/* Due Date Options */}
                        <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '14px 16px', borderRadius: 10, border: '1px solid #e2e8f0', marginTop: 4 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 10 }}>
                            Fee Due Date Option
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: editDueDateMode === 'custom' ? 12 : 0 }}>
                            <label style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              margin: 0,
                              padding: '10px 14px',
                              borderRadius: 8,
                              border: editDueDateMode === 'standard' ? '1.5px solid #6366f1' : '1px solid #cbd5e1',
                              background: editDueDateMode === 'standard' ? '#eef2ff' : '#ffffff',
                              cursor: 'pointer',
                              fontSize: 13,
                              fontWeight: 600,
                              color: editDueDateMode === 'standard' ? '#4338ca' : '#475569'
                            }}>
                              <input
                                type="radio"
                                name="edit_due_date_mode"
                                value="standard"
                                checked={editDueDateMode === 'standard'}
                                onChange={() => setEditDueDateMode('standard')}
                                style={{ width: 16, height: 16, margin: 0, padding: 0, flexShrink: 0, cursor: 'pointer' }}
                              />
                              <span>Standard (Default 10 days)</span>
                            </label>
                            <label style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              margin: 0,
                              padding: '10px 14px',
                              borderRadius: 8,
                              border: editDueDateMode === 'custom' ? '1.5px solid #6366f1' : '1px solid #cbd5e1',
                              background: editDueDateMode === 'custom' ? '#eef2ff' : '#ffffff',
                              cursor: 'pointer',
                              fontSize: 13,
                              fontWeight: 600,
                              color: editDueDateMode === 'custom' ? '#4338ca' : '#475569'
                            }}>
                              <input
                                type="radio"
                                name="edit_due_date_mode"
                                value="custom"
                                checked={editDueDateMode === 'custom'}
                                onChange={() => setEditDueDateMode('custom')}
                                style={{ width: 16, height: 16, margin: 0, padding: 0, flexShrink: 0, cursor: 'pointer' }}
                              />
                              <span>Custom due date for this student</span>
                            </label>
                          </div>
                          {editDueDateMode === 'custom' && (
                            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                              <label style={{ margin: 0, maxWidth: 220, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, fontWeight: 700, color: '#475569' }}>
                                <span>Custom Due Date <span className="required" style={{ color: '#ef4444' }}>*</span></span>
                                <input
                                  type="date"
                                  required={editDueDateMode === 'custom'}
                                  value={editCustomDueDate}
                                  onChange={e => setEditCustomDueDate(e.target.value)}
                                  style={{ width: '100%', marginTop: 0 }}
                                />
                              </label>
                            </div>
                          )}
                        </div>

                        {/* Dynamic Custom Charges */}
                        <div style={{ gridColumn: '1 / -1', marginTop: 4 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                              Additional Fee Categories
                            </div>
                            <button
                              type="button"
                              className="outline-btn"
                              style={{ fontSize: 12, padding: '4px 10px', height: 'auto', gap: 4 }}
                              onClick={() => setEditDynamicCharges(prev => [...prev, { id: Math.random().toString(36).slice(2), name: '', amount: '' }])}
                            >
                              <Plus size={13} /> Add Fee Item
                            </button>
                          </div>

                          {editDynamicCharges.length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                              {editDynamicCharges.map((charge, idx) => (
                                <div key={charge.id} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 36px', gap: 8, alignItems: 'center' }}>
                                  <input
                                    type="text"
                                    placeholder="Charge category name (e.g. Science Lab, Sports)"
                                    value={charge.name}
                                    onChange={e => {
                                      const val = e.target.value;
                                      setEditDynamicCharges(prev => prev.map((item, i) => i === idx ? { ...item, name: val } : item));
                                    }}
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder={`Amount (${editModalCurSym})`}
                                    value={charge.amount}
                                    onChange={e => {
                                      const val = e.target.value;
                                      setEditDynamicCharges(prev => prev.map((item, i) => i === idx ? { ...item, amount: val } : item));
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setEditDynamicCharges(prev => prev.filter((_, i) => i !== idx))}
                                    style={{
                                      background: '#fee2e2',
                                      color: '#dc2626',
                                      border: 'none',
                                      borderRadius: 8,
                                      height: 38,
                                      display: 'grid',
                                      placeItems: 'center',
                                      cursor: 'pointer'
                                    }}
                                    title="Remove charge"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
              <div className="modal-footer">
                <button type="button" className="outline-btn" onClick={() => setEditModal(false)}>Cancel</button>
                <button className="primary-btn" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} <ArrowRight size={16} /></button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Campus Prompt Modal for All-Campuses drilldowns */}
      {campusPromptModal?.isOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520, borderRadius: 16 }}>
            <div className="modal-head">
              <div className="modal-icon" style={{ background: '#ede9fe', color: '#6d28d9' }}><Building2 size={22} /></div>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>Select Campus</h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>Choose which campus you want to view for {campusPromptModal.cardLabel}</p>
              </div>
              <button type="button" onClick={() => setCampusPromptModal(null)} aria-label="Close modal"><X size={20} /></button>
            </div>
            <div style={{ padding: '20px 24px' }}>
              <div style={{ fontSize: 13, color: '#475569', marginBottom: 14, lineHeight: 1.5 }}>
                Please select a campus or choose All Campuses to open <b>{campusPromptModal.cardLabel}</b>:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 320, overflowY: 'auto' }}>
                {/* All Campuses Option */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveCampusId(null);
                    localStorage.removeItem('optimus_active_campus_id');
                    setCampusPromptModal(null);
                    notify('Showing data across all campuses');
                    switchPage(campusPromptModal.targetPage);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 18px',
                    background: activeCampusId === null ? '#eff6ff' : '#f8fafc',
                    border: activeCampusId === null ? '1.5px solid #6366f1' : '1px solid #e2e8f0',
                    borderRadius: 12,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: '#e0e7ff',
                      border: '1px solid #c7d2fe',
                      color: '#4338ca',
                      display: 'grid',
                      placeItems: 'center'
                    }}>
                      <Building2 size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>All Campuses</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        Network-wide aggregated view • Across all {campuses.length} branches
                      </div>
                    </div>
                  </div>
                  <ArrowRight size={16} color="#94a3b8" />
                </button>

                {campuses.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveCampusId(c.id);
                      localStorage.setItem('optimus_active_campus_id', String(c.id));
                      setCampusPromptModal(null);
                      notify(`Filtered to campus: ${c.name}`);
                      switchPage(campusPromptModal.targetPage, { school: String(c.id) });
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '14px 18px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 12,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        color: '#4f46e5',
                        display: 'grid',
                        placeItems: 'center'
                      }}>
                        <Building2 size={18} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{c.name}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          {c.principal_name ? <span style={{ color: '#4338ca', fontWeight: 600 }}>Principal: {c.principal_name} • </span> : ''}
                          {c.code || 'Campus'} {c.city ? `• ${c.city}` : ''}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={16} color="#94a3b8" />
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-footer" style={{ padding: '14px 24px', borderTop: '1px solid #f0f1f6', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
              <button type="button" className="outline-btn" onClick={() => setCampusPromptModal(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {assignClassSubjectsModalOpen && (
        <div className="modal-backdrop" onClick={() => setAssignClassSubjectsModalOpen(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="modal-head">
              <div className="modal-icon" style={{ background: '#ede9fe', color: '#6d28d9' }}><BookOpen size={22} /></div>
              <div>
                <h3>Assign Subjects to Class</h3>
                <p>Select a class and assign multiple curriculum subjects to it at once.</p>
              </div>
              <button onClick={() => setAssignClassSubjectsModalOpen(false)}><X size={20} /></button>
            </div>
            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {campuses.length > 1 && (
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#475569' }}>
                    Campus
                  </label>
                  <select
                    value={selectedClassCampusId || ''}
                    onChange={e => {
                      const cid = Number(e.target.value);
                      setSelectedClassCampusId(cid);
                      const firstCls = refData.classes.find(c => c.school === cid);
                      setSelectedClassForSubjects(firstCls ? firstCls.id : null);
                      if (firstCls) fetchClassSubjects(firstCls.id);
                      else {
                        setClassAssignedSubjectIds([]);
                        setClassAvailableSubjects([]);
                      }
                    }}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                  >
                    {campuses.map(cp => <option key={cp.id} value={cp.id}>{cp.name}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6, color: '#475569' }}>
                  Select Class <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select
                  value={selectedClassForSubjects || ''}
                  onChange={e => {
                    const cid = Number(e.target.value);
                    setSelectedClassForSubjects(cid);
                    if (cid) fetchClassSubjects(cid);
                  }}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                >
                  <option value="">Choose a class…</option>
                  {refData.classes
                    .filter(c => !selectedClassCampusId || !c.school || c.school === selectedClassCampusId)
                    .map(c => (
                      <option key={c.id} value={c.id}>
                        {(c as any).display_name || ((c as any).section ? `${c.name} (${(c as any).section})` : c.name)}
                      </option>
                    ))}
                </select>
              </div>

              {selectedClassForSubjects ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                      Subjects for this Class ({classAssignedSubjectIds.length} assigned)
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="outline-btn"
                        style={{ fontSize: 11, padding: '3px 8px', height: 'auto' }}
                        onClick={() => setClassAssignedSubjectIds(classAvailableSubjects.map(s => s.id))}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="outline-btn"
                        style={{ fontSize: 11, padding: '3px 8px', height: 'auto' }}
                        onClick={() => setClassAssignedSubjectIds([])}
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  {classAvailableSubjects.length > 5 && (
                    <input
                      type="text"
                      placeholder="Filter subjects by name or code..."
                      value={subjectFilterQuery}
                      onChange={e => setSubjectFilterQuery(e.target.value)}
                      style={{ width: '100%', padding: '7px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #e2e8f0', marginBottom: 8 }}
                    />
                  )}

                  {loadingClassSubjects ? (
                    <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                      Loading subjects...
                    </div>
                  ) : classAvailableSubjects.length === 0 ? (
                    <div style={{ padding: 16, background: '#f8fafc', borderRadius: 8, textAlign: 'center', color: '#64748b', fontSize: 12 }}>
                      No subjects found for this campus. Please create subjects in the Subjects tab first.
                    </div>
                  ) : (
                    <div style={{
                      maxHeight: 240,
                      overflowY: 'auto',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      padding: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6
                    }}>
                      {classAvailableSubjects
                        .filter(s => !subjectFilterQuery || s.name.toLowerCase().includes(subjectFilterQuery.toLowerCase()) || (s.code && s.code.toLowerCase().includes(subjectFilterQuery.toLowerCase())))
                        .map(sub => {
                          const isChecked = classAssignedSubjectIds.includes(sub.id);
                          return (
                            <label
                              key={sub.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 12px',
                                borderRadius: 6,
                                background: isChecked ? '#f0fdf4' : '#ffffff',
                                border: isChecked ? '1px solid #86efac' : '1px solid #f1f5f9',
                                cursor: 'pointer',
                                margin: 0
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {
                                    setClassAssignedSubjectIds(prev =>
                                      isChecked ? prev.filter(id => id !== sub.id) : [...prev, sub.id]
                                    );
                                  }}
                                  style={{ width: 16, height: 16, margin: 0 }}
                                />
                                <span style={{ fontSize: 13, fontWeight: 600, color: isChecked ? '#166534' : '#1e293b' }}>
                                  {sub.name}
                                </span>
                              </div>
                              {sub.code && (
                                <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>
                                  {sub.code}
                                </span>
                              )}
                            </label>
                          );
                        })}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ padding: 20, background: '#f8fafc', borderRadius: 8, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                  Please select a class above to manage its assigned subjects.
                </div>
              )}
            </div>
            <div className="modal-footer" style={{ padding: '12px 20px' }}>
              <button type="button" className="outline-btn" onClick={() => setAssignClassSubjectsModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={!selectedClassForSubjects || savingClassSubjects}
                onClick={handleSaveClassSubjects}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {savingClassSubjects ? 'Saving...' : 'Save Class Subjects'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast"><CheckCircle2 size={18} />{toast}<button onClick={() => setToast('')}><X size={16} /></button></div>
      )}

      {receiptData && (
        <CredentialsReceiptModal
          receipt={receiptData}
          onClose={() => setReceiptData(null)}
        />
      )}

      {credentialsStudentId !== null && (
        <UserCredentialsModal
          studentId={credentialsStudentId > 0 ? credentialsStudentId : null}
          userId={null}
          onClose={() => setCredentialsStudentId(null)}
          notify={notify}
        />
      )}

      {credentialsUserId !== null && (
        <UserCredentialsModal
          studentId={null}
          userId={credentialsUserId}
          onClose={() => setCredentialsUserId(null)}
          notify={notify}
        />
      )}

      {viewStudentId && (
        <StudentProfileModal
          studentId={viewStudentId}
          onClose={() => setViewStudentId(null)}
          notify={notify}
        />
      )}

      {mustChangePassword && user?.role !== 'student' && (
        <FirstPasswordChangeModal
          onSuccess={() => {
            setMustChangePassword(false);
            if (user) (user as any).must_change_password = false;
          }}
          notify={notify}
        />
      )}
    </div>
  );
}

function LayersIcon({ page }: { page: string }) {
  return page === 'Students' ? <GraduationCap size={23} /> : page === 'Timetable' ? <CalendarDays size={23} /> : page === 'Attendance' ? <ClipboardCheck size={23} /> : page === 'Interventions' ? <HeartHandshake size={23} /> : page === 'Academic years' ? <CalendarDays size={23} /> : page === 'Subjects' ? <BookOpen size={23} /> : page === 'Classes' ? <Users size={23} /> : <FileBarChart size={23} />;
}

function Stat({ icon: Icon, label, value, foot, tone, onClick }: { icon: typeof Users; label: string; value: string | number; foot: string; tone: string; onClick?: () => void }) {
  return (
    <div
      className={'stat-card ' + (onClick ? 'clickable' : '')}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
      title={onClick ? `Click to view ${label}` : undefined}
    >
      <div className={'stat-icon ' + tone}><Icon size={21} /></div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-foot">
        <span className="tiny-dot" /> {foot}
        {onClick && <span className="stat-nav-hint">View →</span>}
      </div>
      <div className={'stat-decor ' + tone} />
    </div>
  );
}

function Empty({
  text,
  title,
  icon: CustomIcon,
  actionLabel,
  onAction,
  small = false
}: {
  text: string;
  title?: string;
  icon?: any;
  actionLabel?: string;
  onAction?: () => void;
  small?: boolean;
}) {
  const IconComponent = CustomIcon || ClipboardList;
  return (
    <div className={'empty-state-card ' + (small ? 'empty-state-card-small' : '')}>
      <div className="empty-state-icon-ambient">
        <div className="empty-state-icon-inner">
          {React.isValidElement(IconComponent) ? (
            IconComponent
          ) : (
            <IconComponent size={small ? 20 : 26} />
          )}
        </div>
      </div>
      <h3 className="empty-state-title">{title || 'Nothing to show yet'}</h3>
      <p className="empty-state-desc">{text}</p>
      {actionLabel && onAction && (
        <button type="button" className="empty-state-cta-btn" onClick={onAction}>
          <Plus size={15} /> <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}

function IndependentEmailVerificationGate({
  user,
  notify,
  onVerified,
}: {
  user: User;
  notify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  onVerified: (u: User) => void;
}) {
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [err, setErr] = useState('');

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setPending(true);
    setErr('');
    try {
      const verifiedUser = await verifyIndependentTeacherEmail({ email: user.email || '', code: code.trim() });
      notify('Email verified! Welcome to Teacher Studio.', 'success');
      onVerified(verifiedUser);
    } catch (e: any) {
      setErr(e?.message || 'Verification failed.');
    } finally {
      setPending(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setErr('');
    try {
      const res = await resendIndependentTeacherVerification(user.email || '');
      notify(res.message || 'Verification email sent!', 'success');
    } catch (e: any) {
      setErr(e?.message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '48px auto', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 28, boxShadow: '0 8px 30px rgba(15, 23, 42, 0.06)' }}>
      <div style={{ width: 46, height: 46, borderRadius: 12, background: '#ecfeff', color: '#0891b2', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Mail size={22} />
      </div>
      <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 800, color: '#0f172a' }}>Verify your email address</h2>
      <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>
        Please verify <strong>{user.email}</strong> to activate your Independent Teacher Studio. Enter the 6-digit code from your email or click the verification link we sent.
      </p>
      {err && <div className="login-error" style={{ marginBottom: 12 }}><AlertCircle size={16} />{err}</div>}
      <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          required
          value={code}
          onChange={e => setCode(e.target.value)}
          placeholder="Enter 6-digit verification code"
          style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1px solid #cbd5e1', fontSize: 15, letterSpacing: 2, textAlign: 'center', fontWeight: 700 }}
        />
        <button type="submit" disabled={pending} className="login-submit">
          {pending ? 'Verifying…' : 'Verify & Open Studio'} <ArrowRight size={16} />
        </button>
      </form>
      <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          style={{ background: 'none', border: 'none', color: '#0891b2', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
        >
          {resending ? 'Sending…' : 'Resend Verification Email'}
        </button>
      </div>
    </div>
  );
}


function Login({ onLogin }: { onLogin: (user: User, isNewRegistration?: boolean) => void }) {
  const [tab, setTab] = useState<'signin' | 'register' | 'forgot'>(() =>
    window.location.search.includes('tab=register') || window.location.pathname === '/register' ? 'register' : 'signin'
  );
  const [name, setName] = useState(''), [pass, setPass] = useState('');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotUid, setForgotUid] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const getInitialPlan = (): string => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlPlan = urlParams.get('plan');
      if (urlPlan) return urlPlan.toLowerCase();
      const localPlan = localStorage.getItem('optimus_trial_plan');
      if (localPlan) return localPlan.toLowerCase();
    } catch {}
    return 'trial';
  };

  const [regMode, setRegMode] = useState<'organization' | 'teacher'>(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const mode = urlParams.get('mode');
      return mode === 'teacher' || mode === 'independent' ? 'teacher' : 'organization';
    } catch {
      return 'organization';
    }
  });
  const [regForm, setRegForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    password: '',
    organisation_name: '',
    school_name: '',
    city: '',
    plan: getInitialPlan(),
    role: 'organisation_admin'
  });
  const [teacherRegForm, setTeacherRegForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    password: '',
    headline: '',
    qualification: '',
    phone: ''
  });
  const [pending, setPending] = useState(false), [error, setError] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [verifyEmailAddress, setVerifyEmailAddress] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('verify_email');
      if (token) {
        setPending(true);
        verifyIndependentTeacherEmail({ token })
          .then((verifiedUser) => {
            try { localStorage.setItem('optimus_user', JSON.stringify(verifiedUser)); } catch {}
            window.history.replaceState(null, '', '/app');
            onLogin(verifiedUser, true);
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : 'Email verification link is invalid or expired.');
          })
          .finally(() => setPending(false));
      }
    } catch {}
  }, []);

  useEffect(() => {
    const syncTab = () => {
      const isReg = window.location.search.includes('tab=register') || window.location.pathname === '/register';
      const isForgot = window.location.search.includes('tab=forgot');
      if (isReg) {
        setTab('register');
        const urlParams = new URLSearchParams(window.location.search);
        const urlPlan = urlParams.get('plan');
        if (urlPlan) {
          setRegForm(prev => ({ ...prev, plan: urlPlan.toLowerCase() }));
        }
      }
      else if (isForgot) setTab('forgot');
      else setTab('signin');
    };
    window.addEventListener('popstate', syncTab);
    window.addEventListener('optimus_navigate', syncTab);
    return () => {
      window.removeEventListener('popstate', syncTab);
      window.removeEventListener('optimus_navigate', syncTab);
    };
  }, []);

  const switchTab = (nextTab: 'signin' | 'register' | 'forgot') => {
    setTab(nextTab);
    setError('');
    setForgotMsg('');
    const targetUrl = nextTab === 'register' ? '/login?tab=register' : nextTab === 'forgot' ? '/login?tab=forgot' : '/login';
    window.history.replaceState(null, '', targetUrl);
  };

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError('');
    try {
      const u = await login(name, pass);
      try {
        localStorage.setItem('optimus_user', JSON.stringify(u));
      } catch {}
      onLogin(u);
    } catch (e: any) {
      if (e?.info?.requires_email_verification) {
        setVerifyEmailAddress(e.info.email || name);
        setVerifyMsg('Please verify your email address to sign in.');
        setError('');
      } else {
        setError(e instanceof Error ? e.message : 'Sign in failed');
      }
    } finally {
      setPending(false);
    }
  }

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError('');
    try {
      const newUser = regMode === 'teacher'
        ? await registerIndependentTeacher(teacherRegForm)
        : await register(regForm);
      if (
        regMode === 'teacher'
        && newUser.isNewTeacher === true
        && newUser.role === 'teacher'
        && newUser.is_independent === true
      ) {
        trackNewTeacherRegistration(newUser.id);
      }
      if (regMode === 'teacher' && newUser.requires_email_verification && newUser.email_verified === false) {
        setVerifyEmailAddress(newUser.email || teacherRegForm.email);
        setVerifyMsg(`We sent a 6-digit verification code and link to ${newUser.email || teacherRegForm.email}.`);
        return;
      }
      try {
        localStorage.setItem('optimus_user', JSON.stringify(newUser));
      } catch {}
      onLogin(newUser, true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed');
    } finally {
      setPending(false);
    }
  }

  async function handleVerifyEmailCode(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setPending(true);
    setError('');
    try {
      const verifiedUser = await verifyIndependentTeacherEmail({
        email: verifyEmailAddress,
        code: verifyCode.trim(),
      });
      try {
        localStorage.setItem('optimus_user', JSON.stringify(verifiedUser));
      } catch {}
      onLogin(verifiedUser, true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed');
    } finally {
      setPending(false);
    }
  }

  async function handleResendVerification() {
    setPending(true);
    setError('');
    try {
      const res = await resendIndependentTeacherVerification(verifyEmailAddress);
      setVerifyMsg(res.message || `Verification email sent to ${verifyEmailAddress}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resend verification email');
    } finally {
      setPending(false);
    }
  }

  async function handleRequestForgot(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError('');
    setForgotMsg('');
    try {
      const res = await forgotPassword(forgotIdentifier.trim());
      setForgotUid(res.uid);
      setForgotToken(res.token);
      setForgotStep(2);
      setForgotMsg(`Reset token generated for ${res.email || forgotIdentifier}. Set your new password below.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not request password reset');
    } finally {
      setPending(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPass.length < 8) {
      setError('New password must be at least 8 characters long');
      return;
    }
    if (newPass !== confirmPass) {
      setError('New password and confirmation do not match');
      return;
    }
    setPending(true);
    setError('');
    setForgotMsg('');
    try {
      const res = await resetPassword({
        uid: forgotUid,
        token: forgotToken.trim(),
        password: newPass
      });
      setForgotMsg(res.detail || 'Password reset successfully! You can now sign in.');
      setTimeout(() => {
        setTab('signin');
        setName(forgotIdentifier);
        setPass('');
        setError('');
      }, 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset password');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-left">
        <div
          className="login-brand"
          onClick={() => {
            window.history.pushState(null, '', '/');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
          style={{ cursor: 'pointer' }}
          title="Go to Landing Page (Home)"
        >
          <strong>OPTIMUS <span>ORIEN</span></strong>
        </div>
        <div className="login-art">
          <div className="login-circle one" />
          <div className="login-circle two" />
          <div className="login-glass">
            <div className="login-insight-icon"><TrendingUp size={23} /></div>
            <span>Student performance</span>
            <strong>Growing together</strong>
            <div className="login-line"><i /><i /><i /><i /><i /><i /></div>
          </div>
          <div className="login-glass second"><CheckCircle2 size={20} /> Meaningful progress, every day</div>
        </div>
        <div className="login-left-copy">
          <div className="hero-kicker"><Sparkles size={15} /> INTELLIGENCE WITH EMPATHY</div>
          <h1>Every learner has<br />a story. <em>See the full picture.</em></h1>
          <p>Multi-campus management, analytics, attendance, assessments, and communication in one unified workspace.</p>
        </div>
        <span className="login-copyright">© {new Date().getFullYear()} Optimus Orien. All rights reserved.</span>
      </div>
      <div className="login-right">
        <div className="login-form-wrap login-card">
          <div className="login-welcome-icon"><GraduationCap size={26} /></div>

          <div className="login-tabs">
            <button
              type="button"
              className={`login-tab ${tab === 'signin' ? 'active' : ''}`}
              onClick={() => switchTab('signin')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`login-tab ${tab === 'register' ? 'active' : ''}`}
              onClick={() => switchTab('register')}
            >
              Create Account
            </button>
          </div>

          {verifyEmailAddress ? (
            <>
              <span className="eyebrow">EMAIL VERIFICATION REQUIRED</span>
              <h2>Verify your email</h2>
              <p className="login-subtitle">
                Enter the 6-digit code sent to <strong>{verifyEmailAddress}</strong> or click the link in your email.
              </p>
              {verifyMsg && (
                <div style={{ background: '#ecfeff', border: '1px solid #a5f3fc', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#0e7490', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Mail size={16} /> {verifyMsg}
                </div>
              )}
              {error && <div className="login-error"><AlertCircle size={16} />{error}</div>}
              <form onSubmit={handleVerifyEmailCode}>
                <label>
                  6-Digit Verification Code
                  <input
                    required
                    value={verifyCode}
                    onChange={e => setVerifyCode(e.target.value)}
                    placeholder="e.g. 482910"
                    style={{ letterSpacing: 3, fontWeight: 700, textAlign: 'center', fontSize: 16 }}
                  />
                </label>
                <button type="submit" className="login-submit" disabled={pending} style={{ marginTop: 8 }}>
                  {pending ? 'Verifying…' : 'Verify & Continue'} <ArrowRight size={18} />
                </button>
              </form>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={pending}
                  style={{ background: 'none', border: 'none', color: '#0891b2', fontWeight: 700, fontSize: 13, cursor: 'pointer', padding: 0 }}
                >
                  Resend verification email
                </button>
                <button
                  type="button"
                  onClick={() => { setVerifyEmailAddress(''); setVerifyCode(''); setVerifyMsg(''); setError(''); switchTab('signin'); }}
                  style={{ background: 'none', border: 'none', color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer', padding: 0 }}
                >
                  Back to Sign In
                </button>
              </div>
            </>
          ) : tab === 'forgot' ? (
            <>
              <span className="eyebrow">ACCOUNT RECOVERY</span>
              <h2>Reset password</h2>
              <p className="login-subtitle">Recover access to your Optimus Orien workspace</p>

              {forgotMsg && (
                <div style={{ background: '#dcfce7', border: '1px solid #86efac', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#166534', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} /> {forgotMsg}
                </div>
              )}
              {error && <div className="login-error"><AlertCircle size={16} />{error}</div>}

              {forgotStep === 1 ? (
                <form onSubmit={handleRequestForgot}>
                  <label>
                    Username or Email
                    <input
                      required
                      autoComplete="username"
                      value={forgotIdentifier}
                      onChange={e => setForgotIdentifier(e.target.value)}
                      placeholder="Enter your registered email or username"
                    />
                  </label>
                  <button type="submit" className="login-submit" disabled={pending} style={{ marginTop: 8 }}>
                    {pending ? 'Verifying…' : 'Generate reset token'} <ArrowRight size={18} />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword}>
                  <label>
                    Reset Token
                    <input
                      required
                      value={forgotToken}
                      onChange={e => setForgotToken(e.target.value)}
                      placeholder="Paste reset token"
                    />
                  </label>
                  <label>
                    New Password
                    <PasswordField
                      required
                      minLength={8}
                      value={newPass}
                      onChange={e => setNewPass(e.target.value)}
                      placeholder="Min 8 characters"
                    />
                  </label>
                  <label>
                    Confirm New Password
                    <PasswordField
                      required
                      minLength={8}
                      value={confirmPass}
                      onChange={e => setConfirmPass(e.target.value)}
                      placeholder="Confirm new password"
                    />
                  </label>
                  <button type="submit" className="login-submit" disabled={pending} style={{ marginTop: 8 }}>
                    {pending ? 'Resetting password…' : 'Save new password'} <ArrowRight size={18} />
                  </button>
                </form>
              )}

              <div className="login-switch-row" style={{ marginTop: 20 }}>
                <span>Remembered your password?</span>
                <button type="button" className="text-link-btn" onClick={() => switchTab('signin')}>
                  ← Back to Sign In
                </button>
              </div>
            </>
          ) : tab === 'signin' ? (
            <>
              <span className="eyebrow">WELCOME BACK</span>
              <h2>Your workspace awaits.</h2>
              <p className="login-subtitle">Sign in to your education workspace</p>
              <form onSubmit={submitLogin}>
                <label>
                  Username or Email
                  <input
                    autoComplete="username"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Enter your username or email"
                  />
                </label>
                <label>
                  Password
                  <PasswordField
                    autoComplete="current-password"
                    required
                    value={pass}
                    onChange={e => setPass(e.target.value)}
                    placeholder="Enter your password"
                  />
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6, marginBottom: 12 }}>
                  <button
                    type="button"
                    className="text-link-btn"
                    style={{ fontSize: 12, color: 'var(--brand-primary, #06b6d4)', border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
                    onClick={() => { switchTab('forgot'); setForgotStep(1); }}
                  >
                    Forgot password?
                  </button>
                </div>
                {error && <div className="login-error"><AlertCircle size={16} />{error}</div>}
                <button type="submit" className="login-submit" disabled={pending}>
                  {pending ? 'Signing in…' : 'Sign in to workspace'} <ArrowRight size={18} />
                </button>
              </form>
              <div className="login-switch-row">
                <span>New educational institution?</span>
                <button type="button" className="text-link-btn" onClick={() => switchTab('register')}>
                  Create account & register campus →
                </button>
              </div>
              <div className="demo-credentials">
                <div><ShieldCheck size={16} /><strong>Authorised Workspace Access</strong></div>
                <p>Sign in with your educational credentials. For account recovery or access requests, contact your school administrator.</p>
              </div>
            </>
          ) : (
            <>
              <div
                className="login-tabs"
                role="tablist"
                aria-label="Registration Ecosystem"
                style={{ marginBottom: 18, background: 'rgba(15, 23, 42, 0.05)', padding: 4, borderRadius: 10 }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={regMode === 'organization'}
                  className={`login-tab ${regMode === 'organization' ? 'active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13 }}
                  onClick={() => { setRegMode('organization'); setError(''); }}
                >
                  <Building2 size={15} />
                  <span>School / Organization</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={regMode === 'teacher'}
                  className={`login-tab ${regMode === 'teacher' ? 'active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13 }}
                  onClick={() => { setRegMode('teacher'); setError(''); }}
                >
                  <GraduationCap size={15} />
                  <span>Independent Teacher</span>
                </button>
              </div>

              {regMode === 'organization' ? (
                <>
                  <span className="eyebrow">INSTITUTION SETUP</span>
                  <h2>Register your institution</h2>
                  <p className="login-subtitle">Set up your organisation, initial campus, branches, and staff</p>
                  <form onSubmit={submitRegister}>
                    <div className="login-grid-2">
                      <label>
                        First name
                        <input
                          required
                          value={regForm.first_name}
                          onChange={e => setRegForm({ ...regForm, first_name: e.target.value })}
                          placeholder="Eleanor"
                        />
                      </label>
                      <label>
                        Last name
                        <input
                          required
                          value={regForm.last_name}
                          onChange={e => setRegForm({ ...regForm, last_name: e.target.value })}
                          placeholder="Vance"
                        />
                      </label>
                    </div>
                    <label>
                      Official email
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={regForm.email}
                        onChange={e => setRegForm({ ...regForm, email: e.target.value })}
                        placeholder="admin@school.org"
                      />
                    </label>
                    <div className="login-grid-2">
                      <label>
                        Username
                        <input
                          required
                          autoComplete="username"
                          value={regForm.username}
                          onChange={e => setRegForm({ ...regForm, username: e.target.value })}
                          placeholder="admin_eleanor"
                        />
                      </label>
                      <label>
                        Password (min 8 chars)
                        <PasswordField
                          required
                          autoComplete="new-password"
                          value={regForm.password}
                          onChange={e => setRegForm({ ...regForm, password: e.target.value })}
                          placeholder="Password"
                        />
                      </label>
                    </div>
                    <label>
                      Organisation / Trust Name
                      <input
                        required
                        value={regForm.organisation_name}
                        onChange={e => setRegForm({ ...regForm, organisation_name: e.target.value })}
                        placeholder="St. Jude Educational Trust"
                      />
                    </label>
                    <div className="login-grid-2">
                      <label>
                        Initial Campus Name
                        <input
                          value={regForm.school_name}
                          onChange={e => setRegForm({ ...regForm, school_name: e.target.value })}
                          placeholder="Main City Campus"
                        />
                      </label>
                      <label>
                        City
                        <input
                          value={regForm.city}
                          onChange={e => setRegForm({ ...regForm, city: e.target.value })}
                          placeholder="Lahore, London"
                        />
                      </label>
                    </div>

                    {error && <div className="login-error"><AlertCircle size={16} />{error}</div>}
                    <button type="submit" className="login-submit" disabled={pending}>
                      {pending ? 'Creating workspace…' : 'Create workspace & sign in'} <ArrowRight size={18} />
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <span className="eyebrow">INDEPENDENT EDUCATOR</span>
                  <h2>Register as an Independent Teacher</h2>
                  <p className="login-subtitle">Run your own classes, subjects, student enrolments, class reports, and network — without any school or organisation</p>
                  <form onSubmit={submitRegister}>
                    <div className="login-grid-2">
                      <label>
                        First name
                        <input
                          required
                          value={teacherRegForm.first_name}
                          onChange={e => setTeacherRegForm({ ...teacherRegForm, first_name: e.target.value })}
                          placeholder="Alex"
                        />
                      </label>
                      <label>
                        Last name
                        <input
                          required
                          value={teacherRegForm.last_name}
                          onChange={e => setTeacherRegForm({ ...teacherRegForm, last_name: e.target.value })}
                          placeholder="Mercer"
                        />
                      </label>
                    </div>
                    <label>
                      Email address
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={teacherRegForm.email}
                        onChange={e => setTeacherRegForm({ ...teacherRegForm, email: e.target.value })}
                        placeholder="alex.mercer@example.com"
                      />
                    </label>
                    <div className="login-grid-2">
                      <label>
                        Username
                        <input
                          required
                          autoComplete="username"
                          value={teacherRegForm.username}
                          onChange={e => setTeacherRegForm({ ...teacherRegForm, username: e.target.value })}
                          placeholder="teacher_alex"
                        />
                      </label>
                      <label>
                        Password (min 8 chars)
                        <PasswordField
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={teacherRegForm.password}
                          onChange={e => setTeacherRegForm({ ...teacherRegForm, password: e.target.value })}
                          placeholder="Password"
                        />
                      </label>
                    </div>
                    <label>
                      Teaching Headline / Subjects
                      <input
                        value={teacherRegForm.headline}
                        onChange={e => setTeacherRegForm({ ...teacherRegForm, headline: e.target.value })}
                        placeholder="Mathematics & Physics Educator"
                      />
                    </label>
                    <div className="login-grid-2">
                      <label>
                        Qualification (optional)
                        <input
                          value={teacherRegForm.qualification}
                          onChange={e => setTeacherRegForm({ ...teacherRegForm, qualification: e.target.value })}
                          placeholder="M.Sc., B.Ed."
                        />
                      </label>
                      <label>
                        Phone / WhatsApp (optional)
                        <input
                          value={teacherRegForm.phone}
                          onChange={e => setTeacherRegForm({ ...teacherRegForm, phone: e.target.value })}
                          placeholder="+92 300 0000000"
                        />
                      </label>
                    </div>

                    {error && <div className="login-error"><AlertCircle size={16} />{error}</div>}
                    <button type="submit" className="login-submit" disabled={pending}>
                      {pending ? 'Creating teacher workspace…' : 'Create teacher workspace & sign in'} <ArrowRight size={18} />
                    </button>
                  </form>
                </>
              )}
              <div className="login-switch-row">
                <span>Already registered?</span>
                <button type="button" className="text-link-btn" onClick={() => switchTab('signin')}>
                  Sign in to existing account →
                </button>
              </div>
            </>
          )}

          <div className="login-security"><ShieldCheck size={16} /> Your data belongs to your school community.</div>
          <a
            className="login-home-link"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
          >
            <ChevronLeft size={16} /> Back to public homepage
          </a>
        </div>
      </div>
    </div>
  );
}

function CampusesPage({ user, notify, onSetupSchool, onCampusesChanged, onSelectCampusAndNavigate }: { user: User; notify: (m: string) => void; onSetupSchool: (id: number) => void; onCampusesChanged?: () => void; onSelectCampusAndNavigate?: (campusId: number, targetPage: string, initialFilters?: Record<string, any>) => void }) {
  const [schools, setSchools] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editCampus, setEditCampus] = useState<Resource | null>(null);
  const [addForm, setAddForm] = useState<Record<string, string>>({ campus_type: 'Branch Campus', country: 'PK', timezone: 'Asia/Karachi', attendance_alert_threshold: '80', grade_alert_threshold: '60' });
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [expandedSchool, setExpandedSchool] = useState<number | null>(null);
  const [schoolUserMap, setSchoolUserMap] = useState<Record<number, Array<{ id: number; name: string; username: string; email?: string; role: string; date_joined?: string; admission_number?: string }>>>({});
  const [schoolClassMap, setSchoolClassMap] = useState<Record<number, Array<{ id: number; name: string }>>>({});
  const [schoolStudentMap, setSchoolStudentMap] = useState<Record<number, Array<{ id: number; name: string }>>>({});
  const [accountForm, setAccountForm] = useState<Record<number, Record<string, string>>>({});
  const [accountSaving, setAccountSaving] = useState<Record<number, boolean>>({});

  const sortedSchools = useMemo(() => {
    return [...schools].sort((a: any, b: any) => {
      const gradeA = a.academic_average != null ? Number(a.academic_average) : 0;
      const gradeB = b.academic_average != null ? Number(b.academic_average) : 0;
      const attA = a.attendance_rate != null ? Number(a.attendance_rate) : 0;
      const attB = b.attendance_rate != null ? Number(b.attendance_rate) : 0;
      const scoreA = (gradeA * 0.55) + (attA * 0.45);
      const scoreB = (gradeB * 0.55) + (attB * 0.45);
      if (Math.abs(scoreB - scoreA) > 0.01) return scoreB - scoreA;
      if (Math.abs(gradeB - gradeA) > 0.01) return gradeB - gradeA;
      if (Math.abs(attB - attA) > 0.01) return attB - attA;
      return (Number(b.total_students) || 0) - (Number(a.total_students) || 0);
    });
  }, [schools]);

  const isOrgAdmin = user.role === 'organisation_admin' || user.is_superuser;
  const isSchoolAdmin = ['organisation_admin', 'school_admin', 'principal'].includes(user.role);

  const load = async () => {
    setLoading(true);
    try {
      const s = await list<Resource>('schools');
      setSchools(s);
      onCampusesChanged?.();
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggleAccounts = async (id: number) => {
    if (expandedSchool === id) { setExpandedSchool(null); return; }
    setExpandedSchool(id);
    if (!schoolUserMap[id]) {
      try {
        const [uRes, cRes, sRes] = await Promise.all([
          schoolUsers(id).catch(() => ({ results: [] })),
          list<{ id: number; name: string; school?: number }>(`classes/?school=${id}`).catch(() => []),
          list<{ id: number; first_name?: string; last_name?: string; full_name?: string; school?: number }>(`students/?school=${id}`).catch(() => [])
        ]);
        setSchoolUserMap(m => ({ ...m, [id]: uRes.results }));
        setSchoolClassMap(m => ({ ...m, [id]: cRes }));
        setSchoolStudentMap(m => ({ ...m, [id]: sRes.map(st => ({ id: st.id, name: st.full_name || `${st.first_name || ''} ${st.last_name || ''}` })) }));
      } catch {}
    }
  };

  const handleRegisterCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        ...addForm,
        attendance_alert_threshold: addForm.attendance_alert_threshold !== '' && addForm.attendance_alert_threshold != null
          ? Number(addForm.attendance_alert_threshold)
          : 80,
        grade_alert_threshold: addForm.grade_alert_threshold !== '' && addForm.grade_alert_threshold != null
          ? Number(addForm.grade_alert_threshold)
          : 60,
      };
      await registerCampus(payload);
      setAddModal(false);
      setAddForm({ campus_type: 'Branch Campus', country: 'PK', timezone: 'Asia/Karachi', attendance_alert_threshold: '80', grade_alert_threshold: '60' });
      notify('Campus registered successfully with initialised configuration');
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not register campus');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (s: Resource) => {
    setEditCampus(s);
    setEditForm({
      name: String(s.name || ''),
      code: String(s.code || ''),
      city: String(s.city || ''),
      principal_name: String((s as any).principal_name || ''),
      attendance_alert_threshold: String(s.attendance_alert_threshold ?? 80),
      grade_alert_threshold: String(s.grade_alert_threshold ?? 60),
    });
    setEditModal(true);
  };

  const handleSaveEditCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCampus) return;
    setSaving(true);
    try {
      await update('schools', editCampus.id, {
        name: editForm.name,
        code: editForm.code,
        city: editForm.city,
        principal_name: editForm.principal_name,
        attendance_alert_threshold: editForm.attendance_alert_threshold !== '' && editForm.attendance_alert_threshold != null
          ? Number(editForm.attendance_alert_threshold)
          : 80,
        grade_alert_threshold: editForm.grade_alert_threshold !== '' && editForm.grade_alert_threshold != null
          ? Number(editForm.grade_alert_threshold)
          : 60,
      });
      setEditModal(false);
      setEditCampus(null);
      notify('Campus details updated successfully');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update campus');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCampus = async (sid: number, campusName: string) => {
    if (schools.length <= 1) {
      notify('You cannot delete the only campus in your organisation.');
      return;
    }
    if (!window.confirm(`Permanently delete campus "${campusName}" and all associated classes, learners and records? This cannot be undone.`)) {
      return;
    }
    try {
      await destroy('schools', sid);
      notify('Campus deleted successfully');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete campus');
    }
  };

  const handleCreateAccount = async (e: React.FormEvent, schoolId: number) => {
    e.preventDefault();
    setAccountSaving(s => ({ ...s, [schoolId]: true }));
    const f = accountForm[schoolId] || {};
    try {
      const payload: Record<string, unknown> = {
        first_name: f.first_name,
        last_name: f.last_name,
        email: f.email,
        username: f.username,
        password: f.password,
        role: f.role,
        school: schoolId
      };
      if (f.admission_number) payload.admission_number = f.admission_number;
      if (f.gender) payload.gender = f.gender;
      if (f.class_id) payload.class_id = Number(f.class_id);
      if (f.student_id) payload.student_id = Number(f.student_id);

      await createAccount(payload);
      notify(`Account created for ${f.first_name} ${f.last_name} (${f.role.replace('_', ' ')}). You can now sign in using email "${f.email}" and the chosen password.`);
      setAccountForm(m => ({ ...m, [schoolId]: {} }));
      const r = await schoolUsers(schoolId);
      setSchoolUserMap(m => ({ ...m, [schoolId]: r.results }));
    } catch (ex) {
      notify(ex instanceof Error ? ex.message : 'Could not create account');
    } finally {
      setAccountSaving(s => ({ ...s, [schoolId]: false }));
    }
  };

  const setAccountField = (schoolId: number, key: string, val: string) => setAccountForm(m => ({ ...m, [schoolId]: { ...(m[schoolId] || {}), [key]: val } }));
  const setAddField = (key: string, val: string) => setAddForm(f => ({ ...f, [key]: val }));
  const setEditField = (key: string, val: string) => setEditForm(f => ({ ...f, [key]: val }));
  const COLOR2 = [getStoredTheme().colorHex, '#23b7a0', '#f29d50', '#6c9eff', '#e477a1', '#8b5cf6'];

  return (
    <>
      {/* Operational Directory Header */}
      <div className="campus-ops-header-wrap">
        <div>
          <span className="campus-ops-eyebrow">ENTERPRISE ARCHITECTURE</span>
          <h1 className="campus-ops-title">CAMPUS OPERATIONAL DIRECTORY</h1>
          <p className="campus-ops-subtitle">ACTIVE CARD INDEX OF EVERY SCHOOL CAMPUS, WITH CORE PRINCIPAL MAPPING AND METRICS</p>
        </div>
        {isOrgAdmin && (
          <button className="primary-btn" onClick={() => { setAddForm({ campus_type: 'Branch Campus', country: 'PK', timezone: 'Asia/Karachi', attendance_alert_threshold: '80', grade_alert_threshold: '60' }); setAddModal(true); }}>
            <Plus size={17} /> Register campus
          </button>
        )}
      </div>

      {loading ? (
        <div className="empty"><span><Building2 size={25} /></span><strong>Loading campuses…</strong></div>
      ) : schools.length === 0 ? (
        <div className="empty"><span><Building2 size={25} /></span><strong>Nothing to show yet</strong><p>No campuses found. Register your first campus to get started.</p></div>
      ) : (
        <div className="campus-grid">
          {sortedSchools.map((s: any, i: number) => {
            const sid = Number(s.id);
            const expanded = expandedSchool === sid;
            const users = schoolUserMap[sid] || [];
            const classes = schoolClassMap[sid] || [];
            const students = schoolStudentMap[sid] || [];
            const af = accountForm[sid] || {};
            const as2 = accountSaving[sid] || false;
            const cfg = (s.school_settings as Record<string, unknown>) || {};
            const cType = String(cfg.campus_type || 'Branch Campus');
            const cEmail = String(cfg.contact_email || '');
            const cPhone = String(cfg.contact_phone || '');
            const cTz = String(s.timezone || '');

            const grade = s.academic_average != null ? Number(s.academic_average) : 0;
            const attendance = s.attendance_rate != null ? Number(s.attendance_rate) : 0;
            const sectorName = s.city ? `${String(s.city).toUpperCase()} SECTOR` : `${String(s.name || 'CAMPUS').toUpperCase()} SECTOR`;
            const principalDisplay = s.principal_name || 'Unassigned';
            const facultyCount = Number(s.total_employees) || 0;
            const studentCount = Number(s.total_students) || 0;
            const streamName = (cfg.stream as string) || 'GENERAL / ALL';
            const petalColor = (i % 4 === 3 || i % 4 === 2) ? '#f97316' : '#ef4444';

            return (
              <div className="campus-ops-card" key={sid}>
                {/* SS4 Organic Leaf / Petal Accent in Top-Right */}
                <div className="campus-petal-accent" style={{ background: petalColor }} />

                <div className="campus-ops-card-top">
                  <div className="campus-ops-sector">{sectorName}</div>
                  <div className="campus-ops-name">{String(s.name || '—').toUpperCase()}</div>
                  <div className="campus-ops-code">CODE: {String(s.code || `OL-${i}`).toUpperCase()}</div>

                  <div className="campus-ops-pills">
                    <span className="campus-pill-stream">STREAMS: {streamName}</span>
                    <span
                      className="campus-pill-health"
                      style={{
                        background: attendance >= 80 ? '#fef2f2' : (attendance > 0 ? '#fffbeb' : '#f1f5f9'),
                        color: attendance >= 80 ? '#dc2626' : (attendance > 0 ? '#d97706' : '#64748b'),
                        border: `1px solid ${attendance >= 80 ? '#fecaca' : (attendance > 0 ? '#fde68a' : '#e2e8f0')}`
                      }}
                    >
                      {attendance > 0 ? `${Math.round(attendance)}% HEALTH INDEX` : '0% HEALTH INDEX'}
                    </span>
                  </div>
                </div>

                <div className="campus-ops-divider" />

                <div className="campus-ops-metrics">
                  <div className="campus-ops-metric-row">
                    <span className="campus-ops-metric-label">Principal:</span>
                    <span className="campus-ops-metric-value">{principalDisplay}</span>
                  </div>
                  <div className="campus-ops-metric-row">
                    <span className="campus-ops-metric-label">Faculty:</span>
                    <span className="campus-ops-metric-value">{facultyCount} {facultyCount === 1 ? 'Educator' : 'Educators'}</span>
                  </div>
                  <div className="campus-ops-metric-row">
                    <span className="campus-ops-metric-label">Students:</span>
                    <span className="campus-ops-metric-value">{studentCount} Enrolled</span>
                  </div>
                </div>

                <div className="campus-ops-divider" />

                <div className="campus-ops-spi-container">
                  <div className="campus-ops-spi-label-row">
                    <span>AVERAGE ACADEMIC SPI</span>
                    <span className="campus-ops-spi-val">{grade.toFixed(1)}%</span>
                  </div>
                  <div className="campus-ops-spi-track">
                    <div className="campus-ops-spi-bar" style={{ width: `${Math.min(100, Math.max(0, grade))}%` }} />
                  </div>
                </div>

                {/* Demographic Badge Filters */}
                <div className="campus-demographics-container" style={{ marginTop: 6 }}>
                  <div
                    className="campus-demographic-badge total-students-badge clickable"
                    title={`View students enrolled at ${s.name}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      notify(`Filtered to campus: ${s.name}`);
                      onSelectCampusAndNavigate?.(sid, 'Students');
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        notify(`Filtered to campus: ${s.name}`);
                        onSelectCampusAndNavigate?.(sid, 'Students');
                      }
                    }}
                  >
                    <GraduationCap size={13} />
                    <span>Total: <strong>{studentCount}</strong></span>
                  </div>
                  <div
                    className="campus-demographic-badge girls-badge clickable"
                    title={`View girls enrolled at ${s.name}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      notify(`Filtered to girls at ${s.name}`);
                      onSelectCampusAndNavigate?.(sid, 'Students', { gender: 'female' });
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        notify(`Filtered to girls at ${s.name}`);
                        onSelectCampusAndNavigate?.(sid, 'Students', { gender: 'female' });
                      }
                    }}
                  >
                    <span className="dot-circle-pink" />
                    <span>Girls: <strong className="pink-highlight">{Number(s.girls_count || 0)}</strong></span>
                  </div>
                  <div
                    className="campus-demographic-badge boys-badge clickable"
                    title={`View boys enrolled at ${s.name}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      notify(`Filtered to boys at ${s.name}`);
                      onSelectCampusAndNavigate?.(sid, 'Students', { gender: 'male' });
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        notify(`Filtered to boys at ${s.name}`);
                        onSelectCampusAndNavigate?.(sid, 'Students', { gender: 'male' });
                      }
                    }}
                  >
                    <span className="dot-circle-blue" />
                    <span>Boys: <strong className="blue-highlight">{Number(s.boys_count || 0)}</strong></span>
                  </div>
                  <div
                    className="campus-demographic-badge employees-badge clickable"
                    title={`View staff and faculty for ${s.name}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      notify(`Filtered to staff directory for ${s.name}`);
                      onSelectCampusAndNavigate?.(sid, 'Staff');
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        notify(`Filtered to staff directory for ${s.name}`);
                        onSelectCampusAndNavigate?.(sid, 'Staff');
                      }
                    }}
                  >
                    <Briefcase size={13} />
                    <span>Staff: <strong>{facultyCount}</strong></span>
                  </div>
                </div>

                <div className="campus-card-actions" style={{ marginTop: 6, paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
                  {isSchoolAdmin && <button className="outline-btn" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => onSetupSchool(sid)}><Settings2 size={13} /> Configure setup</button>}
                  {isOrgAdmin && <button className="action-btn-sm edit-btn" onClick={() => openEdit(s)}><Pencil size={12} /> Edit</button>}
                  <button className={'outline-btn' + (expanded ? ' active-btn' : '')} style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => toggleAccounts(sid)}><Users size={13} /> Accounts ({users.length || 'View'})</button>
                  {isOrgAdmin && schools.length > 1 && (
                    <button className="action-btn-sm delete-btn" title="Delete campus" onClick={() => handleDeleteCampus(sid, String(s.name))}>
                      <Trash2 size={12} /> Delete
                    </button>
                  )}
                </div>

                {expanded && (
                  <div className="accounts-panel">
                    <div className="accounts-panel-head"><strong>Campus user directory • {String(s.name)}</strong></div>
                    {users.length > 0 ? (
                      <div className="accounts-list">
                        {users.map(u => {
                          const rClass = u.role === 'organisation_admin' || u.role === 'school_admin' ? 'role-admin' : u.role === 'principal' ? 'role-principal' : u.role === 'teacher' ? 'role-teacher' : u.role === 'student' ? 'role-student' : 'role-other';
                          return (
                            <div className="account-row" key={u.id}>
                              <div className="account-avatar" style={{ background: COLOR2[u.id % COLOR2.length] + '22', color: COLOR2[u.id % COLOR2.length] }}>
                                {(u.name || u.username).slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div className="account-meta">
                                  <b>{u.name}</b>
                                  <span className={'account-role-pill ' + rClass}>{u.role === 'organisation_admin' ? 'Organisation Co-Admin' : nice(u.role)}</span>
                                </div>
                                <small>@{u.username}{u.email ? ` • ${u.email}` : ''}{u.admission_number ? ` • ID: ${u.admission_number}` : ''}{u.date_joined ? ` • Joined ${u.date_joined}` : ''}</small>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="accounts-empty">No institutional accounts provisioned for this campus yet.</p>
                    )}

                    {isSchoolAdmin && (
                      <>
                        <div className="accounts-divider">Provision new campus account</div>
                        <form className="account-create-form" onSubmit={e => handleCreateAccount(e, sid)}>
                          <div className="acf-row">
                            <label>First name <span className="required">*</span><input required value={af.first_name || ''} onChange={e => setAccountField(sid, 'first_name', e.target.value)} placeholder="Legal first name" /></label>
                            <label>Last name <span className="required">*</span><input required value={af.last_name || ''} onChange={e => setAccountField(sid, 'last_name', e.target.value)} placeholder="Legal last name" /></label>
                          </div>
                          <div className="acf-row">
                            <label>Email address <span className="required">*</span>
                              <input
                                required
                                type="email"
                                value={af.email || ''}
                                onChange={e => {
                                  const val = e.target.value;
                                  setAccountField(sid, 'email', val);
                                  if (!af.username || af.username === (af.email || '').split('@')[0]) {
                                    setAccountField(sid, 'username', val.split('@')[0]);
                                  }
                                }}
                                placeholder="name@institution.edu"
                              />
                            </label>
                            <label>Username <span className="required">*</span><input required value={af.username || ''} onChange={e => setAccountField(sid, 'username', e.target.value)} placeholder="Unique username" /></label>
                          </div>
                          <div className="acf-row">
                            <label>Password <span className="required">*</span><PasswordField required value={af.password || ''} onChange={e => setAccountField(sid, 'password', e.target.value)} placeholder="Min 8 characters" /></label>
                            <label>Institutional role <span className="required">*</span>
                              <select required value={af.role || ''} onChange={e => setAccountField(sid, 'role', e.target.value)}>
                                <option value="">Select role…</option>
                                {isOrgAdmin && <option value="school_admin">Campus Administrator</option>}
                                {(isOrgAdmin || user.role === 'school_admin') && <option value="principal">Campus Principal / Head</option>}
                                <option value="teacher">Educator / Teacher</option>
                                <option value="student">Student / Learner</option>
                                {isOrgAdmin && <option value="organisation_admin">Organisation Administrator (Co-Admin)</option>}
                              </select>
                            </label>
                          </div>

                          {af.role === 'organisation_admin' && (
                            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#1e40af', marginBottom: 12 }}>
                              <strong>Organisation Administrator (Co-Admin):</strong> Grants full administrative access across all campuses of this organisation, including campus creation, settings, and staff management.
                            </div>
                          )}

                          {af.role === 'principal' && (
                            <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#5b21b6', marginBottom: 12 }}>
                              <strong>Campus Principal Account:</strong> Provisions the official campus principal, links staff HR records, and unlocks the dedicated Principal Portal. The principal can log in using their email and chosen password, and can change or reset it anytime.
                            </div>
                          )}

                          {af.role === 'student' && (
                            <div className="acf-row">
                              <label>Gender<select value={af.gender || ''} onChange={e => setAccountField(sid, 'gender', e.target.value)}><option value="">Not specified</option><option value="male">Boy</option><option value="female">Girl</option></select></label>
                              <label>Admission number<input value={af.admission_number || ''} onChange={e => setAccountField(sid, 'admission_number', e.target.value)} placeholder="e.g. ADM-2026-001" /></label>
                              <label>Assign to class
                                <select value={af.class_id || ''} onChange={e => setAccountField(sid, 'class_id', e.target.value)}>
                                  <option value="">Unassigned</option>
                                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                              </label>
                            </div>
                          )}


                          {af.role === 'teacher' && (
                            <div className="acf-row">
                              <label>Lead classroom assignment
                                <select value={af.class_id || ''} onChange={e => setAccountField(sid, 'class_id', e.target.value)}>
                                  <option value="">No class assigned yet</option>
                                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                              </label>
                              <label>Assigned campus<input readOnly value={String(s.name)} className="readonly-input" /></label>
                            </div>
                          )}

                          <div className="acf-actions">
                            <button type="submit" className="primary-btn" disabled={as2}>{as2 ? 'Provisioning account…' : 'Provision account'} <ArrowRight size={15} /></button>
                          </div>
                        </form>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Campus Modal */}
      {editModal && editCampus && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <div className="modal-icon"><Pencil size={20} /></div>
              <div>
                <h3>Edit Campus: {String(editCampus.name || '')}</h3>
                <p>Update campus identity and alert thresholds.</p>
              </div>
              <button onClick={() => setEditModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSaveEditCampus}>
              <div className="modal-fields">
                <label>Campus name <span className="required">*</span><input required value={editForm.name || ''} onChange={e => setEditField('name', e.target.value)} /></label>
                <label>Campus code <span className="required">*</span><input required value={editForm.code || ''} onChange={e => setEditField('code', e.target.value)} /></label>
                <label>Principal name<input value={editForm.principal_name || ''} onChange={e => setEditField('principal_name', e.target.value)} placeholder="e.g. Dr. Ahmed Khan" /></label>
                <label>City<input value={editForm.city || ''} onChange={e => setEditField('city', e.target.value)} /></label>
                <label>Attendance alert threshold (%)<input type="number" min="0" max="100" value={editForm.attendance_alert_threshold ?? ''} onChange={e => setEditField('attendance_alert_threshold', e.target.value)} /></label>
                <label>Academic alert threshold (%)<input type="number" min="0" max="100" value={editForm.grade_alert_threshold ?? ''} onChange={e => setEditField('grade_alert_threshold', e.target.value)} /></label>
              </div>
              <div className="modal-footer">
                <button type="button" className="outline-btn" onClick={() => setEditModal(false)}>Cancel</button>
                <button className="primary-btn" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} <ArrowRight size={16} /></button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Campus Modal */}
      {addModal && (
        <div className="modal-backdrop">
          <div className="modal-card modal-card-wide">
            <div className="modal-head">
              <div className="modal-icon"><Plus size={20} /></div>
              <div>
                <h3>Register institutional campus</h3>
                <p>Configure complete campus identity, location, time zone, and alert thresholds.</p>
              </div>
              <button onClick={() => setAddModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleRegisterCampus}>
              <div className="modal-fields modal-fields-2col">
                <div className="modal-section-title">1. Campus Identity</div>
                <label>Campus name <span className="required">*</span><input required value={addForm.name || ''} onChange={e => setAddField('name', e.target.value)} placeholder="e.g. Northstar Academy — City Campus" /></label>
                <label>Campus code <span className="required">*</span><input required value={addForm.code || ''} onChange={e => setAddField('code', e.target.value)} placeholder="e.g. NSA-CITY" /></label>
                <label>Principal / Head name<input value={addForm.principal_name || ''} onChange={e => setAddField('principal_name', e.target.value)} placeholder="e.g. Dr. Ahmed Khan" /></label>
                <label>Campus type
                  <select value={addForm.campus_type || 'Branch Campus'} onChange={e => setAddField('campus_type', e.target.value)}>
                    <option value="Main Campus">Main Campus</option>
                    <option value="Branch Campus">Branch Campus</option>
                    <option value="Junior Campus">Junior Campus</option>
                    <option value="Senior Campus">Senior Campus</option>
                    <option value="Preparatory Campus">Preparatory Campus</option>
                  </select>
                </label>
                <label>Primary educational programme<input value={addForm.programmes || ''} onChange={e => setAddField('programmes', e.target.value)} placeholder="e.g. Cambridge IGCSE, Matriculation" /></label>

                <div className="modal-section-title">2. Location & Jurisdiction</div>
                <label>Country
                  <select value={addForm.country || 'PK'} onChange={e => setAddField('country', e.target.value)}>
                    <option value="PK">PK — Pakistan</option>
                    <option value="AE">AE — United Arab Emirates</option>
                    <option value="GB">GB — United Kingdom</option>
                    <option value="US">US — United States</option>
                    <option value="SA">SA — Saudi Arabia</option>
                    <option value="QA">QA — Qatar</option>
                    <option value="MY">MY — Malaysia</option>
                    <option value="CA">CA — Canada</option>
                  </select>
                </label>
                <label>Jurisdiction / Province<input value={addForm.jurisdiction || ''} onChange={e => setAddField('jurisdiction', e.target.value)} placeholder="e.g. Sindh, Punjab, Federal" /></label>
                <label>City<input value={addForm.city || ''} onChange={e => setAddField('city', e.target.value)} placeholder="City / Municipality" /></label>
                <label>Official time zone
                  <select value={addForm.timezone || 'Asia/Karachi'} onChange={e => setAddField('timezone', e.target.value)}>
                    <option value="Asia/Karachi">Asia/Karachi (PKT UTC+5)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST UTC+4)</option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="America/New_York">America/New_York (EST/EDT)</option>
                    <option value="UTC">UTC Universal</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>Campus street address<input value={addForm.address || ''} onChange={e => setAddField('address', e.target.value)} placeholder="Full physical street address" /></label>

                <div className="modal-section-title">3. Official Communications & Thresholds</div>
                <label>Official campus email<input type="email" value={addForm.contact_email || ''} onChange={e => setAddField('contact_email', e.target.value)} placeholder="admin.campus@institution.edu" /></label>
                <label>Contact phone<input value={addForm.contact_phone || ''} onChange={e => setAddField('contact_phone', e.target.value)} placeholder="+92 21 34567890" /></label>
                <label>Attendance alert threshold (%)<input type="number" min="0" max="100" value={addForm.attendance_alert_threshold ?? ''} onChange={e => setAddField('attendance_alert_threshold', e.target.value)} /></label>
                <label>Academic alert threshold (%)<input type="number" min="0" max="100" value={addForm.grade_alert_threshold ?? ''} onChange={e => setAddField('grade_alert_threshold', e.target.value)} /></label>
              </div>
              <div className="modal-footer">
                <button type="button" className="outline-btn" onClick={() => setAddModal(false)}>Cancel</button>
                <button className="primary-btn" disabled={saving}>{saving ? 'Registering campus…' : 'Register campus'} <ArrowRight size={16} /></button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}


function formatFieldName(name: string): string {
  if (!name) return '';
  const special: Record<string, string> = {
    end_date: 'End Date',
    start_date: 'Start Date',
    school: 'Campus',
    school_class: 'Class',
    academic_year: 'Academic Year',
    attendance_alert_threshold: 'Attendance Threshold',
    grade_alert_threshold: 'Grade Threshold',
    first_name: 'First Name',
    last_name: 'Last Name',
    admission_number: 'Admission #',
    enrolled_on: 'Enrolled On',
    role: 'User Role',
    status: 'Status',
    priority: 'Priority',
    active: 'Active Status',
  };
  if (special[name]) return special[name];
  return name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

function parseAuditChanges(raw: any): { fieldsChanged: string[]; diffs: Record<string, { from: any; to: any }>; extra: Record<string, any> } {
  if (!raw) return { fieldsChanged: [], diffs: {}, extra: {} };
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return { fieldsChanged: [], diffs: {}, extra: { info: raw } };
    }
  }
  if (typeof obj !== 'object' || obj === null) {
    return { fieldsChanged: [], diffs: {}, extra: { value: String(obj) } };
  }

  const fieldsChanged: string[] = Array.isArray(obj.fields_changed) ? obj.fields_changed : [];
  const diffs: Record<string, { from: any; to: any }> = {};
  const extra: Record<string, any> = {};

  Object.entries(obj).forEach(([key, val]) => {
    if (key === 'fields_changed') return;
    if (val && typeof val === 'object' && ('from' in val || 'to' in val)) {
      diffs[key] = { from: (val as any).from, to: (val as any).to };
    } else {
      extra[key] = val;
    }
  });

  return { fieldsChanged, diffs, extra };
}

function formatChangesSummary(raw: any, action?: any): string {
  const { fieldsChanged, diffs, extra } = parseAuditChanges(raw);
  const act = String(action || '').toLowerCase();

  const diffParts: string[] = [];
  Object.entries(diffs).forEach(([k, d]) => {
    const fromStr = d.from === null || d.from === undefined ? 'none' : String(d.from);
    const toStr = d.to === null || d.to === undefined ? 'none' : String(d.to);
    diffParts.push(`${formatFieldName(k)}: ${fromStr} → ${toStr}`);
  });

  const otherFields = fieldsChanged.filter(f => !(f in diffs));
  const otherParts = otherFields.length > 0 ? [`Modified: ${otherFields.map(formatFieldName).join(', ')}`] : [];
  const extraParts = Object.entries(extra).map(([k, v]) => `${formatFieldName(k)}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`);

  const all = [...diffParts, ...otherParts, ...extraParts];
  if (all.length > 0) return all.join('; ');

  if (act.includes('create')) return 'Initial record created';
  if (act.includes('delete')) return 'Record deleted';
  if (act.includes('terminate')) return 'Staff status set to terminated';
  if (act.includes('promote')) return 'Staff promotion recorded';
  if (act.includes('import')) return 'Batch record import';
  if (act.includes('setup')) return 'Initial configuration saved';
  return 'No field modifications';
}

function AuditChangesCell({ changes, action }: { changes: any; action?: any }) {
  const [showRaw, setShowRaw] = useState(false);
  const { fieldsChanged, diffs, extra } = parseAuditChanges(changes);
  const act = String(action || '').toLowerCase();

  const diffEntries = Object.entries(diffs);
  const otherFields = fieldsChanged.filter(f => !(f in diffs));
  const extraEntries = Object.entries(extra);

  const hasContent = diffEntries.length > 0 || otherFields.length > 0 || extraEntries.length > 0;

  return (
    <div style={{ fontSize: 12, lineHeight: 1.4 }}>
      {diffEntries.map(([k, d]) => (
        <div
          key={k}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            margin: '2px 6px 2px 0',
            background: 'var(--bg-subtle, #f1f5f9)',
            padding: '3px 8px',
            borderRadius: 6,
            border: '1px solid var(--border-color, #e2e8f0)',
            fontSize: 11
          }}
        >
          <span style={{ fontWeight: 600, color: 'var(--text-primary, #334155)' }}>{formatFieldName(k)}:</span>
          <span style={{ color: '#94a3b8', textDecoration: d.from ? 'line-through' : 'none' }}>
            {d.from === null || d.from === undefined ? '—' : String(d.from)}
          </span>
          <span style={{ color: '#cbd5e1' }}>→</span>
          <span style={{ fontWeight: 600, color: 'var(--brand-primary, #06b6d4)' }}>
            {d.to === null || d.to === undefined ? '—' : String(d.to)}
          </span>
        </div>
      ))}

      {otherFields.length > 0 && (
        <div style={{ marginTop: diffEntries.length > 0 ? 4 : 0, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
          <span style={{ color: '#64748b', fontSize: 11 }}>Updated:</span>
          {otherFields.map(f => (
            <span
              key={f}
              style={{
                background: '#e0e7ff',
                color: '#3730a3',
                padding: '1px 7px',
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 600
              }}
            >
              {formatFieldName(f)}
            </span>
          ))}
        </div>
      )}

      {extraEntries.map(([k, v]) => (
        <div key={k} style={{ margin: '2px 0', fontSize: 11, color: '#475569' }}>
          <span style={{ fontWeight: 600 }}>{formatFieldName(k)}: </span>
          <span>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
        </div>
      ))}

      {!hasContent && (
        <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: 11 }}>
          {act.includes('create') ? 'Initial record created' :
           act.includes('delete') ? 'Record deleted' :
           act.includes('terminate') ? 'Staff terminated' :
           act.includes('promote') ? 'Staff promoted' :
           act.includes('import') ? 'Import processed' :
           act.includes('setup') ? 'Configuration saved' : 'No field modifications'}
        </span>
      )}

      {changes && typeof changes === 'object' && Object.keys(changes).length > 0 && (
        <div style={{ marginTop: 4 }}>
          <button
            type="button"
            onClick={() => setShowRaw(!showRaw)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontSize: 10,
              color: 'var(--brand-primary, #06b6d4)',
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            {showRaw ? 'Hide JSON payload' : 'View JSON payload'}
          </button>
          {showRaw && (
            <pre style={{
              margin: '4px 0 0',
              padding: 8,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 6,
              fontSize: 10,
              fontFamily: 'monospace',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              maxHeight: 140
            }}>
              {JSON.stringify(changes, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

function AuditLogView({ notify }: { notify: (m: string) => void }) {
  const [logs, setLogs] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Record<string, any>>({});

  const loadAudit = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    });
    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      const data = await list<Resource>(`audit/${qs}`);
      setLogs(data);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const filtered = logs;
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Audit Log</h1>
        </div>
      </div>
      <div className="resource-hero-bar">
        <div className="resource-hero-left">
          <div className="resource-hero-icon"><ShieldCheck size={24} /></div>
          <div className="resource-hero-stat">
            <div className="resource-hero-label">Security Audit Trail</div>
            <div className="resource-hero-num-wrap">
              <span className="resource-hero-num">{logs.length.toLocaleString()}</span>
              <span className="resource-hero-badge"><span className="badge-total">Recorded events</span></span>
            </div>
          </div>
        </div>
        <div className="resource-hero-right">
          <div className="resource-live-sync-pill">
            <span className="sync-pulse-dot" />
            <span>Verified Activity Trail</span>
          </div>
        </div>
      </div>
      <section className="panel audit-panel">
        <FilterBar
          searchPlaceholder="Search audit events by actor, action, resource, or changes..."
          filters={[
            {
              key: 'action',
              label: 'Action',
              options: [
                { label: 'Create', value: 'create' },
                { label: 'Update', value: 'update' },
                { label: 'Transfer', value: 'transfer' },
                { label: 'Role Change', value: 'role_change' },
                { label: 'Setup', value: 'setup' },
                { label: 'Void', value: 'void' },
              ]
            }
          ]}
          values={filters}
          onChange={setFilters}
          onClear={() => setFilters({})}
          rightActions={
            <>
              <span className="result-count">{filtered.length} events</span>
              <div className="filter-actions-group">
                <button className="outline-btn" onClick={loadAudit} title="Refresh records" aria-label="Refresh records">
                  <RefreshCw size={14} />
                  <span className="btn-label-text"> Refresh</span>
                </button>
                <ExportMenu
                  title="Security Audit Trail"
                  filename="security-audit-trail"
                  columns={[
                    { key: 'created_at', label: 'Timestamp' },
                    { key: 'action', label: 'Action' },
                    { key: 'resource', label: 'Resource' },
                    { key: 'resource_id', label: 'Target ID' },
                    { key: 'changes', label: 'Changes Summary' },
                  ]}
                  rows={() => filtered.map(l => ({
                    created_at: l.created_at ? formatCleanDateTime(l.created_at) : '—',
                    action: String(l.action || '—'),
                    resource: String(l.resource || '—'),
                    resource_id: String(l.resource_id || '—'),
                    changes: formatChangesSummary(l.changes, l.action),
                  }))}
                  notify={notify}
                />
              </div>
            </>
          }
        />
        <div className="table-scroll">
          <table className="audit-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Resource</th>
                <th>Target ID</th>
                <th>Changes summary</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(l => {
                const act = String(l.action || '');
                const aClass = act.includes('create') ? 'act-create' : act.includes('update') ? 'act-update' : act.includes('transfer') ? 'act-transfer' : 'act-setup';

                return (
                  <tr key={l.id}>
                    <td><Clock size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />{l.created_at ? formatCleanDateTime(l.created_at) : '—'}</td>
                    <td><span className={'action-pill ' + aClass}>{nice(act)}</span></td>
                    <td><strong>{String(l.resource || '—')}</strong></td>
                    <td>#{String(l.resource_id || '—')}</td>
                    <td style={{ minWidth: 260, maxWidth: 450 }}><AuditChangesCell changes={l.changes} action={l.action} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!filtered.length && (
            <Empty
              title={filters.q || filters.action ? 'No matching audit events' : 'No audit records yet'}
              text={filters.q || filters.action ? 'No recorded events match your filter query. Clear filters to see full history.' : 'All system modifications and security actions will be recorded here.'}
              icon={ShieldCheck}
            />
          )}
        </div>
      </section>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary fallbackTitle="Optimus Orien Workspace">
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
