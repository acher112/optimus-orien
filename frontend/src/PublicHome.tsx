import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  GraduationCap,
  LineChart,
  Menu,
  MessagesSquare,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { request } from './api';
import { navigate } from './navigation';
import './landing/landing.css';

import ContactModal from './landing/ContactModal';
import ParticleField from './landing/ParticleField';
import { getLandingThemeCss, hexToRgba, isLightHex } from './landing/landingThemeCss';
import type { CoreFeatureItem } from './landing/FeaturesSection';
import type { PlanItem } from './landing/PricingCarouselSection';
import type { FaqItem } from './landing/FaqSection';

interface PublicHomeProps {
  authenticated: boolean;
}

interface LandingApiResponse {
  locale?: string;
  is_rtl: boolean;
  hero_slides: Array<{
    id: number;
    title: string;
    subtitle: string;
    image_url: string;
    mobile_image_url: string;
    cta_text: string;
    cta_link: string;
    sort_order: number;
  }>;
  core_features: CoreFeatureItem[];
  faqs: FaqItem[];
  plans: PlanItem[];
  settings: Record<string, string>;
}

const LANDING_THEME_STORAGE_KEY = 'optimus_landing_theme_v1';

function readCachedLandingTheme(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(LANDING_THEME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.landing_primary_color) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCachedLandingTheme(settings: Record<string, string>) {
  try {
    const payload = {
      landing_primary_color: settings.landing_primary_color || '#80FFFF',
      landing_secondary_color: settings.landing_secondary_color || '#0891b2',
      landing_bg_color: settings.landing_bg_color || '#ffffff',
      landing_text_color: settings.landing_text_color || '#1E1B4B',
      landing_navbar_accent_color: settings.landing_navbar_accent_color || '',
      landing_role_pill_color: settings.landing_role_pill_color || '',
      landing_pricing_badge_color: settings.landing_pricing_badge_color || '',
      landing_cta_button_color: settings.landing_cta_button_color || '',
      landing_cta_button_premium_color: settings.landing_cta_button_premium_color || '',
      landing_leaderboard_badge_color: settings.landing_leaderboard_badge_color || '',
      landing_std_card_text_color: settings.landing_std_card_text_color || '',
      landing_std_btn_text_color: settings.landing_std_btn_text_color || '',
      landing_prem_card_text_color: settings.landing_prem_card_text_color || '',
      landing_prem_btn_text_color: settings.landing_prem_btn_text_color || '',
    };
    localStorage.setItem(LANDING_THEME_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

// ─── Static fallback data (mirrors School System content) ─────────────────────

const DEFAULT_CORE_FEATURES: CoreFeatureItem[] = [
  {
    id: 1,
    title: 'Academic Performance',
    description: 'Track student performance across subjects, assessments, terms, and academic years.',
    icon_key: 'academic',
    sort_order: 1,
  },
  {
    id: 2,
    title: 'Attendance Intelligence',
    description: 'Monitor attendance patterns and identify students whose attendance may require attention.',
    icon_key: 'attendance',
    sort_order: 2,
  },
  {
    id: 3,
    title: 'Skills Assessment',
    description: 'Record subject-specific skill ratings and monitor development beyond examination marks.',
    icon_key: 'skills',
    sort_order: 3,
  },
  {
    id: 4,
    title: 'Class Performance',
    description: 'Understand how each class is performing by comparing subject-level performance and class averages.',
    icon_key: 'class',
    sort_order: 4,
  },
  {
    id: 5,
    title: 'Student Risk Identification',
    description: 'Identify students whose combined performance indicators suggest that they may require additional support.',
    icon_key: 'risk',
    sort_order: 5,
  },
  {
    id: 6,
    title: 'Longitudinal Analysis',
    description: 'Track performance over time instead of looking at isolated examination results.',
    icon_key: 'longitudinal',
    sort_order: 6,
  },
];

const COMMUNITY_MODULES = [
  {
    id: 'community-leaderboard',
    title: 'Community Leaderboard',
    description: 'Compete and rank on verified school, educator, and student achievement leaderboards.',
    icon: <Trophy size={18} />,
    tint: { bg: 'rgba(251,191,36,0.18)', fg: '#FCD34D' },
  },
  {
    id: 'connection-requests',
    title: 'Connection Requests & Networking',
    description: 'Send and accept connection requests to network with educators, campuses, and peers.',
    icon: <UserPlus size={18} />,
    tint: { bg: 'rgba(56,189,248,0.18)', fg: '#7DD3FC' },
  },
  {
    id: 'direct-chatting',
    title: 'Direct Messaging & Chatting',
    description: 'Real-time 1-on-1 chatting with connected educators, students, and community peers.',
    icon: <MessagesSquare size={18} />,
    tint: { bg: 'rgba(52,211,153,0.18)', fg: '#6EE7B7' },
  },
];

const PREMIUM_COMMUNITY_FEATURES = [
  'Community Leaderboard',
  'Connection Requests & Networking',
  'Direct Messaging & Chatting',
];

const DEFAULT_PLANS: PlanItem[] = [
  {
    id: 1,
    name: 'Standard Tier',
    slug: 'standard',
    tagline: 'Essential Performance Management',
    description: 'Includes full access to the intelligence suite, core role portals, campus benchmarking, and operational tools.',
    price_usd_per_student: '3.60',
    price_pkr_per_student: '499.00',
    interval: 'monthly',
    trial_days: 3,
    features: [
      'Student Profiles',
      'Marks & Assessments',
      'Attendance Tracking',
      'Teacher Portal',
      'Student Portal',
      'Parent Portal',
      'Principal Dashboard',
      'Class & Subject Performance',
      'Basic Reports',
      'Performance Trends',
    ],
    is_featured: false,
    sort_order: 1,
  },
  {
    id: 2,
    name: 'Premium Tier',
    slug: 'premium',
    tagline: 'Advanced Performance Intelligence',
    description: 'Everything in Standard, plus Early Intervention System, Academic Quality Index (AQI), 5-year longitudinal analysis, and full Community & Networking suite.',
    price_usd_per_student: '7.20',
    price_pkr_per_student: '999.00',
    interval: 'monthly',
    trial_days: 3,
    features: [
      'Everything in Standard',
      'Early Intervention System',
      'Student Attention Indicators',
      'Automated Alerts & Notifications',
      'Academic Quality Index (AQI)',
      'Advanced Analytics',
      '5-Year Performance Analysis',
      'Advanced Class Intelligence',
      'Teacher Performance Insights',
      'School & Branch Comparison',
      'Community Leaderboard',
      'Connection Requests & Networking',
      'Direct Messaging & Chatting',
    ],
    is_featured: true,
    sort_order: 2,
  },
];

const SCHOOL_PORTALS = [
  {
    id: 'admin',
    index: '01',
    label: 'Super Admin Portal',
    eyebrow: 'Multi-Campus Governance',
    summary:
      'Organization-wide executive cockpit for multi-branch benchmarking, Academic Quality Index (AQI) tracking, and unified school governance.',
    footerNote:
      'Branch-level AQI comparisons, 5-year longitudinal trends, executive alerts, and institutional directory controls.',
    icon: <ShieldCheck size={16} />,
    capabilities: [
      {
        title: 'School & Branch Comparison',
        description: 'Benchmark academic performance, attendance stability, and faculty consistency across every campus.',
      },
      {
        title: 'Academic Quality Index (AQI)',
        description: 'Verified composite quality scoring combining student growth, attendance regularity, and assessment rigor.',
      },
      {
        title: '5-Year Longitudinal Governance',
        description: 'Spot multi-year curriculum trends and cohort progress rather than isolated term snapshots.',
      },
      {
        title: 'Role & Access Permissions',
        description: 'Centralized onboarding for principals, department heads, teachers, students, and parents.',
      },
    ],
  },
  {
    id: 'principal',
    index: '02',
    label: 'Principal Portal',
    eyebrow: 'Campus Leadership & Quality Oversight',
    summary:
      'Campus leadership cockpit engineered for operational excellence, teacher efficacy, longitudinal student risk prevention, and academic logistics.',
    footerNote:
      'Real-time campus diagnostics, teacher efficacy analytics, early intervention triggers, and longitudinal student trajectory trends.',
    icon: <Crown size={16} />,
    capabilities: [
      {
        title: 'Campus Performance Pulse & Health Index',
        description: 'Live campus dashboard tracking daily student and faculty attendance rates, syllabus completion, and department benchmarks.',
      },
      {
        title: 'Early Warning & At-Risk Intervention Engine',
        description: 'Automated multi-factor detection identifying learners facing academic dip or attendance declines, with collaborative intervention plans.',
      },
      {
        title: 'Faculty Efficacy & Classroom Audits',
        description: 'Track teacher attendance regularity, classroom lesson plan coverage, grade submission punctuality, and peer review outcomes.',
      },
      {
        title: 'Examination Logistics & Master Timetable',
        description: 'Schedule term examinations, publish seating blueprints, manage custom grading scales, and review provisional grade transcripts.',
      },
    ],
  },
  {
    id: 'teacher',
    index: '03',
    label: 'Teacher Portal',
    eyebrow: 'Classroom Execution & Student Support',
    summary:
      'Streamlined classroom workspace for attendance, marks entry, skills ratings, homework tracking, and early risk flags.',
    footerNote:
      'Instant gradebooks, skills rubrics, parent communication logs, and early student attention indicators.',
    icon: <BookOpen size={16} />,
    capabilities: [
      {
        title: 'Marks & Skills Rubric Entry',
        description: 'Record exam scores alongside subject-specific skill ratings in a clean, fast gradebook.',
      },
      {
        title: 'Daily Attendance & Dip Alerts',
        description: 'Mark class attendance in seconds with automatic flags for consecutive absences.',
      },
      {
        title: 'Class & Subject Comparison',
        description: 'Compare section averages and identify topics needing class-wide revision.',
      },
      {
        title: 'Intervention Action Logs',
        description: 'Collaborate with principals and parents on targeted support plans for learners.',
      },
    ],
  },
  {
    id: 'student',
    index: '04',
    label: 'Student & Parent Portal',
    eyebrow: 'Clarity for Learners & Parents',
    summary:
      'Clear, motivating view of academic trajectories, attendance consistency, skills feedback, and upcoming examinations.',
    footerNote:
      'Subject mastery snapshots, skills progress cards, timetable visibility, and calm parent progress reports.',
    icon: <GraduationCap size={16} />,
    capabilities: [
      {
        title: 'Personal Academic Trajectory',
        description: 'View term-by-term marks and subject growth curves in plain, encouraging language.',
      },
      {
        title: 'Skills & Feedback Cards',
        description: 'See teacher ratings on analytical thinking, lab work, and participation beyond raw grades.',
      },
      {
        title: 'Attendance & Exam Timetable',
        description: 'Stay ahead of term examination schedules, room allocations, and attendance milestones.',
      },
      {
        title: 'Parent Progress Access',
        description: 'Parents review verified progress updates, attendance alerts, and conference schedules.',
      },
    ],
  },
];

const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 1,
    question: 'Is Optimus Orien an LMS?',
    answer:
      'Optimus Orien is a School Performance Intelligence & Early Intervention platform rather than a traditional file-upload LMS. It connects marks, attendance, skills assessments, and longitudinal trends into actionable insights for principals, teachers, students, and parents.',
    sort_order: 1,
  },
  {
    id: 2,
    question: 'What grades does Optimus Orien support?',
    answer:
      'Optimus Orien supports K–12 institutions across Primary, Middle, O-Level/Matric, and A-Level/Intermediate grades, with customizable grading scales and curriculum boards.',
    sort_order: 2,
  },
  {
    id: 3,
    question: 'Who can use Optimus Orien?',
    answer:
      'Role-based portals are tailored for School Owners & Super Admins, Campus Principals, Subject Teachers, Students, and Parents — ensuring every stakeholder sees the exact insights relevant to them.',
    sort_order: 3,
  },
  {
    id: 4,
    question: "Does Optimus Orien replace the school's existing LMS or ERP?",
    answer:
      'No. Optimus Orien complements your existing fee/ERP or classroom LMS by serving as the dedicated academic intelligence, early intervention, and campus quality layer — or it can run standalone.',
    sort_order: 4,
  },
  {
    id: 5,
    question: 'How does Optimus Orien identify students requiring attention?',
    answer:
      'Our Early Warning & At-Risk Intervention Engine monitors combined academic dips, attendance irregularities, and assessment patterns across terms to surface early attention indicators before final exams.',
    sort_order: 5,
  },
  {
    id: 6,
    question: 'How much does it cost?',
    answer:
      'International subscriptions start at $3.60 per student per month (Standard Tier) and $7.20 per student per month (Premium Tier), with local billing at 499 PKR and 999 PKR per student per month after a 3-day complimentary trial.',
    sort_order: 6,
  },
  {
    id: 7,
    question: "Is my school's data secure?",
    answer:
      'Yes. Campus records are encrypted in transit and at rest with strict role-based access controls, ensuring teachers, principals, and families only view authorized data.',
    sort_order: 7,
  },
  {
    id: 8,
    question: 'How long does it take to implement Optimus Orien?',
    answer:
      'Most campuses complete onboarding — importing classes, subjects, teacher roles, and student rosters — in under 48 hours with guided setup support.',
    sort_order: 8,
  },
];

function getFeatureIcon(iconKey: string): React.ReactNode {
  switch (iconKey) {
    case 'attendance':
      return <CalendarCheck2 size={18} />;
    case 'skills':
      return <Award size={18} />;
    case 'class':
      return <BarChart3 size={18} />;
    case 'risk':
      return <AlertTriangle size={18} />;
    case 'longitudinal':
      return <LineChart size={18} />;
    default:
      return <TrendingUp size={18} />;
  }
}

function getFeatureTint(idx: number): { bg: string; fg: string } {
  const tints = [
    { bg: 'rgba(129,140,248,0.18)', fg: '#A5B4FC' },
    { bg: 'rgba(52,211,153,0.18)', fg: '#6EE7B7' },
    { bg: 'rgba(251,146,60,0.18)', fg: '#FDBA74' },
    { bg: 'rgba(56,189,248,0.18)', fg: '#7DD3FC' },
    { bg: 'rgba(251,191,36,0.18)', fg: '#FCD34D' },
    { bg: 'rgba(167,139,250,0.18)', fg: '#C4B5FD' },
  ];
  return tints[idx % tints.length];
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function PublicHome({ authenticated }: PublicHomeProps) {
  const [cachedSettings] = useState<Record<string, string> | null>(() => readCachedLandingTheme());
  const [landingReady, setLandingReady] = useState<boolean>(() => readCachedLandingTheme() !== null);
  const [landingData, setLandingData] = useState<LandingApiResponse | null>(null);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  // Interactive UI states
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [featureCat, setFeatureCat] = useState<'all' | 'intelligence' | 'community'>('all');
  const [portalIdx, setPortalIdx] = useState(0);
  const [pricingCurrency, setPricingCurrency] = useState<'USD' | 'PKR'>('USD');
  const [stdCalcCurrency, setStdCalcCurrency] = useState<'USD' | 'PKR'>('USD');
  const [premCalcCurrency, setPremCalcCurrency] = useState<'USD' | 'PKR'>('USD');
  const [stdPop, setStdPop] = useState(250);
  const [premPop, setPremPop] = useState(250);
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
    document.documentElement.classList.remove('dark');
    document.title = 'Optimus Orien - School Performance Intelligence & Early Intervention';
    localStorage.setItem('optimus_landing_locale', 'en');

    let cancelled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setLandingReady(true);
    }, 2500);

    request<LandingApiResponse>('public/landing/?locale=en', {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    })
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setLandingData(data);
          if (data.settings) {
            writeCachedLandingTheme(data.settings);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch landing CMS content, using fallbacks:', err);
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelectPlan = (planSlug: string) => {
    try {
      localStorage.setItem('optimus_trial_plan', planSlug);
    } catch {
      // ignore
    }
    navigate(`/login?tab=register&plan=${encodeURIComponent(planSlug)}`);
  };

  const scrollTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const settings = landingData?.settings || cachedSettings || {};
  const primaryColor = settings.landing_primary_color || '#80FFFF';
  const secondaryColor = settings.landing_secondary_color || '#0891b2';
  const bgColor = settings.landing_bg_color || '#ffffff';
  const textColor = settings.landing_text_color || '#1E1B4B';

  const itoCss = getLandingThemeCss(primaryColor, secondaryColor, textColor, bgColor);

  const heroSlide = landingData?.hero_slides?.[0];
  const coreFeatures =
    landingData?.core_features && landingData.core_features.length > 0
      ? landingData.core_features
      : DEFAULT_CORE_FEATURES;
  const faqs =
    landingData?.faqs && landingData.faqs.length > 0 ? landingData.faqs : DEFAULT_FAQS;

  const rawPlans =
    landingData?.plans && landingData.plans.length > 0 ? landingData.plans : DEFAULT_PLANS;

  // Ensure Premium plan always showcases the Community features
  const plans = rawPlans.map((plan) => {
    const isPrem = plan.slug === 'premium' || plan.is_featured;
    if (!isPrem) return plan;
    const existing = new Set((plan.features || []).map((f) => f.toLowerCase()));
    const additions = PREMIUM_COMMUNITY_FEATURES.filter((f) => !existing.has(f.toLowerCase()));
    return {
      ...plan,
      features: [...(plan.features || []), ...additions],
    };
  });

  const stdPlan = plans.find((p) => p.slug === 'standard') || DEFAULT_PLANS[0];
  const premPlan = plans.find((p) => p.slug === 'premium' || p.is_featured) || DEFAULT_PLANS[1];

  const stdUsdRate = parseFloat(stdPlan.price_usd_per_student || '3.60') || 3.6;
  const stdPkrRate = parseFloat(stdPlan.price_pkr_per_student || '499') || 499;
  const premUsdRate = parseFloat(premPlan.price_usd_per_student || '7.20') || 7.2;
  const premPkrRate = parseFloat(premPlan.price_pkr_per_student || '999') || 999;

  const stdTotal =
    stdCalcCurrency === 'PKR'
      ? `PKR ${Math.round(stdPop * stdPkrRate).toLocaleString('en-US')}`
      : `$${(stdPop * stdUsdRate).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const premTotal =
    premCalcCurrency === 'PKR'
      ? `PKR ${Math.round(premPop * premPkrRate).toLocaleString('en-US')}`
      : `$${(premPop * premUsdRate).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const stdSliderPct = ((stdPop - 50) / (5000 - 50)) * 100;
  const premSliderPct = ((premPop - 50) / (5000 - 50)) * 100;

  const activePortal = SCHOOL_PORTALS[portalIdx] || SCHOOL_PORTALS[0];

  const intelligenceCards = coreFeatures.map((f, idx) => ({
    key: `core-${f.id}`,
    title: f.title,
    description: f.description,
    icon: getFeatureIcon(f.icon_key),
    tint: getFeatureTint(idx),
    cat: 'intelligence' as const,
  }));

  const communityCards = COMMUNITY_MODULES.map((m) => ({
    key: m.id,
    title: m.title,
    description: m.description,
    icon: m.icon,
    tint: m.tint,
    cat: 'community' as const,
  }));

  const allFeatureCards = [...intelligenceCards, ...communityCards];
  const visibleFeatureCards =
    featureCat === 'all'
      ? allFeatureCards
      : allFeatureCards.filter((c) => c.cat === featureCat);

  const navLinks: [string, string][] = [
    ['features', 'Platform'],
    ['portals', 'Portals'],
    ['pricing', 'Pricing'],
    ['find-school-teaser', 'Find Schools'],
    ['faq', 'FAQ'],
  ];

  if (!landingReady) {
    return (
      <div className="ito" dir="ltr">
        <style>{itoCss}</style>
        <header className="ito-nav is-solid">
          <div className="ito-nav-inner">
            <button type="button" className="ito-brand" onClick={() => navigate('/')}>
              <span className="ito-wordmark">
                OPTIMUS <span>ORIEN</span>
              </span>
              <span className="ito-tag">For Schools</span>
            </button>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="ito" dir="ltr">
      <style>{itoCss}</style>

      {/* Navbar */}
      <header className={`ito-nav${scrolled || menuOpen ? ' is-solid' : ''}`}>
        <div className="ito-nav-inner">
          <button
            type="button"
            className="ito-brand"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Optimus Orien home"
          >
            <span className="ito-wordmark">
              OPTIMUS <span>ORIEN</span>
            </span>
            <span className="ito-tag">For Schools</span>
          </button>

          <nav className="ito-links" aria-label="Page sections">
            {navLinks.map(([id, label]) => (
              <button type="button" key={id} onClick={() => scrollTo(id)}>
                {label}
              </button>
            ))}
          </nav>

          <div className="ito-nav-actions">
            <button
              type="button"
              className="ito-switch"
              onClick={() => navigate('/for-teachers')}
            >
              For Independent Teachers ↗
            </button>
            {authenticated ? (
              <button
                type="button"
                className="ito-btn ito-btn-dark ito-btn-sm"
                onClick={() => navigate('/app')}
              >
                Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="ito-btn ito-btn-ghost ito-btn-sm"
                  onClick={() => navigate('/login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="ito-btn ito-btn-primary ito-btn-sm"
                  onClick={() => navigate('/login?tab=register')}
                >
                  Start 3-Day Trial
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            className="ito-burger"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} color={textColor} /> : <Menu size={22} color={textColor} />}
          </button>
        </div>

        {menuOpen && (
          <div className="ito-mobile-menu">
            {navLinks.map(([id, label]) => (
              <button type="button" key={id} onClick={() => scrollTo(id)}>
                {label}
              </button>
            ))}
            <button type="button" onClick={() => navigate('/for-teachers')}>
              For Independent Teachers ↗
            </button>
            {authenticated ? (
              <button
                type="button"
                className="ito-btn ito-btn-primary"
                onClick={() => navigate('/app')}
              >
                Dashboard
              </button>
            ) : (
              <>
                <button type="button" onClick={() => navigate('/login')}>
                  Sign in
                </button>
                <button
                  type="button"
                  className="ito-btn ito-btn-primary"
                  onClick={() => navigate('/login?tab=register')}
                >
                  Start 3-Day Trial
                </button>
              </>
            )}
          </div>
        )}
      </header>

      <main>
        {/* Hero with Dynamic Interactive Center Dots Circle */}
        <section id="masthead" className="ito-hero">
          <ParticleField primaryColor={primaryColor} secondaryColor={secondaryColor} />
          <div className="ito-hero-inner">
            <h1>{heroSlide?.title || 'OPTIMUS ORIEN'}</h1>
            <p>
              {heroSlide?.subtitle ||
                'Transform raw attendance and marks into early warning insights, longitudinal academic intelligence, and verified campus quality rankings.'}
            </p>
            <div className="ito-hero-cta">
              {authenticated ? (
                <button
                  type="button"
                  className="ito-btn ito-btn-primary ito-btn-lg"
                  onClick={() => navigate('/app')}
                >
                  Go to Dashboard <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  className="ito-btn ito-btn-primary ito-btn-lg"
                  onClick={() => handleSelectPlan('standard')}
                >
                  For Schools — Start Trial <ArrowRight size={16} />
                </button>
              )}
              <button
                type="button"
                className="ito-btn ito-btn-outline ito-btn-lg"
                onClick={() => navigate('/for-teachers')}
              >
                For Independent Teachers
              </button>
            </div>
          </div>
        </section>

        {/* Dark Showcase: Core Intelligence + Community Features */}
        <section id="features" className="ito-section ito-section-white">
          <div className="ito-wrap">
            <div className="ito-dark">
              <div className="ito-dark-head">
                <span className="ito-pill ito-pill-dark">School Performance Intelligence</span>
                <h3>One Platform. One Performance Picture.</h3>
                <p>
                  Connect academic performance, attendance intelligence, early risk intervention, and
                  school-wide community networking in one unified platform.
                </p>
              </div>

              <div className="ito-tabs" role="tablist" aria-label="Filter platform capabilities">
                <button
                  type="button"
                  role="tab"
                  aria-selected={featureCat === 'all'}
                  className={featureCat === 'all' ? 'on' : ''}
                  onClick={() => setFeatureCat('all')}
                >
                  All Capabilities
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={featureCat === 'intelligence'}
                  className={featureCat === 'intelligence' ? 'on' : ''}
                  onClick={() => setFeatureCat('intelligence')}
                >
                  Academic Intelligence
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={featureCat === 'community'}
                  className={featureCat === 'community' ? 'on' : ''}
                  onClick={() => setFeatureCat('community')}
                >
                  Community &amp; Network
                </button>
              </div>

              <div className="ito-modules">
                {visibleFeatureCards.map((card) => (
                  <article key={card.key} className="ito-module">
                    <span
                      className="ito-module-icon"
                      style={{ background: card.tint.bg, color: card.tint.fg }}
                    >
                      {card.icon}
                    </span>
                    <h4>{card.title}</h4>
                    <p>{card.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Role-Based Experiences */}
        <section id="portals" className="ito-section ito-section-grey">
          <div className="ito-wrap">
            <div className="ito-center">
              <span className="ito-pill">Role-Based Experiences</span>
              <h2 className="ito-h2">One Platform. Multiple Perspectives.</h2>
              <p className="ito-lead">
                Every stakeholder sees exactly the intelligence they need from systemic executive
                oversight to daily student growth.
              </p>
            </div>

            <div className="ito-tabs ito-tabs-light" role="tablist" aria-label="School portals">
              {SCHOOL_PORTALS.map((portal, idx) => (
                <button
                  type="button"
                  role="tab"
                  key={portal.id}
                  aria-selected={portalIdx === idx}
                  className={portalIdx === idx ? 'on' : ''}
                  onClick={() => setPortalIdx(idx)}
                >
                  {portal.icon} {portal.label}
                </button>
              ))}
            </div>

            <div key={activePortal.id} className="ito-portal-single">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span
                  className="ito-plan-badge"
                  style={{ marginBottom: 4 }}
                >
                  {activePortal.eyebrow}
                </span>
                <h3 style={{ fontSize: 'clamp(1.35rem,2.4vw,1.85rem)', fontWeight: 800 }}>
                  {activePortal.label} Capabilities &amp; Operations
                </h3>
                <p style={{ fontSize: 15, lineHeight: 1.65, color: '#475569', maxWidth: 820 }}>
                  {activePortal.summary}
                </p>
              </div>

              <div className="ito-portal-grid">
                {activePortal.capabilities.map((cap, idx) => (
                  <div key={cap.title} className="ito-portal-cap">
                    <span className="ito-portal-num">0{idx + 1}</span>
                    <div>
                      <h4 style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 4 }}>
                        {cap.title}
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.55, color: '#64748b' }}>
                        {cap.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="ito-portal-foot">
                <div style={{ maxWidth: 740 }}>
                  <strong style={{ fontSize: 15, color: 'var(--ink)', display: 'block', marginBottom: 4 }}>
                    {activePortal.label}
                  </strong>
                  <span style={{ fontSize: 13.5, color: '#64748b' }}>{activePortal.footerNote}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    aria-label="Previous portal"
                    className="ito-btn ito-btn-ghost ito-btn-sm"
                    onClick={() =>
                      setPortalIdx((prev) => (prev - 1 + SCHOOL_PORTALS.length) % SCHOOL_PORTALS.length)
                    }
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="ito-portal-counter">
                    {activePortal.index} / 0{SCHOOL_PORTALS.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next portal"
                    className="ito-btn ito-btn-ghost ito-btn-sm"
                    onClick={() => setPortalIdx((prev) => (prev + 1) % SCHOOL_PORTALS.length)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Student-Based Pricing */}
        <section id="pricing" className="ito-section ito-section-white">
          <div className="ito-wrap ito-pricing">
            <div className="ito-pricing-intro">
              <span className="ito-pill">Institutional Pricing</span>
              <h2 className="ito-h2">
                Student-Based <span className="ito-grad-text">Pricing</span>
              </h2>
              <p className="ito-lead">
                Experience full platform access with a 3-day complimentary trial. Explore all Premium
                features including Community Leaderboard, Connection Requests, and Direct Chatting.
              </p>

              <div className="ito-currency" role="group" aria-label="Currency">
                <button
                  type="button"
                  className={pricingCurrency === 'USD' ? 'on' : ''}
                  onClick={() => setPricingCurrency('USD')}
                >
                  USD ($)
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pricingCurrency === 'PKR'}
                  aria-label="Toggle currency between USD and PKR"
                  className="switch"
                  style={{
                    background:
                      pricingCurrency === 'PKR'
                        ? `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`
                        : hexToRgba(primaryColor, 0.3),
                  }}
                  onClick={() => setPricingCurrency((c) => (c === 'USD' ? 'PKR' : 'USD'))}
                >
                  <i className={pricingCurrency === 'PKR' ? 'right' : ''} />
                </button>
                <button
                  type="button"
                  className={pricingCurrency === 'PKR' ? 'on' : ''}
                  onClick={() => setPricingCurrency('PKR')}
                >
                  PKR (Rs)
                </button>
              </div>

              <ul className="ito-checks">
                {[
                  '3-day complimentary trial',
                  'All role portals included',
                  'No setup fees or hardware required',
                  'Cancel or switch tiers anytime',
                ].map((x) => (
                  <li key={x}>
                    <CheckCircle2 size={15} color="#059669" /> {x}
                  </li>
                ))}
              </ul>
            </div>

            <div className="ito-plans">
              {plans.map((p) => {
                const isPrem = p.slug === 'premium' || p.is_featured;
                const priceDisplay =
                  pricingCurrency === 'PKR'
                    ? `${Math.round(parseFloat(p.price_pkr_per_student || '0'))} PKR`
                    : `$${parseFloat(p.price_usd_per_student || '0').toFixed(2)}`;
                const equivDisplay =
                  pricingCurrency === 'PKR'
                    ? `or $${parseFloat(p.price_usd_per_student || '0').toFixed(2)} USD / student / mo`
                    : `or ${Math.round(parseFloat(p.price_pkr_per_student || '0'))} PKR / student / mo`;

                const cardTextColor = isPrem
                  ? (settings.landing_prem_card_text_color || '')
                  : (settings.landing_std_card_text_color || '');
                const btnBgColor = isPrem
                  ? (settings.landing_cta_button_premium_color || '')
                  : (settings.landing_cta_button_color || '');
                const btnTextColor = isPrem
                  ? (settings.landing_prem_btn_text_color || (btnBgColor ? (isLightHex(btnBgColor) ? '#0f172a' : '#ffffff') : ''))
                  : (settings.landing_std_btn_text_color || (btnBgColor ? (isLightHex(btnBgColor) ? '#0f172a' : '#ffffff') : ''));

                return (
                  <div
                    key={p.id || p.slug}
                    className={`ito-plan${isPrem ? ' premium' : ''}`}
                    style={cardTextColor ? { color: cardTextColor } : undefined}
                  >
                    <div className="ito-plan-top">
                      <span className="ito-plan-badge">
                        {isPrem ? <Crown size={12} /> : <ShieldCheck size={12} />} {p.name}
                      </span>
                      <small style={cardTextColor ? { color: cardTextColor, opacity: 0.85 } : undefined}>{p.tagline}</small>
                    </div>
                    <div className="ito-price" style={cardTextColor ? { color: cardTextColor } : undefined}>
                      {priceDisplay}
                      <span style={cardTextColor ? { color: cardTextColor, opacity: 0.8 } : undefined}> / student / mo</span>
                    </div>
                    <p className="ito-equiv" style={cardTextColor ? { color: cardTextColor, opacity: 0.78 } : undefined}>{equivDisplay}</p>
                    <div className="ito-meter" style={cardTextColor ? { color: cardTextColor } : undefined}>
                      <span>{isPrem ? 'Full Intelligence + Community' : 'Core Operations Suite'}</span>
                      <div className="ito-progress">
                        <i
                          style={{
                            width: isPrem ? '100%' : '55%',
                            background: isPrem
                              ? `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`
                              : secondaryColor,
                          }}
                        />
                      </div>
                    </div>
                    <ul>
                      {(p.features || []).map((f) => (
                        <li key={f} style={cardTextColor ? { color: cardTextColor } : undefined}>
                          <CheckCircle2 size={15} color={secondaryColor} /> {f}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className={`ito-btn ${isPrem ? 'ito-btn-primary' : 'ito-btn-dark'}`}
                      style={{
                        ...(btnBgColor ? { background: btnBgColor, boxShadow: 'none' } : {}),
                        ...(btnTextColor ? { color: btnTextColor } : {}),
                      }}
                      onClick={() => handleSelectPlan(p.slug)}
                    >
                      Get Started with {p.name} <ArrowRight size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive Investment Calculator */}
        <section id="calculator" className="ito-section ito-section-grey">
          <div className="ito-wrap">
            <div className="ito-center">
              <span className="ito-pill">Investment Estimator</span>
              <h2 className="ito-h2">Investment Calculator</h2>
              <p className="ito-lead">
                Estimate your monthly investment based on your active student population.
              </p>
            </div>

            <div className="ito-calc-grid">
              {/* Standard Calculator */}
              <div className="ito-calc-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="ito-plan-badge">{stdPlan.name}</span>
                  <div className="ito-currency">
                    <button
                      type="button"
                      className={stdCalcCurrency === 'USD' ? 'on' : ''}
                      onClick={() => setStdCalcCurrency('USD')}
                    >
                      USD
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={stdCalcCurrency === 'PKR'}
                      aria-label="Toggle Standard calculator currency"
                      className="switch"
                      style={{
                        background:
                          stdCalcCurrency === 'PKR' ? secondaryColor : hexToRgba(primaryColor, 0.3),
                      }}
                      onClick={() => setStdCalcCurrency((c) => (c === 'USD' ? 'PKR' : 'USD'))}
                    >
                      <i className={stdCalcCurrency === 'PKR' ? 'right' : ''} />
                    </button>
                    <button
                      type="button"
                      className={stdCalcCurrency === 'PKR' ? 'on' : ''}
                      onClick={() => setStdCalcCurrency('PKR')}
                    >
                      PKR
                    </button>
                  </div>
                </div>

                <div className="ito-price">
                  {stdCalcCurrency === 'USD' ? `$${stdUsdRate.toFixed(2)}` : `${Math.round(stdPkrRate)} PKR`}
                  <span> / student / mo</span>
                </div>
                <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.55 }}>
                  {stdPlan.description}
                </p>

                <div className="ito-calc-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
                    <span>Institutional Student Population</span>
                    <span>{stdPop.toLocaleString()} Students</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={5000}
                    step={50}
                    value={stdPop}
                    onChange={(e) => setStdPop(Number(e.target.value))}
                    aria-label="Standard Tier student count"
                    className="ito-calc-range"
                    style={{
                      background: `linear-gradient(to right, ${secondaryColor} 0%, ${secondaryColor} ${stdSliderPct}%, #e2e8f0 ${stdSliderPct}%, #e2e8f0 100%)`,
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>Estimated Monthly Investment</span>
                    <strong style={{ fontSize: 20, fontFamily: 'Outfit, sans-serif', color: secondaryColor }}>{stdTotal}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="ito-btn ito-btn-dark"
                  style={{
                    ...(settings.landing_cta_button_color ? { background: settings.landing_cta_button_color, boxShadow: 'none' } : {}),
                    ...(settings.landing_std_btn_text_color
                      ? { color: settings.landing_std_btn_text_color }
                      : settings.landing_cta_button_color
                        ? { color: isLightHex(settings.landing_cta_button_color) ? '#0f172a' : '#ffffff' }
                        : {}),
                  }}
                  onClick={() => handleSelectPlan(stdPlan.slug)}
                >
                  Choose {stdPlan.name} <ArrowRight size={15} />
                </button>
              </div>

              {/* Premium Calculator */}
              <div className="ito-calc-card premium">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span className="ito-plan-badge">
                    <Sparkles size={12} /> {premPlan.name} · Most Popular
                  </span>
                  <div className="ito-currency">
                    <button
                      type="button"
                      className={premCalcCurrency === 'USD' ? 'on' : ''}
                      onClick={() => setPremCalcCurrency('USD')}
                    >
                      USD
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={premCalcCurrency === 'PKR'}
                      aria-label="Toggle Premium calculator currency"
                      className="switch"
                      style={{
                        background:
                          premCalcCurrency === 'PKR'
                            ? `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`
                            : hexToRgba(primaryColor, 0.3),
                      }}
                      onClick={() => setPremCalcCurrency((c) => (c === 'USD' ? 'PKR' : 'USD'))}
                    >
                      <i className={premCalcCurrency === 'PKR' ? 'right' : ''} />
                    </button>
                    <button
                      type="button"
                      className={premCalcCurrency === 'PKR' ? 'on' : ''}
                      onClick={() => setPremCalcCurrency('PKR')}
                    >
                      PKR
                    </button>
                  </div>
                </div>

                <div className="ito-price">
                  {premCalcCurrency === 'USD' ? `$${premUsdRate.toFixed(2)}` : `${Math.round(premPkrRate)} PKR`}
                  <span> / student / mo</span>
                </div>
                <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.55 }}>
                  {premPlan.description}
                </p>

                <div className="ito-calc-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
                    <span>Institutional Student Population</span>
                    <span>{premPop.toLocaleString()} Students</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={5000}
                    step={50}
                    value={premPop}
                    onChange={(e) => setPremPop(Number(e.target.value))}
                    aria-label="Premium Tier student count"
                    className="ito-calc-range"
                    style={{
                      background: `linear-gradient(to right, ${secondaryColor} 0%, ${secondaryColor} ${premSliderPct}%, #e2e8f0 ${premSliderPct}%, #e2e8f0 100%)`,
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>Estimated Monthly Investment</span>
                    <strong style={{ fontSize: 20, fontFamily: 'Outfit, sans-serif', color: secondaryColor }}>{premTotal}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="ito-btn ito-btn-primary"
                  style={{
                    ...(settings.landing_cta_button_premium_color ? { background: settings.landing_cta_button_premium_color, boxShadow: 'none' } : {}),
                    ...(settings.landing_prem_btn_text_color
                      ? { color: settings.landing_prem_btn_text_color }
                      : settings.landing_cta_button_premium_color
                        ? { color: isLightHex(settings.landing_cta_button_premium_color) ? '#0f172a' : '#ffffff' }
                        : {}),
                  }}
                  onClick={() => handleSelectPlan(premPlan.slug)}
                >
                  Choose {premPlan.name} <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Public Campus Leaderboard Teaser */}
        <section id="find-school-teaser" className="ito-section ito-section-white">
          <div className="ito-wrap">
            <div className="ito-closer" style={{ maxWidth: 1120, textAlign: 'left', alignItems: 'stretch' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
                <div>
                  <span className="ito-pill" style={{ marginBottom: 12 }}>
                    <Award size={14} color={secondaryColor} /> Public Campus Leaderboard
                  </span>
                  <h2 className="ito-h2" style={{ fontSize: 'clamp(1.6rem,3vw,2.35rem)', marginBottom: 8 }}>
                    Find Top Performing Campuses on Optimus Orien
                  </h2>
                  <p style={{ fontSize: 15, color: '#475569', maxWidth: 680, lineHeight: 1.6 }}>
                    Parents and prospective families can discover registered institutions ranked by
                    verified Academic Quality Index (AQI), curriculum boards, and facilities.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ito-btn ito-btn-outline ito-btn-sm"
                    onClick={() => navigate('/tutors')}
                  >
                    Browse Tutor Directory <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    className="ito-btn ito-btn-primary ito-btn-sm"
                    onClick={() => navigate('/schools')}
                  >
                    Explore Full Leaderboard <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(`/schools?search=${encodeURIComponent(searchQuery)}`);
                }}
                className="ito-search-bar"
              >
                <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                  <Search size={18} color="#64748b" style={{ position: 'absolute', left: 12 }} />
                  <input
                    type="text"
                    placeholder="Search by school name, city (e.g. Lahore, Islamabad), or curriculum board..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <button type="submit" className="ito-btn ito-btn-primary ito-btn-sm">
                  Search
                </button>
              </form>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Popular locations:</span>
                {['Lahore', 'Islamabad', 'Karachi', 'Rawalpindi', 'Faisalabad'].map((city) => (
                  <button
                    key={city}
                    type="button"
                    className="ito-city-pill"
                    onClick={() => navigate(`/schools?city=${city}`)}
                  >
                    {city}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => navigate('/schools/methodology')}
                  style={{
                    marginLeft: 'auto',
                    background: 'none',
                    border: 'none',
                    color: secondaryColor,
                    textDecoration: 'underline',
                    fontSize: 13.5,
                    fontWeight: 700,
                  }}
                >
                  How We Compute Rankings
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="ito-faq">
          <div className="ito-wrap">
            <div className="ito-center ito-center-dark">
              <span className="ito-pill ito-pill-dark">FAQ</span>
              <h2 className="ito-h2">Frequently Asked Questions</h2>
              <p className="ito-lead">
                Everything schools, principals, and parents ask before onboarding.
              </p>
            </div>

            <div className="ito-faq-grid">
              {faqs.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={item.id || item.question} className={`ito-faq-item${open ? ' open' : ''}`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                    >
                      <span>{item.question}</span>
                      {open ? (
                        <Minus size={18} color={secondaryColor} />
                      ) : (
                        <Plus size={18} color="#94a3b8" />
                      )}
                    </button>
                    {open && (
                      <div
                        className="ito-faq-ans"
                        dangerouslySetInnerHTML={{ __html: item.answer }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="ito-faq-foot">
              <span>Have a specific question for your campus?</span>
              <button
                type="button"
                className="ito-btn ito-btn-light ito-btn-sm"
                onClick={() => setContactModalOpen(true)}
              >
                Contact Us
              </button>
            </div>
          </div>
        </section>

        {/* Giant Wordmark */}
        <section className="ito-giant-wordmark" aria-label="Brand Wordmark">
          <h2>OPTIMUS ORIEN</h2>
        </section>
      </main>

      {/* Footer */}
      <footer className="ito-footer">
        <div className="ito-wrap">
          <div className="ito-footer-grid">
            <div>
              <span className="ito-wordmark ito-wordmark-footer">
                OPTIMUS <span>ORIEN</span>
              </span>
              <p>
                School Performance Intelligence &amp; Early Intervention — built for schools,
                principals, teachers, students, and parents.
              </p>
              <div className="ito-footer-btns">
                {authenticated ? (
                  <button
                    type="button"
                    className="ito-btn ito-btn-primary ito-btn-sm"
                    onClick={() => navigate('/app')}
                  >
                    Open Dashboard
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ito-btn ito-btn-primary ito-btn-sm"
                      onClick={() => navigate('/login?tab=register')}
                    >
                      Start 3-Day Trial
                    </button>
                    <button
                      type="button"
                      className="ito-btn ito-btn-ghost ito-btn-sm"
                      onClick={() => navigate('/login')}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            </div>

            <div>
              <h3>Platform</h3>
              <button type="button" className="ito-link-btn" onClick={() => scrollTo('features')}>
                Capabilities
              </button>
              <button type="button" className="ito-link-btn" onClick={() => scrollTo('portals')}>
                Role Portals
              </button>
              <button type="button" className="ito-link-btn" onClick={() => scrollTo('pricing')}>
                Pricing Plans
              </button>
              <button type="button" className="ito-link-btn" onClick={() => scrollTo('calculator')}>
                Investment Calculator
              </button>
            </div>

            <div>
              <h3>Directory</h3>
              <button type="button" className="ito-link-btn" onClick={() => navigate('/schools')}>
                Campus Leaderboard
              </button>
              <button type="button" className="ito-link-btn" onClick={() => navigate('/tutors')}>
                Tutor Directory
              </button>
              <button
                type="button"
                className="ito-link-btn"
                onClick={() => navigate('/for-teachers')}
              >
                For Independent Teachers ↗
              </button>
              <button
                type="button"
                className="ito-link-btn"
                onClick={() => navigate('/schools/methodology')}
              >
                AQI Methodology
              </button>
            </div>

            <div>
              <h3>Company</h3>
              <button type="button" className="ito-link-btn" onClick={() => navigate('/about')}>
                About Us
              </button>
              <button type="button" className="ito-link-btn" onClick={() => navigate('/privacy')}>
                Privacy Policy
              </button>
              <button type="button" className="ito-link-btn" onClick={() => navigate('/terms')}>
                Terms of Service
              </button>
              <button
                type="button"
                className="ito-link-btn"
                onClick={() => setContactModalOpen(true)}
              >
                Contact Support
              </button>
            </div>
          </div>

          <div className="ito-footer-bottom">
            <span>© {new Date().getFullYear()} Optimus Orien. All rights reserved.</span>
            <span>School Performance Intelligence &amp; Early Intervention</span>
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
