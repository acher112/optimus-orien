import React, { useEffect, useState, useRef, useCallback } from 'react';
import { navigate } from '../navigation';
import './landing.css';

import VortexAnimation from './VortexAnimation';
import ContactModal from './ContactModal';
import {
  ArrowRight, BookOpen, Users, Award, Calendar, CheckCircle2,
  Sparkles, MessageSquare, BarChart3, FileText, Bell, Star,
  ClipboardList, GraduationCap, TrendingUp, Phone, ChevronDown,
  Plus, Minus, Menu, X, Palette,
} from 'lucide-react';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface IndependentTeacherLandingProps {
  authenticated: boolean;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '').trim().replace('#', '');
  let r = 128, g = 255, b = 255;
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function readCSSVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

// ─── Static Content ────────────────────────────────────────────────────────────

const ALL_MODULES = [
  { icon: <BookOpen size={18} />,   title: 'Class & Subject Manager',   desc: 'Create classes, add subjects, manage each as its own classroom.',       cat: 'classroom' },
  { icon: <Users size={18} />,      title: 'Student Enrolment',          desc: 'Auto-generate login credentials and share via WhatsApp in one tap.',    cat: 'classroom' },
  { icon: <ClipboardList size={18}/>, title: 'Attendance Register',      desc: 'Mark daily attendance in seconds. Works offline and auto-syncs.',        cat: 'classroom' },
  { icon: <FileText size={18} />,   title: 'Homework Studio',            desc: 'Assign homework with due dates, files, and total points. Track missing submissions.', cat: 'classroom' },
  { icon: <Award size={18} />,      title: 'Marks & Assessment Grid',    desc: 'Enter marks per student in a clean grid. Publish results to portals.', cat: 'classroom' },
  { icon: <Bell size={18} />,       title: 'Announcements Noticeboard',  desc: 'Publish notices to specific classes. Students see them instantly.',     cat: 'parent' },
  { icon: <MessageSquare size={18}/>, title: 'Doubt Board Q&A',          desc: 'Students post doubts; you respond from the workspace.',                 cat: 'parent' },
  { icon: <Calendar size={18} />,   title: 'Parent Meeting Manager',     desc: 'Publish available time slots; parents book directly.',                  cat: 'parent' },
  { icon: <Phone size={18} />,      title: 'WhatsApp Login Slip',        desc: "Share a student's login slip directly via WhatsApp with one tap.",      cat: 'parent' },
  { icon: <BarChart3 size={18} />,  title: 'Visual Class Analytics',     desc: 'Attendance rates, submission rates, and mastery trends per student.',   cat: 'analytics' },
  { icon: <Star size={18} />,       title: 'Stickers & Behaviour Notes', desc: 'Award digital stickers; record behaviour observations per student.',    cat: 'analytics' },
  { icon: <TrendingUp size={18} />, title: 'Performance Trends',         desc: 'Track individual student growth across assessments over time.',          cat: 'analytics' },
];

type ModuleCat = 'all' | 'classroom' | 'parent' | 'analytics';

const MODULE_TABS: { id: ModuleCat; label: string }[] = [
  { id: 'all',       label: 'All' },
  { id: 'classroom', label: 'Classroom Ops' },
  { id: 'parent',    label: 'Parent & Student Sync' },
  { id: 'analytics', label: 'Analytics' },
];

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
    color: '#1E1B4B',
    functions: [
      { icon: <BookOpen size={16} />,   title: 'Class & Subject Dashboard', desc: 'See all your classes and subjects at a glance. Jump into any subject workspace in one click.' },
      { icon: <BarChart3 size={16} />,  title: 'Live Classroom Analytics',  desc: 'Monitor attendance rates, homework submission rates, assessment averages, and at-risk students in real time.' },
      { icon: <Award size={16} />,      title: 'Marks Entry Grid',          desc: 'Enter marks for all students in a clean spreadsheet-style grid. Publish to student portals when ready.' },
      { icon: <FileText size={16} />,   title: 'Homework Studio',           desc: 'Create, assign, and track homework across all classrooms. Flag missing submissions automatically.' },
    ],
  },
  {
    id: 'student',
    label: 'Student Portal',
    badge: 'Student Experience',
    summary: 'Your students get their own personal portal — a clean dashboard showing their progress, tasks, and schedule.',
    color: '#0e7490',
    functions: [
      { icon: <TrendingUp size={16} />,   title: 'Personal Dashboard',   desc: 'Students see their overall average, attendance rate, upcoming homework, and recent marks on one screen.' },
      { icon: <Star size={16} />,         title: 'Grades & Progress',    desc: 'View marks per assessment, subject averages, and performance trends over time.' },
      { icon: <ClipboardList size={16} />, title: 'Homework Board',       desc: 'Students see all assigned homework with due dates. Submit answers or file uploads directly from the portal.' },
      { icon: <Bell size={16} />,         title: 'Announcements & Doubts', desc: 'Read teacher announcements and post doubts — the teacher is notified instantly.' },
    ],
  },
];

const PRICING_PLANS = [
  {
    id: 'basic',
    badge: 'Basic Plan',
    pricePkr: 399,
    priceUsd: 1.45,
    cap: '50',
    capLabel: 'Up to 50 students',
    color: '#1E1B4B',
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
    cap: 'Unlimited',
    capLabel: 'Unlimited students',
    color: '#7C3AED',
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
  { q: 'Can parents see the student portal?', a: "Students share their login credentials with their parents. The same portal login gives access to grades, attendance, homework, and announcements." },
  { q: 'Does it work offline?', a: 'Attendance marking works offline. Changes are saved locally on your device and automatically synced to the cloud when your internet connection is restored.' },
];

// ─── Sub-components ────────────────────────────────────────────────────────────

// Sticky navbar
function ITNavbar({ authenticated, onContact, primaryColor }: { authenticated: boolean; onContact: () => void; primaryColor: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header style={{
      position: 'fixed', top: 0, left: 0, width: '100%', zIndex: 200,
      background: scrolled ? 'rgba(255,255,255,0.97)' : 'transparent',
      backdropFilter: scrolled ? 'blur(16px)' : 'none',
      WebkitBackdropFilter: scrolled ? 'blur(16px)' : 'none',
      boxShadow: scrolled ? '0 1px 0 #e2e8f0, 0 4px 20px rgba(15,23,42,0.06)' : 'none',
      transition: 'all 0.3s ease',
    }}>
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 2rem', height: 68, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Logo */}
        <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: "'Outfit', sans-serif", fontSize: 20, fontWeight: 800, color: '#1E1B4B', letterSpacing: '-0.3px' }}>
            OPTIMUS <span style={{ color: primaryColor, textShadow: `0 0 20px ${hexToRgba(primaryColor, 0.5)}` }}>ORIEN</span>
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, background: hexToRgba(primaryColor, 0.15), color: '#1E1B4B', border: `1px solid ${hexToRgba(primaryColor, 0.4)}`, borderRadius: 999, padding: '2px 8px', letterSpacing: 0.5 }}>
            FOR TEACHERS
          </span>
        </button>

        {/* Desktop nav */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(12px)', border: '1px solid rgba(226,232,240,0.6)', borderRadius: 999, padding: '6px 8px 6px 20px' }}>
          {[['platform','Platform'],['how','How It Works'],['portals','Portals'],['pricing','Pricing'],['faq','FAQ']].map(([id, label]) => (
            <button key={id} onClick={() => scrollTo(id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13.5, fontWeight: 600, color: '#475569', padding: '6px 12px', borderRadius: 999, transition: 'all 0.2s', fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              onMouseEnter={e => { (e.target as HTMLElement).style.color = '#1E1B4B'; (e.target as HTMLElement).style.background = 'rgba(30,27,75,0.06)'; }}
              onMouseLeave={e => { (e.target as HTMLElement).style.color = '#475569'; (e.target as HTMLElement).style.background = 'transparent'; }}
            >{label}</button>
          ))}
          <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13.5, fontWeight: 600, color: '#475569', padding: '6px 12px', borderRadius: 999, transition: 'all 0.2s', fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            onMouseEnter={e => { (e.target as HTMLElement).style.color = '#1E1B4B'; (e.target as HTMLElement).style.background = 'rgba(30,27,75,0.06)'; }}
            onMouseLeave={e => { (e.target as HTMLElement).style.color = '#475569'; (e.target as HTMLElement).style.background = 'transparent'; }}
          >
            For Schools ↗
          </button>
          <div style={{ width: 1, height: 20, background: '#e2e8f0', margin: '0 4px' }} />
          {authenticated ? (
            <button onClick={() => navigate('/app')} style={{ background: '#1E1B4B', color: '#fff', border: 'none', borderRadius: 999, padding: '8px 18px', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Dashboard
            </button>
          ) : (
            <>
              <button onClick={() => navigate('/login')} style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: 999, padding: '7px 16px', fontSize: 13.5, fontWeight: 600, color: '#475569', cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Sign in
              </button>
              <button onClick={() => navigate('/login?tab=register&mode=independent')} style={{ background: primaryColor, color: '#0f172a', border: 'none', borderRadius: 999, padding: '8px 18px', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', boxShadow: `0 4px 14px ${hexToRgba(primaryColor, 0.4)}`, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Get Started Free
              </button>
            </>
          )}
        </nav>

        {/* Mobile hamburger */}
        <button onClick={() => setMenuOpen(v => !v)} style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', padding: 8 }} className="it-hamburger">
          {menuOpen ? <X size={22} color="#1E1B4B" /> : <Menu size={22} color="#1E1B4B" />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '1rem 2rem 1.5rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {[['platform','Platform'],['how','How It Works'],['portals','Portals'],['pricing','Pricing'],['faq','FAQ']].map(([id, label]) => (
            <button key={id} onClick={() => scrollTo(id)} style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: 15, fontWeight: 600, color: '#1E1B4B', padding: '10px 0', borderBottom: '1px solid #f1f5f9', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              {label}
            </button>
          ))}
          <button onClick={() => navigate('/login?tab=register&mode=independent')} style={{ background: primaryColor, color: '#0f172a', border: 'none', borderRadius: 12, padding: '12px', fontSize: 15, fontWeight: 700, cursor: 'pointer', marginTop: 12, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Start Free Trial
          </button>
        </div>
      )}
    </header>
  );
}

// Pricing card in 3D carousel
function PricingCard({ plan, currency, isActive, offset, onClick, primaryColor }: {
  plan: typeof PRICING_PLANS[number];
  currency: 'PKR' | 'USD';
  isActive: boolean;
  offset: number;
  onClick: () => void;
  primaryColor: string;
}) {
  const price = currency === 'PKR' ? `Rs ${plan.pricePkr}` : `$${plan.priceUsd.toFixed(2)}`;
  const opacity = isActive ? 1 : Math.abs(offset) === 1 ? 0.72 : 0.4;
  const scale = isActive ? 1 : Math.abs(offset) === 1 ? 0.88 : 0.76;
  const translateX = isActive ? '0%' : offset > 0 ? '72%' : '-72%';
  const zIndex = isActive ? 10 : Math.abs(offset) === 1 ? 5 : 1;

  return (
    <div
      onClick={onClick}
      style={{
        position: 'absolute', top: '50%', left: '50%',
        transform: `translate(-50%, -50%) translateX(${translateX}) scale(${scale})`,
        opacity,
        zIndex,
        width: '100%', maxWidth: 420,
        background: '#fff',
        borderRadius: 24,
        padding: '2.5rem',
        boxShadow: isActive
          ? '0 32px 80px -16px rgba(15,23,42,0.22), 0 8px 24px -6px rgba(15,23,42,0.1)'
          : '0 8px 24px -8px rgba(15,23,42,0.1)',
        borderTop: `4px solid ${plan.color}`,
        cursor: isActive ? 'default' : 'pointer',
        transition: 'all 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)',
        willChange: 'transform, opacity',
        boxSizing: 'border-box',
      }}
    >
      {/* Badge */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(plan.color, 0.1), color: plan.color, border: `1px solid ${hexToRgba(plan.color, 0.3)}`, borderRadius: 999, padding: '5px 14px', fontSize: 11.5, fontWeight: 700, letterSpacing: 0.5, marginBottom: 20, textTransform: 'uppercase' as const, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        {plan.isPremium && <Sparkles size={12} />}
        {plan.badge}
      </div>

      {/* Price */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 6 }}>
        <span style={{ fontFamily: "'Outfit', sans-serif", fontSize: 56, fontWeight: 800, lineHeight: 0.9, letterSpacing: -2, color: '#0f172a' }}>
          {price}
        </span>
      </div>
      <p style={{ margin: '0 0 6px', fontSize: 13.5, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        / month · {plan.capLabel}
      </p>
      <p style={{ margin: '0 0 20px', fontSize: 13, color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        {currency === 'USD' ? '≈ PKR equivalent at current rate' : '≈ ' + (plan.isPremium ? '$2.15' : '$1.45') + ' USD'}
      </p>

      {/* Divider */}
      <div style={{ height: 1, background: '#f1f5f9', margin: '0 0 20px' }} />

      {/* Features */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
        {plan.features.map((f, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <CheckCircle2 size={15} color={plan.color} strokeWidth={2.5} style={{ flexShrink: 0 }} />
            {f}
          </div>
        ))}
      </div>

      {/* CTA */}
      {isActive && (
        <button
          onClick={(e) => { e.stopPropagation(); navigate(`/login?tab=register&plan=${plan.plan}&mode=independent`); }}
          style={{
            width: '100%', padding: '13px', borderRadius: 999, fontSize: 14, fontWeight: 700,
            background: plan.isPremium ? plan.color : primaryColor,
            color: plan.isPremium ? '#fff' : '#0f172a',
            border: 'none', cursor: 'pointer',
            boxShadow: plan.isPremium ? `0 8px 24px -4px ${hexToRgba(plan.color, 0.4)}` : `0 8px 24px -4px ${hexToRgba(primaryColor, 0.4)}`,
            transition: 'all 0.2s',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}
        >
          {plan.btnLabel} <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function IndependentTeacherLanding({ authenticated }: IndependentTeacherLandingProps) {
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [moduleTab, setModuleTab] = useState<ModuleCat>('all');
  const [howStep, setHowStep] = useState(0);
  const [portalTab, setPortalTab] = useState(0);
  const [pricingActive, setPricingActive] = useState(0);
  const [currency, setCurrency] = useState<'PKR' | 'USD'>('PKR');
  const [faqOpen, setFaqOpen] = useState<number | null>(null);
  const [primaryColor, setPrimaryColor] = useState('#80FFFF');
  const [secondaryColor, setSecondaryColor] = useState('#0891b2');

  const howTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    document.title = 'Optimus Orien for Independent Teachers';
    window.scrollTo(0, 0);
    // Read CSS vars after mount (they may have been set by admin palette)
    setPrimaryColor(readCSSVar('--brand-primary', '#80FFFF'));
    setSecondaryColor(readCSSVar('--brand-purple-dark', '#0891b2'));
  }, []);

  // Auto-advance HowItWorks stepper
  useEffect(() => {
    howTimerRef.current = setInterval(() => {
      setHowStep(s => (s + 1) % HOW_STEPS.length);
    }, 3200);
    return () => { if (howTimerRef.current) clearInterval(howTimerRef.current); };
  }, []);

  const setHowStepManual = (i: number) => {
    if (howTimerRef.current) clearInterval(howTimerRef.current);
    setHowStep(i);
    howTimerRef.current = setInterval(() => {
      setHowStep(s => (s + 1) % HOW_STEPS.length);
    }, 3200);
  };

  const handleSelectPlan = (plan: string) => {
    try { localStorage.setItem('optimus_trial_plan', plan); } catch {}
    navigate(`/login?tab=register&plan=${encodeURIComponent(plan)}&mode=independent`);
  };

  const filteredModules = moduleTab === 'all' ? ALL_MODULES : ALL_MODULES.filter(m => m.cat === moduleTab);
  const currentPortal = PORTAL_TABS[portalTab];

  const themeVars = {
    '--brand-primary': primaryColor,
    '--brand-purple-dark': secondaryColor,
    '--brand-purple-subtle': hexToRgba(primaryColor, 0.14),
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif",
  } as React.CSSProperties;

  return (
    <div style={{ ...themeVars, background: '#fff', color: '#0f172a', overflowX: 'hidden', minHeight: '100vh' }}>
      {/* Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .it-hamburger { display: none !important; }
        @media (max-width: 900px) {
          .it-desktop-nav { display: none !important; }
          .it-hamburger { display: flex !important; }
        }
        .it-how-preview { transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); }
        .it-module-chip { transition: all 0.2s ease; }
        .it-module-chip:hover { transform: translateY(-2px); }
        .it-portal-btn { transition: all 0.25s ease; }
        .it-portal-btn:hover { transform: translateY(-1px); }
        .it-faq-item { transition: background 0.2s ease; }
        .it-faq-item:hover { background: rgba(255,255,255,0.05) !important; }
        .it-plan-dot { transition: all 0.25s ease; cursor: pointer; }
        .it-plan-dot:hover { transform: scale(1.3); }
      `}</style>

      <ITNavbar authenticated={authenticated} onContact={() => setContactModalOpen(true)} primaryColor={primaryColor} />

      {/* ══════════════════════════════════════════════════════════════
          1. HERO — Full-screen canvas particle splash
      ══════════════════════════════════════════════════════════════ */}
      <section id="masthead" style={{ position: 'relative', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#fff', overflow: 'hidden' }}>
        <VortexAnimation primaryColor={primaryColor} />

        {/* Overlay vignette */}
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 60% at 50% 50%, transparent 30%, rgba(255,255,255,0.65) 100%)', pointerEvents: 'none', zIndex: 1 }} />

        <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '0 1.5rem', maxWidth: 820, width: '100%' }}>
          {/* Mode badge */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: hexToRgba(primaryColor, 0.18), border: `1.5px solid ${hexToRgba(primaryColor, 0.45)}`, borderRadius: 999, padding: '6px 18px', marginBottom: 24 }}>
            <GraduationCap size={14} color="#1E1B4B" />
            <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#1E1B4B' }}>
              Independent Teacher System
            </span>
          </div>

          {/* Headline */}
          <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(3rem, 7vw, 5.5rem)', fontWeight: 900, lineHeight: 1, letterSpacing: '-2px', color: '#1E1B4B', margin: '0 0 20px' }}>
            OPTIMUS ORIEN
          </h1>

          <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 'clamp(1rem, 2vw, 1.2rem)', color: '#475569', lineHeight: 1.65, maxWidth: 600, margin: '0 auto 32px', fontWeight: 500 }}>
            Your complete private teaching workspace. Manage classes, students, marks, homework, and analytics — without being part of a school.
          </p>

          {/* CTAs */}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
            <button
              onClick={() => handleSelectPlan('basic')}
              style={{ background: primaryColor, color: '#0f172a', border: 'none', borderRadius: 14, padding: '15px 32px', fontSize: 15, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: `0 8px 24px -4px ${hexToRgba(primaryColor, 0.5)}`, fontFamily: "'Plus Jakarta Sans', sans-serif", transition: 'all 0.2s' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; }}
            >
              For Independent Teachers <ArrowRight size={16} />
            </button>
            <button
              onClick={() => navigate('/')}
              style={{ background: '#fff', color: '#1E1B4B', border: '1.5px solid #e2e8f0', borderRadius: 14, padding: '15px 28px', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif", transition: 'all 0.2s' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLElement).style.borderColor = primaryColor; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLElement).style.borderColor = '#e2e8f0'; }}
            >
              For Schools
            </button>
          </div>

          <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12.5, color: '#94a3b8', fontWeight: 600 }}>
            No credit card required · Full access during trial · Cancel anytime
          </p>

          {/* Scroll cue */}
          <button onClick={() => document.getElementById('platform')?.scrollIntoView({ behavior: 'smooth' })} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, marginTop: 48, opacity: 0.5 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: 1, textTransform: 'uppercase', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Explore</span>
            <ChevronDown size={18} color="#94a3b8" />
          </button>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          2. FEATURES GRID — Light intro + dark gradient module section
      ══════════════════════════════════════════════════════════════ */}
      <section id="platform">
        {/* 2a: Light intro row (stat chips + left text) */}
        <div style={{ background: '#F8FAFC', padding: 'clamp(4rem, 6vw, 6rem) clamp(1.5rem, 4vw, 5rem)' }}>
          <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,500px),1fr))', gap: '3rem', alignItems: 'center' }}>
            {/* Left text */}
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.35)}`, borderRadius: 999, padding: '5px 14px', marginBottom: 18 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#1E1B4B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Complete Platform</span>
              </div>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 800, color: '#1E1B4B', letterSpacing: -1, lineHeight: 1.1, margin: '0 0 16px' }}>
                Everything a Private<br />Teacher Needs
              </h2>
              <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 16, color: '#475569', lineHeight: 1.65, margin: '0 0 32px', maxWidth: 480 }}>
                Built for tutors who teach privately — across subjects, classes, and students — without institutional infrastructure.
              </p>

              {/* Stat chips */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {[
                  { val: '12', label: 'Platform Modules' },
                  { val: '5', label: 'Setup Steps' },
                  { val: '30-day', label: 'Free Trial' },
                  { val: '0', label: 'Student Cost' },
                ].map((s, i) => (
                  <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: '12px 18px', boxShadow: '0 2px 8px rgba(15,23,42,0.05)' }}>
                    <div style={{ fontFamily: "'Outfit', sans-serif", fontSize: 22, fontWeight: 800, color: '#1E1B4B', letterSpacing: -0.5 }}>{s.val}</div>
                    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11.5, color: '#64748b', fontWeight: 600, marginTop: 2 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: 2 highlight cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {[
                { icon: <BookOpen size={22} />, title: 'Multi-Subject Class Management', desc: 'Create classes (e.g. Class 7), add subjects inside them, and manage each subject as its own classroom — all linked under one class.' },
                { icon: <Users size={22} />, title: 'Auto-Generated Student Credentials', desc: 'Enrol students in one click. The system auto-generates a username and password. Share the login slip via WhatsApp or PDF — no manual setup needed.' },
              ].map((card, i) => (
                <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 20, padding: '24px 24px', boxShadow: '0 4px 16px rgba(15,23,42,0.06)', display: 'flex', gap: 16, alignItems: 'flex-start', transition: 'box-shadow 0.2s' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = '0 8px 32px rgba(15,23,42,0.1)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 16px rgba(15,23,42,0.06)'; }}
                >
                  <div style={{ width: 48, height: 48, background: hexToRgba(primaryColor, 0.14), borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', color: secondaryColor, flexShrink: 0 }}>
                    {card.icon}
                  </div>
                  <div>
                    <h3 style={{ fontFamily: "'Outfit', sans-serif", margin: '0 0 6px', fontSize: 15.5, fontWeight: 700, color: '#1E1B4B' }}>{card.title}</h3>
                    <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", margin: 0, fontSize: 13.5, color: '#64748b', lineHeight: 1.6 }}>{card.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2b: Dark gradient module section */}
        <div style={{ background: 'linear-gradient(180deg, #000000 0%, #1e1244 100%)', padding: 'clamp(3rem, 5vw, 5rem) clamp(1.5rem, 4vw, 4rem)', margin: '0 16px 32px', borderRadius: 24, boxShadow: '0 25px 50px -12px rgba(30,18,68,0.4)' }}>
          <div style={{ maxWidth: 1200, margin: '0 auto' }}>
            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
              <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)', fontWeight: 700, color: '#fff', letterSpacing: -1, margin: '0 0 12px' }}>
                12 Modules. One Platform.
              </h2>
              <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15, color: 'rgba(255,255,255,0.55)', maxWidth: 520, margin: '0 auto', lineHeight: 1.6 }}>
                Every tool a private teacher needs — from class setup to parent communication to performance analytics.
              </p>
            </div>

            {/* Tab filter */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 36 }}>
              {MODULE_TABS.map(tab => (
                <button key={tab.id} onClick={() => setModuleTab(tab.id)}
                  style={{
                    background: moduleTab === tab.id ? primaryColor : 'rgba(255,255,255,0.08)',
                    color: moduleTab === tab.id ? '#0f172a' : 'rgba(255,255,255,0.65)',
                    border: `1px solid ${moduleTab === tab.id ? primaryColor : 'rgba(255,255,255,0.12)'}`,
                    borderRadius: 999, padding: '8px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    transition: 'all 0.2s', fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}>
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Module chips grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {filteredModules.map((mod, i) => (
                <div key={i} className="it-module-chip" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: '18px 20px', display: 'flex', gap: 14, alignItems: 'flex-start' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = hexToRgba(primaryColor, 0.5); (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.08)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.1)'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'; }}
                >
                  <div style={{ width: 36, height: 36, background: hexToRgba(primaryColor, 0.18), borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: primaryColor, flexShrink: 0 }}>
                    {mod.icon}
                  </div>
                  <div>
                    <h4 style={{ fontFamily: "'Outfit', sans-serif", margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#fff' }}>{mod.title}</h4>
                    <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", margin: 0, fontSize: 12.5, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5 }}>{mod.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          3. HOW IT WORKS — 5-step stepper with auto-play
      ══════════════════════════════════════════════════════════════ */}
      <section id="how" style={{ padding: 'clamp(4rem, 6vw, 7rem) clamp(1.5rem, 4vw, 4rem)', background: '#fff' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.3)}`, borderRadius: 999, padding: '5px 14px', marginBottom: 14 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#1E1B4B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>How It Works</span>
            </div>
            <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 3.5vw, 2.8rem)', fontWeight: 800, color: '#1E1B4B', letterSpacing: -1, margin: '0 0 12px' }}>
              Set Up in Under 5 Minutes
            </h2>
            <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15.5, color: '#475569', maxWidth: 480, margin: '0 auto', lineHeight: 1.6 }}>
              No IT setup. No institutional approval. Start teaching and tracking immediately.
            </p>
          </div>

          {/* Two-col: step list + preview */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,420px),1fr))', gap: '3rem', alignItems: 'start' }}>
            {/* Step list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {HOW_STEPS.map((step, i) => {
                const isActive = howStep === i;
                return (
                  <button key={i} onClick={() => setHowStepManual(i)}
                    style={{
                      background: isActive ? hexToRgba(primaryColor, 0.1) : 'transparent',
                      border: `1.5px solid ${isActive ? hexToRgba(primaryColor, 0.4) : '#f1f5f9'}`,
                      borderRadius: 16, padding: '18px 20px', textAlign: 'left', cursor: 'pointer',
                      display: 'flex', gap: 16, alignItems: 'flex-start',
                      transition: 'all 0.3s ease',
                    }}
                    onMouseEnter={e => { if (!isActive) { (e.currentTarget as HTMLElement).style.borderColor = hexToRgba(primaryColor, 0.25); (e.currentTarget as HTMLElement).style.background = hexToRgba(primaryColor, 0.04); } }}
                    onMouseLeave={e => { if (!isActive) { (e.currentTarget as HTMLElement).style.borderColor = '#f1f5f9'; (e.currentTarget as HTMLElement).style.background = 'transparent'; } }}
                  >
                    <div style={{
                      width: 42, height: 42, borderRadius: 12, flexShrink: 0,
                      background: isActive ? primaryColor : '#f8fafc',
                      border: `1.5px solid ${isActive ? primaryColor : '#e2e8f0'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: "'Outfit', sans-serif", fontSize: 14, fontWeight: 800,
                      color: isActive ? '#0f172a' : '#94a3b8',
                      transition: 'all 0.3s',
                    }}>
                      {step.num}
                    </div>
                    <div>
                      <h3 style={{ fontFamily: "'Outfit', sans-serif", margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: isActive ? '#1E1B4B' : '#64748b', transition: 'color 0.3s' }}>
                        {step.title}
                      </h3>
                      <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", margin: 0, fontSize: 13.5, color: '#94a3b8', lineHeight: 1.6, opacity: isActive ? 1 : 0.7 }}>
                        {step.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Preview panel */}
            <div className="it-how-preview" style={{ background: '#F8FAFC', border: '1px solid #e2e8f0', borderRadius: 24, padding: '2.5rem', minHeight: 300, display: 'flex', flexDirection: 'column', justifyContent: 'center', boxShadow: '0 8px 32px rgba(15,23,42,0.06)' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, background: primaryColor, borderRadius: 16, marginBottom: 20, boxShadow: `0 8px 24px -4px ${hexToRgba(primaryColor, 0.4)}` }}>
                <span style={{ fontFamily: "'Outfit', sans-serif", fontSize: 20, fontWeight: 900, color: '#0f172a' }}>{HOW_STEPS[howStep].num}</span>
              </div>
              <h3 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.4rem, 2.5vw, 1.9rem)', fontWeight: 800, color: '#1E1B4B', margin: '0 0 12px', letterSpacing: -0.5 }}>
                {HOW_STEPS[howStep].title}
              </h3>
              <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15.5, color: '#475569', lineHeight: 1.65, margin: '0 0 28px' }}>
                {HOW_STEPS[howStep].desc}
              </p>
              {/* Progress dots */}
              <div style={{ display: 'flex', gap: 8 }}>
                {HOW_STEPS.map((_, i) => (
                  <button key={i} className="it-plan-dot" onClick={() => setHowStepManual(i)}
                    style={{ width: i === howStep ? 28 : 8, height: 8, borderRadius: 999, background: i === howStep ? primaryColor : '#e2e8f0', border: 'none', padding: 0, transition: 'all 0.3s ease' }} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          4. PORTALS SHOWCASE — Tab switcher Teacher Studio / Student Portal
      ══════════════════════════════════════════════════════════════ */}
      <section id="portals" style={{ padding: 'clamp(4rem, 6vw, 7rem) clamp(1.5rem, 4vw, 4rem)', background: '#F8FAFC' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.3)}`, borderRadius: 999, padding: '5px 14px', marginBottom: 14 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#1E1B4B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Role-Based Portals</span>
            </div>
            <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 3.5vw, 2.8rem)', fontWeight: 800, color: '#1E1B4B', letterSpacing: -1, margin: '0 0 12px' }}>
              Two Portals. One Ecosystem.
            </h2>
            <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15.5, color: '#475569', maxWidth: 480, margin: '0 auto', lineHeight: 1.6 }}>
              You manage everything from the Teacher Studio. Your students get their own private learning portal.
            </p>
          </div>

          {/* Tab switcher */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 28, flexWrap: 'wrap' }}>
            {PORTAL_TABS.map((tab, i) => (
              <button key={tab.id} className="it-portal-btn" onClick={() => setPortalTab(i)}
                style={{
                  background: portalTab === i ? '#1E1B4B' : '#fff',
                  color: portalTab === i ? '#fff' : '#475569',
                  border: `1.5px solid ${portalTab === i ? '#1E1B4B' : '#e2e8f0'}`,
                  borderRadius: 999, padding: '10px 28px', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                  boxShadow: portalTab === i ? '0 4px 20px rgba(30,27,75,0.25)' : 'none',
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                }}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content card */}
          <div style={{ background: '#fff', borderRadius: 24, padding: 'clamp(1.5rem, 3vw, 2.5rem)', boxShadow: '0 8px 32px rgba(15,23,42,0.08)', border: '1px solid #e2e8f0' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', background: hexToRgba(currentPortal.color, 0.1), color: currentPortal.color, border: `1px solid ${hexToRgba(currentPortal.color, 0.25)}`, borderRadius: 999, padding: '4px 12px', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  {currentPortal.badge}
                </span>
                <h3 style={{ fontFamily: "'Outfit', sans-serif", margin: '0 0 6px', fontSize: 'clamp(1.2rem, 2.5vw, 1.6rem)', fontWeight: 800, color: '#1E1B4B' }}>
                  {currentPortal.label} Capabilities
                </h3>
                <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", margin: 0, fontSize: 14, color: '#64748b', lineHeight: 1.6, maxWidth: 580 }}>
                  {currentPortal.summary}
                </p>
              </div>
            </div>

            {/* Functions grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,260px),1fr))', gap: '1px', background: '#f1f5f9', borderRadius: 16, overflow: 'hidden' }}>
              {currentPortal.functions.map((fn, i) => (
                <div key={i} style={{ background: '#fff', padding: '20px 22px', display: 'flex', gap: 14, alignItems: 'flex-start', transition: 'background 0.2s' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#fafbff'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#fff'; }}
                >
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: hexToRgba(currentPortal.color, 0.1), color: currentPortal.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {fn.icon}
                  </div>
                  <div>
                    <h4 style={{ fontFamily: "'Outfit', sans-serif", margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#1E1B4B' }}>{fn.title}</h4>
                    <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>{fn.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          5. PRICING — Left text panel + Right 3D card carousel
      ══════════════════════════════════════════════════════════════ */}
      <section id="pricing" style={{ padding: 'clamp(4rem, 6vw, 7rem) clamp(1.5rem, 4vw, 4rem)', background: '#fff', overflow: 'hidden' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,420px),1fr))', gap: '4rem', alignItems: 'center' }}>
          {/* Left: text panel */}
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.3)}`, borderRadius: 999, padding: '5px 14px', marginBottom: 18 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#1E1B4B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Pricing</span>
            </div>
            <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 800, color: '#1E1B4B', letterSpacing: -1.5, lineHeight: 1.1, margin: '0 0 16px' }}>
              Independent.<br />Powerful.<br />Affordable.
            </h2>
            <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 16, color: '#475569', lineHeight: 1.65, margin: '0 0 28px', maxWidth: 400 }}>
              No school required. No institutional gatekeeping. Just you, your students, and your teaching.
            </p>

            {/* Currency toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
              <span onClick={() => setCurrency('PKR')} style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14, fontWeight: 700, color: currency === 'PKR' ? '#1E1B4B' : '#94a3b8', cursor: 'pointer', transition: 'color 0.2s' }}>PKR (Rs)</span>
              <button onClick={() => setCurrency(c => c === 'PKR' ? 'USD' : 'PKR')}
                style={{ position: 'relative', width: 48, height: 26, borderRadius: 999, background: currency === 'USD' ? primaryColor : '#1E1B4B', border: 'none', cursor: 'pointer', transition: 'background 0.3s', padding: 0, flexShrink: 0 }}>
                <span style={{ position: 'absolute', top: 3, left: currency === 'USD' ? 25 : 3, width: 20, height: 20, background: '#fff', borderRadius: '50%', boxShadow: '0 2px 4px rgba(0,0,0,0.25)', transition: 'left 0.3s cubic-bezier(0.34,1.56,0.64,1)', display: 'block' }} />
              </button>
              <span onClick={() => setCurrency('USD')} style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14, fontWeight: 700, color: currency === 'USD' ? '#1E1B4B' : '#94a3b8', cursor: 'pointer', transition: 'color 0.2s' }}>USD ($)</span>
            </div>

            {/* Plan dots */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {PRICING_PLANS.map((_, i) => (
                <button key={i} className="it-plan-dot" onClick={() => setPricingActive(i)}
                  style={{ width: pricingActive === i ? 32 : 10, height: 10, borderRadius: 999, background: pricingActive === i ? primaryColor : '#e2e8f0', border: 'none', padding: 0, transition: 'all 0.3s ease' }} />
              ))}
              <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13, color: '#94a3b8', marginLeft: 4 }}>
                {pricingActive + 1} / {PRICING_PLANS.length}
              </span>
            </div>
          </div>

          {/* Right: 3D carousel */}
          <div style={{ position: 'relative', height: 560, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {PRICING_PLANS.map((plan, i) => {
              const offset = i - pricingActive;
              return (
                <PricingCard
                  key={plan.id}
                  plan={plan}
                  currency={currency}
                  isActive={i === pricingActive}
                  offset={offset}
                  onClick={() => i !== pricingActive && setPricingActive(i)}
                  primaryColor={primaryColor}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          6. CLOSER & FAQ — CTA banner + dark FAQ accordion + wordmark
      ══════════════════════════════════════════════════════════════ */}
      <section id="faq" style={{ background: '#0f0d1e', padding: 'clamp(4rem, 6vw, 7rem) clamp(1.5rem, 4vw, 4rem)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          {/* CTA banner */}
          <div style={{ background: `linear-gradient(135deg, ${hexToRgba(primaryColor, 0.18)} 0%, rgba(124,58,237,0.18) 100%)`, border: `1px solid ${hexToRgba(primaryColor, 0.25)}`, borderRadius: 24, padding: 'clamp(2rem, 4vw, 3rem)', textAlign: 'center', marginBottom: '4rem' }}>
            <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)', fontWeight: 800, color: '#fff', margin: '0 0 12px', letterSpacing: -1 }}>
              Ready to take control of your teaching?
            </h2>
            <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 16, color: 'rgba(255,255,255,0.65)', margin: '0 0 24px', lineHeight: 1.6 }}>
              30-day free trial. No credit card required. Cancel anytime.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button onClick={() => handleSelectPlan('basic')}
                style={{ background: primaryColor, color: '#0f172a', border: 'none', borderRadius: 14, padding: '14px 28px', fontSize: 15, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: `0 8px 24px -4px ${hexToRgba(primaryColor, 0.5)}`, fontFamily: "'Plus Jakarta Sans', sans-serif", transition: 'all 0.2s' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; }}
              >
                Start Free Trial <ArrowRight size={16} />
              </button>
              <button onClick={() => setContactModalOpen(true)}
                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1.5px solid rgba(255,255,255,0.2)', borderRadius: 14, padding: '14px 24px', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif", backdropFilter: 'blur(8px)', transition: 'all 0.2s' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.15)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.1)'; }}
              >
                Contact Us
              </button>
            </div>
          </div>

          {/* FAQ header */}
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)', fontWeight: 700, color: '#fff', letterSpacing: -1, margin: 0 }}>
              Frequently Asked Questions
            </h2>
          </div>

          {/* FAQ accordion grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,420px),1fr))', gap: 12 }}>
            {FAQS.map((faq, i) => {
              const isOpen = faqOpen === i;
              return (
                <div key={i} className="it-faq-item" style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${isOpen ? hexToRgba(primaryColor, 0.4) : 'rgba(255,255,255,0.08)'}`, borderRadius: 16, overflow: 'hidden', transition: 'border-color 0.2s' }}>
                  <button onClick={() => setFaqOpen(isOpen ? null : i)}
                    style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '20px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                    <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14.5, fontWeight: 600, color: '#fff', lineHeight: 1.4 }}>{faq.q}</span>
                    <span style={{ color: isOpen ? primaryColor : 'rgba(255,255,255,0.4)', flexShrink: 0, marginTop: 2 }}>
                      {isOpen ? <Minus size={17} /> : <Plus size={17} />}
                    </span>
                  </button>
                  <div style={{ maxHeight: isOpen ? 500 : 0, overflow: 'hidden', transition: 'max-height 0.4s cubic-bezier(0.25,0.8,0.25,1)' }}>
                    <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13.5, color: 'rgba(255,255,255,0.55)', lineHeight: 1.7, padding: '0 20px 20px', margin: 0 }}>{faq.a}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          7. GIANT WORDMARK
      ══════════════════════════════════════════════════════════════ */}
      <div style={{ background: '#fff', padding: 'clamp(4rem, 6vw, 6rem) 0 clamp(2rem, 3vw, 3rem)', overflow: 'hidden', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(32px, 9vw, 150px)', fontWeight: 900, letterSpacing: '-0.06em', color: '#1a1a1a', margin: 0, lineHeight: 0.85, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
          OPTIMUS ORIEN
        </h2>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          8. FOOTER
      ══════════════════════════════════════════════════════════════ */}
      <footer style={{ background: '#fff', borderTop: '1px solid #eaeaea', padding: 'clamp(2.5rem, 4vw, 3.5rem) clamp(1.5rem, 4vw, 4rem) clamp(1.5rem, 3vw, 2rem)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '2.5rem', marginBottom: '2.5rem' }}>
            {/* Brand */}
            <div style={{ gridColumn: 'span 2' }}>
              <div style={{ fontFamily: "'Outfit', sans-serif", fontSize: 20, fontWeight: 800, color: '#1E1B4B', marginBottom: 8 }}>
                OPTIMUS <span style={{ color: primaryColor }}>ORIEN</span>
              </div>
              <p style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13.5, color: '#64748b', lineHeight: 1.6, margin: '0 0 16px', maxWidth: 260 }}>
                Independent Teacher Management Platform
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => navigate('/login')} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 999, padding: '7px 16px', fontSize: 13, fontWeight: 600, color: '#475569', cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Sign in</button>
                <button onClick={() => navigate('/login?tab=register&mode=independent')} style={{ background: primaryColor, border: 'none', borderRadius: 999, padding: '7px 16px', fontSize: 13, fontWeight: 700, color: '#0f172a', cursor: 'pointer', boxShadow: `0 4px 12px ${hexToRgba(primaryColor, 0.4)}`, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Register Free</button>
              </div>
            </div>

            {/* Platform */}
            <div>
              <h3 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 12, fontWeight: 700, color: '#94a3b8', letterSpacing: 1, textTransform: 'uppercase', margin: '0 0 14px' }}>Platform</h3>
              {['Class Management', 'Attendance', 'Marks & Grades', 'Homework', 'Analytics', 'Student Portal'].map(l => (
                <div key={l} style={{ marginBottom: 8 }}>
                  <a href="#platform" onClick={e => { e.preventDefault(); document.getElementById('platform')?.scrollIntoView({ behavior: 'smooth' }); }} style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13.5, color: '#64748b', textDecoration: 'none', fontWeight: 500, transition: 'color 0.2s' }}
                    onMouseEnter={e => { (e.target as HTMLElement).style.color = '#1E1B4B'; }}
                    onMouseLeave={e => { (e.target as HTMLElement).style.color = '#64748b'; }}
                  >{l}</a>
                </div>
              ))}
            </div>

            {/* Company */}
            <div>
              <h3 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 12, fontWeight: 700, color: '#94a3b8', letterSpacing: 1, textTransform: 'uppercase', margin: '0 0 14px' }}>Company</h3>
              {[['/', 'For Schools'], ['/about', 'About'], ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/terms', 'Terms']].map(([href, l]) => (
                <div key={l} style={{ marginBottom: 8 }}>
                  <a href={href} onClick={e => { e.preventDefault(); navigate(href); }} style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13.5, color: '#64748b', textDecoration: 'none', fontWeight: 500, transition: 'color 0.2s' }}
                    onMouseEnter={e => { (e.target as HTMLElement).style.color = '#1E1B4B'; }}
                    onMouseLeave={e => { (e.target as HTMLElement).style.color = '#64748b'; }}
                  >{l}</a>
                </div>
              ))}
            </div>

            {/* Contact */}
            <div>
              <h3 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 12, fontWeight: 700, color: '#94a3b8', letterSpacing: 1, textTransform: 'uppercase', margin: '0 0 14px' }}>Contact</h3>
              <div style={{ marginBottom: 8 }}>
                <button onClick={() => setContactModalOpen(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13.5, color: '#64748b', padding: 0, fontWeight: 500 }}>Get in Touch</button>
              </div>
              <div>
                <a href="mailto:optimusorien@gmail.com" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13.5, color: '#64748b', textDecoration: 'none', fontWeight: 500 }}>optimusorien@gmail.com</a>
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13, color: '#94a3b8' }}>© 2026 Optimus Orien. All rights reserved.</span>
            <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13, color: '#94a3b8' }}>Built around care, not labels.</span>
          </div>
        </div>
      </footer>

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        locale="en"
      />
    </div>
  );
}
