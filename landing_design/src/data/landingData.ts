export interface FeatureItem {
  id: number;
  title: string;
  description: string;
  iconName:
    | 'BookOpen'
    | 'KeyRound'
    | 'ClipboardCheck'
    | 'CalendarCheck2'
    | 'FileText'
    | 'BarChart3'
    | 'Megaphone'
    | 'MessageCircleQuestion'
    | 'Award'
    | 'Users'
    | 'GraduationCap'
    | 'Share2';
  tintBg: string;
  tintBorder: string;
  iconBg: string;
  iconColor: string;
}

export const FEATURES: FeatureItem[] = [
  {
    id: 1,
    title: 'Multi-Subject Class Management',
    description:
      'Create classes (e.g. Class 7), add subjects inside them (Physics, Maths, Biology), and manage each subject as its own classroom — all linked under one class.',
    iconName: 'BookOpen',
    tintBg: 'bg-[#F5F3FF]/65',
    tintBorder: 'border-[#E9E4FF]',
    iconBg: 'bg-[#EDE9FE]',
    iconColor: 'text-[#6366F1]',
  },
  {
    id: 2,
    title: 'Auto-Generated Student & Parent Credentials',
    description:
      'Enrol a student once and their account and credentials generate automatically. Send the slip to parents so everything about their child stays in one professional portal — saving you hours and boosting your credibility.',
    iconName: 'KeyRound',
    tintBg: 'bg-[#FFF7ED]/70',
    tintBorder: 'border-[#FFEDD5]',
    iconBg: 'bg-[#FFEDD5]',
    iconColor: 'text-[#EA580C]',
  },
  {
    id: 3,
    title: 'Assessment & Marks Tracking',
    description:
      'Create tests, quizzes, and assignments. Enter marks per student, publish results to the student portal, and track performance trends over time.',
    iconName: 'ClipboardCheck',
    tintBg: 'bg-[#ECFDF5]/65',
    tintBorder: 'border-[#D1FAE5]',
    iconBg: 'bg-[#D1FAE5]',
    iconColor: 'text-[#10B981]',
  },
  {
    id: 4,
    title: 'Attendance Register',
    description:
      'Mark daily attendance in seconds. Cloud-synced registers update in real time across your phone, tablet, and laptop.',
    iconName: 'CalendarCheck2',
    tintBg: 'bg-[#F0F9FF]/75',
    tintBorder: 'border-[#E0F2FE]',
    iconBg: 'bg-[#E0F2FE]',
    iconColor: 'text-[#0284C7]',
  },
  {
    id: 5,
    title: 'Homework & Assignments',
    description:
      'Assign homework with due dates, file attachments, and total points. Students submit directly through their portal. Auto-track missing submissions.',
    iconName: 'FileText',
    tintBg: 'bg-[#FFFBEB]/75',
    tintBorder: 'border-[#FEF3C7]',
    iconBg: 'bg-[#FEF3C7]',
    iconColor: 'text-[#D97706]',
  },
  {
    id: 6,
    title: 'Visual Analytics & Struggling Student Alerts',
    description:
      'Track classroom health and mastery trends in real time. Struggling students are automatically highlighted in both your Teacher Studio and their Parents’ Portal so you can intervene early with timely aid.',
    iconName: 'BarChart3',
    tintBg: 'bg-[#F5F3FF]/65',
    tintBorder: 'border-[#E9E4FF]',
    iconBg: 'bg-[#EDE9FE]',
    iconColor: 'text-[#6366F1]',
  },
  {
    id: 7,
    title: 'Announcements & Noticeboard',
    description:
      'Publish announcements to specific classes. Students and parents see them instantly in the student portal.',
    iconName: 'Megaphone',
    tintBg: 'bg-[#FFFBEB]/75',
    tintBorder: 'border-[#FEF3C7]',
    iconBg: 'bg-[#FEF3C7]',
    iconColor: 'text-[#D97706]',
  },
  {
    id: 8,
    title: 'Doubt Board',
    description:
      'Students post questions and doubts directly from their portal. You respond from your workspace — a private, structured Q&A per classroom.',
    iconName: 'MessageCircleQuestion',
    tintBg: 'bg-[#F0F9FF]/75',
    tintBorder: 'border-[#E0F2FE]',
    iconBg: 'bg-[#E0F2FE]',
    iconColor: 'text-[#0284C7]',
  },
  {
    id: 9,
    title: 'Stickers & Behaviour Notes',
    description:
      'Award digital stickers to motivate students. Record behaviour observations and academic intervention notes per student.',
    iconName: 'Award',
    tintBg: 'bg-[#F0F9FF]/75',
    tintBorder: 'border-[#E0F2FE]',
    iconBg: 'bg-[#E0F2FE]',
    iconColor: 'text-[#0284C7]',
  },
  {
    id: 10,
    title: 'Parent Meeting Manager',
    description:
      'Publish available time slots for parent-teacher conferences. Parents book directly. Capture meeting notes and follow-up action points.',
    iconName: 'Users',
    tintBg: 'bg-[#FFF7ED]/70',
    tintBorder: 'border-[#FFEDD5]',
    iconBg: 'bg-[#FFEDD5]',
    iconColor: 'text-[#EA580C]',
  },
  {
    id: 11,
    title: 'Student Portal',
    description:
      "Every enrolled student gets their own portal — view grades, homework deadlines, timetable, announcements, and their teacher's feedback.",
    iconName: 'GraduationCap',
    tintBg: 'bg-[#ECFDF5]/65',
    tintBorder: 'border-[#D1FAE5]',
    iconBg: 'bg-[#D1FAE5]',
    iconColor: 'text-[#10B981]',
  },
  {
    id: 12,
    title: 'WhatsApp Login Slip Sharing',
    description:
      "Share a student's credentials slip directly via WhatsApp with one tap — with the student or their parent's number.",
    iconName: 'Share2',
    tintBg: 'bg-[#ECFDF5]/65',
    tintBorder: 'border-[#D1FAE5]',
    iconBg: 'bg-[#D1FAE5]',
    iconColor: 'text-[#059669]',
  },
];

export interface StepItem {
  number: string;
  title: string;
  description: string;
  pillBg: string;
  pillText: string;
  cardBorder: string;
}

export const STEPS: StepItem[] = [
  {
    number: '01',
    title: 'Create a Class',
    description: 'Set up your class (e.g. Class 7) and add the subjects you teach inside it.',
    pillBg: 'bg-[#F5F3FF]',
    pillText: 'text-[#6366F1]',
    cardBorder: 'border-[#E9E4FF]',
  },
  {
    number: '02',
    title: 'Enrol Students',
    description: 'Add students. The system auto-generates their login credentials instantly.',
    pillBg: 'bg-[#FFF7ED]',
    pillText: 'text-[#EA580C]',
    cardBorder: 'border-[#FFEDD5]',
  },
  {
    number: '03',
    title: 'Send Credentials to Parents',
    description:
      'Share the login slip via WhatsApp or PDF and let parents know everything for their child lives there — saving time and elevating your professionalism.',
    pillBg: 'bg-[#ECFDF5]',
    pillText: 'text-[#10B981]',
    cardBorder: 'border-[#D1FAE5]',
  },
  {
    number: '04',
    title: 'Teach & Track',
    description: 'Record attendance, assign homework, enter marks. Everything is tracked automatically.',
    pillBg: 'bg-[#F0F9FF]',
    pillText: 'text-[#0284C7]',
    cardBorder: 'border-[#E0F2FE]',
  },
  {
    number: '05',
    title: 'Monitor Growth',
    description: 'Review live analytics — class health, submission rates, and mastery trends per student.',
    pillBg: 'bg-[#FFFBEB]',
    pillText: 'text-[#D97706]',
    cardBorder: 'border-[#FEF3C7]',
  },
];

export interface TeacherCapability {
  title: string;
  description: string;
  accentBg: string;
  accentText: string;
}

export const TEACHER_CAPABILITIES: TeacherCapability[] = [
  {
    title: 'Class & Subject Dashboard',
    description:
      'See all your classes and subjects at a glance. Jump into any subject workspace in one click.',
    accentBg: 'bg-[#F5F3FF]',
    accentText: 'text-[#6366F1]',
  },
  {
    title: 'Live Analytics & Struggling Student Highlights',
    description:
      'Monitor attendance, homework rates, and mastery averages — with struggling students automatically highlighted in both teacher and parent portals for timely aid.',
    accentBg: 'bg-[#ECFDF5]',
    accentText: 'text-[#10B981]',
  },
  {
    title: 'Marks Entry Grid',
    description:
      'Enter marks for all students in a clean spreadsheet-style grid. Publish to student portals when ready.',
    accentBg: 'bg-[#FFF7ED]',
    accentText: 'text-[#EA580C]',
  },
  {
    title: 'Homework Studio',
    description:
      'Create, assign, and track homework across all classrooms. Flag missing submissions automatically.',
    accentBg: 'bg-[#F0F9FF]',
    accentText: 'text-[#0284C7]',
  },
];

export const BASIC_FEATURES: string[] = [
  'Up to 50 students allowed',
  'Unlimited classes & subjects',
  'Auto-generated student logins',
  'WhatsApp credential sharing',
  'Real-time cloud attendance register',
  'Homework & submissions',
  'Marks & assessments',
  'Class analytics dashboard',
  'Student portal access',
  '30-day free trial',
];

export const PREMIUM_FEATURES: string[] = [
  'Everything in Basic',
  'Unlimited student accounts allowed',
  'Advanced class analytics',
  'Test & exam scheduler',
  'Parent meeting manager',
  'Resource library & folders',
  'Behaviour notes & stickers',
  'Doubt board Q&A',
  'Remedial worksheet generator',
  '30-day free trial',
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Do I need to be part of a school to use Optimus Orien?',
    answer:
      'No. Optimus Orien — Independent Teacher System is built specifically for private tutors, home coaches, and independent educators. You can sign up and create your classes in minutes with zero institutional approval.',
  },
  {
    question: 'How many students can I enrol?',
    answer:
      'The Basic plan (Rs 399 / month) allows up to 50 student accounts across unlimited classes and subjects, while the Premium plan (Rs 599 / month) allows unlimited student accounts with zero per-student charges.',
  },
  {
    question: 'Do my students need to pay anything?',
    answer:
      'No, never. Student Portal access is completely free for every student you enrol and for their parents. Only the teacher subscription is billed.',
  },
  {
    question: 'Can I teach multiple subjects to the same class?',
    answer:
      'Yes! Create a parent class like "Class 7" and add multiple subjects inside it—such as Physics, Maths, and Biology. Each subject operates as its own organized workspace under one unified student roster.',
  },
  {
    question: 'What happens to student data if I cancel?',
    answer:
      'Your teaching records remain yours. Before cancelling, you can export your attendance registers, marks sheets, and student progress summaries as clean PDF or CSV files at any time.',
  },
  {
    question: 'Is there a free trial?',
    answer:
      'Yes. Both Basic and Premium plans include a full 30-day complimentary trial with no credit card required upfront, so you can set up your classes and run real sessions before deciding.',
  },
  {
    question: 'Can parents see the student portal?',
    answer:
      'Yes. You can share the student login slip directly to a parent’s WhatsApp number with one tap. Parents can check attendance, homework deadlines, published marks, announcements, and book parent-teacher meeting slots.',
  },
  {
    question: 'Does Optimus Orien require an internet connection?',
    answer:
      'Yes. Optimus Orien is a live, cloud-connected teaching platform. With an active internet connection, your attendance registers, marks, homework submissions, and student portals stay synchronized in real time across every device.',
  },
];

export const FOOTER_COLUMNS = {
  platform: [
    'Academic Performance',
    'Attendance',
    'Skills Assessment',
    'Class Intelligence',
    'Early Intervention',
    'Performance Trends',
    'AQI',
    'Find a School (Leaderboard)',
    'Directory Methodology',
  ],
  portals: ['Owner / Admin', 'Principal', 'Teacher', 'Student'],
  company: ['About', 'Contact', 'Privacy Policy', 'Terms of Service'],
  contact: ['Request Access', 'Contact Us', 'optimusorien@gmail.com'],
};
