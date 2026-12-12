export interface SchoolFeature {
  title: string;
  description: string;
  tintBg: string;
  tintBorder: string;
  iconBg: string;
  iconColor: string;
  iconName:
    | 'TrendingUp'
    | 'CalendarCheck2'
    | 'Award'
    | 'BarChart3'
    | 'AlertTriangle'
    | 'LineChart';
}

export const SCHOOL_FEATURES: SchoolFeature[] = [
  {
    title: 'Academic Performance',
    description:
      'Track student performance across subjects, assessments, terms, and academic years.',
    tintBg: 'bg-[#F0F9FF]/70',
    tintBorder: 'border-[#E0F2FE]',
    iconBg: 'bg-[#E0F2FE]',
    iconColor: 'text-[#0284C7]',
    iconName: 'TrendingUp',
  },
  {
    title: 'Attendance Intelligence',
    description:
      'Monitor attendance patterns and identify students whose attendance may require attention.',
    tintBg: 'bg-[#ECFDF5]/65',
    tintBorder: 'border-[#D1FAE5]',
    iconBg: 'bg-[#D1FAE5]',
    iconColor: 'text-[#059669]',
    iconName: 'CalendarCheck2',
  },
  {
    title: 'Skills Assessment',
    description:
      'Record subject-specific skill ratings and monitor development beyond examination marks.',
    tintBg: 'bg-[#FFF7ED]/70',
    tintBorder: 'border-[#FFEDD5]',
    iconBg: 'bg-[#FFEDD5]',
    iconColor: 'text-[#EA580C]',
    iconName: 'Award',
  },
  {
    title: 'Class Performance',
    description:
      'Understand how each class is performing by comparing subject-level performance and class averages.',
    tintBg: 'bg-[#F5F3FF]/65',
    tintBorder: 'border-[#E9E4FF]',
    iconBg: 'bg-[#EDE9FE]',
    iconColor: 'text-[#6366F1]',
    iconName: 'BarChart3',
  },
  {
    title: 'Student Risk Identification',
    description:
      'Identify students whose combined performance indicators suggest that they may require additional support.',
    tintBg: 'bg-[#FFFBEB]/75',
    tintBorder: 'border-[#FEF3C7]',
    iconBg: 'bg-[#FEF3C7]',
    iconColor: 'text-[#D97706]',
    iconName: 'AlertTriangle',
  },
  {
    title: 'Longitudinal Analysis',
    description:
      'Track performance over time instead of looking at isolated examination results.',
    tintBg: 'bg-[#F0F9FF]/70',
    tintBorder: 'border-[#E0F2FE]',
    iconBg: 'bg-[#E0F2FE]',
    iconColor: 'text-[#0284C7]',
    iconName: 'LineChart',
  },
];

export interface SchoolPortalRole {
  id: 'admin' | 'principal' | 'teacher' | 'student';
  index: string;
  label: string;
  eyebrow: string;
  heading: string;
  summary: string;
  footerNote: string;
  capabilities: { title: string; description: string }[];
}

export const SCHOOL_PORTAL_ROLES: SchoolPortalRole[] = [
  {
    id: 'admin',
    index: '01',
    label: 'Super Admin Portal',
    eyebrow: 'Multi-Campus Governance',
    heading: 'Super Admin Portal Capabilities & Oversight',
    summary:
      'Organization-wide executive cockpit for multi-branch benchmarking, Academic Quality Index (AQI) tracking, and unified school governance.',
    footerNote:
      'Branch-level AQI comparisons, 5-year longitudinal trends, executive alerts, and institutional directory controls.',
    capabilities: [
      {
        title: 'School & Branch Comparison',
        description:
          'Benchmark academic performance, attendance stability, and faculty consistency across every campus.',
      },
      {
        title: 'Academic Quality Index (AQI)',
        description:
          'Verified composite quality scoring combining student growth, attendance regularity, and assessment rigor.',
      },
      {
        title: '5-Year Longitudinal Governance',
        description:
          'Spot multi-year curriculum trends and cohort progress rather than isolated term snapshots.',
      },
      {
        title: 'Role & Access Permissions',
        description:
          'Centralized onboarding for principals, department heads, teachers, students, and parents.',
      },
    ],
  },
  {
    id: 'principal',
    index: '02',
    label: 'Principal Portal',
    eyebrow: 'Campus Leadership & Quality Oversight',
    heading: 'Principal Portal Capabilities & Operations',
    summary:
      'Campus leadership cockpit engineered for operational excellence, teacher efficacy, longitudinal student risk prevention, and academic logistics.',
    footerNote:
      'Real-time campus diagnostics, teacher efficacy analytics, early intervention triggers, and longitudinal student trajectory trends.',
    capabilities: [
      {
        title: 'Campus Performance Pulse & Health Index',
        description:
          'Live campus dashboard tracking daily student and faculty attendance rates, syllabus completion percentage, and department-level academic benchmarks.',
      },
      {
        title: 'Early Warning & At-Risk Intervention Engine',
        description:
          'Automated multi-factor detection identifying learners facing academic dip or attendance declines, complete with collaborative intervention plans.',
      },
      {
        title: 'Faculty Efficacy & Classroom Audits',
        description:
          'Track teacher attendance regularity, classroom lesson plan coverage, grade submission punctuality, and peer review outcomes.',
      },
      {
        title: 'Examination Logistics & Master Timetable',
        description:
          'Schedule term examinations, publish seating blueprints, manage custom grading scales, and review provisional grade transcripts.',
      },
    ],
  },
  {
    id: 'teacher',
    index: '03',
    label: 'Teacher Portal',
    eyebrow: 'Classroom Execution & Student Support',
    heading: 'Teacher Portal Capabilities & Daily Workflow',
    summary:
      'Streamlined classroom workspace for attendance, marks entry, skills ratings, homework tracking, and early risk flags.',
    footerNote:
      'Instant gradebooks, skills rubrics, parent communication logs, and early student attention indicators.',
    capabilities: [
      {
        title: 'Marks & Skills Rubric Entry',
        description:
          'Record exam scores alongside subject-specific skill ratings in a clean, fast gradebook.',
      },
      {
        title: 'Daily Attendance & Dip Alerts',
        description:
          'Mark class attendance in seconds with automatic flags for consecutive absences.',
      },
      {
        title: 'Class & Subject Comparison',
        description:
          'Compare section averages and identify topics needing class-wide revision.',
      },
      {
        title: 'Intervention Action Logs',
        description:
          'Collaborate with principals and parents on targeted support plans for learners.',
      },
    ],
  },
  {
    id: 'student',
    index: '04',
    label: 'Student Portal',
    eyebrow: 'Clarity for Learners & Parents',
    heading: 'Student & Parent Portal Experience',
    summary:
      'Clear, motivating view of academic trajectories, attendance consistency, skills feedback, and upcoming examinations.',
    footerNote:
      'Subject mastery snapshots, skills progress cards, timetable visibility, and calm parent progress reports.',
    capabilities: [
      {
        title: 'Personal Academic Trajectory',
        description:
          'View term-by-term marks and subject growth curves in plain, encouraging language.',
      },
      {
        title: 'Skills & Feedback Cards',
        description:
          'See teacher ratings on analytical thinking, lab work, and participation beyond raw grades.',
      },
      {
        title: 'Attendance & Exam Timetable',
        description:
          'Stay ahead of term examination schedules, room allocations, and attendance milestones.',
      },
      {
        title: 'Parent Progress Access',
        description:
          'Parents review verified progress updates, attendance alerts, and conference schedules.',
      },
    ],
  },
];

export const SCHOOL_STANDARD_FEATURES = [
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
];

export const SCHOOL_PREMIUM_FEATURES = [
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
];

export interface CampusLeaderboardEntry {
  rank: string;
  name: string;
  city: string;
  board: string;
  aqi: string;
  highlights: string;
}

export const CAMPUS_LEADERBOARD: CampusLeaderboardEntry[] = [
  {
    rank: '01',
    name: 'Beacon Crest Academy — Gulberg Campus',
    city: 'Lahore',
    board: 'Cambridge O/A Level',
    aqi: '96.4 AQI',
    highlights: 'STEM Labs · Early Intervention Active · 98% Attendance',
  },
  {
    rank: '02',
    name: 'Margalla Horizon High School',
    city: 'Islamabad',
    board: 'Federal Board (FBISE)',
    aqi: '94.8 AQI',
    highlights: '5-Year Longitudinal Tracking · Robotics & Debate',
  },
  {
    rank: '03',
    name: 'Clifton Scholars Collegiate',
    city: 'Karachi',
    board: 'Cambridge & Aga Khan Board',
    aqi: '93.5 AQI',
    highlights: 'Skills Assessment Suite · Library & Science Wing',
  },
  {
    rank: '04',
    name: 'Potohar Model Grammar School',
    city: 'Rawalpindi',
    board: 'Federal Board (FBISE)',
    aqi: '91.9 AQI',
    highlights: 'Faculty Efficacy Verified · Parent Portal Enabled',
  },
  {
    rank: '05',
    name: 'Chenab Valley Science Academy',
    city: 'Faisalabad',
    board: 'BISE Faisalabad',
    aqi: '90.7 AQI',
    highlights: 'Monthly Benchmarking · Remedial Math Labs',
  },
];

export const SCHOOL_FAQ_ITEMS = [
  {
    question: 'Is Optimus Orien an LMS?',
    answer:
      'Optimus Orien is a School Performance Intelligence & Early Intervention platform rather than a traditional file-upload LMS. It connects marks, attendance, skills assessments, and longitudinal trends into actionable insights for principals, teachers, students, and parents.',
  },
  {
    question: 'What grades does Optimus Orien support?',
    answer:
      'Optimus Orien supports K–12 institutions across Primary, Middle, O-Level/Matric, and A-Level/Intermediate grades, with customizable grading scales and curriculum boards.',
  },
  {
    question: 'Who can use Optimus Orien?',
    answer:
      'Role-based portals are tailored for School Owners & Super Admins, Campus Principals, Subject Teachers, Students, and Parents—ensuring every stakeholder sees the exact insights relevant to them.',
  },
  {
    question: "Does Optimus Orien replace the school's existing LMS or ERP?",
    answer:
      'No. Optimus Orien complements your existing fee/ERP or classroom LMS by serving as the dedicated academic intelligence, early intervention, and campus quality layer—or it can run standalone for academic operations.',
  },
  {
    question: 'What information can schools track?',
    answer:
      'Schools track term and assessment marks, daily attendance patterns, subject-specific skills ratings, class-level averages, teacher submission punctuality, and multi-year longitudinal student trajectories.',
  },
  {
    question: 'Can parents access student performance?',
    answer:
      'Yes. Parents receive clear visibility into their child’s attendance consistency, published assessment scores, skills ratings, and early support recommendations through the Parent & Student experience.',
  },
  {
    question: 'How does Optimus Orien identify students requiring attention?',
    answer:
      'Our Early Warning & At-Risk Intervention Engine monitors combined academic dips, attendance irregularities, and assessment patterns across terms to surface early attention indicators before final exams.',
  },
  {
    question: 'How much does it cost?',
    answer:
      'International subscriptions start at $3.60 per student per month (Standard Tier) and $7.20 per student per month (Premium Tier), with local billing at 499 PKR and 999 PKR per student per month after a 3-day complimentary trial.',
  },
  {
    question: "Is my school's data secure?",
    answer:
      'Yes. Campus records are encrypted in transit and at rest with strict role-based access controls, ensuring teachers, principals, and families only view authorized data.',
  },
  {
    question: 'Does Optimus Orien require special hardware or servers?',
    answer:
      'No. Optimus Orien is 100% cloud-based and works on any standard laptop, tablet, or smartphone browser with zero local server maintenance.',
  },
  {
    question: 'How long does it take to implement Optimus Orien?',
    answer:
      'Most campuses complete onboarding—importing classes, subjects, teacher roles, and student rosters—in under 48 hours with guided setup support.',
  },
  {
    question: 'Do you provide training for teachers and staff?',
    answer:
      'Yes. Every onboarding includes live orientation sessions for principals and faculty, plus quick-reference guides so teachers adopt the platform smoothly from day one.',
  },
];
