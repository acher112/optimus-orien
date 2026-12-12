import React, { useEffect, useRef, useState } from 'react';
import { navigate } from '../navigation';
import './landing.css';

import ContactModal from './ContactModal';
import {
  AlertTriangle, ArrowRight, Award, BarChart3, Bell, BookOpen, Calendar, CheckCircle2,
  ClipboardList, Crown, FileText, GraduationCap, KeyRound, Menu, Minus, MessageSquare,
  Pause, Phone, Play, Plus, Send, Sparkles, Star, TrendingUp, Users, X,
} from 'lucide-react';

// ─── Theme (redesign palette) ──────────────────────────────────────────────────

const PRIMARY = '#7C3AED';
const SECONDARY = '#0EA5E9';
const INK = '#1E1B4B';
const GRADIENT = `linear-gradient(135deg, ${PRIMARY}, ${SECONDARY})`;

interface IndependentTeacherLandingProps {
  authenticated: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '').trim().replace('#', '');
  let r = 124, g = 58, b = 237;
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ─── Static content ────────────────────────────────────────────────────────────

type ModuleCat = 'all' | 'classroom' | 'parent' | 'analytics';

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
];

const MODULE_TABS: { id: ModuleCat; label: string }[] = [
  { id: 'all', label: 'All Modules' },
  { id: 'classroom', label: 'Classroom Ops' },
  { id: 'parent', label: 'Parent & Student Sync' },
  { id: 'analytics', label: 'Analytics' },
];

const CAT_TINT: Record<Exclude<ModuleCat, 'all'>, { bg: string; fg: string }> = {
  classroom: { bg: 'rgba(129,140,248,0.18)', fg: '#A5B4FC' },
  parent: { bg: 'rgba(251,146,60,0.18)', fg: '#FDBA74' },
  analytics: { bg: 'rgba(52,211,153,0.18)', fg: '#6EE7B7' },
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

// ─── Hero particle field ───────────────────────────────────────────────────────

function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const palette = [PRIMARY, SECONDARY, hexToRgba(PRIMARY, 0.78), hexToRgba(SECONDARY, 0.82)];
    const pointer = { x: -9999, y: -9999, on: false, down: false, vx: 0, vy: 0, held: 0 };
    const trail: { x: number; y: number; life: number }[] = [];
    const rings: { x: number; y: number; age: number }[] = [];
    let w = 0, h = 0, cx = 0, cy = 0, raf = 0, visible = true;

    interface P { a: number; r: number; s: number; sp: number; c: string; al: number; x: number; y: number; vx: number; vy: number }
    let ps: P[] = [];

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Centre the particles on the hero text block, not on the whole section
      const inner = host.querySelector<HTMLElement>('.ito-hero-inner');
      cx = w / 2;
      cy = inner ? inner.offsetTop + inner.offsetHeight / 2 : h / 2;
      const total = w < 768 ? 300 : 720;
      const golden = Math.PI * (3 - Math.sqrt(5));
      const maxR = Math.min(w, h) * 0.48;
      const minR = Math.min(w, h) * 0.09;
      ps = Array.from({ length: total }, (_, i) => {
        const rnd = (k: number) => { const v = Math.sin(i * k) * 43758.5453; return v - Math.floor(v); };
        const t = (i + 0.5) / total;
        const r = (minR + Math.sqrt(t) * maxR) * (0.86 + rnd(12.9898) * 0.28);
        const a = i * golden + (rnd(78.233) - 0.5) * 0.45;
        return {
          a, r,
          s: 1 + rnd(39.425) * 2,
          sp: (0.00022 + (1 - t) * 0.00042) * (reduce ? 0 : 1),
          c: palette[i % palette.length],
          al: Math.max(0.32, 1 - r / (maxR * 1.32)) * (0.5 + rnd(12.9898) * 0.4),
          x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, vx: 0, vy: 0,
        };
      });
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.a += p.sp * 16;
        const tx = cx + Math.cos(p.a) * p.r;
        const ty = cy + Math.sin(p.a) * p.r;
        let fx = (tx - p.x) * 0.04;
        let fy = (ty - p.y) * 0.04;
        let near = 0;
        if (pointer.on) {
          const dx = p.x - pointer.x, dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (pointer.down) {
            // Press & hold: dots are drawn into a swirling vortex that follows the drag
            if (d2 < 52900) {
              const d = Math.sqrt(d2) || 1;
              const k = 1 - d / 230;
              near = k;
              const ramp = Math.min(1, pointer.held / 14);
              fx += (-dx / d) * k * 1.5 * ramp + (-dy / d) * k * 1.9 * ramp;
              fy += (-dy / d) * k * 1.5 * ramp + (dx / d) * k * 1.9 * ramp;
              // carry dots along with the drag direction
              fx += pointer.vx * k * 0.22;
              fy += pointer.vy * k * 0.22;
            }
          } else if (d2 < 19600) {
            // Hover: dots gently move away
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / 140) * 2.2;
            near = (1 - d / 140) * 0.5;
            fx += (dx / d) * f;
            fy += (dy / d) * f;
          }
        }
        // Trail wake: dots near where you dragged get nudged and lit up
        for (let i = 0; i < trail.length; i += 2) {
          const t = trail[i];
          const dx = p.x - t.x, dy = p.y - t.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 4900) {
            const d = Math.sqrt(d2) || 1;
            const k = (1 - d / 70) * t.life;
            fx += (dx / d) * k * 0.55;
            fy += (dy / d) * k * 0.55;
            if (k > near) near = k;
          }
        }
        // Expanding shockwave rings from clicks
        for (const r of rings) {
          const dx = p.x - r.x, dy = p.y - r.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const rad = r.age * 9;
          const gap = Math.abs(d - rad);
          if (gap < 40) {
            const k = (1 - gap / 40) * Math.max(0, 1 - r.age / 46) * 3.2;
            fx += (dx / d) * k;
            fy += (dy / d) * k;
            if (k > near * 3) near = Math.min(1, k / 3);
          }
        }
        p.vx = (p.vx + fx) * 0.86;
        p.vy = (p.vy + fy) * 0.86;
        p.x += p.vx;
        p.y += p.vy;
        ctx.globalAlpha = Math.min(1, p.al + near * 0.5);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * (1 + near * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }
      drawEffects();
      ctx.globalAlpha = 1;
    };

    // Glowing wake line, press ripple and cursor halo
    const drawEffects = () => {
      pointer.vx *= 0.88;
      pointer.vy *= 0.88;
      if (pointer.down) pointer.held += 1;

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= 0.022;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].age += 1;
        if (rings[i].age > 46) rings.splice(i, 1);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i];
          const k = Math.min(a.life, b.life);
          ctx.globalAlpha = k * 0.35;
          ctx.strokeStyle = SECONDARY;
          ctx.lineWidth = 24 * k;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          ctx.globalAlpha = k * 0.85;
          ctx.strokeStyle = PRIMARY;
          ctx.lineWidth = 6 * k;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      for (const r of rings) {
        const k = 1 - r.age / 46;
        ctx.globalAlpha = k * 0.7;
        ctx.strokeStyle = PRIMARY;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.age * 9, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = k * 0.35;
        ctx.strokeStyle = SECONDARY;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.age * 9 * 0.82, 0, Math.PI * 2); ctx.stroke();
      }
      if (pointer.on && pointer.down) {
        const pulse = 1 + Math.sin(pointer.held * 0.25) * 0.12;
        const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 70 * pulse);
        g.addColorStop(0, hexToRgba(PRIMARY, 0.38));
        g.addColorStop(1, hexToRgba(SECONDARY, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 70 * pulse, 0, Math.PI * 2); ctx.fill();
      }
    };

    // One-off shockwave: blast nearby dots outward and start a ripple
    const burst = (x: number, y: number) => {
      rings.push({ x, y, age: 0 });
      for (const p of ps) {
        const dx = p.x - x, dy = p.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 62500) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / 250) * 16;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
    };

    const loop = () => {
      if (visible) draw();
      raf = requestAnimationFrame(loop);
    };

    build();
    if (reduce) draw(); else raf = requestAnimationFrame(loop);

    const toLocal = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onMove = (e: PointerEvent) => {
      const { x, y } = toLocal(e);
      if (pointer.on) {
        pointer.vx = pointer.vx * 0.5 + (x - pointer.x) * 0.5;
        pointer.vy = pointer.vy * 0.5 + (y - pointer.y) * 0.5;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.on = true;
      if (pointer.down) {
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(x - last.x, y - last.y) > 6) trail.push({ x, y, life: 1 });
        if (trail.length > 70) trail.shift();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if ((e.target as HTMLElement).closest('button, a, input, textarea, select')) return;
      const { x, y } = toLocal(e);
      pointer.x = x; pointer.y = y; pointer.on = true;
      pointer.down = true; pointer.held = 0; pointer.vx = 0; pointer.vy = 0;
      trail.push({ x, y, life: 1 });
      host.classList.add('is-down');
      burst(x, y);
      if (reduce) draw();
    };
    const onUp = (e: PointerEvent) => {
      if (!pointer.down) return;
      pointer.down = false;
      host.classList.remove('is-down');
      const { x, y } = toLocal(e);
      rings.push({ x, y, age: 14 });
      if (e.pointerType !== 'mouse') pointer.on = false;
    };
    const onLeave = (e: PointerEvent) => { if (!pointer.down) pointer.on = false; else if (e.pointerType !== 'mouse') pointer.on = false; };
    const onWindowMove = (e: PointerEvent) => { if (pointer.down && !host.contains(e.target as Node)) onMove(e); };
    const onResize = () => { build(); if (reduce) draw(); };
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(host);

    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    const innerEl = host.querySelector('.ito-hero-inner');
    if (innerEl) ro.observe(innerEl);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      io.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointermove', onWindowMove);
      host.classList.remove('is-down');
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ito-canvas" aria-hidden="true" />;
}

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
              <div className="ito-note" style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.09), rgba(14,165,233,0.09))', borderColor: hexToRgba(PRIMARY, 0.22) }}>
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
                { v: '12 Tools', l: 'Unified studio' },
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
            <span className="ito-pill ito-pill-dark">12 Integrated Modules</span>
            <h3>One Studio. Twelve Powerful Modules.</h3>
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

function PricingSection({ onSelectPlan }: { onSelectPlan: (plan: string) => void }) {
  const [currency, setCurrency] = useState<'PKR' | 'USD'>('PKR');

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
              style={{ background: currency === 'USD' ? GRADIENT : hexToRgba(PRIMARY, 0.24) }}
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
            const price = currency === 'PKR' ? `Rs ${plan.pricePkr}` : `$${plan.priceUsd.toFixed(2)}`;
            const equivalent = currency === 'PKR' ? `≈ $${plan.priceUsd.toFixed(2)} USD / month` : `≈ Rs ${plan.pricePkr} PKR / month`;
            return (
              <article key={plan.id} className={`ito-plan${plan.isPremium ? ' premium' : ''}`}>
                <div className="ito-plan-top">
                  <span className="ito-plan-badge">{plan.isPremium ? <Crown size={13} /> : <Sparkles size={13} />} {plan.badge}</span>
                  <small>{plan.tagline}</small>
                </div>
                <div className="ito-price">{price}<span> / month</span></div>
                <p className="ito-equiv">{equivalent}</p>
                <div className="ito-meter">
                  <div className="ito-progress"><i style={{ width: plan.meter, background: GRADIENT }} /></div>
                  <span>{plan.capLabel}</span>
                </div>
                <ul>
                  {plan.features.map(f => (
                    <li key={f}><CheckCircle2 size={15} color={plan.isPremium ? SECONDARY : PRIMARY} strokeWidth={2.5} /> {f}</li>
                  ))}
                </ul>
                <button type="button" className={`ito-btn ${plan.isPremium ? 'ito-btn-grad' : 'ito-btn-dark'}`} onClick={() => onSelectPlan(plan.plan)}>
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

  useEffect(() => {
    document.title = 'Optimus Orien for Independent Teachers';
    window.scrollTo(0, 0);
  }, []);

  const handleSelectPlan = (plan: string) => {
    try { localStorage.setItem('optimus_trial_plan', plan); } catch { /* storage unavailable */ }
    navigate(`/login?tab=register&plan=${encodeURIComponent(plan)}&mode=independent`);
  };

  return (
    <div className="ito">
      <style>{ITO_CSS}</style>

      <ITNavbar authenticated={authenticated} />

      <main>
        <section id="masthead" className="ito-hero">
          <ParticleField />
          <div className="ito-hero-inner">
            <span className="ito-pill ito-pill-hero"><GraduationCap size={14} color={PRIMARY} /> Independent Teacher System</span>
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
            <small>No credit card required · Full access during trial · Cancel anytime</small>
          </div>
        </section>

        <FeaturesSection />
        <HowSection />
        <PortalsSection />
        <PricingSection onSelectPlan={handleSelectPlan} />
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

// ─── Styles (every selector is scoped under .ito so no other page is affected) ─

const ITO_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.ito { --p:${PRIMARY}; --s:${SECONDARY}; --ink:${INK}; --grad:${GRADIENT};
  font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif; color:#475569; background:#fff; overflow-x:hidden; min-height:100vh; }
.ito *, .ito *::before, .ito *::after { box-sizing:border-box; }
.ito h1,.ito h2,.ito h3,.ito h4 { font-family:'Outfit',system-ui,sans-serif; color:var(--ink); margin:0; }
.ito p { margin:0; }
.ito button { font-family:inherit; cursor:pointer; }
.ito section[id] { scroll-margin-top:72px; }
.ito .ito-wrap { max-width:1280px; margin:0 auto; padding:0 clamp(1rem,3vw,2rem); }

/* Buttons & pills */
.ito .ito-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:1.5px solid transparent; border-radius:999px; padding:13px 26px; font-size:14.5px; font-weight:700; white-space:nowrap; transition:transform .18s ease, box-shadow .18s ease, background .18s ease; }
.ito .ito-btn:hover { transform:translateY(-2px); }
.ito .ito-btn-sm { padding:8px 16px; font-size:13px; }
.ito .ito-btn-lg { padding:15px 30px; font-size:15px; }
.ito .ito-btn-grad { background:var(--grad); color:#fff; box-shadow:0 10px 24px -6px ${hexToRgba(PRIMARY, 0.45)}; }
.ito .ito-btn-dark { background:var(--ink); color:#fff; }
.ito .ito-btn-ghost { background:#fff; color:#475569; border-color:#e2e8f0; }
.ito .ito-btn-outline { background:rgba(255,255,255,.92); color:var(--ink); border-color:${hexToRgba(PRIMARY, 0.35)}; }
.ito .ito-btn-soft { background:${hexToRgba(PRIMARY, 0.1)}; color:var(--p); }
.ito .ito-btn-light { background:#fff; color:var(--ink); }
.ito .ito-btn-ok { background:#ECFDF5; color:#047857; border-color:#A7F3D0; }
.ito .ito-pill { display:inline-flex; align-items:center; gap:8px; align-self:flex-start; background:#f4f4f5; border:1px solid #e4e4e7; color:#52525b; border-radius:999px; padding:6px 14px; font-size:11px; font-weight:700; letter-spacing:.16em; text-transform:uppercase; }
.ito .ito-pill-dark { background:rgba(255,255,255,.08); border-color:rgba(255,255,255,.15); color:#cbd5e1; align-self:center; }
.ito .ito-pill-hero { background:${hexToRgba(PRIMARY, 0.08)}; border-color:${hexToRgba(PRIMARY, 0.25)}; color:var(--ink); align-self:center; }

/* Navbar */
.ito .ito-nav { position:fixed; top:0; left:0; width:100%; z-index:200; transition:background .3s ease, box-shadow .3s ease; }
.ito .ito-nav.is-solid { background:rgba(255,255,255,.96); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); box-shadow:0 1px 0 #e2e8f0, 0 4px 20px rgba(15,23,42,.06); }
.ito .ito-nav-inner { max-width:1280px; margin:0 auto; padding:0 clamp(1rem,3vw,2rem); height:68px; display:flex; align-items:center; justify-content:space-between; gap:16px; }
.ito .ito-brand { display:flex; align-items:center; gap:10px; background:none; border:none; padding:0; }
.ito .ito-wordmark { font-family:'Outfit',sans-serif; font-size:20px; font-weight:800; letter-spacing:.02em; color:#0A0A0A; white-space:nowrap; }
.ito .ito-wordmark span { color:var(--p); }
.ito .ito-tag { font-size:10.5px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--ink); background:${hexToRgba(PRIMARY, 0.1)}; border:1px solid ${hexToRgba(PRIMARY, 0.3)}; border-radius:999px; padding:3px 9px; white-space:nowrap; }
.ito .ito-links { display:flex; align-items:center; gap:2px; }
.ito .ito-links button { background:none; border:none; font-size:13.5px; font-weight:600; color:#475569; padding:8px 12px; border-radius:999px; transition:color .2s, background .2s; }
.ito .ito-links button:hover { color:var(--ink); background:rgba(30,27,75,.06); }
.ito .ito-nav-actions { display:flex; align-items:center; gap:8px; }
.ito .ito-switch { background:none; border:none; font-size:13px; font-weight:600; color:#475569; padding:8px 10px; white-space:nowrap; }
.ito .ito-switch:hover { color:var(--ink); }
.ito .ito-burger { display:none; background:none; border:none; padding:8px; }
.ito .ito-mobile-menu { background:#fff; border-top:1px solid #e2e8f0; padding:.75rem clamp(1rem,3vw,2rem) 1.25rem; display:flex; flex-direction:column; gap:2px; }
.ito .ito-mobile-menu button { background:none; border:none; text-align:left; font-size:15px; font-weight:600; color:var(--ink); padding:11px 0; border-bottom:1px solid #f1f5f9; }
.ito .ito-mobile-menu .ito-btn { margin-top:10px; border-bottom:none; text-align:center; color:#fff; }

/* Hero */
.ito .ito-hero { position:relative; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#fff; overflow:hidden; padding:84px 1rem 84px; }
.ito .ito-hero { cursor:grab; user-select:none; -webkit-user-select:none; touch-action:pan-y; }
.ito .ito-hero.is-down { cursor:grabbing; }
.ito .ito-hero::after { transition:opacity .25s ease; }
.ito .ito-hero.is-down::after { opacity:.25; }
.ito .ito-canvas { position:absolute; inset:0; width:100%; height:100%; }
.ito .ito-hero::after { content:''; position:absolute; inset:0; background:radial-gradient(ellipse 52% 46% at 50% 50%, rgba(255,255,255,.92) 0%, rgba(255,255,255,.6) 55%, transparent 100%); pointer-events:none; }
.ito .ito-hero-inner { position:relative; z-index:2; text-align:center; max-width:780px; display:flex; flex-direction:column; align-items:center; gap:22px; }
.ito .ito-hero h1 { font-size:clamp(2.6rem,7vw,5.2rem); font-weight:700; letter-spacing:.05em; line-height:1.02; color:#0A0A0A; }
.ito .ito-hero p { font-size:clamp(1rem,2vw,1.18rem); line-height:1.65; max-width:600px; font-weight:500; }
.ito .ito-hero-cta { display:flex; gap:12px; flex-wrap:wrap; justify-content:center; }
.ito .ito-hero small { font-size:12.5px; color:#94a3b8; font-weight:600; }

/* Sections */
.ito .ito-section { padding:clamp(4rem,7vw,7rem) 0; }
.ito .ito-section-white { background:#fff; }
.ito .ito-section-grey { background:#FAFAFC; border-top:1px solid #f1f5f9; border-bottom:1px solid #f1f5f9; }
.ito .ito-center { text-align:center; max-width:760px; margin:0 auto 2.5rem; display:flex; flex-direction:column; align-items:center; gap:14px; }
.ito .ito-center .ito-pill { align-self:center; }
.ito .ito-h2 { font-size:clamp(1.9rem,4vw,3rem); font-weight:800; letter-spacing:-.025em; line-height:1.1; }
.ito .ito-lead { font-size:clamp(1rem,1.4vw,1.075rem); line-height:1.7; color:#475569; max-width:620px; }
.ito .ito-bar { height:6px; width:96px; border-radius:999px; background:var(--grad); }
.ito .ito-stack { display:flex; flex-direction:column; gap:20px; }
.ito .ito-grad-text { background:var(--grad); -webkit-background-clip:text; background-clip:text; color:transparent; }
.ito .ito-split { display:grid; grid-template-columns:1fr 1fr; gap:clamp(2rem,4vw,3.5rem); align-items:center; margin-bottom:clamp(3rem,6vw,5rem); }
.ito .ito-two { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.ito .ito-note { border:1px solid; border-radius:18px; padding:16px; }
.ito .ito-note h3 { font-size:14px; font-weight:700; display:flex; align-items:center; gap:8px; margin-bottom:6px; }
.ito .ito-note p { font-size:12.5px; line-height:1.55; }
.ito .ito-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
.ito .ito-stats div { background:#F8FAFC; border:1px solid #e2e8f0; border-radius:16px; padding:12px 14px; display:flex; flex-direction:column; gap:2px; }
.ito .ito-stats b { font-family:'Outfit',sans-serif; font-size:17px; font-weight:800; }
.ito .ito-stats span { font-size:11px; font-weight:600; color:#64748b; }

/* Shared bits */
.ito .ito-progress { height:8px; border-radius:999px; background:#EEF2F7; overflow:hidden; }
.ito .ito-progress i { display:block; height:100%; border-radius:inherit; transition:width .4s ease; }

/* Studio preview */
.ito .ito-preview { border-radius:28px; padding:10px; background:linear-gradient(135deg,#f1f5f9,#fff,#f1f5f9); border:1px solid #e2e8f0; box-shadow:0 24px 60px -15px rgba(15,23,42,.12); }
.ito .ito-preview-bar { display:flex; align-items:center; gap:6px; padding:10px 12px; }
.ito .ito-preview-bar .dot { width:10px; height:10px; border-radius:50%; }
.ito .ito-preview-title { margin-left:8px; font-size:12px; font-weight:700; color:#64748b; }
.ito .ito-preview-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; padding:4px; }
.ito .ito-card { background:#fff; border:1px solid #e2e8f0; border-radius:20px; padding:16px; display:flex; flex-direction:column; gap:12px; }
.ito .ito-card-wide { grid-column:1 / -1; flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap; }
.ito .ito-card-head { display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12px; font-weight:700; color:var(--ink); }
.ito .ito-card-head > span { display:inline-flex; align-items:center; gap:6px; }
.ito .ito-card-head b { font-family:'Outfit',sans-serif; font-size:18px; }
.ito .ito-att-list { display:flex; flex-direction:column; gap:6px; }
.ito .ito-att { display:flex; align-items:center; justify-content:space-between; gap:8px; border:1px solid #e2e8f0; background:#F8FAFC; border-radius:12px; padding:8px 10px; font-size:12.5px; font-weight:600; color:#334155; text-align:left; transition:all .2s; }
.ito .ito-att em { font-style:normal; font-size:11px; font-weight:700; color:#B45309; }
.ito .ito-att.on { background:#F5F3FF; border-color:#DDD6FE; }
.ito .ito-att.on em { color:#6D28D9; }
.ito .ito-dots { display:flex; gap:5px; }
.ito .ito-dots button { width:8px; height:8px; padding:0; border-radius:50%; border:none; background:#CBD5E1; transition:all .2s; }
.ito .ito-dots button.on { background:var(--p); transform:scale(1.25); }
.ito .ito-slip { border:1.5px dashed #C4B5FD; background:#FAF8FF; border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:6px; }
.ito .ito-slip strong { font-size:13.5px; color:var(--ink); }
.ito .ito-slip small { font-size:11px; color:#64748b; margin-bottom:4px; }
.ito .ito-slip-row { display:flex; justify-content:space-between; align-items:center; font-size:11.5px; }
.ito .ito-slip code { font-family:'JetBrains Mono',ui-monospace,monospace; font-size:12px; font-weight:600; color:var(--ink); background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:2px 8px; }

/* Dark showcase */
.ito .ito-dark { border-radius:28px; padding:clamp(2rem,5vw,4rem) clamp(1.25rem,4vw,3rem); background:linear-gradient(180deg,#000 0%,#1e1244 100%); box-shadow:0 25px 50px -12px rgba(30,18,68,.42); }
.ito .ito-dark-head { max-width:720px; margin:0 auto 2rem; text-align:center; display:flex; flex-direction:column; align-items:center; gap:14px; }
.ito .ito-dark-head h3 { color:#fff; font-size:clamp(1.8rem,3.6vw,2.7rem); font-weight:600; letter-spacing:-.025em; }
.ito .ito-dark-head p { color:#aeb1b8; font-size:15px; line-height:1.6; }
.ito .ito-tabs { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; width:fit-content; max-width:100%; margin:0 auto 2rem; padding:6px; border-radius:999px; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.15); }
.ito .ito-tabs button { border:none; background:transparent; color:#cbd5e1; font-size:13px; font-weight:600; padding:9px 18px; border-radius:999px; transition:all .2s; }
.ito .ito-tabs button:hover { color:#fff; }
.ito .ito-tabs button.on { background:var(--grad); color:#fff; box-shadow:0 4px 16px ${hexToRgba(PRIMARY, 0.45)}; }
.ito .ito-tabs-light { background:#F1F5F9; border-color:#e2e8f0; margin-bottom:2rem; }
.ito .ito-tabs-light button { color:#475569; }
.ito .ito-tabs-light button:hover { color:var(--ink); }
.ito .ito-modules { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:14px; }
.ito .ito-module { background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.12); border-radius:20px; padding:20px; display:flex; flex-direction:column; gap:10px; transition:transform .2s, background .2s; }
.ito .ito-module:hover { transform:translateY(-3px); background:rgba(255,255,255,.08); }
.ito .ito-module-icon { width:38px; height:38px; border-radius:12px; display:inline-flex; align-items:center; justify-content:center; }
.ito .ito-module h4 { color:#fff; font-size:15.5px; font-weight:700; }
.ito .ito-module p { color:#aeb1b8; font-size:13px; line-height:1.55; }

/* How it works */
.ito .ito-how { display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:clamp(1.5rem,3vw,2.5rem); align-items:stretch; }
.ito .ito-steps { display:flex; flex-direction:column; gap:10px; }
.ito .ito-steps > button:not(.ito-play) { display:flex; align-items:center; gap:14px; text-align:left; background:#fff; border:1px solid #e2e8f0; border-radius:18px; padding:14px 16px; transition:all .2s; }
.ito .ito-steps > button.on { border-color:${hexToRgba(PRIMARY, 0.4)}; box-shadow:0 10px 28px -12px ${hexToRgba(PRIMARY, 0.4)}; }
.ito .ito-steps .num { width:38px; height:38px; border-radius:12px; background:#F1F5F9; color:#64748b; font-family:'Outfit',sans-serif; font-weight:800; font-size:14px; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
.ito .ito-steps .txt b { font-family:'Outfit',sans-serif; font-size:16px; color:var(--ink); }
.ito .ito-play { align-self:flex-start; display:inline-flex; align-items:center; gap:8px; background:none; border:none; color:#64748b; font-size:13px; font-weight:700; padding:8px 4px; }
.ito .ito-how-panel { background:#fff; border:1px solid #e2e8f0; border-radius:28px; padding:clamp(1.5rem,3vw,2.5rem); display:flex; flex-direction:column; gap:14px; box-shadow:0 20px 50px -20px rgba(15,23,42,.12); animation:itoIn .3s ease; }
.ito .ito-how-num { width:46px; height:46px; border-radius:14px; color:#fff; font-family:'Outfit',sans-serif; font-weight:800; display:inline-flex; align-items:center; justify-content:center; }
.ito .ito-how-panel h3 { font-size:clamp(1.4rem,2.6vw,2rem); font-weight:800; }
.ito .ito-how-panel > p { font-size:15px; line-height:1.65; }
.ito .ito-how-progress { margin-top:auto; }
.ito .ito-sv { background:#F8FAFC; border:1px solid #e2e8f0; border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:10px; font-size:13px; }
.ito .ito-sv b { color:var(--ink); font-size:13.5px; }
.ito .ito-sv small { color:#64748b; font-size:12px; font-weight:600; }
.ito .ito-sv .chips { display:flex; flex-wrap:wrap; gap:8px; }
.ito .ito-sv .chips span { background:#F5F3FF; color:#6D28D9; border:1px solid #DDD6FE; border-radius:999px; padding:5px 12px; font-weight:700; font-size:12px; }
.ito .ito-sv .row { display:flex; align-items:center; justify-content:space-between; gap:8px; font-weight:600; color:#334155; }
.ito .ito-sv .row em { font-style:normal; display:inline-flex; align-items:center; gap:4px; color:#059669; font-size:12px; font-weight:700; }
.ito .ito-sv code { font-family:'JetBrains Mono',ui-monospace,monospace; background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:2px 8px; font-size:12px; }
.ito .ito-sv .dots { display:flex; gap:6px; }
.ito .ito-sv .dots i { width:22px; height:22px; border-radius:7px; background:#FDE68A; }
.ito .ito-sv .dots i.on { background:#C4B5FD; }
.ito .ito-sv .bars { display:flex; align-items:flex-end; gap:10px; height:84px; }
.ito .ito-sv .bars i { flex:1; border-radius:8px 8px 3px 3px; opacity:.9; }
@keyframes itoIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }

/* Portals */
.ito .ito-portal { display:grid; grid-template-columns:1fr 1fr; gap:clamp(1.5rem,4vw,3.5rem); align-items:center; animation:itoIn .3s ease; }
.ito .ito-funcs { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:12px; }
.ito .ito-funcs li { display:flex; gap:12px; align-items:flex-start; }
.ito .ito-funcs .ico { width:34px; height:34px; border-radius:11px; background:${hexToRgba(PRIMARY, 0.1)}; color:var(--p); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
.ito .ito-funcs b { font-family:'Outfit',sans-serif; color:var(--ink); font-size:15px; }
.ito .ito-funcs p { font-size:13.5px; line-height:1.55; margin-top:2px; }
.ito .ito-mock { background:linear-gradient(135deg,rgba(124,58,237,.07),rgba(14,165,233,.07)); border:1px solid ${hexToRgba(PRIMARY, 0.18)}; border-radius:28px; padding:clamp(1rem,2.5vw,1.75rem); display:flex; flex-direction:column; gap:14px; }
.ito .ito-mock-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
.ito .ito-mock-stats-3 { grid-template-columns:repeat(3,1fr); }
.ito .ito-mock-stats div { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:12px; display:flex; flex-direction:column; gap:2px; }
.ito .ito-mock-stats b { font-family:'Outfit',sans-serif; font-size:20px; color:var(--p); }
.ito .ito-mock-stats span { font-size:11px; font-weight:600; color:#64748b; }
.ito .ito-mock-list { display:flex; flex-direction:column; gap:8px; }
.ito .ito-mock-row { display:grid; grid-template-columns:110px 1fr auto; align-items:center; gap:12px; background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:12px 14px; font-size:13px; font-weight:600; color:#334155; }
.ito .ito-mock-row em { font-style:normal; font-size:11.5px; font-weight:700; color:#64748b; }
.ito .ito-mock-row.flag { background:#FFFBEB; border-color:#FDE68A; }
.ito .ito-mock-row.flag em { color:#B45309; }
.ito .ito-task { display:flex; align-items:center; gap:10px; background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:12px 14px; text-align:left; font-size:13px; font-weight:600; color:#334155; }
.ito .ito-task .box { width:20px; height:20px; border-radius:6px; border:2px solid #CBD5E1; display:inline-flex; align-items:center; justify-content:center; color:#fff; flex-shrink:0; }
.ito .ito-task.done .box { background:var(--grad); border-color:transparent; }
.ito .ito-task.done .t { text-decoration:line-through; color:#94a3b8; }
.ito .ito-task .t { flex:1; }
.ito .ito-task em { font-style:normal; font-size:11.5px; color:#64748b; font-weight:700; white-space:nowrap; }

/* Pricing */
.ito .ito-pricing { display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:clamp(2rem,4vw,3.5rem); align-items:start; }
.ito .ito-pricing-intro { position:sticky; top:96px; display:flex; flex-direction:column; gap:20px; }
.ito .ito-currency { display:inline-flex; align-items:center; gap:12px; }
.ito .ito-currency > button:not(.switch) { background:none; border:none; font-size:14px; font-weight:700; color:#a1a1aa; padding:0; }
.ito .ito-currency > button:not(.switch).on { color:var(--p); }
.ito .ito-currency .switch { position:relative; width:52px; height:28px; border-radius:999px; border:none; padding:0; transition:background .2s; }
.ito .ito-currency .switch i { position:absolute; top:3px; left:3px; width:22px; height:22px; border-radius:50%; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.2); transition:transform .25s; }
.ito .ito-currency .switch i.right { transform:translateX(24px); }
.ito .ito-checks { list-style:none; margin:0; padding:18px; display:flex; flex-direction:column; gap:10px; background:#fff; border:1px solid #e2e8f0; border-radius:20px; font-size:13.5px; font-weight:600; color:#334155; }
.ito .ito-checks li { display:flex; gap:10px; align-items:center; }
.ito .ito-plans { display:grid; grid-template-columns:1fr 1fr; gap:18px; }
.ito .ito-plan { background:#fff; border:1px solid #e2e8f0; border-radius:26px; padding:clamp(1.25rem,2.5vw,2rem); display:flex; flex-direction:column; gap:14px; box-shadow:0 12px 32px -16px rgba(15,23,42,.14); }
.ito .ito-plan.premium { border:2px solid transparent; background:linear-gradient(#fff,#fff) padding-box, var(--grad) border-box; box-shadow:0 30px 70px -24px ${hexToRgba(PRIMARY, 0.4)}; }
.ito .ito-plan-top { display:flex; flex-direction:column; gap:8px; }
.ito .ito-plan-badge { align-self:flex-start; display:inline-flex; align-items:center; gap:6px; background:${hexToRgba(PRIMARY, 0.1)}; color:var(--p); border:1px solid ${hexToRgba(PRIMARY, 0.28)}; border-radius:999px; padding:5px 12px; font-size:11px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; }
.ito .ito-plan-top small { font-size:12.5px; color:#64748b; font-weight:600; }
.ito .ito-price { font-family:'Outfit',sans-serif; font-size:clamp(2.4rem,4vw,3.25rem); font-weight:800; letter-spacing:-.04em; line-height:1; color:#0f172a; }
.ito .ito-price span { font-family:'Plus Jakarta Sans',sans-serif; font-size:13.5px; font-weight:600; letter-spacing:0; color:#64748b; }
.ito .ito-equiv { font-size:12.5px; color:#94a3b8; margin-top:-6px; }
.ito .ito-meter { display:flex; flex-direction:column; gap:6px; font-size:12px; font-weight:700; color:#475569; }
.ito .ito-plan ul { list-style:none; margin:0; padding:16px 0 0; border-top:1px solid #f1f5f9; display:flex; flex-direction:column; gap:10px; flex:1; }
.ito .ito-plan li { display:flex; gap:10px; align-items:center; font-size:13.5px; color:#334155; }
.ito .ito-plan li svg { flex-shrink:0; }

/* Closer */
.ito .ito-closer { max-width:960px; margin:0 auto; text-align:center; align-items:center; display:flex; flex-direction:column; gap:20px; border-radius:30px; padding:clamp(2rem,5vw,4rem) clamp(1.25rem,4vw,3rem); background:linear-gradient(135deg,rgba(124,58,237,.09),rgba(14,165,233,.09)); border:1px solid ${hexToRgba(PRIMARY, 0.24)}; }
.ito .ito-closer .ito-pill { align-self:center; background:#fff; }
.ito .ito-closer-points { display:flex; flex-wrap:wrap; gap:10px 24px; justify-content:center; font-size:13.5px; font-weight:700; color:#0f172a; }
.ito .ito-closer-points span { display:inline-flex; align-items:center; gap:6px; }

/* FAQ */
.ito .ito-faq { background:#110d1e; padding:clamp(4rem,7vw,7rem) 0; }
.ito .ito-center-dark h2 { color:#fff; }
.ito .ito-center-dark .ito-lead { color:#aeb1b8; }
.ito .ito-faq-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr)); gap:12px; align-items:start; max-width:1100px; margin:0 auto; }
.ito .ito-faq-item { background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.1); border-radius:18px; transition:background .2s, border-color .2s; }
.ito .ito-faq-item:hover { background:rgba(255,255,255,.07); }
.ito .ito-faq-item.open { border-color:${hexToRgba(SECONDARY, 0.45)}; }
.ito .ito-faq-item button { width:100%; background:none; border:none; display:flex; align-items:center; justify-content:space-between; gap:16px; text-align:left; color:#fff; font-size:15px; font-weight:700; padding:18px 20px; }
.ito .ito-faq-item p { color:#aeb1b8; font-size:14px; line-height:1.7; padding:0 20px 18px; }
.ito .ito-faq-foot { display:flex; align-items:center; justify-content:center; gap:14px; flex-wrap:wrap; margin-top:2rem; color:#cbd5e1; font-weight:600; font-size:14px; }

/* Footer */
.ito .ito-footer { background:#fff; border-top:1px solid #e2e8f0; padding:clamp(2.5rem,5vw,4rem) 0 1.5rem; }
.ito .ito-footer-grid { display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:2rem; margin-bottom:2rem; }
.ito .ito-footer-grid p { font-size:13.5px; color:#64748b; line-height:1.6; margin:8px 0 16px; max-width:260px; }
.ito .ito-wordmark-footer { font-size:20px; color:var(--ink); }
.ito .ito-footer-btns { display:flex; gap:8px; flex-wrap:wrap; }
.ito .ito-footer h3 { font-size:12px; font-weight:700; color:#94a3b8; letter-spacing:.1em; text-transform:uppercase; margin-bottom:14px; }
.ito .ito-footer a, .ito .ito-link-btn { display:block; background:none; border:none; padding:0; margin-bottom:8px; font-size:13.5px; font-weight:500; color:#64748b; text-decoration:none; text-align:left; transition:color .2s; }
.ito .ito-footer a:hover, .ito .ito-link-btn:hover { color:var(--ink); }
.ito .ito-footer-bottom { border-top:1px solid #f1f5f9; padding-top:1.25rem; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:13px; color:#94a3b8; }

/* Responsive */
@media (max-width:1024px) {
  .ito .ito-split, .ito .ito-portal, .ito .ito-how, .ito .ito-pricing { grid-template-columns:1fr; }
  .ito .ito-pricing-intro { position:static; }
  .ito .ito-footer-grid { grid-template-columns:1fr 1fr; }
}
@media (max-width:900px) {
  .ito .ito-links, .ito .ito-nav-actions { display:none; }
  .ito .ito-burger { display:flex; }
}
@media (max-width:720px) {
  .ito .ito-plans, .ito .ito-two { grid-template-columns:1fr; }
  .ito .ito-stats, .ito .ito-mock-stats { grid-template-columns:repeat(2,1fr); }
  .ito .ito-mock-stats-3 { grid-template-columns:repeat(3,1fr); }
  .ito .ito-mock-row { grid-template-columns:90px 1fr auto; }
  .ito .ito-preview-grid { grid-template-columns:1fr; }
  .ito .ito-tabs { border-radius:22px; }
}
@media (max-width:480px) {
  .ito .ito-tag { display:none; }
  .ito .ito-footer-grid { grid-template-columns:1fr; }
  .ito .ito-hero-cta .ito-btn { width:100%; }
}
@media (prefers-reduced-motion: reduce) {
  .ito *, .ito *::before, .ito *::after { animation:none !important; transition:none !important; }
}
`;
