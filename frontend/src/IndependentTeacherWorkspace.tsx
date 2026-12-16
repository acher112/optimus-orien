import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, BookOpen, Plus, Calendar, Clock, CheckCircle2, AlertTriangle,
  Award, MessageSquare, DollarSign, Sparkles, Printer, Download,
  Phone, Send, RefreshCw, X, Check, Copy, AlertCircle, FileText,
  SlidersHorizontal, ChevronRight, UserCheck, ShieldAlert, ArrowLeft,
  Wifi, WifiOff, Star, HelpCircle, Palette, ClipboardList, FolderOpen, Megaphone, Grid, FolderKanban,
  Trash2, Globe, ExternalLink, Search
} from 'lucide-react';
import { request, getPortalLoginUrl, type User } from './api';
import { getEffectiveAvatar } from './avatarPresets';
import GradingScalePage from './GradingScalePage';
import {
  HomeworkSubmissionsModal,
  HomeworkHubView,
  TestSchedulerView,
  ParentMeetingManagerView,
  ResourceLibraryView,
  AnnouncementsNoticeboardView,
  readFileAsDataUri,
} from './independent/TeacherWorkspaceHubs';
import {
  BehaviourObservationsTab,
  SeatingArrangementTab,
  GroupProjectManagerTab,
} from './independent/ClassroomAdvancedTabs';
import {
  ClassroomOverviewAnalyticsView,
  ClassProgressMatrixView,
  HomeworkInsightsView,
  KnowledgeGapsAndTopicsView,
  WeeklyAndTimelineView,
  TeacherClassPerformanceView,
  AllEnrolledStudentsView,
  AssignStickersTab,
} from './independent/TeacherVisualAnalytics';
import { openPaddleOverlayCheckout } from './paddleClient';

interface Props {
  user: User;
  notify: (msg: string) => void;
  onNavigate?: (page: string) => void;
}

// ============================================================================
// MY CLASSES — redesigned hero, class card and "Today's Class" card
// ============================================================================

const MC_CSS = `
.mcx-hero { position:relative; overflow:hidden; border-radius:22px; min-height:246px; padding:28px 40px 34px; color:#fff; display:flex; flex-direction:column; justify-content:space-between; gap:26px;
  background:linear-gradient(90deg,#1b2b7e 0%,#12559b 36%,#1079b3 60%,#09aece 100%); box-shadow:0 14px 34px -14px rgba(27,42,128,.5); }
.mcx-badge { position:relative; z-index:2; align-self:flex-start; display:inline-flex; align-items:center; gap:10px; padding:9px 18px; border-radius:999px; background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.34); font-size:14px; font-weight:700; letter-spacing:.35px; text-transform:uppercase; backdrop-filter:blur(6px); max-width:100%; }
.mcx-hero-text { position:relative; z-index:2; max-width:560px; }
.mcx-hero-text h1 { margin:0; font-size:40px; line-height:1.1; font-weight:800; letter-spacing:-.4px; color:#fff; }
.mcx-hero-text p { margin:10px 0 0; font-size:17px; line-height:1.5; color:rgba(255,255,255,.94); font-weight:500; }
.mcx-hero-art { position:absolute; right:0; top:0; height:100%; width:auto; max-width:56%; object-fit:cover; object-position:right center; z-index:1; pointer-events:none; user-select:none; }

.mcx-head { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; }
.mcx-head h2 { margin:0; font-size:26px; font-weight:800; color:#0f172a; letter-spacing:-.3px; }
.mcx-head .mcx-steps { margin-top:4px; font-size:14.5px; color:#475569; }
.mcx-head-actions { display:flex; align-items:center; gap:18px; }
.mcx-create { display:inline-flex; align-items:center; gap:9px; border:none; cursor:pointer; color:#fff; font-weight:700; font-size:16px; padding:13px 24px; border-radius:14px; background:linear-gradient(135deg,#13b8cf,#0aa0be); box-shadow:0 8px 18px -6px rgba(10,160,190,.55); }
.mcx-refresh { display:inline-flex; align-items:center; gap:8px; background:none; border:none; cursor:pointer; color:#0e8fb0; font-weight:700; font-size:15px; }
.mcx-sub { margin:2px 0 0; font-size:23px; font-weight:800; color:#0f172a; }
.mcx-sub span { display:inline-block; padding-bottom:5px; border-bottom:3px solid #7c3aed; }

.mcx-layout { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; align-items:stretch; }
.mcx-layout > .mcx-today { order:1; }
.mcx-stack > :nth-child(n+2) { order:2; }
.mcx-layout.is-single { grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr)); }
.mcx-stack { display:contents; }

.mcx-card { position:relative; overflow:hidden; background:#fff; border-radius:22px; padding:26px 26px 20px; min-height:262px; border:1px solid #eceffb; box-shadow:0 10px 30px -10px rgba(40,50,140,.18); cursor:pointer; transition:transform .18s ease, box-shadow .18s ease; display:flex; flex-direction:column; gap:18px; }
.mcx-card:hover { transform:translateY(-2px); box-shadow:0 16px 36px -10px rgba(40,50,140,.26); }
.mcx-card::before { content:''; position:absolute; left:0; right:0; top:0; height:6px; background:linear-gradient(90deg,#4d6af0 0%,#22c3e6 100%); }
.mcx-card::after { content:''; position:absolute; right:-60px; top:30px; width:170px; height:170px; border-radius:50%; background:radial-gradient(circle,rgba(167,139,250,.16),rgba(167,139,250,0) 70%); pointer-events:none; }
.mcx-card-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; position:relative; z-index:1; }
.mcx-code { background:#dcf6fa; color:#0b7a94; font-weight:700; font-size:15px; padding:6px 14px; border-radius:10px; letter-spacing:.3px; text-transform:uppercase; }
.mcx-status { display:inline-flex; align-items:center; gap:9px; background:#fff; border:1px solid #e3e7f1; border-radius:999px; padding:8px 16px; font-size:14px; color:#334155; font-weight:500; box-shadow:0 2px 6px rgba(15,23,42,.04); }
.mcx-status i { width:11px; height:11px; border-radius:50%; background:#22c55e; box-shadow:0 0 0 3px rgba(34,197,94,.18); display:block; }
.mcx-status.is-idle i { background:#94a3b8; box-shadow:0 0 0 3px rgba(148,163,184,.2); }
.mcx-body { display:flex; align-items:center; gap:20px; position:relative; z-index:1; min-width:0; }
.mcx-book { flex:0 0 auto; width:120px; height:120px; margin:-10px -8px -10px -10px; }
.mcx-info { min-width:0; }
.mcx-info h3 { margin:0; font-size:34px; line-height:1.1; font-weight:800; color:#0f172a; letter-spacing:-.4px; overflow-wrap:anywhere; }
.mcx-info .mcx-sj { margin-top:4px; font-size:22px; font-weight:600; color:#1e293b; overflow-wrap:anywhere; }
.mcx-time { margin-top:8px; display:flex; align-items:flex-start; gap:8px; font-size:14.5px; color:#64748b; line-height:1.4; }
.mcx-time svg { flex:0 0 auto; margin-top:2px; }
.mcx-foot { margin-top:auto; position:relative; z-index:1; border-top:1px solid #edf0f7; padding-top:16px; display:flex; justify-content:space-between; align-items:center; gap:10px; }
.mcx-foot .mcx-st { display:flex; align-items:center; gap:12px; font-size:18px; font-weight:700; color:#1e293b; }
.mcx-foot .mcx-ic { width:38px; height:38px; border-radius:50%; background:#eef2ff; color:#4f6cf0; display:grid; place-items:center; }
.mcx-foot .mcx-open { display:inline-flex; align-items:center; gap:4px; color:#0e7fa8; font-size:18px; font-weight:700; }

.mcx-today { position:relative; overflow:hidden; border-radius:26px; min-height:262px; border:2px solid transparent;
  background:linear-gradient(180deg,#ece7ff,#f2eeff) padding-box, linear-gradient(135deg,#8b5cf6 0%,#c4b5fd 38%,#7dd3fc 100%) border-box;
  box-shadow:0 14px 34px -12px rgba(88,70,200,.35); }
.mcx-today-tab { position:absolute; left:0; top:0; z-index:3; height:58px; display:inline-flex; align-items:center; gap:12px; padding:0 54px 0 20px; border-radius:0 0 42px 0; color:#fff; font-size:23px; font-weight:700; background:linear-gradient(100deg,#5a22ee 0%,#4a5df7 100%); box-shadow:0 8px 18px -8px rgba(74,93,247,.6); }
.mcx-today-date { position:absolute; right:32px; top:9px; z-index:3; display:inline-flex; align-items:center; gap:10px; background:rgba(255,255,255,.88); border-radius:20px; padding:0 22px; height:46px; font-size:16.5px; font-weight:600; color:#1e293b; box-shadow:0 8px 20px -8px rgba(60,50,160,.35); border:1px solid #fff; }
.mcx-today-panel { position:absolute; left:0; right:0; top:58px; bottom:0; background:linear-gradient(180deg,#fefeff 0%,#f6f4ff 100%); overflow:hidden; border-top-right-radius:30px; }
.mcx-today-yel { position:absolute; left:0; top:0; bottom:0; width:220px; background:linear-gradient(165deg,#fde68a 0%,#fbbf24 52%,#f59e0b 100%); }
.mcx-today-wh { position:absolute; left:34px; top:-150px; width:440px; height:420px; border-radius:50%; background:linear-gradient(180deg,#fefeff 0%,#fbfaff 100%); }
.mcx-today-p2 { position:absolute; right:-130px; bottom:-150px; width:520px; height:210px; border-radius:50%; background:linear-gradient(110deg,#ddd6fe,#bae6fd); opacity:.9; }
.mcx-today-p1 { position:absolute; right:-70px; bottom:-150px; width:380px; height:190px; border-radius:50%; background:linear-gradient(110deg,#a78bfa 0%,#60a5fa 100%); opacity:.85; }
.mcx-today-body { position:absolute; inset:0; z-index:2; display:flex; align-items:center; gap:26px; padding:0 34px 14px 56px; }
.mcx-today-art { flex:0 0 auto; width:150px; height:150px; user-select:none; }
.mcx-today-info h4 { margin:0; font-size:36px; line-height:1.1; font-weight:800; color:#0f172a; letter-spacing:-.4px; overflow-wrap:anywhere; }
.mcx-today-info .mcx-gr { margin-top:2px; font-size:29px; line-height:1.15; font-weight:700; color:#6d28d9; overflow-wrap:anywhere; }
.mcx-today-info .mcx-tm { margin-top:14px; display:flex; align-items:center; gap:10px; font-size:17px; font-weight:500; color:#1e293b; }

@media (max-width:1100px) { .mcx-hero-art { opacity:.55; width:44%; } }
@media (max-width:980px) { .mcx-layout { grid-template-columns:minmax(0,1fr); } }
@media (max-width:760px) {
  .mcx-hero { padding:22px 20px 26px; min-height:0; border-radius:18px; }
  .mcx-hero-art { display:none; }
  .mcx-hero-text h1 { font-size:28px; }
  .mcx-hero-text p { font-size:15px; }
  .mcx-badge { font-size:11.5px; padding:7px 13px; }
  .mcx-head h2 { font-size:22px; }
  .mcx-info h3 { font-size:28px; } .mcx-info .mcx-sj { font-size:18px; }
  .mcx-today { min-height:330px; }
  .mcx-today-tab { font-size:18px; height:48px; padding:0 34px 0 14px; }
  .mcx-today-date { top:56px; right:14px; height:40px; font-size:14px; padding:0 14px; }
  .mcx-today-panel { top:104px; }
  .mcx-today-body { padding:0 18px 0 22px; gap:14px; }
  .mcx-today-art { width:104px; height:104px; }
  .mcx-today-info h4 { font-size:28px; } .mcx-today-info .mcx-gr { font-size:23px; } .mcx-today-info .mcx-tm { font-size:15px; }
}
`;

const WEEK_FULL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface ParsedSession { days: number[]; start: string; end: string }

function parseSchedule(text: string): ParsedSession[] {
  const out: ParsedSession[] = [];
  for (const seg of String(text || '').split('|')) {
    const t = seg.match(/(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/);
    if (!t) continue;
    const days: number[] = [];
    (seg.match(/\b(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*/gi) || []).forEach(d => {
      const i = WEEK_FULL.findIndex(w => w.toLowerCase() === d.slice(0, 3).toLowerCase());
      if (i >= 0 && !days.includes(i)) days.push(i);
    });
    if (days.length === 0) continue;
    out.push({ days, start: `${t[1].padStart(2, '0')}:${t[2]}`, end: `${t[3].padStart(2, '0')}:${t[4]}` });
  }
  return out;
}

function fmtClock(hhmm: string): { h: string; m: string; ap: 'AM' | 'PM' } {
  const [hh, mm] = hhmm.split(':').map(Number);
  const ap = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return { h: String(h12), m: String(mm).padStart(2, '0'), ap };
}

function fmtRange(start: string, end: string): string {
  const a = fmtClock(start), b = fmtClock(end);
  if (a.ap === b.ap) return `${a.h}:${a.m} - ${b.h}:${b.m} ${b.ap}`;
  return `${a.h}:${a.m} ${a.ap} - ${b.h}:${b.m} ${b.ap}`;
}

const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Picks today's earliest session; if nothing is scheduled today, the next upcoming one. */
function pickTodaySession(rooms: any[]): { room: any; start: string; end: string; date: Date; isToday: boolean } | null {
  const now = new Date();
  for (let add = 0; add < 7; add++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add);
    const dow = d.getDay();
    let best: { room: any; start: string; end: string } | null = null;
    for (const room of rooms) {
      for (const s of parseSchedule(room.schedule)) {
        if (!s.days.includes(dow)) continue;
        if (!best || s.start < best.start) best = { room, start: s.start, end: s.end };
      }
    }
    if (best) return { ...best, date: d, isToday: add === 0 };
  }
  return null;
}

const MC_IMG_HERO = 'data:image/webp;base64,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';
const MC_IMG_ICON = 'data:image/webp;base64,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';
const MC_IMG_TODAY = 'data:image/webp;base64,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';

const McHeroArt: React.FC = () => <img className="mcx-hero-art" src={MC_IMG_HERO} alt="" aria-hidden="true" draggable={false} />;
const McBookIcon: React.FC<{ size?: number }> = ({ size = 120 }) => (
  <img className="mcx-book" src={MC_IMG_ICON} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
);
const McTodayArt: React.FC = () => <img className="mcx-today-art" src={MC_IMG_TODAY} alt="" aria-hidden="true" draggable={false} />;

const McClassCard: React.FC<{ room: any; onOpen: () => void }> = ({ room, onOpen }) => {
  const enrolled = Number(room.student_count || 0);
  const sub = capFirst(String(room.subject || '')) + (room.section ? ` - ${room.section}` : room.grade ? ` - ${room.grade}` : '');
  return (
    <div className="mcx-card" onClick={onOpen} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onOpen(); }}>
      <div className="mcx-card-top">
        <span className="mcx-code">{room.code}</span>
        <span className={`mcx-status${enrolled > 0 ? '' : ' is-idle'}`}><i />{enrolled > 0 ? 'Active of Enrollments' : 'No Enrollments Yet'}</span>
      </div>
      <div className="mcx-body">
        <McBookIcon />
        <div className="mcx-info">
          <h3>{room.name}</h3>
          <div className="mcx-sj">{sub}</div>
          {room.schedule && <div className="mcx-time"><Clock size={15} /> <span>{room.schedule}</span></div>}
        </div>
      </div>
      <div className="mcx-foot">
        <div className="mcx-st">
          <span className="mcx-ic"><Users size={19} /></span>
          <span>{enrolled} / {room.capacity} students</span>
        </div>
        <span className="mcx-open">Open <ChevronRight size={20} /></span>
      </div>
    </div>
  );
};

type McPick = { room: any; start: string; end: string; date: Date; isToday: boolean };

const McTodayCard: React.FC<{ pick: McPick | null; onOpen?: () => void }> = ({ pick, onOpen }) => {
  // No readable schedule yet: show a sample card so the layout is always visible
  const p: McPick = pick || { room: { subject: 'English', name: '8th' }, start: '10:00', end: '11:00', date: new Date(), isToday: true };
  const { room, start, end, date, isToday } = p;
  const gradeLabel = room._groupName ? capFirst(String(room._groupName)) : /^\d+(st|nd|rd|th)$/i.test(String(room.name || '').trim()) ? `${room.name} Grade` : String(room.name || '');
  return (
    <div className="mcx-today" style={{ cursor: onOpen ? 'pointer' : 'default' }} onClick={onOpen} role={onOpen ? 'button' : undefined} tabIndex={onOpen ? 0 : undefined} onKeyDown={e => { if (onOpen && e.key === 'Enter') onOpen(); }}>
      <div className="mcx-today-panel">
        <div className="mcx-today-yel" />
        <div className="mcx-today-wh" />
        <div className="mcx-today-p2" />
        <div className="mcx-today-p1" />
        <div className="mcx-today-body">
          <McTodayArt />
          <div className="mcx-today-info">
            <h4>{capFirst(String(room.subject || room.name || ''))}</h4>
            <div className="mcx-gr">{gradeLabel}</div>
            <div className="mcx-tm"><Clock size={19} /> {fmtRange(start, end)}</div>
          </div>
        </div>
      </div>
      <div className="mcx-today-tab">
        <Calendar size={26} />
        {isToday ? "Today's Class" : 'Next Class'}
      </div>
      <div className="mcx-today-date">
        <Calendar size={19} style={{ color: '#4f46e5' }} />
        {date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
      </div>
    </div>
  );
};

export const IndependentTeacherWorkspace: React.FC<Props> = ({ user, notify, onNavigate }) => {
  // Main view state
  const [view, setView] = useState<
    'classrooms' | 'class_detail' | 'classroom_detail' | 'homework_hub' | 'test_scheduler' |
    'meetings' | 'resources' | 'announcements' | 'tutor_profile' | 'billing' | 'exam_criteria' |
    'performance' | 'all_students'
  >('classrooms');
  const [classGroups, setClassGroups] = useState<any[]>([]);
  const [selectedClassGroup, setSelectedClassGroup] = useState<any>(null);
  const [classGroupDetail, setClassGroupDetail] = useState<any>(null);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClassroom, setSelectedClassroom] = useState<any>(null);
  const [classTab, setClassTab] = useState<
    'analytics' | 'progress_grid' | 'homework_insights' | 'gaps' |
    'students' | 'attendance' | 'assessments' | 'homework' |
    'discussions' | 'stickers' | 'assign_stickers' | 'groups' | 'worksheets'
  >('analytics');
  const [activeHomeworkId, setActiveHomeworkId] = useState<number | null>(null);

  // Modals
  const [showCreateClassModal, setShowCreateClassModal] = useState(false);
  const [showCreateClassGroupModal, setShowCreateClassGroupModal] = useState(false);
  const [addSubjectTargetGroup, setAddSubjectTargetGroup] = useState<any>(null);
  const [classEnrolMode, setClassEnrolMode] = useState<'new' | 'import' | null>(null);
  const [showEnrolModal, setShowEnrolModal] = useState(false);
  const [preselectedMeetingTarget, setPreselectedMeetingTarget] = useState<{ classroomId?: number; studentUserId?: number } | null>(null);
  const [credentialsSlip, setCredentialsSlip] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  // Classroom Detail Data
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [savingAttendance, setSavingAttendance] = useState(false);

  const [assessmentsList, setAssessmentsList] = useState<any[]>([]);
  const [activeAssessment, setActiveAssessment] = useState<any>(null);
  const [gradesGrid, setGradesGrid] = useState<any[]>([]);
  const [showCreateAssessmentModal, setShowCreateAssessmentModal] = useState(false);

  const [analyticsData, setAnalyticsData] = useState<any>(null);

  const [homeworkList, setHomeworkList] = useState<any[]>([]);
  const [showCreateHomeworkModal, setShowCreateHomeworkModal] = useState(false);

  const [discussionPosts, setDiscussionPosts] = useState<any[]>([]);
  const [newPostContent, setNewPostContent] = useState('');
  const [isDoubt, setIsDoubt] = useState(false);

  const [behaviourList, setBehaviourList] = useState<any[]>([]);
  const [showAwardStickerModal, setShowAwardStickerModal] = useState(false);

  const [worksheetsList, setWorksheetsList] = useState<any[]>([]);
  const [showWorksheetModal, setShowWorksheetModal] = useState(false);

  // Tutoring Profile State
  const [tutorProfile, setTutorProfile] = useState<any>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [teacherPlanBilling, setTeacherPlanBilling] = useState<any>(null);
  const [planCheckoutInProgress, setPlanCheckoutInProgress] = useState<string | null>(null);

  // Billing & Invoices
  const [billingData, setBillingData] = useState<any>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  // Offline status
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      notify('Back online! Syncing offline operations…');
      syncOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
      notify('Offline mode active. Attendance and marks will be preserved locally.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notify]);

  // Sync offline queued data
  const syncOfflineQueue = async () => {
    try {
      const queued = localStorage.getItem('ind_offline_attendance_queue');
      if (queued) {
        const items = JSON.parse(queued);
        for (const it of items) {
          await request(`independent/classrooms/${it.classroom_id}/attendance/`, {
            method: 'POST',
            body: JSON.stringify({ date: it.date, records: it.records })
          });
        }
        localStorage.removeItem('ind_offline_attendance_queue');
        notify('Offline attendance synced successfully with cloud.');
      }
    } catch {
      // ignore
    }
  };

  // Fetch Classes & Subject Classrooms
  const fetchClassrooms = useCallback(async (autoOpenDetail = false) => {
    try {
      setLoading(true);
      const [clsRes, grpRes]: any = await Promise.all([
        request('independent/classrooms/'),
        request('independent/class-groups/').catch(() => ({ class_groups: [] })),
      ]);
      const list = clsRes || [];
      const groups = grpRes?.class_groups || [];
      setClassrooms(list);
      setClassGroups(groups);
      if (groups.length > 0) {
        setSelectedClassGroup((prev: any) => prev || groups[0]);
      }
      if (list.length > 0) {
        setSelectedClassroom((prev: any) => prev || list[0]);
        if (autoOpenDetail && groups.length === 0) setView('classroom_detail');
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to load independent classrooms.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const fetchClassGroupDetail = useCallback(async (groupId: number) => {
    try {
      const res: any = await request(`independent/class-groups/${groupId}/`);
      setClassGroupDetail(res);
      setSelectedClassGroup(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to load class details.');
    }
  }, [notify]);

  useEffect(() => {
    fetchClassrooms(true);
  }, [fetchClassrooms]);

  // Ensure a classroom is selected whenever navigating to classroom_detail
  useEffect(() => {
    if (view === 'classroom_detail' && !selectedClassroom && classrooms.length > 0) {
      setSelectedClassroom(classrooms[0]);
    }
  }, [view, selectedClassroom, classrooms]);

  // Listen to sidebar navigation events from the dedicated Independent Teacher Shell
  useEffect(() => {
    const applyNav = (payload: { view?: string; classTab?: string }) => {
      if (!payload) return;
      if (payload.view === 'classroom_detail') {
        if (payload.classTab) setClassTab(payload.classTab as any);
        setView('classroom_detail');
      } else if (payload.view) {
        if (payload.view === 'tutor_profile') fetchTutorProfile();
        if (payload.view === 'billing') fetchBilling();
        setView(payload.view as any);
      }
    };

    try {
      const saved = localStorage.getItem('optimus_ind_teacher_nav');
      if (saved) applyNav(JSON.parse(saved));
    } catch { /* ignore */ }

    const onNav = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      applyNav(detail);
    };
    window.addEventListener('optimus-ind-teacher-nav', onNav);
    return () => window.removeEventListener('optimus-ind-teacher-nav', onNav);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('optimus_ind_teacher_nav', JSON.stringify({ view, classTab }));
      window.dispatchEvent(new CustomEvent('optimus-ind-teacher-synced', { detail: { view, classTab } }));
    } catch { /* ignore */ }
  }, [view, classTab]);

  // Fetch Classroom Detail
  const fetchClassroomDetail = useCallback(async (clsId: number) => {
    try {
      const res: any = await request(`independent/classrooms/${clsId}/`);
      setSelectedClassroom(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to load classroom details.');
    }
  }, [notify]);

  // Fetch Classroom Sub-Tabs
  const fetchTabContent = useCallback(async (clsId: number, tab: string) => {
    try {
      if (['analytics', 'progress_grid', 'homework_insights', 'gaps', 'weekly'].includes(tab)) {
        const [aRes, asmtRes, hwRes, stRes]: any = await Promise.all([
          request(`independent/classrooms/${clsId}/analytics/`),
          request(`independent/classrooms/${clsId}/assessments/`),
          request(`independent/classrooms/${clsId}/homework/`),
          request(`independent/classrooms/${clsId}/students/`),
        ]);
        setAnalyticsData(aRes);
        setAssessmentsList(asmtRes || []);
        setHomeworkList(hwRes || []);
        setStudentsList(stRes || []);
      } else if (tab === 'students') {
        const res: any = await request(`independent/classrooms/${clsId}/students/`);
        setStudentsList(res || []);
      } else if (tab === 'attendance') {
        const res: any = await request(`independent/classrooms/${clsId}/attendance/?date=${attendanceDate}`);
        setAttendanceRecords(res?.records || []);
      } else if (tab === 'assessments') {
        const res: any = await request(`independent/classrooms/${clsId}/assessments/`);
        setAssessmentsList(res || []);
        if (res && res.length > 0 && !activeAssessment) {
          loadGradesGrid(res[0].id);
        }
      } else if (tab === 'homework') {
        const res: any = await request(`independent/classrooms/${clsId}/homework/`);
        setHomeworkList(res || []);
      } else if (tab === 'discussions') {
        const res: any = await request(`independent/classrooms/${clsId}/discussions/`);
        setDiscussionPosts(res || []);
      } else if (tab === 'stickers') {
        const [behRes, stRes]: any = await Promise.all([
          request(`independent/classrooms/${clsId}/behaviours/`),
          request(`independent/classrooms/${clsId}/students/`),
        ]);
        setBehaviourList(behRes || []);
        setStudentsList(stRes || []);
      } else if (tab === 'assign_stickers') {
        const stRes: any = await request(`independent/classrooms/${clsId}/students/`);
        setStudentsList(stRes || []);
      } else if (tab === 'worksheets') {
        const res: any = await request(`independent/classrooms/${clsId}/remedial-worksheets/`);
        setWorksheetsList(res || []);
      }
    } catch (err: any) {
      // offline fallback
    }
  }, [attendanceDate, activeAssessment]);

  useEffect(() => {
    if (selectedClassroom) {
      fetchTabContent(selectedClassroom.id, classTab);
    }
  }, [selectedClassroom, classTab, fetchTabContent]);

  // Load Grades Grid for Assessment
  const loadGradesGrid = async (asmtId: number) => {
    try {
      const res: any = await request(`independent/assessments/${asmtId}/grades/`);
      setActiveAssessment(res?.assessment);
      setGradesGrid(res?.rows || []);
    } catch (err: any) {
      notify(err?.message || 'Failed to load marks entry grid.');
    }
  };

  // Handle Save Attendance
  const handleSaveAttendance = async () => {
    if (!selectedClassroom) return;
    try {
      setSavingAttendance(true);
      if (!isOnline) {
        // queue locally
        const queued = JSON.parse(localStorage.getItem('ind_offline_attendance_queue') || '[]');
        queued.push({ classroom_id: selectedClassroom.id, date: attendanceDate, records: attendanceRecords });
        localStorage.setItem('ind_offline_attendance_queue', JSON.stringify(queued));
        notify('Saved offline! Will sync automatically when connection restores.');
        return;
      }
      await request(`independent/classrooms/${selectedClassroom.id}/attendance/`, {
        method: 'POST',
        body: JSON.stringify({ date: attendanceDate, records: attendanceRecords })
      });
      notify('Attendance recorded successfully!');
    } catch (err: any) {
      notify(err?.message || 'Failed to record attendance.');
    } finally {
      setSavingAttendance(false);
    }
  };

  // Handle Save Marks
  const handleSaveGrades = async (publish: boolean) => {
    if (!activeAssessment) return;
    try {
      await request(`independent/assessments/${activeAssessment.id}/grades/`, {
        method: 'POST',
        body: JSON.stringify({ grades: gradesGrid, publish })
      });
      notify(publish ? 'Marks published to student and parent portals!' : 'Marks draft saved.');
      loadGradesGrid(activeAssessment.id);
    } catch (err: any) {
      notify(err?.message || 'Failed to save marks.');
    }
  };

  // Load Tutor Profile
  const fetchTutorProfile = async () => {
    try {
      const [profile, planBilling]: any[] = await Promise.all([
        request('independent/teacher/profile/'),
        request('independent/teacher/plan-subscription/'),
      ]);
      setTutorProfile(profile);
      setTeacherPlanBilling(planBilling);
    } catch (err: any) {
      notify(err?.message || 'Failed to load profile.');
    }
  };

  const handleTeacherPlanCheckout = async (planCode: 'basic' | 'premium') => {
    setPlanCheckoutInProgress(planCode);
    try {
      const idempotencyKey = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const checkout: any = await request('independent/teacher/plan-subscription/', {
        method: 'POST',
        body: JSON.stringify({ plan_code: planCode, idempotency_key: idempotencyKey }),
      });
      const opened = await openPaddleOverlayCheckout({
        clientToken: checkout.paddle_client_token,
        transactionId: checkout.transaction_id,
        sandbox: checkout.paddle_sandbox,
        onCompleted: async (transactionId) => {
          try {
            const verified: any = await request('independent/teacher/plan-subscription/verify/', {
              method: 'POST',
              body: JSON.stringify({ transaction_id: transactionId }),
            });
            await fetchTutorProfile();
            notify(verified.verified
              ? 'Paddle confirmed your monthly teacher plan.'
              : 'Payment is processing. Your plan will activate after Paddle confirms it.');
          } catch (err: any) {
            notify(err?.message || 'Could not verify the Paddle payment yet. Your account will update when Paddle sends confirmation.');
          } finally {
            setPlanCheckoutInProgress(null);
          }
        },
        onClosed: () => setPlanCheckoutInProgress(null),
      });
      if (!opened && checkout.checkout_url) {
        window.location.assign(checkout.checkout_url);
      } else if (!opened) {
        throw new Error('Paddle checkout could not be opened. Please try again.');
      }
    } catch (err: any) {
      setPlanCheckoutInProgress(null);
      notify(err?.message || 'Could not start the Paddle subscription.');
    }
  };

  const handleCancelTeacherPlan = async () => {
    if (!window.confirm('Cancel automatic renewal? Your plan remains active until the current billing period ends.')) return;
    setPlanCheckoutInProgress('cancel');
    try {
      await request('independent/teacher/plan-subscription/cancel/', { method: 'POST' });
      await fetchTutorProfile();
      notify('Automatic renewal is canceled. Your access remains active through the paid period.');
    } catch (err: any) {
      notify(err?.message || 'Could not cancel the Paddle subscription.');
    } finally {
      setPlanCheckoutInProgress(null);
    }
  };

  // Load Billing
  const fetchBilling = async () => {
    try {
      const res: any = await request('independent/billing/invoices/');
      setBillingData(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to load invoices.');
    }
  };

  const handleCopyCredentials = () => {
    if (!credentialsSlip) return;
    navigator.clipboard.writeText(
      `Username: ${credentialsSlip.username}\nPassword: ${credentialsSlip.temporary_password}\nLogin: ${getPortalLoginUrl(credentialsSlip.login_url || '/login')}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // --------------------------------------------------------------------------
  // RENDER: CLASSROOM LIST VIEW
  // --------------------------------------------------------------------------
  if (view === 'classrooms') {
    return (
      <div className="ind-teacher-root" style={{ gap: 22 }}>
        {/* Offline notification badge */}
        {!isOnline && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10, color: '#991b1b', fontSize: 13, fontWeight: 600 }}>
            <WifiOff size={18} style={{ flexShrink: 0 }} />
            <span>Working in Offline Mode. Attendance & marks changes are stored securely on this device and will sync automatically when online.</span>
          </div>
        )}
        {(user.independent_subscription?.status === 'limited' || user.independent_subscription?.status === 'past_due') && (
          <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10, color: '#9a3412', fontSize: 13, fontWeight: 600 }}>
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <span>
              Your teacher account is currently in <strong>{user.independent_subscription.status.toUpperCase()}</strong> read-only mode. Existing records remain readable, while creating or modifying data is paused until renewed.
            </span>
          </div>
        )}

        <style>{MC_CSS}</style>
        {/* Hero */}
        <div className="mcx-hero">
          <McHeroArt />
          <div className="mcx-badge">
            <BookOpen size={18} />
            <span>Independent Classroom Ecosystem</span>
          </div>
          <div className="mcx-hero-text">
            <h1>Hello, {user.name.split(' ')[0]}! 👋</h1>
            <p>Your learning journey continues! Dive into your classes, track progress and achieve more with ease.</p>
          </div>
        </div>

        {/* Classes & Subjects Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="mcx-head">
            <div>
              <h2>My Classes ({classGroups.length + classrooms.filter(c => !c.class_group_id).length})</h2>
              <div className="mcx-steps">
                Step 1: Create a Class (e.g. Class 6) → Step 2: Add Subjects (e.g. Biology, Math) → Step 3: Enrol students into subjects.
              </div>
            </div>
            <div className="mcx-head-actions">
              <button type="button" className="mcx-create" onClick={() => setShowCreateClassGroupModal(true)}>
                <Plus size={18} /> Create Class
              </button>
              <button type="button" className="mcx-refresh" onClick={() => fetchClassrooms()}>
                <RefreshCw size={16} /> Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#7b8794', fontSize: 14 }}>
              Loading classes…
            </div>
          ) : classGroups.length === 0 && classrooms.length === 0 ? (
            <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 16, padding: '48px 24px', textAlign: 'center' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--brand-primary-light, #e0e7ff)', color: 'var(--brand-primary, #4f46e5)', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
                <BookOpen size={28} />
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
                No classes created yet
              </h3>
              <p style={{ margin: '0 auto 20px', fontSize: 13, color: '#7b8794', maxWidth: 460, lineHeight: 1.6 }}>
                Start by creating a class (for example, <b>Class 6</b>), then add subjects inside it (like <b>Biology</b> and <b>Math</b>), and choose which students to enrol in each subject.
              </p>
              <button
                onClick={() => setShowCreateClassGroupModal(true)}
                style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '10px 22px', fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <Plus size={16} /> Create First Class
              </button>
            </div>
          ) : (
            <>
              {classGroups.length > 0 && (
                <div className="mcx-layout">
                <div className="mcx-stack">
                  {classGroups.map((g: any) => (
                    <div
                      key={g.id}
                      className="mcx-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => { setSelectedClassGroup(g); setView('class_detail'); fetchClassGroupDetail(g.id); }}
                      onKeyDown={e => { if (e.key === 'Enter') { setSelectedClassGroup(g); setView('class_detail'); fetchClassGroupDetail(g.id); } }}
                    >
                      <div className="mcx-card-top">
                        <span className="mcx-code">{g.subject_count || 0} Subject{g.subject_count === 1 ? '' : 's'}</span>
                        <span className="mcx-status"><i />{g.curriculum || g.academic_year || 'Active'}</span>
                      </div>
                      <div className="mcx-body" style={{ alignItems: 'flex-start' }}>
                        <McBookIcon />
                        <div className="mcx-info">
                          <h3>{g.name}</h3>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                            {(g.subjects || []).length === 0 ? (
                              <span style={{ fontSize: 13, color: '#9ca3af', fontStyle: 'italic' }}>No subjects added yet</span>
                            ) : (
                              (g.subjects || []).map((s: any) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedClassGroup(g);
                                    setSelectedClassroom(s);
                                    setView('classroom_detail');
                                    setClassTab('analytics');
                                    fetchClassroomDetail(s.id);
                                  }}
                                  style={{ background: '#f0f9ff', border: '1px solid #bae6fd', color: '#0369a1', borderRadius: 999, padding: '4px 11px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                                  title={`Open ${s.subject} workspace`}
                                >
                                  {s.subject} ({s.student_count || 0})
                                </button>
                              ))
                            )}
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setAddSubjectTargetGroup(g); }}
                              style={{ background: '#ecfdf5', border: '1px dashed #6ee7b7', color: '#047857', borderRadius: 999, padding: '4px 11px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                            >
                              + Add Subject
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="mcx-foot">
                        <div className="mcx-st">
                          <span className="mcx-ic"><Users size={19} /></span>
                          <span>{g.unique_student_count || 0} student{g.unique_student_count === 1 ? '' : 's'}</span>
                        </div>
                        <span className="mcx-open" style={{ fontSize: 16 }}>Manage Class &amp; Subjects <ChevronRight size={20} /></span>
                      </div>
                    </div>
                  ))}
                </div>
                {(() => {
                  const enriched = classrooms.map(c => ({ ...c, _groupName: classGroups.find((g: any) => g.id === c.class_group_id)?.name }));
                  const pick = pickTodaySession(enriched);
                  const openRoom = (c: any) => {
                    const g = classGroups.find((x: any) => x.id === c.class_group_id);
                    if (g) setSelectedClassGroup(g);
                    setSelectedClassroom(c); setView('classroom_detail'); setClassTab('analytics'); fetchClassroomDetail(c.id);
                  };
                  return <McTodayCard pick={pick} onOpen={pick ? () => openRoom(pick.room) : undefined} />;
                })()}
                </div>
              )}

              {classrooms.filter(c => !c.class_group_id).length > 0 && (() => {
                const standalone = classrooms.filter(c => !c.class_group_id);
                const pick = pickTodaySession(standalone);
                const openRoom = (c: any) => { setSelectedClassroom(c); setView('classroom_detail'); setClassTab('analytics'); fetchClassroomDetail(c.id); };
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <h3 className="mcx-sub">
                      <span>{classGroups.length > 0 ? 'Standalone Subject Classrooms' : `My Independent Classrooms (${standalone.length})`}</span>
                    </h3>
                    <div className={`mcx-layout${classGroups.length > 0 ? ' is-single' : ''}`}>
                      <div className="mcx-stack">
                        {standalone.map(c => (
                          <McClassCard key={c.id} room={c} onOpen={() => openRoom(c)} />
                        ))}
                      </div>
                      {classGroups.length === 0 && <McTodayCard pick={pick} onOpen={pick ? () => openRoom(pick.room) : undefined} />}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* Modal: Create Class Group */}
        {showCreateClassGroupModal && (
          <CreateClassGroupModal
            onClose={() => setShowCreateClassGroupModal(false)}
            onSuccess={(createdGroup) => {
              setShowCreateClassGroupModal(false);
              fetchClassrooms();
              if (createdGroup) {
                setSelectedClassGroup(createdGroup);
                setView('class_detail');
                fetchClassGroupDetail(createdGroup.id);
              }
            }}
            notify={notify}
          />
        )}

        {/* Modal: Add Subject to Class */}
        {addSubjectTargetGroup && (
          <AddSubjectToClassModal
            classGroup={addSubjectTargetGroup}
            onClose={() => setAddSubjectTargetGroup(null)}
            onSuccess={() => {
              const gid = addSubjectTargetGroup.id;
              setAddSubjectTargetGroup(null);
              fetchClassrooms();
              if (selectedClassGroup?.id === gid) fetchClassGroupDetail(gid);
            }}
            notify={notify}
          />
        )}

        {/* Modal: Create Classroom (standalone legacy fallback) */}
        {showCreateClassModal && (
          <CreateClassroomModal
            onClose={() => setShowCreateClassModal(false)}
            onSuccess={() => { setShowCreateClassModal(false); fetchClassrooms(true); }}
            notify={notify}
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: CLASS GROUP DETAIL WORKSPACE (Class -> Subjects -> Student Subject Assignment)
  // --------------------------------------------------------------------------
  if (view === 'class_detail' && selectedClassGroup) {
    const cg = classGroupDetail && classGroupDetail.id === selectedClassGroup.id ? classGroupDetail : selectedClassGroup;
    const cgSubjects: any[] = cg.subjects || [];
    const cgStudents: any[] = cg.students || [];

    const handleToggleStudentSubject = async (student: any, subjClassroom: any, currentlyEnrolled: boolean) => {
      try {
        await request(`independent/class-groups/${cg.id}/enroll-student/`, {
          method: 'POST',
          body: JSON.stringify({
            student_user_id: student.student_user_id,
            classroom_ids: [subjClassroom.id],
            action: currentlyEnrolled ? 'remove' : 'add'
          })
        });
        notify(
          currentlyEnrolled
            ? `Removed ${student.student_name} from ${subjClassroom.subject}.`
            : `${student.student_name} enrolled in ${subjClassroom.subject}! Existing student portal updated (no new credentials issued).`
        );
        fetchClassGroupDetail(cg.id);
        fetchClassrooms();
      } catch (err: any) {
        notify(err?.message || 'Failed to update subject enrollment.');
      }
    };

    return (
      <div className="ind-teacher-root">
        {/* Header Bar */}
        <div className="ind-topbar-bar">
          <div className="ind-topbar-left">
            <button
              onClick={() => { setView('classrooms'); setClassGroupDetail(null); }}
              style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 9, padding: '7px 12px', color: '#4b5563', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <ArrowLeft size={14} /> All Classes
            </button>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: '#0f172a' }}>{cg.name}</h2>
              <div style={{ fontSize: 12, color: '#7b8794' }}>
                {cg.curriculum || 'Independent'} · {cg.academic_year || '2026-2027'} · {cgSubjects.length} Subject{cgSubjects.length === 1 ? '' : 's'} · {cgStudents.length} Student{cgStudents.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          <div className="ind-btn-group ind-topbar-actions">
            <button
              onClick={() => setAddSubjectTargetGroup(cg)}
              style={{ background: '#10b981', color: '#ffffff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Plus size={14} /> Add Subject
            </button>
            {cgSubjects.length > 0 && (
              <>
                <button
                  onClick={() => setClassEnrolMode('import')}
                  style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Users size={14} /> Assign Existing Students
                </button>
                <button
                  onClick={() => setClassEnrolMode('new')}
                  style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Plus size={14} /> Enrol New Student
                </button>
              </>
            )}
          </div>
        </div>

        {/* Step 2: Subjects inside this Class */}
        <div className="ind-card" style={{ borderRadius: 16 }}>
          <div className="ind-flex-between" style={{ marginBottom: 14 }}>
            <div style={{ minWidth: 0, flex: '1 1 240px' }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Subjects in {cg.name} ({cgSubjects.length})</h3>
              <div style={{ fontSize: 12, color: '#7b8794', marginTop: 2 }}>Open any subject to take attendance, record marks, assign homework, or view analytics.</div>
            </div>
            <button
              onClick={() => setAddSubjectTargetGroup(cg)}
              style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <Plus size={13} /> Add Subject
            </button>
          </div>

          {cgSubjects.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 32, border: '1.5px dashed #cbd5e1', borderRadius: 12, color: '#7b8794' }}>
              No subjects added to <b>{cg.name}</b> yet. Click <b>"Add Subject"</b> to create subjects like Biology, Math, or Physics.
            </div>
          ) : (
            <div className="ind-grid-cards-sm">
              {cgSubjects.map((s: any) => (
                <div
                  key={s.id}
                  onClick={() => {
                    setSelectedClassroom(s);
                    setView('classroom_detail');
                    setClassTab('analytics');
                    fetchClassroomDetail(s.id);
                  }}
                  style={{
                    border: '1px solid #eef0f6',
                    borderRadius: 12,
                    padding: 16,
                    cursor: 'pointer',
                    background: '#f7f8fc',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: s.color || cg.color || '#06b6d4' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{s.subject}</span>
                    <span style={{ fontSize: 10.5, fontFamily: 'monospace', fontWeight: 700, color: '#4b5563', background: '#ffffff', border: '1px solid #eef0f6', padding: '2px 6px', borderRadius: 5 }}>{s.code}</span>
                  </div>
                  {s.schedule && <div style={{ fontSize: 11.5, color: '#7b8794' }}>{s.schedule}</div>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: 12, fontWeight: 700, color: 'var(--brand-primary, #0891b2)' }}>
                    <span>{s.student_count || 0} / {s.capacity} enrolled</span>
                    <span>Open &rarr;</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Step 3: Students & Subject Assignment Matrix */}
        {cgSubjects.length > 0 && (
          <div className="ind-card" style={{ borderRadius: 16 }}>
            <div className="ind-flex-between" style={{ marginBottom: 14 }}>
              <div className="ind-flex-main">
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Students &amp; Subject Enrollments ({cgStudents.length})</h3>
                <div style={{ fontSize: 12, color: '#7b8794', marginTop: 2 }}>
                  Click any subject pill next to a student to enroll them in that subject—their existing student portal updates immediately with no new credentials.
                </div>
              </div>
              <div className="ind-btn-group">
                <button
                  onClick={() => setClassEnrolMode('import')}
                  style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Users size={13} /> Assign Existing Students
                </button>
                <button
                  onClick={() => setClassEnrolMode('new')}
                  style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Plus size={13} /> Enrol New Student
                </button>
              </div>
            </div>

            {cgStudents.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 30, color: '#7b8794', fontSize: 13 }}>
                No students enrolled in {cg.name} subjects yet. Click <b>"Enrol New Student"</b> or <b>"Assign Existing Students"</b> above.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {cgStudents.map((st: any) => {
                  const enrolledIds: number[] = st.enrolled_classroom_ids || [];
                  const avatarSrc = getEffectiveAvatar(st.avatar_image, undefined, st.student_name, 'student');
                  return (
                    <div
                      key={st.student_user_id}
                      className="ind-student-matrix-row"
                    >
                      <div className="ind-flex-main" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <img
                          src={avatarSrc}
                          alt={st.student_name}
                          style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #cbd5e1', background: st.avatar_color || '#e2e8f0', flexShrink: 0 }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', wordBreak: 'break-word' }}>{st.student_name}</div>
                          <div style={{ fontSize: 11.5, fontFamily: 'monospace', color: '#4b5563', wordBreak: 'break-word' }}>
                            {st.username}{st.guardian_name ? ` · Guardian: ${st.guardian_name}` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => {
                            const firstSubjId = enrolledIds[0] || cgSubjects[0]?.id;
                            setPreselectedMeetingTarget({ classroomId: firstSubjId, studentUserId: st.student_user_id });
                            setView('meetings');
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '5px 10px',
                            borderRadius: 999,
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: '1px solid #bfdbfe',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                          }}
                          title="Schedule Parent-Teacher Meeting for this student"
                        >
                          <Calendar size={12} /> Parent Meeting
                        </button>
                        {cgSubjects.map((subj: any) => {
                          const isEnrolled = enrolledIds.includes(subj.id);
                          return (
                            <button
                              key={subj.id}
                              type="button"
                              onClick={() => handleToggleStudentSubject(st, subj, isEnrolled)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '5px 11px',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                                border: isEnrolled ? '1px solid #10b981' : '1px dashed #94a3b8',
                                background: isEnrolled ? '#ecfdf5' : '#ffffff',
                                color: isEnrolled ? '#047857' : '#475569'
                              }}
                              title={isEnrolled ? `Enrolled in ${subj.subject} (click to remove)` : `Click to enrol in ${subj.subject} (updates existing portal, no new credentials)`}
                            >
                              {isEnrolled ? <Check size={13} strokeWidth={3} /> : <Plus size={13} />}
                              <span>{subj.subject}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Modals inside Class Detail */}
        {addSubjectTargetGroup && (
          <AddSubjectToClassModal
            classGroup={addSubjectTargetGroup}
            onClose={() => setAddSubjectTargetGroup(null)}
            onSuccess={() => {
              setAddSubjectTargetGroup(null);
              fetchClassGroupDetail(cg.id);
              fetchClassrooms();
            }}
            notify={notify}
          />
        )}

        {classEnrolMode && (
          <ClassEnrolStudentModal
            classGroup={cg}
            subjects={cgSubjects}
            allTeacherStudents={cg.all_teacher_students || []}
            initialMode={classEnrolMode}
            onClose={() => setClassEnrolMode(null)}
            onSuccess={(receipt) => {
              setClassEnrolMode(null);
              if (receipt) setCredentialsSlip(receipt);
              fetchClassGroupDetail(cg.id);
              fetchClassrooms();
            }}
            notify={notify}
          />
        )}

        {credentialsSlip && (
          <CredentialsSlipDisplayModal
            receipt={credentialsSlip}
            onClose={() => setCredentialsSlip(null)}
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: TEACHER PRO WORKSPACE HUBS (HOMEWORK / TESTS / MEETINGS / RESOURCES / NOTICES / EXAM CRITERIA / PERFORMANCE / ALL STUDENTS)
  // --------------------------------------------------------------------------
  if (['homework_hub', 'test_scheduler', 'meetings', 'resources', 'announcements', 'exam_criteria', 'performance', 'all_students'].includes(view)) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 40 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <button
            onClick={() => setView('classrooms')}
            style={{ background: 'none', border: 'none', color: '#4b5563', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <ArrowLeft size={16} /> Back to My Classes &amp; Subjects
          </button>
        </div>

        {view === 'homework_hub' && <HomeworkHubView classrooms={classrooms} notify={notify} />}
        {view === 'test_scheduler' && <TestSchedulerView classrooms={classrooms} notify={notify} />}
        {view === 'meetings' && (
          <ParentMeetingManagerView
            classrooms={classrooms}
            notify={notify}
            preselectedTarget={preselectedMeetingTarget}
            onClearPreselectedTarget={() => setPreselectedMeetingTarget(null)}
          />
        )}
        {view === 'resources' && <ResourceLibraryView classrooms={classrooms} notify={notify} />}
        {view === 'announcements' && <AnnouncementsNoticeboardView classrooms={classrooms} notify={notify} />}
        {view === 'performance' && (
          <TeacherClassPerformanceView
            notify={notify}
            onOpenClassroom={(classroomId) => {
              const found = classrooms.find(c => c.id === classroomId);
              if (found) setSelectedClassroom(found);
              setView('classroom_detail');
              setClassTab('analytics');
            }}
          />
        )}
        {view === 'all_students' && (
          <AllEnrolledStudentsView
            notify={notify}
            onOpenClassroomStudents={(classroomId) => {
              const found = classrooms.find(c => c.id === classroomId);
              if (found) setSelectedClassroom(found);
              setView('classroom_detail');
              setClassTab('students');
            }}
          />
        )}
        {view === 'exam_criteria' && (
          <GradingScalePage
            user={user}
            notify={notify}
            activeCampusId={null}
            campuses={[]}
            onNavigate={onNavigate}
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: CLASSROOM DETAIL EMPTY / LOADING FALLBACK (When 0 classrooms exist yet)
  // --------------------------------------------------------------------------
  if (view === 'classroom_detail' && !selectedClassroom) {
    const isProgressGrid = classTab === 'progress_grid';
    const sectionTitle = isProgressGrid
      ? 'Class Progress Grid'
      : classTab === 'analytics'
        ? 'Overview & Analytics'
        : 'Classroom Workspace';

    if (loading) {
      return (
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 16, padding: '48px 24px', textAlign: 'center', color: '#7b8794', fontSize: 14 }}>
          Loading {sectionTitle}…
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 40 }}>
        <div style={{
          background: '#ffffff',
          border: '1px solid #eef0f6',
          borderRadius: 18,
          padding: '40px 24px',
          textAlign: 'center',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)'
        }}>
          <div style={{
            width: 60,
            height: 60,
            borderRadius: '50%',
            background: 'var(--brand-primary-light, #eef2ff)',
            color: 'var(--brand-primary, #4f46e5)',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 16px'
          }}>
            {isProgressGrid ? <Grid size={28} /> : <Sparkles size={28} />}
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
            {sectionTitle} — No Classroom Created Yet
          </h2>
          <p style={{ margin: '0 auto 22px', fontSize: 13.5, color: '#7b8794', maxWidth: 480, lineHeight: 1.6 }}>
            {isProgressGrid
              ? 'Create your first independent classroom, enrol students, and record assessment marks to populate the Class Progress Grid & Marks Matrix.'
              : 'Create your first independent classroom and enrol students to view live classroom health, mastery heat maps, growth trajectories, and analytics.'}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => setShowCreateClassModal(true)}
              style={{
                background: 'var(--brand-primary, #4f46e5)',
                color: 'var(--brand-primary-contrast, #ffffff)',
                border: 'none',
                borderRadius: 10,
                padding: '10px 22px',
                fontSize: 13,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8
              }}
            >
              <Plus size={16} /> Create Classroom Now
            </button>
            <button
              onClick={() => setView('classrooms')}
              style={{
                background: '#f7f8fc',
                color: '#334155',
                border: '1px solid #cbd5e1',
                borderRadius: 10,
                padding: '10px 18px',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <BookOpen size={15} /> Go to My Classrooms
            </button>
          </div>
        </div>

        {showCreateClassModal && (
          <CreateClassroomModal
            onClose={() => setShowCreateClassModal(false)}
            onSuccess={() => { setShowCreateClassModal(false); fetchClassrooms(true); }}
            notify={notify}
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: CLASSROOM DETAIL WORKSPACE (Visual Analytics + Classroom Ops)
  // --------------------------------------------------------------------------
  if (view === 'classroom_detail' && !selectedClassroom) {
    return (
      <div style={{ background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: 16, padding: '48px 24px', textAlign: 'center', marginTop: 12 }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 800, color: '#0f172a' }}>
          {loading ? 'Loading subject workspace…' : 'No subject classrooms created yet'}
        </h3>
        {!loading && (
          <>
            <p style={{ margin: '0 auto 18px', fontSize: 13, color: '#7b8794', maxWidth: 440 }}>
              Create a Class (e.g. Class 6) and add a Subject (e.g. Physics, Biology, Math) first to open its workspace.
            </p>
            <button
              onClick={() => setView('classrooms')}
              style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
            >
              Go to My Classes &amp; Subjects
            </button>
          </>
        )}
      </div>
    );
  }

  if (view === 'classroom_detail' && selectedClassroom) {
    return (
      <div className="ind-teacher-root">
        {/* Clean Top Classroom Bar (Matches Reference Screenshots 2, 3, 4, 6, 11) */}
        <div className="ind-topbar-bar">
          <div className="ind-topbar-left">
            {selectedClassroom.class_group_id && (
              <button
                onClick={() => {
                  const gid = selectedClassroom.class_group_id;
                  const grp = classGroups.find(g => g.id === gid) || { id: gid, name: selectedClassroom.class_group_name || 'Class' };
                  setSelectedClassGroup(grp);
                  setView('class_detail');
                  fetchClassGroupDetail(gid);
                }}
                style={{ background: '#ecfeff', border: '1px solid #a5f3fc', borderRadius: 9, padding: '7px 12px', color: '#0e7490', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <ArrowLeft size={14} /> {selectedClassroom.class_group_name || 'Back to Class'}
              </button>
            )}
            <button
              onClick={() => { setView('classrooms'); setSelectedClassroom(null); }}
              style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 9, padding: '7px 12px', color: '#4b5563', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <ArrowLeft size={14} /> All Classes ({classGroups.length || classrooms.length})
            </button>

            <div className="ind-class-select-wrap">
              <span style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase', flexShrink: 0 }}>Class:</span>
              <select
                value={selectedClassroom.id}
                onChange={e => {
                  const found = classrooms.find(c => String(c.id) === e.target.value);
                  if (found) {
                    setSelectedClassroom(found);
                    setActiveAssessment(null);
                    fetchClassroomDetail(found.id);
                  }
                }}
              >
                {classrooms.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>
                ))}
              </select>
            </div>

            <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand-primary, #4f46e5)', background: 'var(--brand-primary-light, #eef2ff)', padding: '5px 10px', borderRadius: 8 }}>
              CODE: {selectedClassroom.code}
            </span>
          </div>

          <div className="ind-btn-group ind-topbar-actions">
            {onNavigate && (
              <button
                onClick={() => onNavigate('Theme & Colors')}
                style={{ background: 'var(--brand-primary-light, #ecfeff)', color: 'var(--brand-primary, #0891b2)', border: '1px solid var(--brand-primary-border, #a5f3fc)', borderRadius: 10, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, transition: 'all 0.15s' }}
              >
                <Palette size={14} /> Theme &amp; Colors
              </button>
            )}
            <button
              onClick={() => setShowCreateClassGroupModal(true)}
              style={{ background: 'var(--brand-primary, #06b6d4)', color: 'var(--brand-primary-contrast, #0f172a)', border: 'none', borderRadius: 10, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, boxShadow: '0 2px 8px rgba(6,182,212,0.25)' }}
            >
              <Plus size={14} /> New Class
            </button>
            <button
              onClick={() => setShowEnrolModal(true)}
              style={{ background: '#0f172a', color: '#ffffff', border: 'none', borderRadius: 10, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, boxShadow: '0 2px 8px rgba(15,23,42,0.18)' }}
            >
              <Plus size={14} /> Enrol Student
            </button>
          </div>
        </div>

        {/* Tab 1: Students Roster */}
        {classTab === 'students' && (
          <div className="ind-card">
            <div className="ind-flex-between" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                Enrolled Students ({studentsList.length})
              </h3>
              <button
                onClick={() => setShowEnrolModal(true)}
                style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Plus size={14} /> Enrol New Student
              </button>
            </div>

            {studentsList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 36, color: '#7b8794' }}>
                No students enrolled in this classroom yet. Click "Enrol New Student" to issue credentials.
              </div>
            ) : (
              <>
                <div className="ind-table-scroll ind-desktop-table">
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: '#f7f8fc', borderBottom: '1px solid #e2e8f0', color: '#4b5563', fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>
                        <th style={{ padding: '10px 14px' }}>Student Name</th>
                        <th style={{ padding: '10px 14px' }}>Username / ID</th>
                        <th style={{ padding: '10px 14px' }}>Guardian Contact</th>
                        <th style={{ padding: '10px 14px' }}>Attendance</th>
                        <th style={{ padding: '10px 14px' }}>Academic Avg</th>
                        <th style={{ padding: '10px 14px', textAlign: 'right' }}>Credentials &amp; Sharing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentsList.map(st => (
                        <tr key={st.enrollment_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '12px 14px', fontWeight: 700, color: '#0f172a' }}>
                            {st.name}
                          </td>
                          <td style={{ padding: '12px 14px', fontFamily: 'monospace', color: 'var(--brand-primary, #4f46e5)', fontWeight: 600 }}>
                            {st.username}
                          </td>
                          <td style={{ padding: '12px 14px', color: '#4b5563' }}>
                            <div>{st.guardian_name || '—'}</div>
                            <div style={{ fontSize: 11, color: '#7b8794' }}>{st.guardian_phone || st.guardian_email || 'No contact'}</div>
                          </td>
                          <td style={{ padding: '12px 14px', color: '#334155' }}>
                            {st.attendance_rate !== null ? (
                              <span style={{ fontWeight: 700, color: st.attendance_rate >= 80 ? '#16a34a' : '#dc2626' }}>
                                {st.attendance_rate}%
                              </span>
                            ) : '—'}
                          </td>
                          <td style={{ padding: '12px 14px', color: '#334155' }}>
                            {st.academic_average !== null ? (
                              <span style={{ fontWeight: 700, color: 'var(--brand-primary, #4f46e5)' }}>
                                {st.academic_average}%
                              </span>
                            ) : '—'}
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                onClick={() => {
                                  setPreselectedMeetingTarget({ classroomId: selectedClassroom.id, studentUserId: st.student_user_id });
                                  setView('meetings');
                                }}
                                style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', borderRadius: 6, padding: '5px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                title="Schedule Parent-Teacher Meeting for this student"
                              >
                                <Calendar size={12} /> Meeting
                              </button>
                              <button
                                onClick={async () => {
                                  const creds = await request(`independent/enrollments/${st.enrollment_id}/credentials/`);
                                  setCredentialsSlip(creds);
                                }}
                                style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 6, padding: '5px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              >
                                <Printer size={12} /> Slip
                              </button>
                              <a
                                href={`/api/v1/independent/enrollments/${st.enrollment_id}/credentials-pdf/`}
                                target="_blank"
                                rel="noreferrer"
                                style={{ background: '#e0e7ff', border: '1px solid #c7d2fe', color: '#4338ca', borderRadius: 6, padding: '5px 9px', fontSize: 11, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              >
                                <Download size={12} /> PDF
                              </a>
                              {st.guardian_phone && (
                                <button
                                  onClick={async () => {
                                    const creds: any = await request(`independent/enrollments/${st.enrollment_id}/credentials/`);
                                    if (creds?.whatsapp_url) window.open(creds.whatsapp_url, '_blank');
                                  }}
                                  style={{ background: '#25D366', color: '#ffffff', border: 'none', borderRadius: 6, padding: '5px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  <Phone size={12} /> WhatsApp
                                </button>
                              )}
                              <button
                                onClick={async () => {
                                  if (!window.confirm(`Remove ${st.name} from ${selectedClassroom.name}?`)) return;
                                  try {
                                    await request(`independent/enrollments/${st.enrollment_id}/`, { method: 'DELETE' });
                                    notify(`${st.name} removed from classroom.`);
                                    fetchTabContent(selectedClassroom.id, 'students');
                                    fetchClassrooms();
                                  } catch (err: any) {
                                    notify(err?.message || 'Could not remove student.');
                                  }
                                }}
                                title="Remove student from classroom"
                                style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '5px 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="ind-mobile-cards">
                  {studentsList.map(st => (
                    <div key={st.enrollment_id} className="ind-mobile-card">
                      <div className="ind-flex-between" style={{ gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>{st.name}</div>
                          <div style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--brand-primary, #4f46e5)', fontWeight: 700 }}>{st.username}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          {st.attendance_rate !== null && (
                            <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 999, background: st.attendance_rate >= 80 ? '#dcfce7' : '#fee2e2', color: st.attendance_rate >= 80 ? '#166534' : '#991b1b' }}>
                              Att: {st.attendance_rate}%
                            </span>
                          )}
                          {st.academic_average !== null && (
                            <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 999, background: '#eef2ff', color: '#4338ca' }}>
                              Avg: {st.academic_average}%
                            </span>
                          )}
                        </div>
                      </div>
                      {(st.guardian_name || st.guardian_phone || st.guardian_email) && (
                        <div style={{ fontSize: 12, color: '#4b5563' }}>
                          Guardian: <b>{st.guardian_name || '—'}</b> · {st.guardian_phone || st.guardian_email || 'No contact'}
                        </div>
                      )}
                      <div className="ind-btn-group">
                        <button
                          onClick={() => {
                            setPreselectedMeetingTarget({ classroomId: selectedClassroom.id, studentUserId: st.student_user_id });
                            setView('meetings');
                          }}
                          style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', borderRadius: 7, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                        >
                          <Calendar size={13} /> Meeting
                        </button>
                        <button
                          onClick={async () => {
                            const creds = await request(`independent/enrollments/${st.enrollment_id}/credentials/`);
                            setCredentialsSlip(creds);
                          }}
                          style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 7, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                        >
                          <Printer size={13} /> Slip
                        </button>
                        <a
                          href={`/api/v1/independent/enrollments/${st.enrollment_id}/credentials-pdf/`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ background: '#e0e7ff', border: '1px solid #c7d2fe', color: '#4338ca', borderRadius: 7, padding: '6px 10px', fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                        >
                          <Download size={13} /> PDF
                        </a>
                        {st.guardian_phone && (
                          <button
                            onClick={async () => {
                              const creds: any = await request(`independent/enrollments/${st.enrollment_id}/credentials/`);
                              if (creds?.whatsapp_url) window.open(creds.whatsapp_url, '_blank');
                            }}
                            style={{ background: '#25D366', color: '#ffffff', border: 'none', borderRadius: 7, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                          >
                            <Phone size={13} /> WhatsApp
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            if (!window.confirm(`Remove ${st.name} from ${selectedClassroom.name}?`)) return;
                            try {
                              await request(`independent/enrollments/${st.enrollment_id}/`, { method: 'DELETE' });
                              notify(`${st.name} removed from classroom.`);
                              fetchTabContent(selectedClassroom.id, 'students');
                              fetchClassrooms();
                            } catch (err: any) {
                              notify(err?.message || 'Could not remove student.');
                            }
                          }}
                          title="Remove student from classroom"
                          style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 7, padding: '6px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 2: Attendance Register */}
        {classTab === 'attendance' && (
          <div className="ind-card">
            <div className="ind-flex-between" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>Session Date:</label>
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={e => setAttendanceDate(e.target.value)}
                  style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 10px', fontSize: 13 }}
                />
              </div>

              <div className="ind-btn-group">
                <button
                  onClick={() => {
                    setAttendanceRecords(prev => prev.map(p => ({ ...p, status: 'present' })));
                  }}
                  style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  Mark All Present
                </button>
                <button
                  onClick={handleSaveAttendance}
                  disabled={savingAttendance}
                  style={{ background: '#10b981', color: '#ffffff', border: 'none', borderRadius: 6, padding: '6px 16px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Check size={14} /> {savingAttendance ? 'Saving…' : 'Save Attendance'}
                </button>
              </div>
            </div>

            <div className="ind-table-scroll ind-desktop-table">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f7f8fc', borderBottom: '1px solid #e2e8f0', color: '#4b5563', fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>
                    <th style={{ padding: '10px 14px' }}>Student</th>
                    <th style={{ padding: '10px 14px' }}>Attendance Status</th>
                    <th style={{ padding: '10px 14px' }}>Session Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceRecords.map((rec, idx) => (
                    <tr key={rec.student_user_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0f172a' }}>
                        {rec.student_name}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {['present', 'late', 'absent', 'excused'].map(st => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => {
                                const copy = [...attendanceRecords];
                                copy[idx].status = st;
                                setAttendanceRecords(copy);
                              }}
                              style={{
                                background: rec.status === st ? (st === 'present' ? '#10b981' : st === 'late' ? '#f59e0b' : st === 'absent' ? '#ef4444' : '#6b7280') : '#f1f5f9',
                                color: rec.status === st ? '#ffffff' : '#475569',
                                border: 'none',
                                borderRadius: 6,
                                padding: '4px 10px',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                                textTransform: 'capitalize'
                              }}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <input
                          type="text"
                          value={rec.remarks || ''}
                          placeholder="Optional note…"
                          onChange={e => {
                            const copy = [...attendanceRecords];
                            copy[idx].remarks = e.target.value;
                            setAttendanceRecords(copy);
                          }}
                          style={{ border: '1px solid #eef0f6', borderRadius: 6, padding: '4px 8px', fontSize: 12, width: '100%', maxWidth: 300 }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ind-mobile-cards">
              {attendanceRecords.map((rec, idx) => (
                <div key={rec.student_user_id} className="ind-mobile-card">
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>{rec.student_name}</div>
                  <div className="ind-att-pill-grid">
                    {['present', 'late', 'absent', 'excused'].map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          const copy = [...attendanceRecords];
                          copy[idx].status = st;
                          setAttendanceRecords(copy);
                        }}
                        style={{
                          background: rec.status === st ? (st === 'present' ? '#10b981' : st === 'late' ? '#f59e0b' : st === 'absent' ? '#ef4444' : '#6b7280') : '#ffffff',
                          color: rec.status === st ? '#ffffff' : '#475569',
                          border: rec.status === st ? 'none' : '1px solid #cbd5e1',
                          borderRadius: 7,
                          padding: '7px 6px',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          textTransform: 'capitalize'
                        }}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={rec.remarks || ''}
                    placeholder="Optional note…"
                    onChange={e => {
                      const copy = [...attendanceRecords];
                      copy[idx].remarks = e.target.value;
                      setAttendanceRecords(copy);
                    }}
                    style={{ border: '1px solid #cbd5e1', borderRadius: 7, padding: '7px 10px', fontSize: 12.5, width: '100%', background: '#ffffff' }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Assessments & Marks Entry */}
        {classTab === 'assessments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Header / Create Assessment */}
            <div className="ind-card ind-flex-between" style={{ padding: 16 }}>
              <div className="ind-flex-main">
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                  Quizzes &amp; Examinations
                </h3>
                <div style={{ fontSize: 12, color: '#7b8794' }}>Create tests, enter scores in the grid, and publish results to students and parents.</div>
              </div>
              <button
                onClick={() => setShowCreateAssessmentModal(true)}
                style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Plus size={15} /> New Assessment
              </button>
            </div>

            {/* Assessment Selector Chips */}
            {assessmentsList.length > 0 && (
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {assessmentsList.map(a => (
                  <button
                    key={a.id}
                    onClick={() => loadGradesGrid(a.id)}
                    style={{
                      background: activeAssessment?.id === a.id ? 'var(--brand-primary, #4f46e5)' : '#ffffff',
                      color: activeAssessment?.id === a.id ? 'var(--brand-primary-contrast, #ffffff)' : '#334155',
                      border: '1px solid #cbd5e1',
                      borderRadius: 8,
                      padding: '8px 14px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 2,
                      flexShrink: 0
                    }}
                  >
                    <span>{a.title} ({a.max_marks} pts)</span>
                    <span style={{ fontSize: 10, opacity: 0.8 }}>{a.published ? '✓ Published' : 'Draft'} · Avg: {a.class_average !== null ? `${a.class_average}%` : '—'}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Spreadsheet Marks Entry Grid */}
            {activeAssessment && (
              <div className="ind-card">
                <div className="ind-flex-between" style={{ marginBottom: 14 }}>
                  <div className="ind-flex-main">
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                      Marks Entry: {activeAssessment.title} (Max: {activeAssessment.max_marks})
                    </h4>
                    <span style={{ fontSize: 12, color: activeAssessment.published ? '#16a34a' : '#f59e0b', fontWeight: 700 }}>
                      Status: {activeAssessment.published ? 'Published to Students & Parents' : 'Draft Only'}
                    </span>
                  </div>

                  <div className="ind-btn-group">
                    <button
                      onClick={() => handleSaveGrades(false)}
                      style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', color: '#334155', borderRadius: 6, padding: '6px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Save Draft
                    </button>
                    <button
                      onClick={() => handleSaveGrades(true)}
                      style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 6, padding: '6px 16px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <Check size={14} /> Publish Marks
                    </button>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Delete assessment "${activeAssessment.title}"?`)) return;
                        try {
                          await request(`independent/assessments/${activeAssessment.id}/`, { method: 'DELETE' });
                          notify('Assessment deleted.');
                          setActiveAssessment(null);
                          fetchTabContent(selectedClassroom.id, 'assessments');
                        } catch (err: any) {
                          notify(err?.message || 'Could not delete assessment.');
                        }
                      }}
                      title="Delete assessment"
                      style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '6px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="ind-table-scroll ind-desktop-table">
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: '#f7f8fc', borderBottom: '1px solid #e2e8f0', color: '#4b5563', fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>
                        <th style={{ padding: '8px 12px' }}>Student Name</th>
                        <th style={{ padding: '8px 12px', width: 140 }}>Score</th>
                        <th style={{ padding: '8px 12px', width: 120 }}>Status</th>
                        <th style={{ padding: '8px 12px' }}>Teacher Feedback Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gradesGrid.map((row, idx) => (
                        <tr key={row.student_user_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0f172a' }}>
                            {row.student_name}
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <input
                              type="number"
                              step="0.5"
                              max={activeAssessment.max_marks}
                              min="0"
                              value={row.score || ''}
                              placeholder="Score"
                              onChange={e => {
                                const copy = [...gradesGrid];
                                copy[idx].score = e.target.value;
                                setGradesGrid(copy);
                              }}
                              style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 8px', fontSize: 13, fontWeight: 700, color: '#0f172a' }}
                            />
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <select
                              value={row.status}
                              onChange={e => {
                                const copy = [...gradesGrid];
                                copy[idx].status = e.target.value;
                                setGradesGrid(copy);
                              }}
                              style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 8px', fontSize: 12 }}
                            >
                              <option value="recorded">Recorded</option>
                              <option value="absent">Absent</option>
                              <option value="exempt">Exempt</option>
                              <option value="missing">Missing</option>
                            </select>
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <input
                              type="text"
                              value={row.feedback || ''}
                              placeholder="Feedback for student & parent…"
                              onChange={e => {
                                const copy = [...gradesGrid];
                                copy[idx].feedback = e.target.value;
                                setGradesGrid(copy);
                              }}
                              style={{ width: '100%', border: '1px solid #eef0f6', borderRadius: 6, padding: '5px 8px', fontSize: 12 }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="ind-mobile-cards">
                  {gradesGrid.map((row, idx) => (
                    <div key={row.student_user_id} className="ind-mobile-card">
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>{row.student_name}</div>
                      <div className="ind-grid-2">
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: '#4b5563', display: 'block', marginBottom: 4 }}>Score (/{activeAssessment.max_marks})</label>
                          <input
                            type="number"
                            step="0.5"
                            max={activeAssessment.max_marks}
                            min="0"
                            value={row.score || ''}
                            placeholder="Score"
                            onChange={e => {
                              const copy = [...gradesGrid];
                              copy[idx].score = e.target.value;
                              setGradesGrid(copy);
                            }}
                            style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 7, padding: '7px 10px', fontSize: 13, fontWeight: 700, color: '#0f172a', background: '#ffffff' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: '#4b5563', display: 'block', marginBottom: 4 }}>Status</label>
                          <select
                            value={row.status}
                            onChange={e => {
                              const copy = [...gradesGrid];
                              copy[idx].status = e.target.value;
                              setGradesGrid(copy);
                            }}
                            style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 7, padding: '7px 10px', fontSize: 12.5, background: '#ffffff' }}
                          >
                            <option value="recorded">Recorded</option>
                            <option value="absent">Absent</option>
                            <option value="exempt">Exempt</option>
                            <option value="missing">Missing</option>
                          </select>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={row.feedback || ''}
                        placeholder="Feedback for student & parent…"
                        onChange={e => {
                          const copy = [...gradesGrid];
                          copy[idx].feedback = e.target.value;
                          setGradesGrid(copy);
                        }}
                        style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 7, padding: '7px 10px', fontSize: 12.5, background: '#ffffff' }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Visual Overview & Analytics (Images 1, 5, 6, 11, 14) */}
        {classTab === 'analytics' && (
          <ClassroomOverviewAnalyticsView
            classroom={selectedClassroom}
            analytics={analyticsData}
            assessments={assessmentsList}
            homeworks={homeworkList}
            onOpenTab={(t) => setClassTab(t as any)}
            onOpenView={(v) => setView(v as any)}
          />
        )}

        {/* Tab 4b: Class Progress Grid & Marks Matrix (Images 4, 7, 8, 15) */}
        {classTab === 'progress_grid' && (
          <ClassProgressMatrixView
            classroom={selectedClassroom}
            analytics={analyticsData}
            notify={notify}
            onRefresh={() => fetchTabContent(selectedClassroom.id, 'progress_grid')}
          />
        )}

        {/* Tab 4c: Nebular-style Homework Insights (Image 3) */}
        {classTab === 'homework_insights' && (
          <HomeworkInsightsView
            classroom={selectedClassroom}
            analytics={analyticsData}
            homeworks={homeworkList}
            onGradeHomework={(hwId) => setActiveHomeworkId(hwId)}
            onAssignHomework={() => setShowCreateHomeworkModal(true)}
          />
        )}

        {/* Tab 4d: Topic Breakdown & Knowledge Gaps (Images 10, 12) */}
        {classTab === 'gaps' && (
          <KnowledgeGapsAndTopicsView
            classroom={selectedClassroom}
            analytics={analyticsData}
            notify={notify}
            onRefresh={() => fetchTabContent(selectedClassroom.id, 'gaps')}
          />
        )}

        {/* Tab 5: Homework */}
        {classTab === 'homework' && (
          <div className="ind-card">
            <div className="ind-flex-between" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Class Homework</h3>
              <button
                onClick={() => setShowCreateHomeworkModal(true)}
                style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Plus size={14} /> Assign Homework
              </button>
            </div>

            {homeworkList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 36, color: '#7b8794' }}>No homework assigned yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {homeworkList.map(h => (
                  <div key={h.id} className="ind-flex-between" style={{ border: '1px solid #eef0f6', borderRadius: 10, padding: '14px 16px' }}>
                    <div className="ind-flex-main">
                      <h4 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>{h.title}</h4>
                      <p style={{ margin: '0 0 6px', fontSize: 12.5, color: '#7b8794' }}>{h.instructions || h.description || 'No description'}</p>
                      <div style={{ fontSize: 11.5, color: '#ef4444', fontWeight: 700 }}>Due: {h.due_date} · {h.total_points} points</div>
                      {h.attachment_name && (
                        <a href={h.attachment_data || h.attachment_url} download={h.attachment_name} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)', marginTop: 4 }}>
                          <Download size={12} /> {h.attachment_name}
                        </a>
                      )}
                    </div>
                    <div className="ind-btn-group">
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                        <div>{h.submission_count} / {h.total_students ?? studentsList.length} Submitted</div>
                        <div style={{ fontSize: 11, color: (h.pending_count || 0) > 0 ? '#d97706' : '#16a34a' }}>
                          {h.pending_count ?? 0} pending · {h.graded_count ?? 0} graded
                        </div>
                      </div>
                      <button
                        onClick={() => setActiveHomeworkId(h.id)}
                        style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                      >
                        Track &amp; Grade
                      </button>
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Delete homework "${h.title}"?`)) return;
                          try {
                            await request(`independent/homework/${h.id}/`, { method: 'DELETE' });
                            notify('Homework deleted.');
                            fetchTabContent(selectedClassroom.id, 'homework');
                          } catch (err: any) {
                            notify(err?.message || 'Could not delete homework.');
                          }
                        }}
                        title="Delete homework"
                        style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 6: Discussions & Doubt Board */}
        {classTab === 'discussions' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 12, padding: 20 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
              Classroom Discussions & Doubt Board
            </h3>

            {/* Post question box */}
            <div style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 10, padding: 14, marginBottom: 20 }}>
              <textarea
                rows={3}
                value={newPostContent}
                onChange={e => setNewPostContent(e.target.value)}
                placeholder="Post an academic announcement, discussion topic, or explanation…"
                style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: 10, fontSize: 13 }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, color: '#4b5563', cursor: 'pointer' }}>
                  <input type="checkbox" checked={isDoubt} onChange={e => setIsDoubt(e.target.checked)} />
                  Mark as Concept Doubt
                </label>
                <button
                  onClick={async () => {
                    if (!newPostContent.trim()) return;
                    await request(`independent/classrooms/${selectedClassroom.id}/discussions/`, {
                      method: 'POST',
                      body: JSON.stringify({ content: newPostContent, is_doubt: isDoubt })
                    });
                    setNewPostContent('');
                    fetchTabContent(selectedClassroom.id, 'discussions');
                    notify('Post shared with class.');
                  }}
                  style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 6, padding: '6px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Send size={13} /> Post
                </button>
              </div>
            </div>

            {/* Posts Stream */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {discussionPosts.map(p => (
                <div key={p.id} style={{ border: '1px solid #eef0f6', borderRadius: 10, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 13 }}>
                      {p.author_name} {p.author_role === 'teacher' && <span style={{ color: 'var(--brand-primary, #4f46e5)', fontSize: 11 }}>(Teacher)</span>}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {p.is_doubt && <span style={{ background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 800 }}>DOUBT</span>}
                      <button
                        onClick={async () => {
                          try {
                            await request(`independent/discussions/${p.id}/`, { method: 'DELETE' });
                            notify('Post deleted.');
                            fetchTabContent(selectedClassroom.id, 'discussions');
                          } catch (err: any) {
                            notify(err?.message || 'Could not delete post.');
                          }
                        }}
                        title="Delete post"
                        style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '3px 6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 13, color: '#334155', lineHeight: 1.5 }}>{p.content}</p>

                  {/* Replies */}
                  {p.replies?.map((r: any) => (
                    <div key={r.id} style={{ background: '#f7f8fc', borderLeft: '3px solid var(--brand-primary, #4f46e5)', padding: '8px 12px', borderRadius: 4, marginTop: 8, fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#334155' }}>
                        <span>{r.author_name}</span>
                        {r.is_verified_answer && <span style={{ color: '#16a34a' }}>✓ Verified Answer</span>}
                      </div>
                      <p style={{ margin: '4px 0 0', color: '#4b5563' }}>{r.content}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 7: Behaviour & Private Observation Records */}
        {classTab === 'stickers' && (
          <BehaviourObservationsTab
            classroom={selectedClassroom}
            classrooms={classrooms}
            students={studentsList}
            notify={notify}
          />
        )}

        {/* Tab 7a: Assign Stickers (Separate from Behaviour) */}
        {classTab === 'assign_stickers' && (
          <AssignStickersTab
            classroom={selectedClassroom}
            students={studentsList}
            notify={notify}
          />
        )}

        {/* Tab 7b: Classroom Group & Project Manager */}
        {classTab === 'groups' && (
          <GroupProjectManagerTab
            classroom={selectedClassroom}
            students={studentsList}
            notify={notify}
          />
        )}

        {/* Tab 8: Remedial Worksheets */}
        {classTab === 'worksheets' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 12, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Targeted Remedial Worksheets</h3>
              <button
                onClick={() => setShowWorksheetModal(true)}
                style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Sparkles size={14} /> Generate Worksheet
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {worksheetsList.map(w => (
                <div key={w.id} style={{ border: '1px solid #eef0f6', borderRadius: 10, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{w.topic}</h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 12, color: 'var(--brand-primary, #4f46e5)', fontWeight: 700 }}>For: {w.student_name}</span>
                      <button
                        onClick={async () => {
                          try {
                            await request(`independent/remedial-worksheets/${w.id}/`, { method: 'DELETE' });
                            notify('Worksheet deleted.');
                            fetchTabContent(selectedClassroom.id, 'worksheets');
                          } catch (err: any) {
                            notify(err?.message || 'Could not delete worksheet.');
                          }
                        }}
                        title="Delete worksheet"
                        style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '4px 7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: 13, color: '#7b8794' }}>{w.content}</p>
                  <div style={{ background: '#f7f8fc', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {w.suggested_exercises?.map((ex: any, i: number) => (
                      <div key={i} style={{ fontSize: 12, color: '#334155' }}>• <b>{ex.type}:</b> {ex.q}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal: Enrol Student */}
        {showEnrolModal && (
          <EnrolStudentModal
            classroom={selectedClassroom}
            onClose={() => setShowEnrolModal(false)}
            onSuccess={(receipt) => {
              setShowEnrolModal(false);
              if (receipt) setCredentialsSlip(receipt);
              fetchTabContent(selectedClassroom.id, 'students');
            }}
            notify={notify}
          />
        )}

        {/* Modal: Create Assessment */}
        {showCreateAssessmentModal && (
          <CreateAssessmentModal
            classroom={selectedClassroom}
            onClose={() => setShowCreateAssessmentModal(false)}
            onSuccess={() => {
              setShowCreateAssessmentModal(false);
              fetchTabContent(selectedClassroom.id, 'assessments');
            }}
            notify={notify}
          />
        )}

        {/* Modal: Create Homework */}
        {showCreateHomeworkModal && (
          <CreateHomeworkModal
            classroom={selectedClassroom}
            onClose={() => setShowCreateHomeworkModal(false)}
            onSuccess={() => {
              setShowCreateHomeworkModal(false);
              fetchTabContent(selectedClassroom.id, 'homework');
            }}
            notify={notify}
          />
        )}

        {/* Modal: Award Sticker */}
        {showAwardStickerModal && (
          <AwardStickerModal
            classroom={selectedClassroom}
            students={studentsList}
            onClose={() => setShowAwardStickerModal(false)}
            onSuccess={() => {
              setShowAwardStickerModal(false);
              fetchTabContent(selectedClassroom.id, 'stickers');
            }}
            notify={notify}
          />
        )}

        {/* Modal: Generate Worksheet */}
        {showWorksheetModal && (
          <GenerateWorksheetModal
            classroom={selectedClassroom}
            students={studentsList}
            onClose={() => setShowWorksheetModal(false)}
            onSuccess={() => {
              setShowWorksheetModal(false);
              fetchTabContent(selectedClassroom.id, 'worksheets');
            }}
            notify={notify}
          />
        )}

        {/* Modal: Homework Submissions & Grading */}
        {activeHomeworkId && (
          <HomeworkSubmissionsModal
            homeworkId={activeHomeworkId}
            onClose={() => setActiveHomeworkId(null)}
            onSaved={() => {
              setActiveHomeworkId(null);
              fetchTabContent(selectedClassroom.id, 'homework');
            }}
            notify={notify}
          />
        )}

        {/* Modal: Create Class Group (accessible from detail bar) */}
        {showCreateClassGroupModal && (
          <CreateClassGroupModal
            onClose={() => setShowCreateClassGroupModal(false)}
            onSuccess={(createdGroup) => {
              setShowCreateClassGroupModal(false);
              fetchClassrooms();
              if (createdGroup) {
                setSelectedClassGroup(createdGroup);
                setView('class_detail');
                fetchClassGroupDetail(createdGroup.id);
              }
            }}
            notify={notify}
          />
        )}

        {/* Modal: Create Classroom (also accessible from detail bar) */}
        {showCreateClassModal && (
          <CreateClassroomModal
            onClose={() => setShowCreateClassModal(false)}
            onSuccess={() => { setShowCreateClassModal(false); fetchClassrooms(true); }}
            notify={notify}
          />
        )}

        {/* Modal: Credentials Slip Presentation */}
        {credentialsSlip && (
          <CredentialsSlipDisplayModal
            receipt={credentialsSlip}
            onClose={() => setCredentialsSlip(null)}
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: TUTORING PROFILE & MARKETPLACE SETTINGS
  // --------------------------------------------------------------------------
  if (view === 'tutor_profile') {
    return (
      <div className="ind-teacher-root" style={{ maxWidth: 760, margin: '0 auto' }}>
        <button
          onClick={() => setView('classrooms')}
          style={{ background: 'none', border: 'none', color: '#4b5563', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}
        >
          <ArrowLeft size={16} /> Back to Classrooms
        </button>

        <div className="ind-card" style={{ borderRadius: 16 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 800, color: '#0f172a' }}>
            Professional Tutoring Profile & Discovery
          </h2>
          <p style={{ margin: '0 0 24px', fontSize: 13, color: '#7b8794' }}>
            Configure your public profile to allow prospective students and parents to discover your tutoring services and book trial sessions.
          </p>

          {teacherPlanBilling && (
            <div style={{ border: '1px solid #c7d2fe', background: '#f8faff', borderRadius: 12, padding: 16, marginBottom: 22 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 800, color: '#1e293b' }}>Teacher plan subscription</h3>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: '#475569' }}>
                Paddle monthly auto-renewal. Only successful Paddle transactions activate a paid plan. USD checkout is currently supported.
              </p>
              {teacherPlanBilling.subscription && (
                <div style={{ fontSize: 12, color: '#334155', marginBottom: 12 }}>
                  Current: <strong>{teacherPlanBilling.subscription.plan_code}</strong> · {teacherPlanBilling.subscription.status}
                  {teacherPlanBilling.subscription.current_period_end
                    ? ` · paid through ${new Date(teacherPlanBilling.subscription.current_period_end).toLocaleDateString()}`
                    : ''}
                  {teacherPlanBilling.subscription.cancel_at_period_end ? ' · renewal canceled' : ''}
                </div>
              )}
              {teacherPlanBilling.subscription?.status === 'pending' ? (
                <button
                  type="button"
                  disabled={planCheckoutInProgress !== null}
                  onClick={() => handleTeacherPlanCheckout(teacherPlanBilling.subscription.plan_code)}
                  style={{ border: 'none', borderRadius: 8, padding: '9px 13px', background: '#4f46e5', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
                  {planCheckoutInProgress ? 'Opening Paddle…' : 'Continue pending Paddle checkout'}
                </button>
              ) : teacherPlanBilling.subscription?.status === 'active' ? (
                !teacherPlanBilling.subscription.cancel_at_period_end && (
                  <button
                    type="button"
                    disabled={planCheckoutInProgress !== null}
                    onClick={handleCancelTeacherPlan}
                    style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 12px', background: '#fff', color: '#334155', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {planCheckoutInProgress === 'cancel' ? 'Canceling…' : 'Cancel renewal'}
                  </button>
                )
              ) : ['past_due', 'paused'].includes(teacherPlanBilling.subscription?.status) ? (
                <div style={{ fontSize: 12, color: '#9a3412' }}>
                  Subscription status needs attention. Contact support to update the payment method.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {(['basic', 'premium'] as const).map((planCode) => (
                    <button
                      key={planCode}
                      type="button"
                      disabled={planCheckoutInProgress !== null}
                      onClick={() => handleTeacherPlanCheckout(planCode)}
                      style={{ border: 'none', borderRadius: 8, padding: '9px 13px', background: '#4f46e5', color: '#fff', fontWeight: 700, cursor: 'pointer', opacity: planCheckoutInProgress ? 0.7 : 1 }}
                    >
                      {planCheckoutInProgress === planCode
                        ? 'Opening Paddle…'
                        : `Subscribe ${planCode} — $${teacherPlanBilling.prices_usd_monthly?.[planCode] || '—'}/month`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tutorProfile && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Headline / Title</label>
                <input
                  type="text"
                  value={tutorProfile.headline || ''}
                  onChange={e => setTutorProfile({ ...tutorProfile, headline: e.target.value })}
                  placeholder="e.g. Senior AP Physics & Olympiad Mathematics Tutor"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Bio / Teaching Philosophy</label>
                <textarea
                  rows={4}
                  value={tutorProfile.bio || ''}
                  onChange={e => setTutorProfile({ ...tutorProfile, bio: e.target.value })}
                  placeholder="Describe your pedagogical approach, background, and student success track record…"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                />
              </div>

              <div className="ind-grid-fit-sm" style={{ gap: 16 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Qualification / Degree</label>
                  <input
                    type="text"
                    value={tutorProfile.qualification || ''}
                    onChange={e => setTutorProfile({ ...tutorProfile, qualification: e.target.value })}
                    placeholder="e.g. M.Sc. Physics / B.Ed."
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Subjects Offered (comma-separated)</label>
                  <input
                    type="text"
                    value={Array.isArray(tutorProfile.subjects_offered) ? tutorProfile.subjects_offered.join(', ') : (tutorProfile.subjects_offered || '')}
                    onChange={e => setTutorProfile({
                      ...tutorProfile,
                      subjects_offered: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                    })}
                    placeholder="e.g. Physics, Mathematics, Chemistry"
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                  />
                </div>
              </div>

              <div className="ind-grid-2" style={{ gap: 16 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Monthly Rate ({tutorProfile.currency || 'USD'})</label>
                  <input
                    type="number"
                    value={tutorProfile.monthly_rate || ''}
                    onChange={e => setTutorProfile({ ...tutorProfile, monthly_rate: e.target.value })}
                    placeholder="e.g. 150.00"
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Teaching Mode</label>
                  <select
                    value={tutorProfile.mode || 'both'}
                    onChange={e => setTutorProfile({ ...tutorProfile, mode: e.target.value })}
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                  >
                    <option value="both">Online & In-Person</option>
                    <option value="online">Online Only</option>
                    <option value="in_person">In-Person Only</option>
                  </select>
                </div>
              </div>

              <div className="ind-grid-2" style={{ gap: 16 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>Phone Number</label>
                  <input
                    type="text"
                    value={tutorProfile.phone_number || ''}
                    onChange={e => setTutorProfile({ ...tutorProfile, phone_number: e.target.value })}
                    placeholder="+1 555 123 4567"
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 6 }}>WhatsApp Number</label>
                  <input
                    type="text"
                    value={tutorProfile.whatsapp_number || ''}
                    onChange={e => setTutorProfile({ ...tutorProfile, whatsapp_number: e.target.value })}
                    placeholder="+1 555 123 4567"
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 12px', fontSize: 13 }}
                  />
                </div>
              </div>

              <div style={{ background: '#f7f8fc', padding: 14, borderRadius: 8, border: '1px solid #eef0f6', marginTop: 10 }}>
                <div className="ind-flex-between" style={{ alignItems: 'flex-start' }}>
                  <div className="ind-flex-main">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      <Globe size={15} color="#0891b2" />
                      <span>Included in the Tutor Directory</span>
                    </div>
                    <p style={{ margin: '4px 0 0 23px', fontSize: 12, color: '#7b8794' }}>
                      Every registered independent teacher appears automatically. Parents and students can browse your profile and submit trial booking inquiries.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      window.history.pushState(null, '', '/tutors');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: 'var(--brand-primary, #06b6d4)', borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <Globe size={14} /> Open Tutor Directory <ExternalLink size={12} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                <button
                  disabled={savingProfile}
                  onClick={async () => {
                    setSavingProfile(true);
                    try {
                      await request('independent/teacher/profile/', {
                        method: 'PATCH',
                        body: JSON.stringify(tutorProfile)
                      });
                      notify('Tutor profile updated successfully!');
                    } catch (err: any) {
                      notify(err?.message || 'Failed to update profile.');
                    } finally {
                      setSavingProfile(false);
                    }
                  }}
                  style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
                >
                  {savingProfile ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: TUITION & BILLING
  // --------------------------------------------------------------------------
  if (view === 'billing') {
    return (
      <div className="ind-teacher-root">
        <button
          onClick={() => setView('classrooms')}
          style={{ background: 'none', border: 'none', color: '#4b5563', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}
        >
          <ArrowLeft size={16} /> Back to Classrooms
        </button>

        {/* Top Billing KPI Cards */}
        <div className="ind-grid-kpi">
          <div className="ind-card">
            <div style={{ fontSize: 11, fontWeight: 800, color: '#7b8794', textTransform: 'uppercase' }}>Total Billed</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
              ${billingData?.total_billed || '0.00'}
            </div>
          </div>
          <div className="ind-card">
            <div style={{ fontSize: 11, fontWeight: 800, color: '#16a34a', textTransform: 'uppercase' }}>Collected Revenue</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#16a34a', marginTop: 4 }}>
              ${billingData?.total_paid || '0.00'}
            </div>
          </div>
          <div className="ind-card">
            <div style={{ fontSize: 11, fontWeight: 800, color: '#dc2626', textTransform: 'uppercase' }}>Outstanding Due</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#dc2626', marginTop: 4 }}>
              ${billingData?.total_unpaid || '0.00'}
            </div>
          </div>
        </div>

        {/* Invoices List */}
        <div className="ind-card">
          <div className="ind-flex-between" style={{ marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
              Tuition Invoices ({billingData?.invoices?.length || 0})
            </h3>
            <button
              onClick={() => setShowInvoiceModal(true)}
              style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Plus size={14} /> Create Invoice
            </button>
          </div>

          <div className="ind-table-scroll ind-desktop-table">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f7f8fc', borderBottom: '1px solid #e2e8f0', color: '#4b5563', fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px 14px' }}>Invoice #</th>
                  <th style={{ padding: '10px 14px' }}>Student</th>
                  <th style={{ padding: '10px 14px' }}>Class</th>
                  <th style={{ padding: '10px 14px' }}>Amount</th>
                  <th style={{ padding: '10px 14px' }}>Status</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {billingData?.invoices?.map((inv: any) => (
                  <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 14px', fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                      {inv.invoice_number}
                    </td>
                    <td style={{ padding: '12px 14px', fontWeight: 600 }}>{inv.student_name}</td>
                    <td style={{ padding: '12px 14px', color: '#7b8794' }}>{inv.classroom_name}</td>
                    <td style={{ padding: '12px 14px', fontWeight: 800, color: '#0f172a' }}>${inv.amount}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{
                        background: inv.status === 'paid' ? '#dcfce7' : '#fee2e2',
                        color: inv.status === 'paid' ? '#166534' : '#991b1b',
                        padding: '3px 8px',
                        borderRadius: 12,
                        fontSize: 11,
                        fontWeight: 800,
                        textTransform: 'uppercase'
                      }}>
                        {inv.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                        {inv.status !== 'paid' && (
                          <button
                            onClick={async () => {
                              await request(`independent/billing/invoices/${inv.id}/record-payment/`, { method: 'POST' });
                              notify(`Payment recorded! Receipt generated.`);
                              fetchBilling();
                            }}
                            style={{ background: '#10b981', color: '#ffffff', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            if (!window.confirm(`Delete invoice ${inv.invoice_number}?`)) return;
                            try {
                              await request(`independent/billing/invoices/${inv.id}/`, { method: 'DELETE' });
                              notify('Invoice deleted.');
                              fetchBilling();
                            } catch (err: any) {
                              notify(err?.message || 'Could not delete invoice.');
                            }
                          }}
                          title="Delete invoice"
                          style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 6, padding: '4px 7px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ind-mobile-cards">
            {billingData?.invoices?.map((inv: any) => (
              <div key={inv.id} className="ind-mobile-card">
                <div className="ind-flex-between" style={{ gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#0f172a', fontSize: 13 }}>{inv.invoice_number}</span>
                  <span style={{
                    background: inv.status === 'paid' ? '#dcfce7' : '#fee2e2',
                    color: inv.status === 'paid' ? '#166534' : '#991b1b',
                    padding: '3px 8px',
                    borderRadius: 12,
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: 'uppercase'
                  }}>
                    {inv.status}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a' }}>{inv.student_name}</div>
                <div className="ind-flex-between" style={{ gap: 8 }}>
                  <span style={{ fontSize: 12, color: '#7b8794' }}>{inv.classroom_name}</span>
                  <strong style={{ fontSize: 15, color: '#0f172a' }}>${inv.amount}</strong>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {inv.status !== 'paid' && (
                    <button
                      onClick={async () => {
                        await request(`independent/billing/invoices/${inv.id}/record-payment/`, { method: 'POST' });
                        notify(`Payment recorded! Receipt generated.`);
                        fetchBilling();
                      }}
                      style={{ background: '#10b981', color: '#ffffff', border: 'none', borderRadius: 7, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Mark Paid
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      if (!window.confirm(`Delete invoice ${inv.invoice_number}?`)) return;
                      try {
                        await request(`independent/billing/invoices/${inv.id}/`, { method: 'DELETE' });
                        notify('Invoice deleted.');
                        fetchBilling();
                      } catch (err: any) {
                        notify(err?.message || 'Could not delete invoice.');
                      }
                    }}
                    title="Delete invoice"
                    style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 7, padding: '7px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700 }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal: Create Invoice */}
        {showInvoiceModal && (
          <CreateInvoiceModal
            classrooms={classrooms}
            onClose={() => setShowInvoiceModal(false)}
            onSuccess={() => { setShowInvoiceModal(false); fetchBilling(); }}
            notify={notify}
          />
        )}
      </div>
    );
  }

  return null;
};


// ============================================================================
// HELPER MODALS
// ============================================================================

interface ScheduleRow {
  day: string;
  start: string;
  end: string;
  mode: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatScheduleTable(rows: ScheduleRow[]): string {
  return rows
    .filter(r => r.day && r.start && r.end)
    .map(r => `${r.day} ${r.start}–${r.end}${r.mode ? ` (${r.mode})` : ''}`)
    .join(' | ');
}

const CreateClassroomModal: React.FC<{ onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ onClose, onSuccess, notify }) => {
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [curriculum, setCurriculum] = useState('IGCSE / Cambridge');
  const [scheduleRows, setScheduleRows] = useState<ScheduleRow[]>([
    { day: 'Mon', start: '16:30', end: '18:00', mode: 'Online' },
    { day: 'Wed', start: '16:30', end: '18:00', mode: 'Online' },
  ]);
  const [capacity, setCapacity] = useState(30);
  const [color, setColor] = useState('#06b6d4');
  const [submitting, setSubmitting] = useState(false);

  const updateRow = (idx: number, field: keyof ScheduleRow, val: string) => {
    setScheduleRows(prev => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim()) {
      notify('Classroom name and subject are required.');
      return;
    }
    const schedule = formatScheduleTable(scheduleRows).slice(0, 200);
    try {
      setSubmitting(true);
      await request('independent/classrooms/', {
        method: 'POST',
        body: JSON.stringify({ name, subject, grade, curriculum, schedule, capacity, color })
      });
      notify('Classroom created successfully!');
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to create classroom.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 620 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Create Independent Classroom</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#7b8794' }}><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Classroom Batch Name *</label>
            <input required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Grade 10 AP Physics" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>

          <div className="ind-grid-2">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Subject *</label>
              <input required type="text" value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Physics" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Grade / Level</label>
              <input type="text" value={grade} onChange={e => setGrade(e.target.value)} placeholder="e.g. Grade 10" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
          </div>

          {/* Structured Professional Timetable Schedule Table */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>Weekly Class Schedule Table</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setScheduleRows([
                    { day: 'Mon', start: '16:30', end: '18:00', mode: 'Online' },
                    { day: 'Wed', start: '16:30', end: '18:00', mode: 'Online' },
                    { day: 'Fri', start: '16:30', end: '18:00', mode: 'Online' },
                  ])}
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  Mon/Wed/Fri
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleRows([
                    { day: 'Tue', start: '17:00', end: '18:30', mode: 'Online' },
                    { day: 'Thu', start: '17:00', end: '18:30', mode: 'Online' },
                  ])}
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  Tue/Thu
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleRows(prev => [...prev, { day: 'Fri', start: '16:30', end: '18:00', mode: 'Online' }])}
                  style={{ background: 'var(--brand-primary-light, #ecfeff)', border: '1px solid var(--brand-primary-border, #a5f3fc)', borderRadius: 6, padding: '3px 9px', fontSize: 11, fontWeight: 800, cursor: 'pointer', color: 'var(--brand-primary, #0891b2)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Plus size={12} /> Add Slot
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid #eef0f6', borderRadius: 10 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f7f8fc', borderBottom: '1px solid #e2e8f0', color: '#4b5563', fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase' }}>
                    <th style={{ padding: '7px 8px' }}>Day</th>
                    <th style={{ padding: '7px 8px' }}>Start</th>
                    <th style={{ padding: '7px 8px' }}>End</th>
                    <th style={{ padding: '7px 8px' }}>Mode / Room</th>
                    <th style={{ padding: '7px 6px', width: 32 }} />
                  </tr>
                </thead>
                <tbody>
                  {scheduleRows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: idx < scheduleRows.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                      <td style={{ padding: '6px 6px' }}>
                        <select
                          value={row.day}
                          onChange={e => updateRow(idx, 'day', e.target.value)}
                          style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 6px', fontSize: 12, fontWeight: 700, background: '#ffffff' }}
                        >
                          {WEEKDAYS.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '6px 6px' }}>
                        <input
                          type="time"
                          value={row.start}
                          onChange={e => updateRow(idx, 'start', e.target.value)}
                          style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '4px 6px', fontSize: 12 }}
                        />
                      </td>
                      <td style={{ padding: '6px 6px' }}>
                        <input
                          type="time"
                          value={row.end}
                          onChange={e => updateRow(idx, 'end', e.target.value)}
                          style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: '4px 6px', fontSize: 12 }}
                        />
                      </td>
                      <td style={{ padding: '6px 6px' }}>
                        <input
                          type="text"
                          value={row.mode}
                          onChange={e => updateRow(idx, 'mode', e.target.value)}
                          placeholder="Online / Room"
                          style={{ width: '100%', minWidth: 80, border: '1px solid #cbd5e1', borderRadius: 6, padding: '5px 7px', fontSize: 12 }}
                        />
                      </td>
                      <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                        {scheduleRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setScheduleRows(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 2 }}
                            title="Remove row"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ind-grid-2">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Student Capacity</label>
              <input type="number" min="1" max="100" value={capacity} onChange={e => setCapacity(Number(e.target.value))} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Theme Color</label>
              <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: '100%', height: 38, border: '1px solid #cbd5e1', borderRadius: 6, padding: 2, cursor: 'pointer' }} />
            </div>
          </div>

          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>{submitting ? 'Creating…' : 'Create Class'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const EnrolStudentModal: React.FC<{ classroom: any; onClose: () => void; onSuccess: (receipt: any | null) => void; notify: (msg: string) => void }> = ({ classroom, onClose, onSuccess, notify }) => {
  const [mode, setMode] = useState<'new' | 'import'>('new');
  const [studentName, setStudentName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [monthlyFee, setMonthlyFee] = useState('0.00');
  const [submitting, setSubmitting] = useState(false);

  // Import Existing Students state
  const [importableStudents, setImportableStudents] = useState<any[]>([]);
  const [loadingImportable, setLoadingImportable] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSearch, setImportSearch] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [existingUsername, setExistingUsername] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (mode !== 'import') return;
    let active = true;
    const loadImportable = async () => {
      setLoadingImportable(true);
      setImportError('');
      try {
        const res: any = await request(`independent/classrooms/${classroom.id}/importable-students/`);
        if (active) {
          setImportableStudents(Array.isArray(res?.students) ? res.students : []);
        }
      } catch (err: any) {
        if (active) setImportError(err?.message || 'Could not load existing students.');
      } finally {
        if (active) setLoadingImportable(false);
      }
    };
    loadImportable();
    return () => { active = false; };
  }, [mode, classroom.id]);

  const filteredImportable = importableStudents.filter(st => {
    const q = importSearch.trim().toLowerCase();
    if (!q) return true;
    const clsText = (st.enrolled_classrooms || []).map((c: any) => `${c.name} ${c.subject} ${c.grade}`).join(' ').toLowerCase();
    return (
      String(st.student_name || '').toLowerCase().includes(q) ||
      String(st.username || '').toLowerCase().includes(q) ||
      String(st.guardian_name || '').toLowerCase().includes(q) ||
      clsText.includes(q)
    );
  });

  const availableImportable = filteredImportable.filter(st => !st.already_in_classroom);

  const toggleStudentSelection = (studentUserId: number, alreadyIn: boolean) => {
    if (alreadyIn) return;
    setSelectedStudentIds(prev =>
      prev.includes(studentUserId) ? prev.filter(id => id !== studentUserId) : [...prev, studentUserId]
    );
  };

  const handleSelectAllAvailable = () => {
    const availIds = availableImportable.map(s => s.student_user_id);
    const allSelected = availIds.length > 0 && availIds.every(id => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds(prev => prev.filter(id => !availIds.includes(id)));
    } else {
      setSelectedStudentIds(Array.from(new Set([...selectedStudentIds, ...availIds])));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (mode === 'new') {
      if (!studentName.trim()) {
        setFormError('Student name is required.');
        notify('Student name is required.');
        return;
      }
      try {
        setSubmitting(true);
        const res: any = await request(`independent/classrooms/${classroom.id}/students/`, {
          method: 'POST',
          body: JSON.stringify({
            student_name: studentName,
            guardian_name: guardianName,
            guardian_phone: guardianPhone,
            guardian_email: guardianEmail,
            monthly_fee: monthlyFee
          })
        });
        notify('Student enrolled! Credentials generated.');
        onSuccess(res.receipt);
      } catch (err: any) {
        const msg = err?.message || 'Failed to enrol student.';
        setFormError(msg);
        notify(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const trimmedUsername = existingUsername.trim();
    if (selectedStudentIds.length === 0 && !trimmedUsername) {
      const msg = 'Select one or more students from the list, or enter an existing student username.';
      setFormError(msg);
      notify(msg);
      return;
    }

    try {
      setSubmitting(true);
      if (selectedStudentIds.length > 0) {
        const res: any = await request(`independent/classrooms/${classroom.id}/students/`, {
          method: 'POST',
          body: JSON.stringify({
            student_user_ids: selectedStudentIds
          })
        });
        const count = res?.enrolled_count || selectedStudentIds.length;
        notify(`${count} student${count > 1 ? 's' : ''} enrolled in ${classroom.subject || classroom.name}! Existing student portal updated (no new credentials issued).`);
      } else {
        const res: any = await request(`independent/classrooms/${classroom.id}/students/`, {
          method: 'POST',
          body: JSON.stringify({
            existing_username: trimmedUsername,
            monthly_fee: monthlyFee || '0.00'
          })
        });
        notify(`${res?.student_name || trimmedUsername} linked to ${classroom.subject || classroom.name}! Existing student portal updated.`);
      }
      onSuccess(null);
    } catch (err: any) {
      const msg = err?.message || 'Failed to enrol existing student.';
      setFormError(msg);
      notify(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: mode === 'import' ? 580 : 500, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Enrol Student in {classroom.name}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#7b8794' }}><X size={18} /></button>
        </div>

        {/* Toggle Mode */}
        <div style={{ display: 'flex', gap: 8, background: '#f1f5f9', padding: 4, borderRadius: 8, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => { setMode('new'); setFormError(''); }}
            style={{ flex: 1, background: mode === 'new' ? '#ffffff' : 'transparent', color: mode === 'new' ? '#0f172a' : '#64748b', border: 'none', borderRadius: 6, padding: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', boxShadow: mode === 'new' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none' }}
          >
            Create New Account
          </button>
          <button
            type="button"
            onClick={() => { setMode('import'); setFormError(''); }}
            style={{ flex: 1, background: mode === 'import' ? '#ffffff' : 'transparent', color: mode === 'import' ? '#0f172a' : '#64748b', border: 'none', borderRadius: 6, padding: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', boxShadow: mode === 'import' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none' }}
          >
            Import Existing Students
          </button>
        </div>

        {formError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 8, padding: '8px 12px', fontSize: 12.5, fontWeight: 600, marginBottom: 10 }}>
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0, flex: 1 }}>
          {mode === 'new' ? (
            <>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Student Full Name *</label>
                <input required type="text" value={studentName} onChange={e => setStudentName(e.target.value)} placeholder="e.g. Lucas Montgomery" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Parent / Guardian Name</label>
                  <input type="text" value={guardianName} onChange={e => setGuardianName(e.target.value)} placeholder="e.g. Sarah Montgomery" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Parent Mobile / WhatsApp</label>
                  <input type="text" value={guardianPhone} onChange={e => setGuardianPhone(e.target.value)} placeholder="e.g. 15551234567" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Parent Email</label>
                  <input type="email" value={guardianEmail} onChange={e => setGuardianEmail(e.target.value)} placeholder="parent@example.com" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Monthly Tuition Fee</label>
                  <input type="number" step="0.01" value={monthlyFee} onChange={e => setMonthlyFee(e.target.value)} placeholder="0.00" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0, flex: 1 }}>
              <div style={{ fontSize: 12, color: '#4b5563' }}>
                Click any student from your other classrooms to enrol them in <strong>{classroom.name}</strong> using their existing account (no username or code needed).
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={importSearch}
                    onChange={e => setImportSearch(e.target.value)}
                    placeholder="Filter by student name, class, or subject..."
                    style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px 7px 30px', fontSize: 12.5, boxSizing: 'border-box' }}
                  />
                </div>
                {availableImportable.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAllAvailable}
                    style={{ background: '#f7f8fc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 11px', fontSize: 12, fontWeight: 700, color: '#334155', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    {availableImportable.every(s => selectedStudentIds.includes(s.student_user_id)) ? 'Clear Selection' : `Select All (${availableImportable.length})`}
                  </button>
                )}
              </div>

              <div style={{ overflowY: 'auto', maxHeight: 310, display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
                {loadingImportable ? (
                  <div style={{ textAlign: 'center', padding: 28, color: '#7b8794', fontSize: 13 }}>Loading your existing students…</div>
                ) : importError ? (
                  <div style={{ textAlign: 'center', padding: 20, color: '#dc2626', fontSize: 13 }}>{importError}</div>
                ) : filteredImportable.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 28, color: '#7b8794', fontSize: 13 }}>
                    {importableStudents.length === 0
                      ? 'No students found in your other classrooms yet. Create a new student account first.'
                      : 'No matching students found.'}
                  </div>
                ) : (
                  filteredImportable.map(st => {
                    const isAlready = Boolean(st.already_in_classroom);
                    const isSelected = selectedStudentIds.includes(st.student_user_id);
                    const avatarSrc = getEffectiveAvatar(st.avatar_image, undefined, st.student_name, 'student');
                    return (
                      <div
                        key={st.student_user_id}
                        onClick={() => toggleStudentSelection(st.student_user_id, isAlready)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: isSelected ? '1.5px solid var(--brand-primary, #4f46e5)' : '1px solid #e2e8f0',
                          background: isAlready ? '#f8fafc' : isSelected ? 'var(--brand-primary-light, #eef2ff)' : '#ffffff',
                          opacity: isAlready ? 0.65 : 1,
                          cursor: isAlready ? 'not-allowed' : 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <img
                          src={avatarSrc}
                          alt={st.student_name}
                          style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #cbd5e1', flexShrink: 0, background: st.avatar_color || '#e2e8f0' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>{st.student_name}</span>
                            <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#4b5563', background: '#f1f5f9', padding: '1px 6px', borderRadius: 4 }}>{st.username}</span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                            {(st.enrolled_classrooms || []).map((c: any) => (
                              <span key={c.id} style={{ fontSize: 10.5, fontWeight: 600, color: '#0369a1', background: '#e0f2fe', padding: '1px 7px', borderRadius: 999 }}>
                                {c.name}{c.subject ? ` · ${c.subject}` : ''}
                              </span>
                            ))}
                          </div>
                          {(st.guardian_name || st.guardian_phone) && (
                            <div style={{ fontSize: 11, color: '#7b8794', marginTop: 3 }}>
                              Guardian: {st.guardian_name || '—'}{st.guardian_phone ? ` (${st.guardian_phone})` : ''}
                            </div>
                          )}
                        </div>
                        <div style={{ flexShrink: 0 }}>
                          {isAlready ? (
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#059669', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '3px 8px', borderRadius: 999 }}>
                              Already Enrolled
                            </span>
                          ) : (
                            <div style={{
                              width: 22,
                              height: 22,
                              borderRadius: 6,
                              border: isSelected ? 'none' : '1.5px solid #94a3b8',
                              background: isSelected ? 'var(--brand-primary, #4f46e5)' : '#ffffff',
                              color: 'var(--brand-primary-contrast, #ffffff)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              {isSelected && <Check size={14} strokeWidth={3} />}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
                <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Or Link by Existing Student Username (Optional)
                </label>
                <input
                  type="text"
                  value={existingUsername}
                  onChange={e => setExistingUsername(e.target.value)}
                  placeholder="e.g. OO-STU-5307"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 12.5, boxSizing: 'border-box' }}
                />
                <div style={{ fontSize: 11, color: '#7b8794', marginTop: 3 }}>
                  Links any existing Optimus Orien student account without resetting their password.
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button
              type="submit"
              disabled={submitting || (mode === 'import' && selectedStudentIds.length === 0 && !existingUsername.trim())}
              style={{
                background: 'var(--brand-primary, #4f46e5)',
                color: 'var(--brand-primary-contrast, #ffffff)',
                border: 'none',
                borderRadius: 6,
                padding: '8px 18px',
                fontSize: 13,
                fontWeight: 800,
                cursor: submitting || (mode === 'import' && selectedStudentIds.length === 0 && !existingUsername.trim()) ? 'not-allowed' : 'pointer',
                opacity: submitting || (mode === 'import' && selectedStudentIds.length === 0 && !existingUsername.trim()) ? 0.6 : 1
              }}
            >
              {submitting
                ? 'Saving…'
                : mode === 'import'
                ? (selectedStudentIds.length > 0 ? `Update Student Portal (${selectedStudentIds.length})` : 'Link Student Account')
                : 'Enrol & Issue Credentials'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const CredentialsSlipDisplayModal: React.FC<{ receipt: any; onClose: () => void }> = ({ receipt, onClose }) => {
  const [copied, setCopied] = useState(false);
  const portalLoginUrl = getPortalLoginUrl(receipt.login_url || '/login');

  const handleCopy = () => {
    navigator.clipboard.writeText(`Username: ${receipt.username}\nPassword: ${receipt.temporary_password}\nLogin: ${portalLoginUrl}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="ind-modal-overlay" style={{ zIndex: 9999 }}>
      <div className="ind-modal-card" style={{ maxWidth: 520, padding: 0, overflow: 'hidden', border: '1px solid #cbd5e1' }}>
        {/* Header */}
        <div style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)', color: '#ffffff', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, letterSpacing: '-0.3px' }}>{receipt.school_name}</h3>
            <div style={{ fontSize: 11, color: '#c7d2fe' }}>Student Credentials Slip · {receipt.class_name} ({receipt.campus_code})</div>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 6, padding: 5, color: '#ffffff', cursor: 'pointer', flexShrink: 0 }}><X size={16} /></button>
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Metadata */}
          <div className="ind-grid-cred" style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 8, padding: 12, fontSize: 12 }}>
            <div>
              <span style={{ fontSize: 10, fontWeight: 700, color: '#7b8794', textTransform: 'uppercase' }}>Student</span>
              <strong style={{ display: 'block', color: '#0f172a' }}>{receipt.student_name}</strong>
            </div>
            <div>
              <span style={{ fontSize: 10, fontWeight: 700, color: '#7b8794', textTransform: 'uppercase' }}>Teacher</span>
              <strong style={{ display: 'block', color: '#0f172a' }}>{receipt.class_teacher_name}</strong>
            </div>
            <div>
              <span style={{ fontSize: 10, fontWeight: 700, color: '#7b8794', textTransform: 'uppercase' }}>Classroom</span>
              <strong style={{ display: 'block', color: '#0f172a' }}>{receipt.class_name}</strong>
            </div>
          </div>

          {/* Credentials Box */}
          <div style={{ background: '#f7f8fc', border: '1.5px dashed #94a3b8', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#4b5563', textTransform: 'uppercase' }}>Student Login Credentials</span>
              <button onClick={handleCopy} style={{ background: copied ? '#10b981' : '#6366f1', color: '#ffffff', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="ind-grid-2">
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}>
                <div style={{ fontSize: 10, color: '#7b8794', fontWeight: 700 }}>USERNAME</div>
                <div style={{ fontSize: 14, fontFamily: 'monospace', fontWeight: 800, color: '#0f172a', wordBreak: 'break-word' }}>{receipt.username}</div>
              </div>
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}>
                <div style={{ fontSize: 10, color: '#7b8794', fontWeight: 700 }}>TEMPORARY PASSWORD</div>
                <div style={{ fontSize: 14, fontFamily: 'monospace', fontWeight: 800, color: '#dc2626', wordBreak: 'break-word' }}>{receipt.temporary_password}</div>
              </div>
            </div>
            <div className="ind-grid-2" style={{ marginTop: 10, fontSize: 11.5 }}>
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}>
                <div style={{ fontSize: 10, color: '#7b8794', fontWeight: 700 }}>LOGIN PORTAL URL</div>
                <div style={{ fontWeight: 700, color: '#0284c7', wordBreak: 'break-all' }}>{portalLoginUrl}</div>
              </div>
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}>
                <div style={{ fontSize: 10, color: '#7b8794', fontWeight: 700 }}>SECURITY NOTICE</div>
                <div style={{ color: '#334155', fontWeight: 600 }}>Keep credentials private. You can change it later in your profile.</div>
              </div>
            </div>
          </div>

          {/* Action Sharing Buttons */}
          <div className="ind-grid-2" style={{ marginTop: 4 }}>
            {receipt.whatsapp_url && (
              <a
                href={receipt.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                style={{ background: '#25D366', color: '#ffffff', borderRadius: 8, padding: '10px 14px', fontSize: 13, fontWeight: 800, textAlign: 'center', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <Phone size={16} /> Share via WhatsApp
              </a>
            )}
            <a
              href={receipt.pdf_url}
              target="_blank"
              rel="noreferrer"
              style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', borderRadius: 8, padding: '10px 14px', fontSize: 13, fontWeight: 800, textAlign: 'center', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Download size={16} /> Download PDF Slip
            </a>
          </div>
        </div>

        <div style={{ background: '#f7f8fc', borderTop: '1px solid #e2e8f0', padding: '12px 20px', display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Close</button>
        </div>
      </div>
    </div>
  );
};

const CreateAssessmentModal: React.FC<{ classroom: any; onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ classroom, onClose, onSuccess, notify }) => {
  const [title, setTitle] = useState('');
  const [assessmentType, setAssessmentType] = useState('Quiz');
  const [subject, setSubject] = useState(classroom.subject || '');
  const [chapter, setChapter] = useState('');
  const [syllabusCoverage, setSyllabusCoverage] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('10:00');
  const [maxMarks, setMaxMarks] = useState('100.00');
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [allowSameDay, setAllowSameDay] = useState(false);
  const [published, setPublished] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      setSubmitting(true);
      await request(`independent/classrooms/${classroom.id}/assessments/`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          assessment_type: assessmentType,
          subject,
          chapter,
          syllabus_coverage: syllabusCoverage,
          date,
          start_time: startTime,
          max_marks: maxMarks,
          topic: chapter,
          notify_students: notifyStudents,
          allow_same_day: allowSameDay,
          published
        })
      });
      notify(notifyStudents ? 'Test / Assessment scheduled & students notified!' : 'Test / Assessment scheduled!');
      window.dispatchEvent(new CustomEvent('optimus:refresh-notifications'));
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to create assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 490 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Schedule Test / Assessment</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Title *</label>
            <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Vectors & Projectile Motion Quiz" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div className="ind-grid-2">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Type</label>
              <select value={assessmentType} onChange={e => setAssessmentType(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
                <option value="Quiz">Quiz</option>
                <option value="Test">Test</option>
                <option value="Exam">Examination</option>
                <option value="Assignment">Assignment</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Max Points</label>
              <input type="number" step="1" value={maxMarks} onChange={e => setMaxMarks(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
          </div>
          <div className="ind-grid-2">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Subject</label>
              <input type="text" value={subject} onChange={e => setSubject(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Chapter</label>
              <input type="text" value={chapter} onChange={e => setChapter(e.target.value)} placeholder="e.g. Ch 3 Dynamics" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Syllabus Coverage</label>
            <textarea rows={2} value={syllabusCoverage} onChange={e => setSyllabusCoverage(e.target.value)} placeholder="Topics and sections covered…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div className="ind-grid-2">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Test Date *</label>
              <input required type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Start Time</label>
              <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600 }}>
            <input type="checkbox" checked={notifyStudents} onChange={e => setNotifyStudents(e.target.checked)} />
            Notify students about this test
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600 }}>
            <input type="checkbox" checked={allowSameDay} onChange={e => setAllowSameDay(e.target.checked)} />
            Allow scheduling even if another test is on the same date
          </label>
          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ background: 'var(--brand-primary, #4f46e5)', color: '#ffffff', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Schedule</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const CreateHomeworkModal: React.FC<{ classroom: any; onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ classroom, onClose, onSuccess, notify }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]);
  const [totalPoints, setTotalPoints] = useState('100.00');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentData, setAttachmentData] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await request(`independent/classrooms/${classroom.id}/homework/`, {
        method: 'POST',
        body: JSON.stringify({ title, description, instructions, due_date: dueDate, total_points: totalPoints, attachment_name: attachmentName, attachment_data: attachmentData })
      });
      notify('Homework assigned & students notified!');
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to assign homework.');
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 480 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Assign Homework</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Title *</label>
            <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Chapter 4 Practice Questions" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Instructions</label>
            <textarea rows={3} value={instructions} onChange={e => { setInstructions(e.target.value); setDescription(e.target.value); }} placeholder="Explain the assignment problems…" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div className="ind-grid-2">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Due Date</label>
              <input required type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Points</label>
              <input type="number" value={totalPoints} onChange={e => setTotalPoints(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Reference File (Optional)</label>
            <input
              type="file"
              onChange={async e => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const res = await readFileAsDataUri(f);
                  setAttachmentName(res.name); setAttachmentData(res.data);
                } catch (err: any) {
                  notify(err.message);
                }
              }}
            />
            {attachmentName && <div style={{ fontSize: 11.5, color: '#10b981', marginTop: 4 }}>Attached: {attachmentName}</div>}
          </div>
          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
            <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: '#ffffff', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Assign</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AwardStickerModal: React.FC<{ classroom: any; students: any[]; onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ classroom, students, onClose, onSuccess, notify }) => {
  const [studentId, setStudentId] = useState(students[0]?.student_user_id || '');
  const [category, setCategory] = useState('Consistency & Grit');
  const [note, setNote] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;
    try {
      await request(`independent/classrooms/${classroom.id}/behaviours/`, {
        method: 'POST',
        body: JSON.stringify({ student_user_id: studentId, category, type: 'positive', badge_icon: 'star', note })
      });
      notify('Sticker awarded to student!');
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to award sticker.');
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 440, padding: 24 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Award Recognition Sticker</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Select Student *</label>
            <select value={studentId} onChange={e => setStudentId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
              {students.map(s => <option key={s.student_user_id} value={s.student_user_id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Category *</label>
            <select value={category} onChange={e => setCategory(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
              <option value="Curiosity & Initiative">Curiosity & Initiative</option>
              <option value="Consistency & Grit">Consistency & Grit</option>
              <option value="Collaborative Spirit">Collaborative Spirit</option>
              <option value="Academic Excellence">Academic Excellence</option>
              <option value="Creative Problem Solving">Creative Problem Solving</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Praise Note</label>
            <input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Solved the challenge problem with great persistence!" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
            <button type="submit" style={{ background: '#f59e0b', color: '#ffffff', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Award Sticker</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const GenerateWorksheetModal: React.FC<{ classroom: any; students: any[]; onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ classroom, students, onClose, onSuccess, notify }) => {
  const [studentId, setStudentId] = useState(students[0]?.student_user_id || '');
  const [topic, setTopic] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return;
    try {
      await request(`independent/classrooms/${classroom.id}/remedial-worksheets/`, {
        method: 'POST',
        body: JSON.stringify({ student_user_id: studentId, topic })
      });
      notify('Remedial worksheet generated!');
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to generate worksheet.');
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 440 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Generate Remedial Worksheet</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Target Student</label>
            <select value={studentId} onChange={e => setStudentId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
              {students.map(s => <option key={s.student_user_id} value={s.student_user_id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Focus Concept / Topic</label>
            <input required type="text" value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Free Body Diagrams & Friction" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
            <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Generate</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const CreateInvoiceModal: React.FC<{ classrooms: any[]; onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ classrooms, onClose, onSuccess, notify }) => {
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id || '');
  const [students, setStudents] = useState<any[]>([]);
  const [studentUserId, setStudentUserId] = useState('');
  const [title, setTitle] = useState('Monthly Tuition Fee');
  const [amount, setAmount] = useState('150.00');

  useEffect(() => {
    if (classroomId) {
      request(`independent/classrooms/${classroomId}/students/`).then((res: any) => {
        setStudents(res || []);
        if (res && res.length > 0) setStudentUserId(res[0].student_user_id);
      });
    }
  }, [classroomId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classroomId || !studentUserId) return;
    try {
      await request('independent/billing/invoices/', {
        method: 'POST',
        body: JSON.stringify({ classroom_id: classroomId, student_user_id: studentUserId, title, amount })
      });
      notify('Tuition invoice issued!');
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to issue invoice.');
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 440 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 800 }}>Issue Tuition Fee Invoice</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Classroom</label>
            <select value={classroomId} onChange={e => setClassroomId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
              {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Student</label>
            <select value={studentUserId} onChange={e => setStudentUserId(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}>
              {students.map(s => <option key={s.student_user_id} value={s.student_user_id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Amount ($)</label>
            <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 14px', fontSize: 13, fontWeight: 600 }}>Cancel</button>
            <button type="submit" style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800 }}>Issue Invoice</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const CreateClassGroupModal: React.FC<{ onClose: () => void; onSuccess: (createdGroup: any) => void; notify: (msg: string) => void }> = ({ onClose, onSuccess, notify }) => {
  const [name, setName] = useState('');
  const [curriculum, setCurriculum] = useState('IGCSE / Cambridge');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [color, setColor] = useState('#06b6d4');
  const [subjectsInput, setSubjectsInput] = useState('Biology, Mathematics');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      notify('Class name is required (e.g. Class 6).');
      return;
    }
    const subjects = subjectsInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    try {
      setSubmitting(true);
      const res: any = await request('independent/class-groups/', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          grade: name.trim(),
          curriculum,
          academic_year: academicYear,
          color,
          subjects
        })
      });
      notify(`Class "${name.trim()}" created! Now select or add subjects and enrol students.`);
      onSuccess(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to create class.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 500 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Step 1: Create a Class</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#7b8794' }}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Class Name *</label>
            <input required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Class 6" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Initial Subjects (comma separated, optional)</label>
            <input type="text" value={subjectsInput} onChange={e => setSubjectsInput(e.target.value)} placeholder="e.g. Biology, Math, Physics" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            <div style={{ fontSize: 11, color: '#7b8794', marginTop: 3 }}>You can add or manage subjects anytime inside the class.</div>
          </div>
          <div className="ind-grid-3-sm">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Curriculum</label>
              <input type="text" value={curriculum} onChange={e => setCurriculum(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Session / Year</label>
              <input type="text" value={academicYear} onChange={e => setAcademicYear(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Color</label>
              <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: '100%', height: 36, border: '1px solid #cbd5e1', borderRadius: 6, padding: 2, cursor: 'pointer' }} />
            </div>
          </div>
          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ background: 'var(--brand-primary, #4f46e5)', color: 'var(--brand-primary-contrast, #ffffff)', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>{submitting ? 'Creating…' : 'Create Class'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AddSubjectToClassModal: React.FC<{ classGroup: any; onClose: () => void; onSuccess: () => void; notify: (msg: string) => void }> = ({ classGroup, onClose, onSuccess, notify }) => {
  const [subject, setSubject] = useState('');
  const [schedule, setSchedule] = useState('Mon/Wed 16:00–17:30');
  const [capacity, setCapacity] = useState(35);
  const [color, setColor] = useState(classGroup.color || '#06b6d4');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      notify('Subject name is required.');
      return;
    }
    try {
      setSubmitting(true);
      await request(`independent/class-groups/${classGroup.id}/subjects/`, {
        method: 'POST',
        body: JSON.stringify({
          subject: subject.trim(),
          schedule: schedule.trim(),
          capacity,
          color
        })
      });
      notify(`Subject "${subject.trim()}" added to ${classGroup.name}!`);
      onSuccess();
    } catch (err: any) {
      notify(err?.message || 'Failed to add subject.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 460 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Add Subject to {classGroup.name}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#7b8794' }}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Subject Name *</label>
            <input required type="text" value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Biology, Mathematics, Physics" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Schedule</label>
            <input type="text" value={schedule} onChange={e => setSchedule(e.target.value)} placeholder="e.g. Mon/Wed 16:00–17:30" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
          </div>
          <div className="ind-grid-2-xs">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Capacity</label>
              <input type="number" min="1" max="200" value={capacity} onChange={e => setCapacity(Number(e.target.value))} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Color</label>
              <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: '100%', height: 36, border: '1px solid #cbd5e1', borderRadius: 6, padding: 2, cursor: 'pointer' }} />
            </div>
          </div>
          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ background: '#10b981', color: '#ffffff', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>{submitting ? 'Adding…' : 'Add Subject'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ClassEnrolStudentModal: React.FC<{
  classGroup: any;
  subjects: any[];
  allTeacherStudents: any[];
  initialMode: 'new' | 'import';
  onClose: () => void;
  onSuccess: (receipt: any | null) => void;
  notify: (msg: string) => void;
}> = ({ classGroup, subjects, allTeacherStudents, initialMode, onClose, onSuccess, notify }) => {
  const [mode, setMode] = useState<'new' | 'import'>(initialMode);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<number[]>(subjects.length > 0 ? [subjects[0].id] : []);
  const [studentName, setStudentName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [monthlyFee, setMonthlyFee] = useState('0.00');
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [existingUsername, setExistingUsername] = useState('');
  const [formError, setFormError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleSubject = (cid: number) => {
    setSelectedSubjectIds(prev => (prev.includes(cid) ? prev.filter(id => id !== cid) : [...prev, cid]));
  };

  const toggleStudent = (sid: number) => {
    setSelectedStudentIds(prev => (prev.includes(sid) ? prev.filter(id => id !== sid) : [...prev, sid]));
  };

  const filteredStudents = allTeacherStudents.filter(st => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      String(st.student_name || '').toLowerCase().includes(q) ||
      String(st.username || '').toLowerCase().includes(q) ||
      String(st.guardian_name || '').toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (selectedSubjectIds.length === 0) {
      setFormError('Please select at least one subject.');
      notify('Please select at least one subject.');
      return;
    }

    if (mode === 'new') {
      if (!studentName.trim()) {
        setFormError('Student name is required.');
        notify('Student name is required.');
        return;
      }
      try {
        setSubmitting(true);
        const res: any = await request(`independent/class-groups/${classGroup.id}/enroll-student/`, {
          method: 'POST',
          body: JSON.stringify({
            student_name: studentName.trim(),
            guardian_name: guardianName.trim(),
            guardian_phone: guardianPhone.trim(),
            guardian_email: guardianEmail.trim(),
            monthly_fee: monthlyFee,
            classroom_ids: selectedSubjectIds
          })
        });
        notify('Student account created and enrolled in selected subjects!');
        onSuccess(res?.receipt || null);
      } catch (err: any) {
        const msg = err?.message || 'Failed to enrol student.';
        setFormError(msg);
        notify(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const trimmedUsername = existingUsername.trim();
    if (selectedStudentIds.length === 0 && !trimmedUsername) {
      const msg = 'Click one or more existing students from the list, or enter an existing student username.';
      setFormError(msg);
      notify(msg);
      return;
    }

    try {
      setSubmitting(true);
      if (selectedStudentIds.length > 0) {
        await request(`independent/class-groups/${classGroup.id}/enroll-student/`, {
          method: 'POST',
          body: JSON.stringify({
            student_user_ids: selectedStudentIds,
            classroom_ids: selectedSubjectIds
          })
        });
        notify(`Updated ${selectedStudentIds.length} existing student portal${selectedStudentIds.length > 1 ? 's' : ''} (no new credentials issued).`);
      } else {
        const res: any = await request(`independent/class-groups/${classGroup.id}/enroll-student/`, {
          method: 'POST',
          body: JSON.stringify({
            existing_username: trimmedUsername,
            classroom_ids: selectedSubjectIds
          })
        });
        notify(`Linked ${res?.student_name || trimmedUsername} to selected subject(s)!`);
      }
      onSuccess(null);
    } catch (err: any) {
      const msg = err?.message || 'Failed to assign existing students.';
      setFormError(msg);
      notify(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-modal-overlay">
      <div className="ind-modal-card" style={{ maxWidth: 600, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Enrol Students in {classGroup.name}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#7b8794' }}><X size={18} /></button>
        </div>

        <div style={{ display: 'flex', gap: 8, background: '#f1f5f9', padding: 4, borderRadius: 8, marginBottom: 14 }}>
          <button
            type="button"
            onClick={() => { setMode('new'); setFormError(''); }}
            style={{ flex: 1, background: mode === 'new' ? '#ffffff' : 'transparent', color: mode === 'new' ? '#0f172a' : '#64748b', border: 'none', borderRadius: 6, padding: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
          >
            Create New Student Account
          </button>
          <button
            type="button"
            onClick={() => { setMode('import'); setFormError(''); }}
            style={{ flex: 1, background: mode === 'import' ? '#ffffff' : 'transparent', color: mode === 'import' ? '#0f172a' : '#64748b', border: 'none', borderRadius: 6, padding: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
          >
            Update Existing Students (No New Credentials)
          </button>
        </div>

        {formError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 8, padding: '8px 12px', fontSize: 12.5, fontWeight: 600, marginBottom: 10 }}>
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0, flex: 1 }}>
          {/* Subject Checkboxes */}
          <div style={{ background: '#f7f8fc', border: '1px solid #eef0f6', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: '#334155', marginBottom: 8, textTransform: 'uppercase' }}>
              Select Subjects in {classGroup.name} *
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {subjects.map((s: any) => {
                const checked = selectedSubjectIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSubject(s.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 999,
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: checked ? '1.5px solid var(--brand-primary, #4f46e5)' : '1px solid #cbd5e1',
                      background: checked ? 'var(--brand-primary-light, #eef2ff)' : '#ffffff',
                      color: checked ? '#0f172a' : '#475569'
                    }}
                  >
                    {checked && <Check size={13} strokeWidth={3} />}
                    <span>{s.subject}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'new' ? (
            <>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Student Full Name *</label>
                <input required type="text" value={studentName} onChange={e => setStudentName(e.target.value)} placeholder="e.g. Ayesha Malik" style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Parent / Guardian Name</label>
                  <input type="text" value={guardianName} onChange={e => setGuardianName(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Parent Mobile / WhatsApp</label>
                  <input type="text" value={guardianPhone} onChange={e => setGuardianPhone(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
              <div className="ind-grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Parent Email</label>
                  <input type="email" value={guardianEmail} onChange={e => setGuardianEmail(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>Monthly Tuition Fee</label>
                  <input type="number" step="0.01" value={monthlyFee} onChange={e => setMonthlyFee(e.target.value)} style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13 }} />
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, flex: 1 }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Search students by name or guardian..."
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px 7px 30px', fontSize: 12.5, boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ overflowY: 'auto', maxHeight: 260, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {filteredStudents.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 24, color: '#7b8794', fontSize: 13 }}>No existing students found yet.</div>
                ) : (
                  filteredStudents.map((st: any) => {
                    const isSelected = selectedStudentIds.includes(st.student_user_id);
                    const avatarSrc = getEffectiveAvatar(st.avatar_image, undefined, st.student_name, 'student');
                    const enrolledNames = subjects
                      .filter((s: any) => (st.enrolled_classroom_ids || []).includes(s.id))
                      .map((s: any) => s.subject);
                    return (
                      <div
                        key={st.student_user_id}
                        onClick={() => toggleStudent(st.student_user_id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          padding: '9px 12px',
                          borderRadius: 10,
                          border: isSelected ? '1.5px solid var(--brand-primary, #4f46e5)' : '1px solid #e2e8f0',
                          background: isSelected ? 'var(--brand-primary-light, #eef2ff)' : '#ffffff',
                          cursor: 'pointer'
                        }}
                      >
                        <img
                          src={avatarSrc}
                          alt={st.student_name}
                          style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', border: '1px solid #cbd5e1', background: st.avatar_color || '#e2e8f0' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>{st.student_name}</div>
                          <div style={{ fontSize: 11, color: '#7b8794' }}>
                            {st.username}{enrolledNames.length > 0 ? ` · Currently in: ${enrolledNames.join(', ')}` : ''}
                          </div>
                        </div>
                        <div style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          border: isSelected ? 'none' : '1.5px solid #94a3b8',
                          background: isSelected ? 'var(--brand-primary, #4f46e5)' : '#ffffff',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          {isSelected && <Check size={14} strokeWidth={3} />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
                <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Or Link by Existing Student Username (Optional)
                </label>
                <input
                  type="text"
                  value={existingUsername}
                  onChange={e => setExistingUsername(e.target.value)}
                  placeholder="e.g. OO-STU-5307"
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '7px 10px', fontSize: 12.5, boxSizing: 'border-box' }}
                />
              </div>
            </div>
          )}

          <div className="ind-modal-footer">
            <button type="button" onClick={onClose} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button
              type="submit"
              disabled={submitting || selectedSubjectIds.length === 0 || (mode === 'import' && selectedStudentIds.length === 0 && !existingUsername.trim())}
              style={{
                background: 'var(--brand-primary, #4f46e5)',
                color: 'var(--brand-primary-contrast, #ffffff)',
                border: 'none',
                borderRadius: 6,
                padding: '8px 18px',
                fontSize: 13,
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {submitting
                ? 'Saving…'
                : mode === 'new'
                ? 'Create Account & Issue Credentials'
                : selectedStudentIds.length > 0
                ? `Update Student Portal (${selectedStudentIds.length})`
                : 'Link Existing Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

