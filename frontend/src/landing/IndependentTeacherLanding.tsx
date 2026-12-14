import React, { useEffect, useMemo, useState } from 'react';
import { request } from '../api';
import { navigate } from '../navigation';
import './landing.css';

import ContactModal from './ContactModal';
import ParticleField from './ParticleField';
import { getLandingThemeCss, isLightHex } from './landingThemeCss';
import {
  AlertTriangle, ArrowRight, Award, BarChart3, Bell, BookOpen, Calendar, CheckCircle2,
  ClipboardList, Crown, FileText, GraduationCap, KeyRound, Menu, MessageSquare, MessagesSquare,
  Minus, Pause, Phone, Play, Plus, Send, Sparkles, Star, TrendingUp, Trophy, UserPlus, Users, X,
} from 'lucide-react';

// ─── Theme (redesign palette) ──────────────────────────────────────────────────

const INK = '#1E1B4B';
const PRIMARY = 'var(--p)';
const SECONDARY = 'var(--s)';
const GRADIENT = 'linear-gradient(135deg, var(--p), var(--s))';

const INDEPENDENT_THEME_STORAGE_KEY = 'optimus_independent_landing_theme_v1';

function readCachedIndependentTheme(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(INDEPENDENT_THEME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.independent_landing_primary_color) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedIndependentTheme(settings: Record<string, string>) {
  try {
    const payload = {
      independent_landing_primary_color: settings.independent_landing_primary_color || '#7C3AED',
      independent_landing_secondary_color: settings.independent_landing_secondary_color || '#0EA5E9',
      independent_basic_card_text_color: settings.independent_basic_card_text_color || '',
      independent_basic_btn_color: settings.independent_basic_btn_color || '',
      independent_basic_btn_text_color: settings.independent_basic_btn_text_color || '',
      independent_prem_card_text_color: settings.independent_prem_card_text_color || '',
      independent_prem_btn_color: settings.independent_prem_btn_color || '',
      independent_prem_btn_text_color: settings.independent_prem_btn_text_color || '',
      independent_basic_price_pkr: settings.independent_basic_price_pkr || '399',
      independent_basic_price_usd: settings.independent_basic_price_usd || '1.45',
      independent_premium_price_pkr: settings.independent_premium_price_pkr || '599',
      independent_premium_price_usd: settings.independent_premium_price_usd || '2.15',
    };
    localStorage.setItem(INDEPENDENT_THEME_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

interface IndependentTeacherLandingProps {
  authenticated: boolean;
}

// ─── Static content ────────────────────────────────────────────────────────────

type ModuleCat = 'all' | 'classroom' | 'parent' | 'analytics' | 'community';

const ALL_MODULES: { icon: React.ReactNode; title: string; desc: string; cat: Exclude<ModuleCat, 'all'> }[] = [
  { icon: <BookOpen size={18} />,      title: 'Class & Subject Manager',   desc: 'Create classes, add subjects, manage each as its own classroom.', cat: 'classroom' },
  { icon: <Users size={18} />,         title: 'Student Enrolment',         desc: 'Auto-generate login credentials and share via WhatsApp in one tap.', cat: 'classroom' },
  { icon: <ClipboardList size={18} />, title: 'Attendance Register',       desc: 'Mark daily attendance in seconds. Works offline and auto-syncs.', cat: 'classroom' },
  { icon: <FileText size={18} />,      title: 'Homework Studio',           desc: 'Assign homework with due dates, files, and total points. Track missing submissions.', cat: 'classroom' },
  { icon: <Award size={18} />,         title: 'Marks & Assessment Grid',   desc: 'Enter marks per student in a clean grid. Publish results to portals.', cat: 'classroom' },
  { icon: <Bell size={18} />,          title: 'Announcements Noticeboard', desc: 'Publish notices to specific classes. Students see them instantly.', cat: 'parent' },
  { icon: <MessageSquare size={18} />, title: 'Doubt Board Q&A',           desc: 'Students post doubts; you respond from the workspace.', cat: 'parent' },
  { icon: <Calendar size={18} />,      title: 'Parent Meeting Manager',    desc: 'Publish available time slots; parents book directly.', cat: 'parent' },
  { icon: <Phone size={18} />,         title: 'WhatsApp Login Slip',       desc: "Share a student's login slip directly via WhatsApp with one tap.", cat: 'parent' },
  { icon: <BarChart3 size={18} />,     title: 'Visual Class Analytics',    desc: 'Attendance rates, submission rates, and mastery trends per student.', cat: 'analytics' },
  { icon: <Star size={18} />,          title: 'Stickers & Behaviour Notes', desc: 'Award digital stickers; record behaviour observations per student.', cat: 'analytics' },
  { icon: <TrendingUp size={18} />,    title: 'Performance Trends',        desc: 'Track individual student growth across assessments over time.', cat: 'analytics' },
  { icon: <Trophy size={18} />,        title: 'Community Leaderboard',     desc: 'Showcase top educators and verified student milestones on the community leaderboard.', cat: 'community' },
  { icon: <UserPlus size={18} />,      title: 'Connection Requests',       desc: 'Send and accept connection requests to build your network of educators and peers.', cat: 'community' },
  { icon: <MessagesSquare size={18} />, title: 'Direct Messaging & Chat',  desc: 'Chat directly in real time with connected teachers, students, and community peers.', cat: 'community' },
];

const MODULE_TABS: { id: ModuleCat; label: string }[] = [
  { id: 'all', label: 'All Modules' },
  { id: 'classroom', label: 'Classroom Ops' },
  { id: 'parent', label: 'Parent & Student Sync' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'community', label: 'Community & Network' },
];

const CAT_TINT: Record<Exclude<ModuleCat, 'all'>, { bg: string; fg: string }> = {
  classroom: { bg: 'rgba(129,140,248,0.18)', fg: '#A5B4FC' },
  parent: { bg: 'rgba(251,146,60,0.18)', fg: '#FDBA74' },
  analytics: { bg: 'rgba(52,211,153,0.18)', fg: '#6EE7B7' },
  community: { bg: 'rgba(56,189,248,0.18)', fg: '#7DD3FC' },
};

const HOW_STEPS = [
  { num: '01', title: 'Create a Class', desc: 'Set up your class (e.g. Class 7) and add the subjects you teach inside it.' },
  { num: '02', title: 'Enrol Students', desc: 'Add students. The system auto-generates their login credentials instantly.' },
  { num: '03', title: 'Share Login Slips', desc: 'Send credentials via WhatsApp or print PDF slips — students log in and are ready.' },
  { num: '04', title: 'Teach & Track', desc: 'Record attendance, assign homework, enter marks. Everything is tracked automatically.' },
  { num: '05', title: 'Monitor Growth', desc: 'Review live analytics — class health, submission rates, and mastery trends per student.' },
];

const PORTAL_TABS = [
  {
    id: 'teacher',
    label: 'Teacher Studio',
    badge: 'Your Command Centre',
    summary: 'Your full teaching workspace — manage every class, subject, and student from one place.',
    functions: [
      { icon: <BookOpen size={16} />, title: 'Class & Subject Dashboard', desc: 'See all your classes and subjects at a glance. Jump into any subject workspace in one click.' },
      { icon: <BarChart3 size={16} />, title: 'Live Classroom Analytics', desc: 'Monitor attendance rates, homework submission rates, assessment averages, and at-risk students in real time.' },
      { icon: <Award size={16} />, title: 'Marks Entry Grid', desc: 'Enter marks for all students in a clean spreadsheet-style grid. Publish to student portals when ready.' },
      { icon: <FileText size={16} />, title: 'Homework Studio', desc: 'Create, assign, and track homework across all classrooms. Flag missing submissions automatically.' },
    ],
  },
  {
    id: 'student',
    label: 'Student Portal',
    badge: 'Student Experience',
    summary: 'Your students get their own personal portal — a clean dashboard showing their progress, tasks, and schedule.',
    functions: [
      { icon: <TrendingUp size={16} />, title: 'Personal Dashboard', desc: 'Students see their overall average, attendance rate, upcoming homework, and recent marks on one screen.' },
      { icon: <Star size={16} />, title: 'Grades & Progress', desc: 'View marks per assessment, subject averages, and performance trends over time.' },
      { icon: <ClipboardList size={16} />, title: 'Homework Board', desc: 'Students see all assigned homework with due dates. Submit answers or file uploads directly from the portal.' },
      { icon: <Bell size={16} />, title: 'Announcements & Doubts', desc: 'Read teacher announcements and post doubts — the teacher is notified instantly.' },
    ],
  },
];

const PRICING_PLANS = [
  {
    id: 'basic',
    badge: 'Basic Plan',
    pricePkr: 399,
    priceUsd: 1.45,
    capLabel: 'Up to 50 students',
    meter: '50%',
    tagline: 'Complete independent workspace',
    features: [
      'Unlimited classes & subjects',
      'Auto-generated student logins',
      'WhatsApp credential sharing',
      'Attendance register (offline sync)',
      'Homework & submission tracking',
      'Marks & assessments',
      'Class analytics dashboard',
      'Student portal access',
      '30-day free trial',
    ],
    btnLabel: 'Start Basic Trial',
    plan: 'basic',
    isPremium: false,
  },
  {
    id: 'premium',
    badge: 'Premium Plan',
    pricePkr: 599,
    priceUsd: 2.15,
    capLabel: 'Unlimited students',
    meter: '100%',
    tagline: 'Unlimited growth & advanced intelligence',
    features: [
      'Everything in Basic',
      'Unlimited students',
      'Advanced class analytics',
      'Test & exam scheduler',
      'Parent meeting manager',
      'Resource library & folders',
      'Behaviour notes & stickers',
      'Doubt board Q&A',
      'Remedial worksheet generator',
      'Community Leaderboard',
      'Connection Requests & Networking',
      'Direct Messaging & Chatting',
      '30-day free trial',
    ],
    btnLabel: 'Start Premium Trial',
    plan: 'premium',
    isPremium: true,
  },
];

const FAQS = [
  { q: 'Do I need to be part of a school to use Optimus Orien?', a: 'No. The Independent Teacher system is built for private tutors and teachers who operate outside of institutional systems. You sign up individually and manage your own classes.' },
  { q: 'How many students can I enrol?', a: 'The Basic Plan supports up to 50 students. The Premium Plan supports unlimited students across all your classes and subjects.' },
  { q: 'Do my students need to pay anything?', a: 'No. Your students access their portal completely free. You pay the subscription as the teacher, and your students log in at no cost.' },
  { q: 'Can I teach multiple subjects to the same class?', a: 'Yes. You create a Class (e.g. Class 8), then add as many subjects as you teach inside it. Each subject is its own classroom with its own students, marks, and homework.' },
  { q: 'What happens to student data if I cancel?', a: 'Your data is preserved for 30 days after cancellation. You can export all marks, attendance records, and student information as CSV before your account closes.' },
  { q: 'Is there a free trial?', a: 'Yes — both plans come with a 30-day complimentary trial. No payment required to get started. Full access to all features during the trial period.' },
  { q: 'Can parents see the student portal?', a: 'Students share their login credentials with their parents. The same portal login gives access to grades, attendance, homework, and announcements.' },
  { q: 'Does it work offline?', a: 'Attendance marking works offline. Changes are saved locally on your device and automatically synced to the cloud when your internet connection is restored.' },
];

// ─── Navbar ────────────────────────────────────────────────────────────────────

const NAV_LINKS: [string, string][] = [
  ['platform', 'Platform'], ['how', 'How It Works'], ['portals', 'Portals'], ['pricing', 'Pricing'], ['faq', 'FAQ'],
];

function ITNavbar({ authenticated }: { authenticated: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className={`ito-nav${scrolled || menuOpen ? ' is-solid' : ''}`}>
      <div className="ito-nav-inner">
        <button type="button" className="ito-brand" onClick={() => navigate('/')} aria-label="Optimus Orien home">
          <span className="ito-wordmark">OPTIMUS <span>ORIEN</span></span>
          <span className="ito-tag">For Teachers</span>
        </button>

        <nav className="ito-links" aria-label="Page sections">
          {NAV_LINKS.map(([id, label]) => (
            <button type="button" key={id} onClick={() => scrollTo(id)}>{label}</button>
          ))}
        </nav>

        <div className="ito-nav-actions">
          <button type="button" className="ito-switch" onClick={() => navigate('/')}>For Schools ↗</button>
          {authenticated ? (
            <button type="button" className="ito-btn ito-btn-dark ito-btn-sm" onClick={() => navigate('/app')}>Dashboard</button>
          ) : (
            <>
              <button type="button" className="ito-btn ito-btn-ghost ito-btn-sm" onClick={() => navigate('/login')}>Sign in</button>
              <button type="button" className="ito-btn ito-btn-grad ito-btn-sm" onClick={() => navigate('/login?tab=register&mode=independent')}>Get Started Free</button>
            </>
          )}
        </div>

        <button type="button" className="ito-burger" onClick={() => setMenuOpen(v => !v)} aria-label="Toggle menu" aria-expanded={menuOpen}>
          {menuOpen ? <X size={22} color={INK} /> : <Menu size={22} color={INK} />}
        </button>
      </div>

      {menuOpen && (
        <div className="ito-mobile-menu">
          {NAV_LINKS.map(([id, label]) => (
            <button type="button" key={id} onClick={() => scrollTo(id)}>{label}</button>
          ))}
          <button type="button" onClick={() => navigate('/')}>For Schools ↗</button>
          {authenticated ? (
            <button type="button" className="ito-btn ito-btn-grad" onClick={() => navigate('/app')}>Dashboard</button>
          ) : (
            <>
              <button type="button" onClick={() => navigate('/login')}>Sign in</button>
              <button type="button" className="ito-btn ito-btn-grad" onClick={() => navigate('/login?tab=register&mode=independent')}>Start Free Trial</button>
            </>
          )}
        </div>
      )}
    </header>
  );
}

// ─── Interactive studio preview (features) ────────────────────────────────────

function StudioPreview() {
  const [att, setAtt] = useState([
    { id: 's1', name: 'Amina Khan', present: true },
    { id: 's2', name: 'Zayan Raza', present: true },
    { id: 's3', name: 'Sara Malik', present: true },
    { id: 's4', name: 'Hamza Ali', present: false },
  ]);
  const slips = [
    { student: 'Amina Khan', cls: 'Class 7 · Physics & Maths', user: 'amina.oo74', pass: '8492-KX' },
    { student: 'Zayan Raza', cls: 'Class 7 · Physics & Maths', user: 'zayan.oo91', pass: '5318-MP' },
    { student: 'Sara Malik', cls: 'Class 8 · Biology', user: 'sara.oo38', pass: '7740-RT' },
  ];
  const [slipIdx, setSlipIdx] = useState(0);
  const [sent, setSent] = useState(false);
  const [stickers, setStickers] = useState(14);

  const present = att.filter(s => s.present).length;
  const pct = Math.round((present / att.length) * 100);
  const slip = slips[slipIdx];

  return (
    <div className="ito-preview" aria-label="Interactive preview of the teacher workspace">
      <div className="ito-preview-bar">
        <span className="dot" style={{ background: '#FB7185' }} />
        <span className="dot" style={{ background: '#FBBF24' }} />
        <span className="dot" style={{ background: '#34D399' }} />
        <span className="ito-preview-title">Teacher Studio · Class 7</span>
      </div>

      <div className="ito-preview-grid">
        <div className="ito-card">
          <div className="ito-card-head">
            <span><ClipboardList size={14} /> Attendance</span>
            <b style={{ color: PRIMARY }}>{pct}%</b>
          </div>
          <div className="ito-progress"><i style={{ width: `${pct}%`, background: GRADIENT }} /></div>
          <div className="ito-att-list">
            {att.map(s => (
              <button
                type="button"
                key={s.id}
                className={`ito-att${s.present ? ' on' : ''}`}
                onClick={() => setAtt(prev => prev.map(x => (x.id === s.id ? { ...x, present: !x.present } : x)))}
                aria-pressed={s.present}
              >
                <span>{s.name}</span>
                <em>{s.present ? 'Present' : 'Absent'}</em>
              </button>
            ))}
          </div>
        </div>

        <div className="ito-card">
          <div className="ito-card-head">
            <span><KeyRound size={14} /> Login slip</span>
            <div className="ito-dots">
              {slips.map((_, i) => (
                <button type="button" key={i} aria-label={`Slip ${i + 1}`} className={i === slipIdx ? 'on' : ''} onClick={() => { setSlipIdx(i); setSent(false); }} />
              ))}
            </div>
          </div>
          <div className="ito-slip">
            <strong>{slip.student}</strong>
            <small>{slip.cls}</small>
            <div className="ito-slip-row"><span>User</span><code>{slip.user}</code></div>
            <div className="ito-slip-row"><span>Pass</span><code>{slip.pass}</code></div>
          </div>
          <button type="button" className={`ito-btn ito-btn-sm ${sent ? 'ito-btn-ok' : 'ito-btn-grad'}`} onClick={() => setSent(true)}>
            {sent ? <><CheckCircle2 size={14} /> Sent to parent</> : <><Send size={14} /> Send via WhatsApp</>}
          </button>
        </div>

        <div className="ito-card ito-card-wide">
          <div className="ito-card-head">
            <span><Award size={14} /> Stickers awarded</span>
            <b style={{ color: PRIMARY }}>{stickers}</b>
          </div>
          <button type="button" className="ito-btn ito-btn-soft ito-btn-sm" onClick={() => setStickers(n => n + 1)}>
            <Star size={14} /> Award a sticker
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Section: Platform / Features ─────────────────────────────────────────────

function FeaturesSection() {
  const [cat, setCat] = useState<ModuleCat>('all');
  const visible = cat === 'all' ? ALL_MODULES : ALL_MODULES.filter(m => m.cat === cat);

  return (
    <section id="platform" className="ito-section ito-section-white">
      <div className="ito-wrap">
        <div className="ito-split">
          <div className="ito-stack">
            <span className="ito-pill"><Sparkles size={14} color={PRIMARY} /> Private Teaching Workspace</span>
            <h2 className="ito-h2">Everything a Private Teacher Needs — Crafted for Excellence</h2>
            <div className="ito-bar" />
            <p className="ito-lead">
              Enrol a student once and send their auto-generated credentials straight to their parents —
              from that moment on, every mark, attendance log, and progress update lives in one professional portal.
            </p>

            <div className="ito-two">
              <div className="ito-note" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--p) 9%, transparent), color-mix(in srgb, var(--s) 9%, transparent))', borderColor: 'color-mix(in srgb, var(--p) 22%, transparent)' }}>
                <h3><span style={{ color: PRIMARY }}><KeyRound size={16} /></span> Instant Parent Credibility</h3>
                <p>Auto-create student accounts and send credentials to parents in one tap — saving hours every week.</p>
              </div>
              <div className="ito-note" style={{ background: 'rgba(255,251,235,0.85)', borderColor: '#FDE68A' }}>
                <h3><span style={{ color: '#D97706' }}><AlertTriangle size={16} /></span> Timely Support Alerts</h3>
                <p>Struggling students are automatically highlighted in the Teacher Studio so you can step in early.</p>
              </div>
            </div>

            <div className="ito-stats">
              {[
                { v: '15 Tools', l: 'Unified studio' },
                { v: '< 5 Mins', l: 'Class setup' },
                { v: 'Real-Time', l: 'Cloud sync' },
                { v: 'Free', l: 'Student portal' },
              ].map(s => (
                <div key={s.v}><b style={{ color: PRIMARY }}>{s.v}</b><span>{s.l}</span></div>
              ))}
            </div>
          </div>

          <StudioPreview />
        </div>

        <div className="ito-dark">
          <div className="ito-dark-head">
            <span className="ito-pill ito-pill-dark">15 Integrated Modules</span>
            <h3>One Studio. Fifteen Powerful Modules.</h3>
            <p>Switch between workflow pillars to inspect every capability built for independent tutors and small academies.</p>
          </div>

          <div className="ito-tabs" role="tablist" aria-label="Filter teacher modules">
            {MODULE_TABS.map(t => (
              <button
                type="button"
                role="tab"
                key={t.id}
                aria-selected={cat === t.id}
                className={cat === t.id ? 'on' : ''}
                onClick={() => setCat(t.id)}
              >{t.label}</button>
            ))}
          </div>

          <div className="ito-modules">
            {visible.map(m => (
              <article key={m.title} className="ito-module">
                <span className="ito-module-icon" style={{ background: CAT_TINT[m.cat].bg, color: CAT_TINT[m.cat].fg }}>{m.icon}</span>
                <h4>{m.title}</h4>
                <p>{m.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section: How it works ────────────────────────────────────────────────────

function StepVisual({ step }: { step: number }) {
  if (step === 0) {
    return (
      <div className="ito-sv">
        <b>Class 7</b>
        <div className="chips">{['Physics', 'Maths', 'Biology'].map(s => <span key={s}>{s}</span>)}</div>
      </div>
    );
  }
  if (step === 1) {
    return (
      <div className="ito-sv">
        {['Amina Khan', 'Zayan Raza', 'Sara Malik'].map(n => (
          <div className="row" key={n}><span>{n}</span><em><CheckCircle2 size={13} /> Account ready</em></div>
        ))}
      </div>
    );
  }
  if (step === 2) {
    return (
      <div className="ito-sv">
        <b>Login slip · Amina Khan</b>
        <div className="row"><span>User</span><code>amina.oo74</code></div>
        <div className="row"><span>Pass</span><code>8492-KX</code></div>
        <span className="ito-btn ito-btn-grad ito-btn-sm" style={{ pointerEvents: 'none', alignSelf: 'flex-start' }}><Send size={13} /> WhatsApp</span>
      </div>
    );
  }
  if (step === 3) {
    return (
      <div className="ito-sv">
        <b>Today · Attendance</b>
        <div className="dots">{[1, 1, 1, 0, 1, 1, 0, 1].map((p, i) => <i key={i} className={p ? 'on' : ''} />)}</div>
        <small>Homework submitted · 18 / 24</small>
        <div className="ito-progress"><i style={{ width: '75%', background: GRADIENT }} /></div>
      </div>
    );
  }
  return (
    <div className="ito-sv">
      <b>Class health</b>
      <div className="bars">{[48, 62, 55, 74, 68, 86].map((h, i) => <i key={i} style={{ height: `${h}%`, background: GRADIENT }} />)}</div>
    </div>
  );
}

function HowSection() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setActive(s => (s + 1) % HOW_STEPS.length), 4200);
    return () => window.clearInterval(t);
  }, [playing]);

  const step = HOW_STEPS[active];

  return (
    <section id="how" className="ito-section ito-section-grey">
      <div className="ito-wrap">
        <div className="ito-center">
          <span className="ito-pill">How It Works</span>
          <h2 className="ito-h2">From Zero to a Running Classroom in Five Steps</h2>
          <p className="ito-lead">Set up once, then let the studio handle the busywork.</p>
        </div>

        <div className="ito-how">
          <div className="ito-steps" role="tablist" aria-label="Setup steps">
            {HOW_STEPS.map((s, i) => (
              <button
                type="button"
                role="tab"
                key={s.num}
                aria-selected={i === active}
                className={i === active ? 'on' : ''}
                onClick={() => { setActive(i); setPlaying(false); }}
              >
                <span className="num" style={i === active ? { background: GRADIENT, color: '#fff' } : undefined}>{s.num}</span>
                <span className="txt"><b>{s.title}</b></span>
              </button>
            ))}
            <button type="button" className="ito-play" onClick={() => setPlaying(p => !p)}>
              {playing ? <><Pause size={14} /> Pause tour</> : <><Play size={14} /> Play tour</>}
            </button>
          </div>

          <div className="ito-how-panel" key={active}>
            <span className="ito-how-num" style={{ background: GRADIENT }}>{step.num}</span>
            <h3>{step.title}</h3>
            <p>{step.desc}</p>
            <StepVisual step={active} />
            <div className="ito-progress ito-how-progress">
              <i style={{ width: `${((active + 1) / HOW_STEPS.length) * 100}%`, background: GRADIENT }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section: Portals ─────────────────────────────────────────────────────────

function TeacherMock() {
  const rows = [
    { n: 'Amina Khan', v: 91, flag: false },
    { n: 'Zayan Raza', v: 78, flag: false },
    { n: 'Hamza Ali', v: 42, flag: true },
  ];
  return (
    <div className="ito-mock">
      <div className="ito-mock-stats">
        {[['Attendance', '94%'], ['Submissions', '88%'], ['Class avg', '76%'], ['Need aid', '1']].map(([l, v]) => (
          <div key={l}><b>{v}</b><span>{l}</span></div>
        ))}
      </div>
      <div className="ito-mock-list">
        {rows.map(r => (
          <div key={r.n} className={`ito-mock-row${r.flag ? ' flag' : ''}`}>
            <span>{r.n}</span>
            <div className="ito-progress"><i style={{ width: `${r.v}%`, background: r.flag ? '#F59E0B' : GRADIENT }} /></div>
            <em>{r.flag ? 'Needs support' : `${r.v}%`}</em>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudentMock() {
  const [tasks, setTasks] = useState([
    { id: 'hw1', t: 'Physics: Motion Numericals #4', due: 'Due tomorrow', done: true },
    { id: 'hw2', t: 'Maths: Quadratic Practice Sheet', due: 'Due Friday', done: false },
    { id: 'hw3', t: 'Biology: Cell Diagram Upload', due: 'Due Monday', done: false },
  ]);
  return (
    <div className="ito-mock">
      <div className="ito-mock-stats ito-mock-stats-3">
        {[['Average', '82%'], ['Attendance', '96%'], ['Pending', String(tasks.filter(x => !x.done).length)]].map(([l, v]) => (
          <div key={l}><b>{v}</b><span>{l}</span></div>
        ))}
      </div>
      <div className="ito-mock-list">
        {tasks.map(x => (
          <button
            type="button"
            key={x.id}
            className={`ito-task${x.done ? ' done' : ''}`}
            onClick={() => setTasks(p => p.map(y => (y.id === x.id ? { ...y, done: !y.done } : y)))}
            aria-pressed={x.done}
          >
            <span className="box">{x.done && <CheckCircle2 size={14} />}</span>
            <span className="t">{x.t}</span>
            <em>{x.due}</em>
          </button>
        ))}
      </div>
    </div>
  );
}

function PortalsSection() {
  const [tab, setTab] = useState(0);
  const portal = PORTAL_TABS[tab];

  return (
    <section id="portals" className="ito-section ito-section-white">
      <div className="ito-wrap">
        <div className="ito-center">
          <span className="ito-pill">Two Connected Portals</span>
          <h2 className="ito-h2">One Workspace for You. One Portal for Every Student.</h2>
          <p className="ito-lead">Everything you record in the studio shows up for your students — instantly and for free.</p>
        </div>

        <div className="ito-tabs ito-tabs-light" role="tablist" aria-label="Portals">
          {PORTAL_TABS.map((p, i) => (
            <button type="button" role="tab" key={p.id} aria-selected={tab === i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{p.label}</button>
          ))}
        </div>

        <div className="ito-portal" key={portal.id}>
          <div className="ito-stack">
            <span className="ito-pill"><GraduationCap size={14} color={PRIMARY} /> {portal.badge}</span>
            <p className="ito-lead" style={{ margin: 0 }}>{portal.summary}</p>
            <ul className="ito-funcs">
              {portal.functions.map(f => (
                <li key={f.title}>
                  <span className="ico">{f.icon}</span>
                  <div><b>{f.title}</b><p>{f.desc}</p></div>
                </li>
              ))}
            </ul>
          </div>
          {tab === 0 ? <TeacherMock /> : <StudentMock />}
        </div>
      </div>
    </section>
  );
}

// ─── Section: Pricing ─────────────────────────────────────────────────────────

function PricingSection({
  onSelectPlan,
  settings,
}: {
  onSelectPlan: (plan: string) => void;
  settings: Record<string, string>;
}) {
  const [currency, setCurrency] = useState<'PKR' | 'USD'>('PKR');

  const basicPricePkr = parseFloat(settings.independent_basic_price_pkr || '399');
  const basicPriceUsd = parseFloat(settings.independent_basic_price_usd || '1.45');
  const premPricePkr = parseFloat(settings.independent_premium_price_pkr || '599');
  const premPriceUsd = parseFloat(settings.independent_premium_price_usd || '2.15');

  return (
    <section id="pricing" className="ito-section ito-section-grey">
      <div className="ito-wrap ito-pricing">
        <div className="ito-pricing-intro">
          <span className="ito-pill">Flat Monthly Pricing</span>
          <h2 className="ito-h2 ito-grad-text">Simple, Flat Monthly Pricing</h2>
          <p className="ito-lead">
            No per-student charges. Every student portal stays 100% free — pick the plan that fits your roster and explore everything for 30 days at no cost.
          </p>

          <div className="ito-currency">
            <button type="button" className={currency === 'PKR' ? 'on' : ''} onClick={() => setCurrency('PKR')}>PKR (Rs)</button>
            <button
              type="button"
              role="switch"
              aria-checked={currency === 'USD'}
              aria-label="Toggle currency between PKR and USD"
              className="switch"
              style={{ background: currency === 'USD' ? GRADIENT : 'color-mix(in srgb, var(--p) 24%, transparent)' }}
              onClick={() => setCurrency(c => (c === 'PKR' ? 'USD' : 'PKR'))}
            ><i className={currency === 'USD' ? 'right' : ''} /></button>
            <button type="button" className={currency === 'USD' ? 'on' : ''} onClick={() => setCurrency('USD')}>USD ($)</button>
          </div>

          <ul className="ito-checks">
            {['Full 30-day complimentary trial on both plans', 'No credit card required to start', 'Free student portal for every enrolled student', 'Cancel anytime — export your data as CSV'].map(t => (
              <li key={t}><CheckCircle2 size={16} color={PRIMARY} /> {t}</li>
            ))}
          </ul>
        </div>

        <div className="ito-plans">
          {PRICING_PLANS.map(plan => {
            const pkrVal = plan.isPremium
              ? (Number.isFinite(premPricePkr) ? premPricePkr : plan.pricePkr)
              : (Number.isFinite(basicPricePkr) ? basicPricePkr : plan.pricePkr);
            const usdVal = plan.isPremium
              ? (Number.isFinite(premPriceUsd) ? premPriceUsd : plan.priceUsd)
              : (Number.isFinite(basicPriceUsd) ? basicPriceUsd : plan.priceUsd);
            const pkrDisplay = Number.isInteger(pkrVal) ? String(pkrVal) : pkrVal.toFixed(2);
            const price = currency === 'PKR' ? `Rs ${pkrDisplay}` : `$${usdVal.toFixed(2)}`;
            const equivalent = currency === 'PKR' ? `≈ $${usdVal.toFixed(2)} USD / month` : `≈ Rs ${pkrDisplay} PKR / month`;

            const cardTextColor = plan.isPremium
              ? (settings.independent_prem_card_text_color || '')
              : (settings.independent_basic_card_text_color || '');
            const btnBgColor = plan.isPremium
              ? (settings.independent_prem_btn_color || '')
              : (settings.independent_basic_btn_color || '');
            const btnTextColor = plan.isPremium
              ? (settings.independent_prem_btn_text_color || (btnBgColor ? (isLightHex(btnBgColor) ? '#0f172a' : '#ffffff') : ''))
              : (settings.independent_basic_btn_text_color || (btnBgColor ? (isLightHex(btnBgColor) ? '#0f172a' : '#ffffff') : ''));

            return (
              <article
                key={plan.id}
                className={`ito-plan${plan.isPremium ? ' premium' : ''}`}
                style={cardTextColor ? { color: cardTextColor } : undefined}
              >
                <div className="ito-plan-top">
                  <span className="ito-plan-badge">{plan.isPremium ? <Crown size={13} /> : <Sparkles size={13} />} {plan.badge}</span>
                  <small style={cardTextColor ? { color: cardTextColor, opacity: 0.85 } : undefined}>{plan.tagline}</small>
                </div>
                <div className="ito-price" style={cardTextColor ? { color: cardTextColor } : undefined}>
                  {price}<span style={cardTextColor ? { color: cardTextColor, opacity: 0.8 } : undefined}> / month</span>
                </div>
                <p className="ito-equiv" style={cardTextColor ? { color: cardTextColor, opacity: 0.78 } : undefined}>{equivalent}</p>
                <div className="ito-meter" style={cardTextColor ? { color: cardTextColor } : undefined}>
                  <div className="ito-progress"><i style={{ width: plan.meter, background: GRADIENT }} /></div>
                  <span>{plan.capLabel}</span>
                </div>
                <ul>
                  {plan.features.map(f => (
                    <li key={f} style={cardTextColor ? { color: cardTextColor } : undefined}>
                      <CheckCircle2 size={15} color={plan.isPremium ? SECONDARY : PRIMARY} strokeWidth={2.5} /> {f}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={`ito-btn ${plan.isPremium ? 'ito-btn-grad' : 'ito-btn-dark'}`}
                  style={{
                    ...(btnBgColor ? { background: btnBgColor, boxShadow: 'none' } : {}),
                    ...(btnTextColor ? { color: btnTextColor } : {}),
                  }}
                  onClick={() => onSelectPlan(plan.plan)}
                >
                  {plan.btnLabel} <ArrowRight size={15} />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─── Section: Closer + FAQ ────────────────────────────────────────────────────

function CloserAndFaq({ onSelectPlan, onContact }: { onSelectPlan: (plan: string) => void; onContact: () => void }) {
  const [open, setOpen] = useState<number[]>([0]);
  const toggle = (i: number) => setOpen(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]));

  return (
    <>
      <section className="ito-section ito-section-white">
        <div className="ito-wrap">
          <div className="ito-closer">
            <span className="ito-pill"><Sparkles size={14} color={PRIMARY} /> Ready in Under 5 Minutes</span>
            <h2 className="ito-h2">Independent. Powerful. Affordable.</h2>
            <p className="ito-lead">
              No school required. No institutional gatekeeping. Just you, your students, and a professional workspace parents immediately trust.
            </p>
            <div className="ito-closer-points">
              {['30-day complimentary trial', 'Auto-generated student logins', 'Early alerts for struggling learners'].map(t => (
                <span key={t}><CheckCircle2 size={16} color={PRIMARY} /> {t}</span>
              ))}
            </div>
            <button type="button" className="ito-btn ito-btn-grad ito-btn-lg" onClick={() => onSelectPlan('premium')}>
              Start Free 30-Day Trial <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      <section id="faq" className="ito-faq">
        <div className="ito-wrap">
          <div className="ito-center ito-center-dark">
            <span className="ito-pill ito-pill-dark">FAQ</span>
            <h2 className="ito-h2">Frequently Asked Questions</h2>
            <p className="ito-lead">Quick answers for independent teachers getting started.</p>
          </div>

          <div className="ito-faq-grid">
            {FAQS.map((f, i) => {
              const isOpen = open.includes(i);
              return (
                <div key={f.q} className={`ito-faq-item${isOpen ? ' open' : ''}`}>
                  <button type="button" onClick={() => toggle(i)} aria-expanded={isOpen}>
                    <span>{f.q}</span>
                    {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                  </button>
                  {isOpen && <p>{f.a}</p>}
                </div>
              );
            })}
          </div>

          <div className="ito-faq-foot">
            <span>Still have a question?</span>
            <button type="button" className="ito-btn ito-btn-light ito-btn-sm" onClick={onContact}>Get in Touch</button>
          </div>
        </div>
      </section>
    </>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function ITFooter({ onContact }: { onContact: () => void }) {
  return (
    <footer className="ito-footer">
      <div className="ito-wrap">
        <div className="ito-footer-grid">
          <div>
            <div className="ito-wordmark ito-wordmark-footer">OPTIMUS <span>ORIEN</span></div>
            <p>Independent Teacher Management Platform</p>
            <div className="ito-footer-btns">
              <button type="button" className="ito-btn ito-btn-ghost ito-btn-sm" onClick={() => navigate('/login')}>Sign in</button>
              <button type="button" className="ito-btn ito-btn-grad ito-btn-sm" onClick={() => navigate('/login?tab=register&mode=independent')}>Register Free</button>
            </div>
          </div>

          <div>
            <h3>Platform</h3>
            {['Class Management', 'Attendance', 'Marks & Grades', 'Homework', 'Analytics', 'Student Portal'].map(l => (
              <a key={l} href="#platform" onClick={e => { e.preventDefault(); document.getElementById('platform')?.scrollIntoView({ behavior: 'smooth' }); }}>{l}</a>
            ))}
          </div>

          <div>
            <h3>Company</h3>
            {[['/', 'For Schools'], ['/about', 'About'], ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/terms', 'Terms']].map(([href, l]) => (
              <a key={l} href={href} onClick={e => { e.preventDefault(); navigate(href); }}>{l}</a>
            ))}
          </div>

          <div>
            <h3>Contact</h3>
            <button type="button" className="ito-link-btn" onClick={onContact}>Get in Touch</button>
            <a href="mailto:optimusorien@gmail.com">optimusorien@gmail.com</a>
          </div>
        </div>

        <div className="ito-footer-bottom">
          <span>© 2026 Optimus Orien. All rights reserved.</span>
          <span>Built around care, not labels.</span>
        </div>
      </div>
    </footer>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function IndependentTeacherLanding({ authenticated }: IndependentTeacherLandingProps) {
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [cachedSettings] = useState<Record<string, string> | null>(() => readCachedIndependentTheme());
  const [landingReady, setLandingReady] = useState<boolean>(() => readCachedIndependentTheme() !== null);
  const [liveSettings, setLiveSettings] = useState<Record<string, string> | null>(null);

  const settings = liveSettings || cachedSettings || {};
  const landingColors = {
    primary: settings.independent_landing_primary_color || '#7C3AED',
    secondary: settings.independent_landing_secondary_color || '#0EA5E9',
  };

  const itoCss = useMemo(
    () => getLandingThemeCss(landingColors.primary, landingColors.secondary, INK),
    [landingColors.primary, landingColors.secondary]
  );

  useEffect(() => {
    document.title = 'Optimus Orien for Independent Teachers';
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setLandingReady(true);
    }, 2500);

    request<{ settings?: Record<string, string> }>('public/landing/?locale=en', {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' },
    })
      .then(({ settings: fetched }) => {
        if (cancelled || !fetched) return;
        setLiveSettings(fetched);
        writeCachedIndependentTheme(fetched);
      })
      .catch((error: unknown) => {
        console.warn('Could not load independent landing theme; using default colors:', error);
      })
      .finally(() => {
        window.clearTimeout(fallbackTimer);
        if (!cancelled) setLandingReady(true);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  const handleSelectPlan = (plan: string) => {
    try { localStorage.setItem('optimus_trial_plan', plan); } catch { /* storage unavailable */ }
    navigate(`/login?tab=register&plan=${encodeURIComponent(plan)}&mode=independent`);
  };

  if (!landingReady) {
    return (
      <div className="ito">
        <style>{itoCss}</style>
        <header className="ito-nav is-solid">
          <div className="ito-nav-inner">
            <button type="button" className="ito-brand" onClick={() => navigate('/independent-teachers')}>
              <span className="ito-wordmark" style={{ color: '#0A0A0A' }}>
                OPTIMUS <span style={{ color: '#475569' }}>ORIEN</span>
              </span>
              <span className="ito-tag" style={{ color: '#334155', background: '#f1f5f9', borderColor: '#cbd5e1' }}>
                Independent Teachers
              </span>
            </button>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="ito">
      <style>{itoCss}</style>

      <ITNavbar authenticated={authenticated} />

      <main>
        <section id="masthead" className="ito-hero">
          <ParticleField primaryColor={landingColors.primary} secondaryColor={landingColors.secondary} />
          <div className="ito-hero-inner">
            <h1>OPTIMUS ORIEN</h1>
            <p>
              Your complete private teaching workspace. Manage classes, students, marks, homework, and analytics — without being part of a school.
            </p>
            <div className="ito-hero-cta">
              <button type="button" className="ito-btn ito-btn-grad ito-btn-lg" onClick={() => handleSelectPlan('basic')}>
                For Independent Teachers <ArrowRight size={16} />
              </button>
              <button type="button" className="ito-btn ito-btn-outline ito-btn-lg" onClick={() => navigate('/')}>
                For Schools
              </button>
            </div>
          </div>
        </section>

        <FeaturesSection />
        <HowSection />
        <PortalsSection />
        <PricingSection onSelectPlan={handleSelectPlan} settings={settings} />
        <CloserAndFaq onSelectPlan={handleSelectPlan} onContact={() => setContactModalOpen(true)} />
      </main>

      <ITFooter onContact={() => setContactModalOpen(true)} />

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        locale="en"
      />
    </div>
  );
}
