import React, { useEffect, useState } from 'react';
import { navigate } from '../navigation';
import './landing.css';

import LandingNavbar from './LandingNavbar';
import VortexAnimation from './VortexAnimation';
import SingleVortexAnimation from './SingleVortexAnimation';
import FooterSection from './FooterSection';
import ContactModal from './ContactModal';
import FaqSection, { FaqItem } from './FaqSection';
import WordmarkSection from './WordmarkSection';
import {
  ArrowRight, BookOpen, Users, Award, Calendar, CheckCircle2,
  Sparkles, MessageSquare, BarChart3, FileText, Bell, Star,
  ClipboardList, GraduationCap, TrendingUp, Layers, Phone,
} from 'lucide-react';

interface IndependentTeacherLandingProps {
  authenticated: boolean;
}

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

// ─── Static content ────────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: <BookOpen size={34} />,
    title: 'Multi-Subject Class Management',
    description: 'Create classes (e.g. Class 7), add subjects inside them (Physics, Maths, Biology), and manage each subject as its own classroom — all linked under one class.',
    key: 'classes',
  },
  {
    icon: <Users size={34} />,
    title: 'Auto-Generated Student Credentials',
    description: 'Enrol students in one click. The system auto-generates a username and password. Share the login slip via WhatsApp or PDF — no manual setup needed.',
    key: 'enrol',
  },
  {
    icon: <BarChart3 size={34} />,
    title: 'Assessment & Marks Tracking',
    description: 'Create tests, quizzes, and assignments. Enter marks per student, publish results to the student portal, and track performance trends over time.',
    key: 'marks',
  },
  {
    icon: <ClipboardList size={34} />,
    title: 'Attendance Register',
    description: 'Mark daily attendance in seconds. Works offline — attendance is saved locally and auto-syncs to the cloud when your connection restores.',
    key: 'attendance',
  },
  {
    icon: <FileText size={34} />,
    title: 'Homework & Assignments',
    description: 'Assign homework with due dates, file attachments, and total points. Students submit directly through their portal. Auto-track missing submissions.',
    key: 'homework',
  },
  {
    icon: <TrendingUp size={34} />,
    title: 'Visual Class Analytics',
    description: 'See at-a-glance classroom health, attendance rates, homework submission rates, and assessment mastery in a live analytics dashboard.',
    key: 'analytics',
  },
  {
    icon: <Bell size={34} />,
    title: 'Announcements & Noticeboard',
    description: 'Publish announcements to specific classes. Students and parents see them instantly in the student portal.',
    key: 'notices',
  },
  {
    icon: <MessageSquare size={34} />,
    title: 'Doubt Board',
    description: 'Students post questions and doubts directly from their portal. You respond from your workspace — a private, structured Q&A per classroom.',
    key: 'doubts',
  },
  {
    icon: <Star size={34} />,
    title: 'Stickers & Behaviour Notes',
    description: 'Award digital stickers to motivate students. Record behaviour observations and academic intervention notes per student.',
    key: 'stickers',
  },
  {
    icon: <Calendar size={34} />,
    title: 'Parent Meeting Manager',
    description: 'Publish available time slots for parent-teacher conferences. Parents book directly. Capture meeting notes and follow-up action points.',
    key: 'meetings',
  },
  {
    icon: <GraduationCap size={34} />,
    title: 'Student Portal',
    description: "Every enrolled student gets their own portal — view grades, homework deadlines, timetable, announcements, and their teacher's feedback.",
    key: 'student',
  },
  {
    icon: <Phone size={34} />,
    title: 'WhatsApp Login Slip Sharing',
    description: "Share a student's credentials slip directly via WhatsApp with one tap — with the student or their parent's number.",
    key: 'whatsapp',
  },
];

const STEPS = [
  { title: 'Create a Class', desc: 'Set up your class (e.g. Class 7) and add the subjects you teach inside it.' },
  { title: 'Enrol Students', desc: 'Add students. The system auto-generates their login credentials instantly.' },
  { title: 'Share Login Slips', desc: 'Send credentials via WhatsApp or print PDF slips — students log in and are ready.' },
  { title: 'Teach & Track', desc: 'Record attendance, assign homework, enter marks. Everything is tracked automatically.' },
  { title: 'Monitor Growth', desc: 'Review live analytics — class health, submission rates, and mastery trends per student.' },
];

const PORTAL_TABS = [
  {
    id: 'teacher',
    label: 'Teacher Studio',
    badge: 'Your Command Centre',
    summary: 'Your full teaching workspace — manage every class, subject, and student from one place.',
    functions: [
      { title: 'Class & Subject Dashboard', desc: 'See all your classes and subjects at a glance. Jump into any subject workspace in one click.' },
      { title: 'Live Classroom Analytics', desc: 'Monitor attendance rates, homework submission rates, assessment averages, and at-risk students in real time.' },
      { title: 'Marks Entry Grid', desc: 'Enter marks for all students in a clean spreadsheet-style grid. Publish to student portals when ready.' },
      { title: 'Homework Studio', desc: 'Create, assign, and track homework across all classrooms. Flag missing submissions automatically.' },
    ],
  },
  {
    id: 'student',
    label: 'Student Portal',
    badge: 'Student Experience',
    summary: 'Your students get their own personal portal — a clean dashboard showing their progress, tasks, and schedule.',
    functions: [
      { title: 'Personal Dashboard', desc: 'Students see their overall average, attendance rate, upcoming homework, and recent marks on one screen.' },
      { title: 'Grades & Progress', desc: 'View marks per assessment, subject averages, and performance trends over time.' },
      { title: 'Homework Board', desc: 'Students see all assigned homework with due dates. Submit answers or file uploads directly from the portal.' },
      { title: 'Announcements & Doubts', desc: 'Read teacher announcements and post doubts — the teacher is notified instantly.' },
    ],
  },
];

const FAQS: FaqItem[] = [
  {
    id: 1,
    question: 'Do I need to be part of a school to use Optimus Orien?',
    answer: '<p>No. The Independent Teacher system is built for private tutors and teachers who operate outside of institutional systems. You sign up individually and manage your own classes.</p>',
  },
  {
    id: 2,
    question: 'How many students can I enrol?',
    answer: '<p>The Standard Tier supports up to 50 students. The Premium Tier supports up to 200 students across all your classes and subjects.</p>',
  },
  {
    id: 3,
    question: 'Do my students need to pay anything?',
    answer: '<p>No. Your students access their portal completely free. You pay the subscription as the teacher, and your students log in at no cost.</p>',
  },
  {
    id: 4,
    question: 'Can I teach multiple subjects to the same class?',
    answer: '<p>Yes. You create a Class (e.g. Class 8), then add as many subjects as you teach inside it (Physics, Chemistry, Maths). Each subject is its own classroom with its own students, marks, and homework.</p>',
  },
  {
    id: 5,
    question: 'What happens to student data if I cancel?',
    answer: '<p>Your data is preserved for 30 days after cancellation. You can export all marks, attendance records, and student information as CSV before your account closes.</p>',
  },
  {
    id: 6,
    question: 'Is there a free trial?',
    answer: '<p>Yes — both plans come with a 30-day complimentary trial. No payment required to get started. Full access to all features during the trial period.</p>',
  },
  {
    id: 7,
    question: 'Can parents see the student portal?',
    answer: '<p>Students share their login credentials with their parents. The same portal login gives access to grades, attendance, homework, and announcements.</p>',
  },
  {
    id: 8,
    question: 'Does it work offline?',
    answer: '<p>Attendance marking works offline. Changes are saved locally on your device and automatically synced to the cloud when your internet connection is restored.</p>',
  },
];

// ─── Component ─────────────────────────────────────────────────────────────────

export default function IndependentTeacherLanding({ authenticated }: IndependentTeacherLandingProps) {
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [activePortalTab, setActivePortalTab] = useState(0);
  const [currency, setCurrency] = useState<'USD' | 'PKR'>('USD');
  const [studentCount, setStudentCount] = useState(30);

  // Use same color vars as main landing (driven by admin panel)
  const primaryColor = getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim() || '#80FFFF';
  const secondaryColor = getComputedStyle(document.documentElement).getPropertyValue('--brand-purple-dark').trim() || '#0891b2';

  useEffect(() => {
    document.title = 'Optimus Orien for Independent Teachers — Private Tutor Management';
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
    window.scrollTo(0, 0);
  }, []);

  const handleSelectPlan = (plan: string) => {
    try { localStorage.setItem('optimus_trial_plan', plan); } catch {}
    navigate(`/login?tab=register&plan=${encodeURIComponent(plan)}&mode=independent`);
  };

  // Pricing
  const stdUsdRate = 1.20;
  const stdPkrRate = 180;
  const premUsdRate = 2.00;
  const premPkrRate = 299;

  const fmtUsd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtPkr = (n: number) => `${Math.round(n).toLocaleString()} PKR`;

  const stdMonthly = currency === 'USD' ? fmtUsd(studentCount * stdUsdRate) : fmtPkr(studentCount * stdPkrRate);
  const premMonthly = currency === 'USD' ? fmtUsd(studentCount * premUsdRate) : fmtPkr(studentCount * premPkrRate);

  const landingThemeVars = {
    '--brand-primary': primaryColor,
    '--brand-purple-primary': primaryColor,
    '--brand-accent-light': primaryColor,
    '--brand-blue': primaryColor,
    '--brand-purple-dark': secondaryColor,
    '--brand-purple-deep': secondaryColor,
    '--brand-purple-subtle': hexToRgba(primaryColor, 0.16),
    '--brand-primary-tint': hexToRgba(primaryColor, 0.22),
    '--brand-primary-shadow': hexToRgba(primaryColor, 0.45),
    '--shadow-active-purple': `0 10px 20px ${hexToRgba(primaryColor, 0.35)}`,
    '--bg-color': '#ffffff',
    '--text-primary': '#1a1a2e',
  } as React.CSSProperties;

  const currentTab = PORTAL_TABS[activePortalTab];

  return (
    <div className="landing-root" dir="ltr" style={landingThemeVars}>
      <LandingNavbar
        authenticated={authenticated}
        locale="en"
        onToggleLocale={() => {}}
        onOpenContact={() => setContactModalOpen(true)}
      />

      <main>
        {/* ── HERO ────────────────────────────────────────────────────── */}
        <section id="masthead" className="hero-section" style={{ backgroundColor: '#ffffff' }}>
          <VortexAnimation primaryColor={primaryColor} />
          <div className="hero-center-content">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.35)}`, borderRadius: 999, padding: '5px 16px', fontSize: 11.5, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 18, color: '#0f172a' }}>
              <Sparkles size={13} /> Independent Teacher System
            </div>
            <h1 className="brand-logo-text" style={{ color: '#0f172a', margin: 0 }}>
              OPTIMUS ORIEN
            </h1>
            <p style={{ marginTop: 16, fontSize: 18, color: '#475569', fontWeight: 500, maxWidth: 600, lineHeight: 1.6, textAlign: 'center' }}>
              Your complete private teaching workspace. Manage classes, students, marks, homework, and analytics — without being part of a school.
            </p>
            <div style={{ display: 'flex', gap: 12, marginTop: 28, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                onClick={() => handleSelectPlan('standard')}
                style={{ background: primaryColor, color: '#0f172a', border: 'none', borderRadius: 12, padding: '14px 28px', fontSize: 15, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, boxShadow: `0 6px 20px ${hexToRgba(primaryColor, 0.4)}` }}
              >
                Start Free 30-Day Trial <ArrowRight size={16} />
              </button>
              <button
                onClick={() => setContactModalOpen(true)}
                style={{ background: '#ffffff', color: '#0f172a', border: '1.5px solid #e2e8f0', borderRadius: 12, padding: '14px 24px', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
              >
                Contact Us
              </button>
            </div>
            <p style={{ marginTop: 14, fontSize: 12.5, color: '#94a3b8', fontWeight: 600 }}>
              No credit card required · Full access during trial
            </p>
          </div>
        </section>

        {/* ── FOR SCHOOLS REDIRECT STRIP ──────────────────────────────── */}
        <div style={{ background: '#f8fafc', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', padding: '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13.5, color: '#64748b', fontWeight: 600 }}>
            Looking for the school system?
          </span>
          <button
            onClick={() => navigate('/')}
            style={{ background: '#ffffff', border: `1.5px solid ${primaryColor}`, color: '#0f172a', borderRadius: 8, padding: '7px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            Optimus Orien for Schools <ArrowRight size={14} />
          </button>
        </div>

        {/* ── FEATURES GRID ───────────────────────────────────────────── */}
        <section className="features-section" id="platform">
          <div className="features-header">
            <h2>Everything a Private Teacher Needs</h2>
            <p style={{ color: '#64748b', fontSize: '1rem', marginTop: 8, maxWidth: 620, margin: '8px auto 0' }}>
              Built for tutors who teach privately — across subjects, classes, and students — without institutional infrastructure.
            </p>
          </div>

          <div className="features-grid">
            {FEATURES.map((f, i) => (
              <div key={f.key} className="feature-card">
                <div className="feature-icon" style={{ background: hexToRgba(primaryColor, 0.14), color: secondaryColor }}>
                  {f.icon}
                </div>
                <h3>{f.title}</h3>
                <p>{f.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── HOW IT WORKS ────────────────────────────────────────────── */}
        <section style={{ padding: '5rem 2rem', background: '#ffffff', width: '100%' }}>
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.3)}`, borderRadius: 999, padding: '5px 14px', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 14, color: '#0f172a' }}>
                How It Works
              </div>
              <h2 style={{ fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)', fontWeight: 800, margin: '0 0 12px', letterSpacing: '-0.5px', color: '#0f172a' }}>
                Set Up in Under 5 Minutes
              </h2>
              <p style={{ color: '#64748b', fontSize: '1rem', maxWidth: 500, margin: '0 auto' }}>
                No IT setup. No institutional approval. Start teaching and tracking immediately.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,200px), 1fr))', gap: 20 }}>
              {STEPS.map((step, i) => (
                <div key={i} style={{ background: i % 2 === 0 ? hexToRgba(primaryColor, 0.08) : '#ffffff', border: `1px solid ${hexToRgba(primaryColor, 0.2)}`, borderRadius: 16, padding: '24px 20px', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ fontSize: 48, fontWeight: 900, color: hexToRgba(primaryColor, 0.18), lineHeight: 1, marginBottom: 10, fontFamily: 'monospace' }}>
                    0{i + 1}
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{step.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── PORTAL SHOWCASE ─────────────────────────────────────────── */}
        <section id="portals" style={{ padding: '5rem 2rem', background: '#f8fafc', width: '100%' }}>
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.3)}`, borderRadius: 999, padding: '5px 14px', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 14, color: '#0f172a' }}>
                Role-Based Portals
              </div>
              <h2 style={{ fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)', fontWeight: 800, margin: 0, letterSpacing: '-0.5px', color: '#0f172a' }}>
                Two Portals. One Ecosystem.
              </h2>
              <p style={{ color: '#64748b', fontSize: '1rem', maxWidth: 500, margin: '12px auto 0' }}>
                You manage everything from the Teacher Studio. Your students get their own private learning portal.
              </p>
            </div>

            {/* Tab selector */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 28, flexWrap: 'wrap' }}>
              {PORTAL_TABS.map((tab, i) => (
                <button
                  key={tab.id}
                  onClick={() => setActivePortalTab(i)}
                  style={{ background: activePortalTab === i ? primaryColor : '#ffffff', color: activePortalTab === i ? '#0f172a' : '#64748b', border: `1.5px solid ${activePortalTab === i ? primaryColor : '#e2e8f0'}`, borderRadius: 999, padding: '10px 24px', fontSize: 14, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', boxShadow: activePortalTab === i ? `0 4px 14px ${hexToRgba(primaryColor, 0.3)}` : 'none' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 20, padding: '32px', boxShadow: '0 4px 20px rgba(15,23,42,0.06)' }}>
              <div style={{ marginBottom: 24 }}>
                <span style={{ background: hexToRgba(primaryColor, 0.14), border: `1px solid ${hexToRgba(primaryColor, 0.3)}`, borderRadius: 999, padding: '4px 12px', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#0f172a' }}>
                  {currentTab.badge}
                </span>
                <h3 style={{ margin: '12px 0 6px', fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{currentTab.label} Capabilities</h3>
                <p style={{ margin: 0, color: '#64748b', fontSize: 14, lineHeight: 1.6, maxWidth: 700 }}>{currentTab.summary}</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%,280px),1fr))', gap: 18 }}>
                {currentTab.functions.map((fn, i) => (
                  <div key={i} style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 0', borderBottom: i < currentTab.functions.length - 2 ? '1px solid #f1f5f9' : 'none' }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: hexToRgba(primaryColor, 0.14), color: secondaryColor, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <h4 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{fn.title}</h4>
                      <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>{fn.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── PRICING ─────────────────────────────────────────────────── */}
        <section id="pricing" className="pricing-section">
          <div className="pricing-container">
            <div className="pricing-calc-header">
              <h2>Simple, Student-Based Pricing</h2>
              <p style={{ color: '#6b7280', fontSize: '1.05rem', margin: 0 }}>
                Pay only for the students you teach. 30-day complimentary trial included on both plans.
              </p>

              {/* Currency toggle */}
              <div className="currency-toggle-wrapper" style={{ marginTop: '1.5rem', justifyContent: 'center' }}>
                <span className={`toggle-label ${currency === 'USD' ? 'active' : ''}`} onClick={() => setCurrency('USD')}>USD ($)</span>
                <button
                  type="button"
                  className={`ios-toggle ${currency === 'PKR' ? 'is-pkr' : ''}`}
                  onClick={() => setCurrency(currency === 'USD' ? 'PKR' : 'USD')}
                  aria-label="Toggle currency"
                >
                  <span className="ios-toggle-thumb" />
                </button>
                <span className={`toggle-label ${currency === 'PKR' ? 'active' : ''}`} onClick={() => setCurrency('PKR')}>PKR (Rs)</span>
              </div>
            </div>

            <div className="pricing-grid">
              {/* Standard */}
              <div className="pricing-card">
                <span className="plan-label">Standard Tier</span>
                <div className="currency-toggle-wrapper" style={{ margin: '0.75rem 0' }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>Up to 50 students</span>
                </div>
                <div className="price-display">
                  <span className="price-amount">
                    {currency === 'USD' ? `$${stdUsdRate.toFixed(2)}` : `${stdPkrRate} PKR`}
                  </span>
                  <span className="price-period">/ student / month</span>
                </div>
                <p style={{ fontSize: '0.95rem', color: '#52525b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                  Full access for a single teacher. Manage up to 50 students across unlimited classes and subjects.
                </p>

                <div className="calculator-box">
                  <div className="calc-header">
                    <span style={{ fontWeight: 600 }}>Your students:</span>
                    <span style={{ fontWeight: 700 }}>{studentCount} students</span>
                  </div>
                  <input type="range" min="5" max="50" step="5" value={Math.min(studentCount, 50)} onChange={e => setStudentCount(Number(e.target.value))} className="range-slider" />
                  <div className="calc-footer">
                    <span style={{ color: '#71717a' }}>Monthly investment:</span>
                    <span className="calc-total">{stdMonthly}</span>
                  </div>
                </div>

                <div style={{ margin: '1.25rem 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {['Unlimited classes & subjects', 'Auto-generated student logins', 'WhatsApp credential sharing', 'Attendance register (offline)', 'Homework & submissions', 'Marks & assessments', 'Class analytics dashboard', 'Student portal access', '30-day free trial'].map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#334155' }}>
                      <CheckCircle2 size={15} color={secondaryColor} strokeWidth={2.5} />
                      {f}
                    </div>
                  ))}
                </div>

                <button onClick={() => handleSelectPlan('standard')} className="btn-select-plan">
                  Start Standard Trial <ArrowRight size={15} />
                </button>
              </div>

              {/* Premium */}
              <div className="pricing-card" style={{ borderColor: `var(--brand-purple-dark, ${secondaryColor})` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="plan-label">Premium Tier</span>
                  <span style={{ background: hexToRgba(primaryColor, 0.14), color: secondaryColor, fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '100px', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Sparkles size={12} /> Most Popular
                  </span>
                </div>
                <div className="currency-toggle-wrapper" style={{ margin: '0.75rem 0' }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>Up to 200 students</span>
                </div>
                <div className="price-display">
                  <span className="price-amount" style={{ color: `var(--brand-purple-dark, ${secondaryColor})` }}>
                    {currency === 'USD' ? `$${premUsdRate.toFixed(2)}` : `${premPkrRate} PKR`}
                  </span>
                  <span className="price-period">/ student / month</span>
                </div>
                <p style={{ fontSize: '0.95rem', color: '#52525b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                  Everything in Standard, plus advanced analytics, parent meeting manager, resource library, and test scheduler.
                </p>

                <div className="calculator-box">
                  <div className="calc-header">
                    <span style={{ fontWeight: 600 }}>Your students:</span>
                    <span style={{ fontWeight: 700 }}>{studentCount} students</span>
                  </div>
                  <input type="range" min="5" max="200" step="5" value={studentCount} onChange={e => setStudentCount(Number(e.target.value))} className="range-slider" />
                  <div className="calc-footer">
                    <span style={{ color: '#71717a' }}>Monthly investment:</span>
                    <span className="calc-total">{premMonthly}</span>
                  </div>
                </div>

                <div style={{ margin: '1.25rem 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {['Everything in Standard', 'Up to 200 students', 'Advanced class analytics', 'Test & exam scheduler', 'Parent meeting manager', 'Resource library & folders', 'Behaviour notes & stickers', 'Doubt board Q&A', 'Remedial worksheet generator', '30-day free trial'].map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#334155' }}>
                      <CheckCircle2 size={15} color={secondaryColor} strokeWidth={2.5} />
                      {f}
                    </div>
                  ))}
                </div>

                <button onClick={() => handleSelectPlan('premium')} className="btn-select-plan btn-plan-premium">
                  Start Premium Trial <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── PRICING VORTEX HEADER (decorative, same as main landing) ── */}
        <section className="stories-section" style={{ paddingTop: '3rem', paddingBottom: '1rem' }}>
          <div className="pricing-title-block">
            <SingleVortexAnimation color={primaryColor} scale={0.9} />
            <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
              <h2 className="pricing-headline">Independent. Powerful. Affordable.</h2>
              <p className="pricing-subhead">
                No school required. No institutional gatekeeping. Just you, your students, and your teaching.
              </p>
            </div>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────────── */}
        <FaqSection faqs={FAQS} locale="en" />

        {/* ── WORDMARK ────────────────────────────────────────────────── */}
        <WordmarkSection />
      </main>

      <FooterSection
        authenticated={authenticated}
        locale="en"
        onOpenContact={() => setContactModalOpen(true)}
      />

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        locale="en"
      />
    </div>
  );
}
