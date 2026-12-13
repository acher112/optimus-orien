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
  background:linear-gradient(100deg,#1b2a80 0%,#1f4fbf 42%,#139bd0 78%,#19b9d6 100%); box-shadow:0 14px 34px -12px rgba(27,42,128,.45); }
.mcx-hero::before { content:''; position:absolute; right:-80px; top:-120px; width:560px; height:560px; border-radius:50%; background:radial-gradient(circle,rgba(255,255,255,.16) 0%,rgba(255,255,255,0) 66%); pointer-events:none; }
.mcx-hero::after { content:''; position:absolute; left:-120px; bottom:-220px; width:620px; height:380px; border-radius:50%; background:radial-gradient(ellipse,rgba(120,200,255,.14) 0%,rgba(120,200,255,0) 70%); pointer-events:none; }
.mcx-badge { position:relative; z-index:2; align-self:flex-start; display:inline-flex; align-items:center; gap:10px; padding:9px 18px; border-radius:999px; background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.34); font-size:14px; font-weight:700; letter-spacing:.35px; text-transform:uppercase; backdrop-filter:blur(6px); max-width:100%; }
.mcx-hero-text { position:relative; z-index:2; max-width:560px; }
.mcx-hero-text h1 { margin:0; font-size:40px; line-height:1.1; font-weight:800; letter-spacing:-.4px; color:#fff; }
.mcx-hero-text p { margin:10px 0 0; font-size:17px; line-height:1.5; color:rgba(255,255,255,.94); font-weight:500; }
.mcx-hero-art { position:absolute; right:34px; top:10px; width:min(46%,470px); height:calc(100% - 20px); z-index:1; pointer-events:none; }

.mcx-head { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; }
.mcx-head h2 { margin:0; font-size:26px; font-weight:800; color:#0f172a; letter-spacing:-.3px; }
.mcx-head .mcx-steps { margin-top:4px; font-size:14.5px; color:#475569; }
.mcx-head-actions { display:flex; align-items:center; gap:18px; }
.mcx-create { display:inline-flex; align-items:center; gap:9px; border:none; cursor:pointer; color:#fff; font-weight:700; font-size:16px; padding:13px 24px; border-radius:14px; background:linear-gradient(135deg,#13b8cf,#0aa0be); box-shadow:0 8px 18px -6px rgba(10,160,190,.55); }
.mcx-refresh { display:inline-flex; align-items:center; gap:8px; background:none; border:none; cursor:pointer; color:#0e8fb0; font-weight:700; font-size:15px; }
.mcx-sub { margin:2px 0 0; font-size:23px; font-weight:800; color:#0f172a; }
.mcx-sub span { display:inline-block; padding-bottom:5px; border-bottom:3px solid #7c3aed; }

.mcx-layout { display:grid; grid-template-columns:minmax(300px,4fr) minmax(0,6.2fr); gap:20px; align-items:start; }
.mcx-layout.is-single { grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr)); }
.mcx-stack { display:flex; flex-direction:column; gap:18px; min-width:0; }

.mcx-card { position:relative; overflow:hidden; background:#fff; border-radius:22px; padding:26px 26px 20px; border:1px solid #eceffb; box-shadow:0 10px 30px -10px rgba(40,50,140,.18); cursor:pointer; transition:transform .18s ease, box-shadow .18s ease; display:flex; flex-direction:column; gap:18px; }
.mcx-card:hover { transform:translateY(-2px); box-shadow:0 16px 36px -10px rgba(40,50,140,.26); }
.mcx-card::before { content:''; position:absolute; left:0; right:0; top:0; height:6px; background:linear-gradient(90deg,#4d6af0 0%,#22c3e6 100%); }
.mcx-card::after { content:''; position:absolute; right:-60px; top:30px; width:170px; height:170px; border-radius:50%; background:radial-gradient(circle,rgba(167,139,250,.16),rgba(167,139,250,0) 70%); pointer-events:none; }
.mcx-card-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; position:relative; z-index:1; }
.mcx-code { background:#dcf6fa; color:#0b7a94; font-weight:700; font-size:15px; padding:6px 14px; border-radius:10px; letter-spacing:.3px; text-transform:uppercase; }
.mcx-status { display:inline-flex; align-items:center; gap:9px; background:#fff; border:1px solid #e3e7f1; border-radius:999px; padding:8px 16px; font-size:14px; color:#334155; font-weight:500; box-shadow:0 2px 6px rgba(15,23,42,.04); }
.mcx-status i { width:11px; height:11px; border-radius:50%; background:#22c55e; box-shadow:0 0 0 3px rgba(34,197,94,.18); display:block; }
.mcx-status.is-idle i { background:#94a3b8; box-shadow:0 0 0 3px rgba(148,163,184,.2); }
.mcx-body { display:flex; align-items:center; gap:20px; position:relative; z-index:1; min-width:0; }
.mcx-book { flex:0 0 auto; width:98px; height:98px; }
.mcx-info { min-width:0; }
.mcx-info h3 { margin:0; font-size:34px; line-height:1.1; font-weight:800; color:#0f172a; letter-spacing:-.4px; overflow-wrap:anywhere; }
.mcx-info .mcx-sj { margin-top:4px; font-size:22px; font-weight:600; color:#1e293b; overflow-wrap:anywhere; }
.mcx-time { margin-top:8px; display:flex; align-items:flex-start; gap:8px; font-size:14.5px; color:#64748b; line-height:1.4; }
.mcx-time svg { flex:0 0 auto; margin-top:2px; }
.mcx-foot { position:relative; z-index:1; border-top:1px solid #edf0f7; padding-top:16px; display:flex; justify-content:space-between; align-items:center; gap:10px; }
.mcx-foot .mcx-st { display:flex; align-items:center; gap:12px; font-size:18px; font-weight:700; color:#1e293b; }
.mcx-foot .mcx-ic { width:38px; height:38px; border-radius:50%; background:#eef2ff; color:#4f6cf0; display:grid; place-items:center; }
.mcx-foot .mcx-open { display:inline-flex; align-items:center; gap:4px; color:#0e7fa8; font-size:18px; font-weight:700; }

.mcx-today { position:relative; overflow:hidden; border-radius:24px; min-height:272px; border:2px solid transparent;
  background:linear-gradient(135deg,#ffffff 0%,#f7f5ff 55%,#eef5ff 100%) padding-box, linear-gradient(135deg,#7c5cf6 0%,#a78bfa 30%,#38bdf8 100%) border-box;
  box-shadow:0 14px 34px -12px rgba(88,70,200,.35); }
.mcx-today-tab { position:absolute; left:0; top:0; z-index:3; display:inline-flex; align-items:center; gap:14px; padding:16px 44px 16px 20px; border-radius:0 0 34px 0; color:#fff; font-size:26px; font-weight:800; background:linear-gradient(100deg,#5b3df0 0%,#3f66f2 100%); }
.mcx-today-tab .mcx-cal { width:40px; height:40px; border-radius:10px; border:2px solid rgba(255,255,255,.85); display:grid; place-items:center; }
.mcx-today-date { position:absolute; right:26px; top:18px; z-index:3; display:inline-flex; align-items:center; gap:10px; background:#fff; border-radius:16px; padding:12px 20px; font-size:17px; font-weight:700; color:#1e293b; box-shadow:0 8px 20px -8px rgba(40,50,140,.3); border:1px solid #eef0fa; }
.mcx-today-bg1 { position:absolute; left:-110px; bottom:-120px; width:360px; height:290px; border-radius:50%; background:linear-gradient(135deg,#fde68a 0%,#fbbf24 55%,#fb923c 100%); opacity:.92; }
.mcx-today-bg2 { position:absolute; right:-120px; bottom:-120px; width:520px; height:240px; border-radius:50%; background:linear-gradient(120deg,#c4b5fd 0%,#93c5fd 100%); opacity:.55; }
.mcx-today-bg3 { position:absolute; left:0; right:0; bottom:0; height:130px; background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.55)); }
.mcx-today-body { position:relative; z-index:2; display:flex; align-items:center; gap:30px; padding:104px 34px 30px 30px; }
.mcx-today-art { flex:0 0 auto; width:170px; height:170px; margin-top:-26px; }
.mcx-today-info h4 { margin:0; font-size:42px; line-height:1.1; font-weight:800; color:#0f172a; letter-spacing:-.5px; overflow-wrap:anywhere; }
.mcx-today-info .mcx-gr { margin-top:4px; font-size:36px; line-height:1.15; font-weight:800; color:#7c3aed; overflow-wrap:anywhere; }
.mcx-today-info .mcx-tm { margin-top:14px; display:flex; align-items:center; gap:10px; font-size:19px; font-weight:600; color:#1e293b; }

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
  .mcx-today-tab { font-size:19px; padding:12px 30px 12px 14px; } .mcx-today-tab .mcx-cal { width:32px; height:32px; }
  .mcx-today-date { position:relative; display:flex; margin:68px 16px 0 auto; width:max-content; font-size:14px; padding:9px 14px; }
  .mcx-today-body { padding:14px 18px 26px; gap:14px; flex-wrap:wrap; }
  .mcx-today-art { width:110px; height:110px; margin-top:0; }
  .mcx-today-info h4 { font-size:30px; } .mcx-today-info .mcx-gr { font-size:26px; }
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

const McHeroArt: React.FC = () => (
  <svg className="mcx-hero-art" viewBox="0 0 440 236" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    <defs>
      <linearGradient id="mcGlass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".34" />
        <stop offset="1" stopColor="#fff" stopOpacity=".1" />
      </linearGradient>
      <linearGradient id="mcCover" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#5aa9ff" />
        <stop offset="1" stopColor="#2563eb" />
      </linearGradient>
    </defs>
    {/* dotted grid */}
    {Array.from({ length: 24 }).map((_, i) => (
      <circle key={i} cx={236 + (i % 6) * 11} cy={6 + Math.floor(i / 6) * 11} r="1.7" fill="#fff" opacity=".5" />
    ))}
    {/* flowing lines */}
    <path d="M6 150 C60 120 110 170 170 132 S290 110 340 140 S420 118 438 96" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="1.5" />
    <path d="M30 188 C90 160 150 210 230 180 S350 170 438 190" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="1.4" />
    <circle cx="164" cy="104" r="3.6" fill="#7dd3fc" />
    <circle cx="352" cy="104" r="3.6" fill="#a5f3fc" />
    <circle cx="418" cy="132" r="5" fill="none" stroke="#fff" strokeOpacity=".5" />
    <path d="M222 14 v14 M215 21 h14" stroke="#fff" strokeOpacity=".85" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M56 112 l8 8 m0 -8 l-8 8" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
    {/* centre panel with open book */}
    <rect x="112" y="30" width="196" height="124" rx="12" fill="url(#mcGlass)" stroke="#fff" strokeOpacity=".45" />
    <g transform="translate(0,6)">
      <path d="M210 128 L160 118 L160 66 Q185 60 210 72 Z" fill="url(#mcCover)" opacity=".95" />
      <path d="M210 128 L260 118 L260 66 Q235 60 210 72 Z" fill="url(#mcCover)" opacity=".95" />
      <path d="M210 122 L166 113 L166 68 Q188 63 210 74 Z" fill="#f8fbff" />
      <path d="M210 122 L254 113 L254 68 Q232 63 210 74 Z" fill="#eef5ff" />
      {[78, 87, 96, 105].map(y => (
        <g key={y}>
          <path d={`M174 ${y} Q190 ${y - 3} 204 ${y + 4}`} stroke="#9db8e8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d={`M216 ${y + 4} Q230 ${y - 3} 246 ${y}`} stroke="#9db8e8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M210 74 V122" stroke="#c7d7f5" strokeWidth="1.2" />
    </g>
    {/* hexagon + graduation cap */}
    <path d="M58 40 L82 52 V80 L58 92 L34 80 V52 Z" fill="url(#mcGlass)" stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" />
    <path d="M58 54 L80 64 L58 74 L36 64 Z" fill="#fff" />
    <path d="M47 70 V79 Q58 85 69 79 V70 L58 75 Z" fill="#fff" opacity=".9" />
    <path d="M78 66 V78" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    {/* bar chart card */}
    <rect x="306" y="10" width="124" height="76" rx="10" fill="url(#mcGlass)" stroke="#fff" strokeOpacity=".45" />
    <rect x="318" y="20" width="40" height="4" rx="2" fill="#fff" opacity=".8" />
    <rect x="318" y="29" width="28" height="3" rx="1.5" fill="#fff" opacity=".5" />
    {[22, 30, 38, 28, 46].map((h, i) => (
      <rect key={i} x={320 + i * 18} y={76 - h} width="10" height={h} rx="2.5" fill="#fff" opacity={0.55 + i * 0.1} />
    ))}
    {/* donut / list card */}
    <rect x="16" y="120" width="128" height="68" rx="10" fill="url(#mcGlass)" stroke="#fff" strokeOpacity=".45" />
    <circle cx="44" cy="154" r="13" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="6" />
    <circle cx="44" cy="154" r="13" fill="none" stroke="#fff" strokeWidth="6" strokeDasharray="52 82" transform="rotate(-90 44 154)" />
    <rect x="70" y="138" width="58" height="4" rx="2" fill="#fff" opacity=".85" />
    <rect x="70" y="150" width="48" height="3.5" rx="1.7" fill="#fff" opacity=".55" />
    <rect x="70" y="161" width="54" height="3.5" rx="1.7" fill="#fff" opacity=".55" />
    <rect x="28" y="128" width="40" height="4" rx="2" fill="#fff" opacity=".7" />
    {/* growth card */}
    <rect x="290" y="112" width="138" height="88" rx="10" fill="url(#mcGlass)" stroke="#fff" strokeOpacity=".45" />
    <path d="M302 182 L326 160 L344 170 L370 142 L398 150 L414 126" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M404 124 L416 124 L416 136" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M302 182 L326 160 L344 170 L370 142 L398 150 L414 126 V190 H302 Z" fill="#fff" opacity=".13" />
  </svg>
);

const McBookIcon: React.FC<{ size?: number }> = ({ size = 98 }) => (
  <svg className="mcx-book" width={size} height={size} viewBox="0 0 98 98" aria-hidden="true">
    <defs>
      <linearGradient id="mcbIc" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#c4b5fd" />
        <stop offset="1" stopColor="#7c3aed" />
      </linearGradient>
    </defs>
    <circle cx="48" cy="52" r="40" fill="url(#mcbIc)" />
    <circle cx="48" cy="52" r="40" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
    <circle cx="82" cy="18" r="8" fill="#22d3ee" />
    <circle cx="14" cy="82" r="5" fill="#fde68a" opacity=".9" />
    <circle cx="88" cy="84" r="4" fill="#e9d5ff" />
    <path d="M48 70 L22 64 L22 36 Q35 32 48 38 Z" fill="#fff" />
    <path d="M48 70 L74 64 L74 36 Q61 32 48 38 Z" fill="#f1ecff" />
    <path d="M48 38 V70" stroke="#c4b5fd" strokeWidth="1.5" />
    <path d="M28 44 Q36 42 42 45 M28 51 Q36 49 42 52 M54 45 Q60 42 68 44 M54 52 Q60 49 68 51" stroke="#a78bfa" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M62 62 V76 L67 72 L72 76 V62 Z" fill="#f59e0b" />
  </svg>
);

const McTodayArt: React.FC = () => (
  <svg className="mcx-today-art" viewBox="0 0 170 170" aria-hidden="true">
    <defs>
      <linearGradient id="mctCover" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#38bdf8" />
        <stop offset="1" stopColor="#1d4ed8" />
      </linearGradient>
      <linearGradient id="mctClock" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fbbf24" />
        <stop offset="1" stopColor="#f97316" />
      </linearGradient>
    </defs>
    <ellipse cx="82" cy="150" rx="60" ry="9" fill="#0f172a" opacity=".12" />
    <rect x="22" y="30" width="96" height="112" rx="12" fill="url(#mctCover)" transform="rotate(-6 70 86)" />
    <rect x="30" y="38" width="86" height="96" rx="8" fill="#fff" transform="rotate(-6 70 86)" />
    <path d="M44 62 h52 M44 78 h52 M44 94 h38" stroke="#bfdbfe" strokeWidth="5" strokeLinecap="round" transform="rotate(-6 70 86)" />
    <path d="M96 28 v34 l8 -7 l8 7 v-34 Z" fill="#f59e0b" transform="rotate(-6 70 86)" />
    <circle cx="118" cy="116" r="34" fill="url(#mctClock)" />
    <circle cx="118" cy="116" r="27" fill="#fff" />
    {Array.from({ length: 12 }).map((_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return <line key={i} x1={118 + Math.sin(a) * 22} y1={116 - Math.cos(a) * 22} x2={118 + Math.sin(a) * 25} y2={116 - Math.cos(a) * 25} stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />;
    })}
    <path d="M118 116 V100 M118 116 L129 123" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="118" cy="116" r="3" fill="#f97316" />
    <path d="M30 14 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z" fill="#fbbf24" />
    <path d="M150 40 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" fill="#c4b5fd" />
    <rect x="8" y="104" width="7" height="7" rx="1.5" fill="#fbbf24" transform="rotate(45 11 107)" />
  </svg>
);

const McClassCard: React.FC<{ room: any; onOpen: () => void }> = ({ room, onOpen }) => {
  const enrolled = Number(room.student_count || 0);
  const sub = capFirst(String(room.subject || '')) + (room.section ? ` - ${room.section}` : room.grade ? ` - ${room.grade}` : '');
  return (
    <div className="mcx-card" onClick={onOpen} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onOpen(); }}>
      <div className="mcx-card-top">
        <span className="mcx-code">{room.code}</span>
        <span className={`mcx-status${enrolled > 0 ? '' : ' is-idle'}`}><i />{enrolled > 0 ? 'Active Enrollments' : 'No Enrollments Yet'}</span>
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

const McTodayCard: React.FC<{ pick: NonNullable<ReturnType<typeof pickTodaySession>>; onOpen: () => void }> = ({ pick, onOpen }) => {
  const { room, start, end, date, isToday } = pick;
  const gradeLabel = /^\d+(st|nd|rd|th)$/i.test(String(room.name || '').trim()) ? `${room.name} Grade` : String(room.name || '');
  return (
    <div className="mcx-today" style={{ cursor: 'pointer' }} onClick={onOpen} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onOpen(); }}>
      <div className="mcx-today-bg1" />
      <div className="mcx-today-bg2" />
      <div className="mcx-today-bg3" />
      <div className="mcx-today-tab">
        <span className="mcx-cal"><Calendar size={22} /></span>
        {isToday ? "Today's Class" : 'Next Class'}
      </div>
      <div className="mcx-today-date">
        <Calendar size={20} style={{ color: '#4f46e5' }} />
        {date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
      </div>
      <div className="mcx-today-body">
        <McTodayArt />
        <div className="mcx-today-info">
          <h4>{capFirst(String(room.subject || room.name || ''))}</h4>
          <div className="mcx-gr">{gradeLabel}</div>
          <div className="mcx-tm"><Clock size={22} /> {fmtRange(start, end)}</div>
        </div>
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
      const res: any = await request('independent/teacher/profile/');
      setTutorProfile(res);
    } catch (err: any) {
      notify(err?.message || 'Failed to load profile.');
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
                <div className="ind-grid-cards">
                  {classGroups.map((g: any) => (
                    <div
                      key={g.id}
                      onClick={() => { setSelectedClassGroup(g); setView('class_detail'); fetchClassGroupDetail(g.id); }}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #eef0f6',
                        borderRadius: 18,
                        padding: '20px 22px',
                        cursor: 'pointer',
                        transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                        boxShadow: '0 2px 12px rgba(15,23,42,0.06)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: g.color || 'var(--brand-primary, #06b6d4)' }} />
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                          <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand-primary, #4f46e5)', background: 'var(--brand-primary-light, #eef2ff)', padding: '3px 9px', borderRadius: 6, textTransform: 'uppercase' }}>
                            {g.subject_count || 0} Subject{g.subject_count === 1 ? '' : 's'}
                          </span>
                          <span style={{ fontSize: 11, color: '#7b8794', fontWeight: 600 }}>
                            {g.curriculum || g.academic_year || 'Active'}
                          </span>
                        </div>

                        <h3 style={{ margin: '0 0 8px', fontSize: 19, fontWeight: 800, color: 'var(--portal-text-color, #0f172a)' }}>
                          {g.name}
                        </h3>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                          {(g.subjects || []).length === 0 ? (
                            <span style={{ fontSize: 12, color: '#9ca3af', fontStyle: 'italic' }}>No subjects added yet</span>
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
                                style={{
                                  background: '#f0f9ff',
                                  border: '1px solid #bae6fd',
                                  color: '#0369a1',
                                  borderRadius: 999,
                                  padding: '3px 10px',
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                                title={`Open ${s.subject} workspace`}
                              >
                                {s.subject} ({s.student_count || 0})
                              </button>
                            ))
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAddSubjectTargetGroup(g);
                            }}
                            style={{
                              background: '#ecfdf5',
                              border: '1px dashed #6ee7b7',
                              color: '#047857',
                              borderRadius: 999,
                              padding: '3px 10px',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            + Add Subject
                          </button>
                        </div>
                      </div>

                      <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--portal-text-color, #334155)' }}>
                          <Users size={16} style={{ color: 'var(--brand-primary, #6366f1)' }} />
                          <span>{g.unique_student_count || 0} student{g.unique_student_count === 1 ? '' : 's'}</span>
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand-primary, #4f46e5)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          Manage Class &amp; Subjects <ChevronRight size={15} />
                        </span>
                      </div>
                    </div>
                  ))}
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
                    <div className={`mcx-layout${pick ? '' : ' is-single'}`}>
                      <div className={pick ? 'mcx-stack' : 'mcx-stack'} style={pick ? undefined : { display: 'contents' }}>
                        {standalone.map(c => (
                          <McClassCard key={c.id} room={c} onOpen={() => openRoom(c)} />
                        ))}
                      </div>
                      {pick && <McTodayCard pick={pick} onOpen={() => openRoom(pick.room)} />}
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
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      <input
                        type="checkbox"
                        checked={tutorProfile.is_publicly_discoverable || false}
                        onChange={e => setTutorProfile({ ...tutorProfile, is_publicly_discoverable: e.target.checked })}
                      />
                      <span>Make My Profile Publicly Discoverable on the Tutor Directory</span>
                    </label>
                    <p style={{ margin: '4px 0 0 24px', fontSize: 12, color: '#7b8794' }}>
                      When enabled, parents and students can browse your profile and submit trial booking inquiries.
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

