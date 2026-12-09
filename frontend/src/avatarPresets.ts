/**
 * OPTIMUS ORIEN - 3D Character Avatar Presets & Smart Gender Matching
 * High-resolution 3D clay / animated character busts across roles:
 * Students, Educators, Institutional Leadership, and Young Learners.
 */

export interface AvatarPreset {
  id: string;
  name: string;
  roleHint: string;
  category: 'student' | 'teacher' | 'principal' | 'leadership' | 'all';
  gender: 'female' | 'male' | 'other';
  dataUri: string;
  isDefault?: boolean;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'female_student_braids',
    name: 'Elena (Braided Scholar)',
    roleHint: 'Female Student • Braids (Default)',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_braids.jpg',
    isDefault: true,
  },
  {
    id: 'male_student_hoodie',
    name: 'Leo (Casual Scholar)',
    roleHint: 'Male Student • Hoodie (Default)',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_hoodie.jpg',
    isDefault: true,
  },
  {
    id: 'female_student_glasses',
    name: 'Maya (Spectacles Scholar)',
    roleHint: 'Female Student • Round Glasses',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_glasses.jpg',
  },
  {
    id: 'male_student_athletic',
    name: 'Kai (Athletic Scholar)',
    roleHint: 'Male Student • Athletic Zip',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_athletic.jpg',
  },
  {
    id: 'female_teacher',
    name: 'Ms. Rachel (Faculty Educator)',
    roleHint: 'Female Faculty • Pedagogy',
    category: 'teacher',
    gender: 'female',
    dataUri: '/avatars/avatar_female_teacher.jpg',
  },
  {
    id: 'male_teacher',
    name: 'Prof. Marcus (STEM Faculty)',
    roleHint: 'Male Faculty • Sciences & Math',
    category: 'teacher',
    gender: 'male',
    dataUri: '/avatars/avatar_male_teacher.jpg',
  },
  {
    id: 'female_principal',
    name: 'Director Evelyn (Principal)',
    roleHint: 'Female Leadership • Executive Principal',
    category: 'principal',
    gender: 'female',
    dataUri: '/avatars/avatar_female_principal.jpg',
  },
  {
    id: 'male_principal',
    name: 'Chancellor Arthur (Executive)',
    roleHint: 'Male Leadership • Executive Chancellor',
    category: 'principal',
    gender: 'male',
    dataUri: '/avatars/avatar_male_principal.jpg',
  },
  {
    id: 'female_kid',
    name: 'Lily (Junior Learner)',
    roleHint: 'Primary Student • Pigtails',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_kid.jpg',
  },
  {
    id: 'male_kid',
    name: 'Oliver (Junior Learner)',
    roleHint: 'Primary Student • Striped Polo',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_kid.jpg',
  },
  {
    id: 'female_creative',
    name: 'Chloe (Arts & Humanities)',
    roleHint: 'Creative Arts • Beret & Knit',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_creative.jpg',
  },
  {
    id: 'male_scholar',
    name: 'Julian (Valedictorian)',
    roleHint: 'Senior Scholar • Blazer & Crest',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_scholar.jpg',
  },
  {
    id: 'female_student_hijab',
    name: 'Zoya (Sage Hijab Scholar)',
    roleHint: 'Student • Sage Hijab & Cardigan',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_hijab.jpg',
  },
  {
    id: 'male_student_varsity',
    name: 'Marcus (Varsity STEM)',
    roleHint: 'Student • Glasses & Varsity Jacket',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_varsity.jpg',
  },
  {
    id: 'female_student_bob',
    name: 'Hana (Coding & Arts)',
    roleHint: 'Student • Bob Cut & Lavender Knit',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_bob.jpg',
  },
  {
    id: 'male_student_blazer',
    name: 'Aarav (Debate & Science)',
    roleHint: 'Student • Polo & Navy Blazer',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_blazer.jpg',
  },
  {
    id: 'female_student_puffs',
    name: 'Nia (Honors Scholar)',
    roleHint: 'Student • Afro Puffs & Coral Hoodie',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_puffs.jpg',
  },
  {
    id: 'male_student_headphones',
    name: 'Liam (Music & Robotics)',
    roleHint: 'Student • Headphones & Crewneck',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_headphones.jpg',
  },
  {
    id: 'female_student_ponytail',
    name: 'Sofia (Athletics & Bio)',
    roleHint: 'Student • Ponytail & Teal Jacket',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_ponytail.jpg',
  },
  {
    id: 'male_student_vest',
    name: 'Ethan (Math Olympiad)',
    roleHint: 'Student • Glasses & Mustard Vest',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_vest.jpg',
  },
  {
    id: 'female_junior_headband',
    name: 'Layla (Junior Explorer)',
    roleHint: 'Primary Student • Pastel Headband',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_junior_headband.jpg',
  },
  {
    id: 'male_junior_baseball',
    name: 'Zain (Junior All-Star)',
    roleHint: 'Primary Student • Baseball Tee',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_junior_baseball.jpg',
  },
  {
    id: 'female_student_beanie',
    name: 'Freya (Literature & Design)',
    roleHint: 'Student • Knit Beanie & Denim',
    category: 'student',
    gender: 'female',
    dataUri: '/avatars/avatar_female_student_beanie.jpg',
  },
  {
    id: 'male_student_hoodie_maroon',
    name: 'Mateo (Senior Scholar)',
    roleHint: 'Student • Maroon Hoodie & Earbuds',
    category: 'student',
    gender: 'male',
    dataUri: '/avatars/avatar_male_student_hoodie_maroon.svg',
  },
  {
    id: 'female_teacher_plum',
    name: 'Dr. Ananya (Senior Faculty)',
    roleHint: 'Female Faculty • Plum Blazer & Glasses',
    category: 'teacher',
    gender: 'female',
    dataUri: '/avatars/avatar_female_teacher_plum.jpg',
  },
  {
    id: 'male_teacher_tweed',
    name: 'Mr. Carter (Science Faculty)',
    roleHint: 'Male Faculty • Olive Tweed & Glasses',
    category: 'teacher',
    gender: 'male',
    dataUri: '/avatars/avatar_male_teacher_tweed.jpg',
  },
  {
    id: 'female_teacher_cardigan',
    name: 'Ms. Mei (Mathematics Faculty)',
    roleHint: 'Female Faculty • Sky Cardigan',
    category: 'teacher',
    gender: 'female',
    dataUri: '/avatars/avatar_female_teacher_cardigan.svg',
  },
  {
    id: 'male_teacher_turtleneck',
    name: 'Prof. Tariq (CS & Engineering)',
    roleHint: 'Male Faculty • Navy Jacket & Turtleneck',
    category: 'teacher',
    gender: 'male',
    dataUri: '/avatars/avatar_male_teacher_turtleneck.svg',
  },
  {
    id: 'female_principal_emerald',
    name: 'Principal Amara (Leadership)',
    roleHint: 'Female Leadership • Emerald Suit',
    category: 'principal',
    gender: 'female',
    dataUri: '/avatars/avatar_female_principal_emerald.svg',
  },
  {
    id: 'male_principal_director',
    name: 'Director Vikram (Executive)',
    roleHint: 'Male Leadership • Charcoal Suit & Tie',
    category: 'principal',
    gender: 'male',
    dataUri: '/avatars/avatar_male_principal_director.svg',
  },
];

export const DEFAULT_FEMALE_AVATAR = '/avatars/avatar_female_student_braids.jpg';
export const DEFAULT_MALE_AVATAR = '/avatars/avatar_male_student_hoodie.jpg';
export const DEFAULT_FEMALE_TEACHER_AVATAR = '/avatars/avatar_female_teacher.jpg';
export const DEFAULT_MALE_TEACHER_AVATAR = '/avatars/avatar_male_teacher.jpg';
export const DEFAULT_FEMALE_PRINCIPAL_AVATAR = '/avatars/avatar_female_principal.jpg';
export const DEFAULT_MALE_PRINCIPAL_AVATAR = '/avatars/avatar_male_principal.jpg';

export const DEFAULT_AVATAR_URI = DEFAULT_FEMALE_AVATAR;

// Comprehensive dictionary for female and male common names
const FEMALE_NAMES = new Set([
  // International / Western
  'mary', 'sarah', 'fatima', 'ayesha', 'zainab', 'amina', 'mariam', 'hira', 'ananya', 'priya',
  'pooja', 'deepa', 'sneha', 'divya', 'neha', 'kavita', 'sunita', 'anita', 'emma', 'olivia',
  'sophia', 'isabella', 'mia', 'charlotte', 'amelia', 'harper', 'evelyn', 'abigail', 'emily',
  'elizabeth', 'sofia', 'avery', 'ella', 'madison', 'scarlett', 'victoria', 'aria', 'grace',
  'chloe', 'camila', 'penelope', 'riley', 'layla', 'lillian', 'nora', 'zoey', 'mila', 'aubrey',
  'hannah', 'lily', 'addison', 'eleanor', 'natalie', 'luna', 'savannah', 'brooklyn', 'leah',
  'zoe', 'stella', 'hazel', 'ellie', 'paisley', 'audrey', 'skylar', 'violet', 'claire', 'bella',
  'aurora', 'lucy', 'anna', 'samantha', 'caroline', 'genesis', 'aaliyah', 'kennedy', 'kinsley',
  'allison', 'maya', 'madelyn', 'adeline', 'alexa', 'ariana', 'elena', 'gabriella', 'naomi',
  'alice', 'sadie', 'hailey', 'eva', 'emilia', 'autumn', 'quinn', 'piper', 'ruby', 'serenity',
  'willow', 'everly', 'cora', 'kaylee', 'lydia', 'aubree', 'arianna', 'eliana', 'peyton',
  'melanie', 'gianna', 'isabelle', 'julia', 'valentina', 'nova', 'clara', 'vivian', 'reagan',
  'mackenzie', 'madeline', 'brielle', 'delilah', 'isla', 'rylee', 'katherine', 'sophie',
  'josephine', 'ivy', 'liliana', 'jade', 'maria', 'taylor', 'hadley', 'kylie', 'emery',
  'adalynn', 'natalia', 'annabelle', 'faith', 'alexandra', 'ximena', 'ashley', 'brianna',
  'raelynn', 'bailey', 'maryam', 'khadija', 'hafsa', 'asma', 'noor', 'bushra', 'sadia',
  'uzma', 'saima', 'rabia', 'sumera', 'iqra', 'maham', 'alina', 'laiba', 'mehwish', 'farah',
  'nida', 'fariha', 'lubna', 'tasneem', 'shazia', 'parveen', 'rukaya', 'nargis', 'shabnam',
  'yasmin', 'sanobar', 'afshan', 'sultana', 'samina', 'farzana', 'bilquis', 'mumtaz', 'tahira',
  'nazia', 'shaista', 'amna', 'kinza', 'bisma', 'huma', 'naila', 'salma', 'razia', 'shama',
  'zubaida', 'rehana', 'shahnaz', 'munaza', 'shereen', 'anisa', 'samira', 'leila', 'nour',
  'mona', 'ranian', 'dina', 'salwa', 'nadia', 'zahra', 'layla', 'bushra', 'iman', 'fiza',
  'aisha', 'khadeeja', 'marium', 'zoya', 'sarah', 'rida', 'hoorain', 'mehak', 'alishba'
]);

const MALE_NAMES = new Set([
  // International / Western / South Asian / Middle Eastern
  'john', 'david', 'michael', 'james', 'robert', 'william', 'joseph', 'charles', 'thomas',
  'daniel', 'matthew', 'anthony', 'donald', 'mark', 'paul', 'steven', 'andrew', 'kenneth',
  'joshua', 'kevin', 'brian', 'george', 'edward', 'ronald', 'timothy', 'jason', 'jeffrey',
  'ryan', 'jacob', 'gary', 'nicholas', 'eric', 'jonathan', 'stephen', 'larry', 'justin',
  'scott', 'brandon', 'benjamin', 'samuel', 'frank', 'gregory', 'raymond', 'alexander',
  'patrick', 'jack', 'dennis', 'jerry', 'tyler', 'aaron', 'jose', 'henry', 'adam', 'douglas',
  'nathan', 'peter', 'zachary', 'kyle', 'walter', 'harold', 'jeremy', 'ethan', 'carl', 'keith',
  'roger', 'gerald', 'christian', 'terry', 'sean', 'arthur', 'austin', 'noah', 'lawrence',
  'jesse', 'joe', 'bryan', 'billy', 'jordan', 'albert', 'dylan', 'bruce', 'willie', 'gabriel',
  'logan', 'alan', 'juan', 'wayne', 'roy', 'ralph', 'randy', 'eugene', 'vincent', 'russell',
  'louis', 'philip', 'bobby', 'johnny', 'muhammad', 'mohammed', 'ahmed', 'ali', 'usman',
  'omar', 'bilal', 'hamza', 'hassan', 'hussain', 'tariq', 'imran', 'asif', 'kashif', 'rizwan',
  'salman', 'fahad', 'adnan', 'farhan', 'waqas', 'zeeshan', 'kamran', 'shahid', 'rashid',
  'nasir', 'arshad', 'naveed', 'sajid', 'zahid', 'babur', 'akbar', 'rahim', 'karim', 'abdul',
  'mustafa', 'taha', 'yasin', 'ibrahim', 'ismail', 'ishaq', 'yaqoob', 'yousuf', 'dawood',
  'sulaiman', 'ayub', 'musa', 'haroon', 'idrees', 'zakariya', 'yahya', 'isa', 'rahul',
  'rohit', 'amit', 'anil', 'sunil', 'suresh', 'ramesh', 'rajesh', 'vikram', 'ajay', 'vijay',
  'sanjay', 'manoj', 'alok', 'deepak', 'prakash', 'rakesh', 'dinesh', 'naresh', 'mahesh',
  'ashok', 'vinod', 'pramod', 'anand', 'arun', 'varun', 'tarun', 'kiran', 'rohan', 'nikhil',
  'gaurav', 'saurabh', 'ankit', 'sumit', 'abhishek', 'vivek', 'siddharth', 'acher', 'niz'
]);

/**
 * Infers gender from a person's first or full name.
 */
export function inferGenderFromName(rawName?: string | null): 'female' | 'male' | 'unknown' {
  if (!rawName) return 'unknown';

  const clean = rawName.trim().toLowerCase();
  if (!clean) return 'unknown';

  // Extract first word, removing honorifics
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  let firstName = parts[0] || '';

  if (['mr', 'mr.', 'sir', 'dr', 'dr.', 'prof', 'prof.', 'master'].includes(firstName) && parts[1]) {
    firstName = parts[1];
  } else if (['mrs', 'mrs.', 'ms', 'ms.', 'miss', 'madam', 'lady'].includes(firstName)) {
    return 'female';
  }

  // Exact set lookup
  if (FEMALE_NAMES.has(firstName)) return 'female';
  if (MALE_NAMES.has(firstName)) return 'male';

  // Check any word in parts
  for (const part of parts) {
    if (FEMALE_NAMES.has(part)) return 'female';
    if (MALE_NAMES.has(part)) return 'male';
  }

  // Common linguistic suffix heuristics
  if (
    firstName.endsWith('a') ||
    firstName.endsWith('i') ||
    firstName.endsWith('ia') ||
    firstName.endsWith('ah') ||
    firstName.endsWith('een') ||
    firstName.endsWith('ina') ||
    firstName.endsWith('ette') ||
    firstName.endsWith('lyn') ||
    firstName.endsWith('lynn') ||
    firstName.endsWith('elle') ||
    firstName.endsWith('ita') ||
    firstName.endsWith('sha')
  ) {
    return 'female';
  }

  if (
    firstName.endsWith('o') ||
    firstName.endsWith('on') ||
    firstName.endsWith('an') ||
    firstName.endsWith('er') ||
    firstName.endsWith('or') ||
    firstName.endsWith('us') ||
    firstName.endsWith('as') ||
    firstName.endsWith('en')
  ) {
    return 'male';
  }

  return 'unknown';
}

/**
 * Returns the default 3D avatar picture according to role and gender.
 */
export function getDefaultAvatarForRole(
  gender?: string | null,
  name?: string | null,
  role?: string | null
): string {
  const normGender = (gender || '').trim().toLowerCase();
  let resolvedGender: 'female' | 'male' | 'unknown' = 'unknown';

  if (['female', 'f', 'girl', 'woman'].includes(normGender)) {
    resolvedGender = 'female';
  } else if (['male', 'm', 'boy', 'man'].includes(normGender)) {
    resolvedGender = 'male';
  } else {
    resolvedGender = inferGenderFromName(name);
  }

  const normRole = (role || '').trim().toLowerCase();
  const isTeacher = normRole === 'teacher';
  const isPrincipal = ['principal', 'school_admin', 'organisation_admin', 'owner', 'chancellor'].includes(normRole);

  if (resolvedGender === 'female') {
    if (isPrincipal) return DEFAULT_FEMALE_PRINCIPAL_AVATAR;
    if (isTeacher) return DEFAULT_FEMALE_TEACHER_AVATAR;
    return DEFAULT_FEMALE_AVATAR;
  }

  if (resolvedGender === 'male') {
    if (isPrincipal) return DEFAULT_MALE_PRINCIPAL_AVATAR;
    if (isTeacher) return DEFAULT_MALE_TEACHER_AVATAR;
    return DEFAULT_MALE_AVATAR;
  }

  // If completely unknown, deterministically pick between female and male avatars using name hash
  const str = name || normRole || 'Optimus';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const isAltFemale = Math.abs(hash) % 2 === 0;

  if (isPrincipal) {
    return isAltFemale ? DEFAULT_FEMALE_PRINCIPAL_AVATAR : DEFAULT_MALE_PRINCIPAL_AVATAR;
  }
  if (isTeacher) {
    return isAltFemale ? DEFAULT_FEMALE_TEACHER_AVATAR : DEFAULT_MALE_TEACHER_AVATAR;
  }
  return isAltFemale ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR;
}

/**
 * Resolves the effective avatar image URL.
 * Automatically maps legacy deleted images or empty fields to the new 3D avatars.
 */
export function getEffectiveAvatar(
  avatarImage?: string | null,
  gender?: string | null,
  name?: string | null,
  role?: string | null
): string {
  if (avatarImage && typeof avatarImage === 'string' && avatarImage.trim().length > 0) {
    const trimmed = avatarImage.trim();

    // Check if it's one of the legacy deleted avatars
    if (
      trimmed.includes('avatar_african') ||
      trimmed.includes('avatar_british') ||
      trimmed.includes('avatar_indian') ||
      trimmed.includes('avatar_irish') ||
      trimmed.includes('avatar_korean') ||
      trimmed.includes('avatar_pakistani') ||
      trimmed.includes('avatar_southasian') ||
      trimmed.startsWith('data:image/svg+xml')
    ) {
      // Cleanly remap legacy deleted paths
      return getDefaultAvatarForRole(gender, name, role);
    }

    return trimmed;
  }

  return getDefaultAvatarForRole(gender, name, role);
}

let _cachedMergedPresets: AvatarPreset[] | null = null;
let _inflightPresetsPromise: Promise<AvatarPreset[]> | null = null;

/**
 * Fetches server-discovered avatars from `/api/avatars/presets/` and merges them
 * with the built-in `AVATAR_PRESETS` so newly added avatars appear immediately
 * for both old and new accounts.
 */
export async function fetchMergedAvatarPresets(forceRefresh = false): Promise<AvatarPreset[]> {
  if (_cachedMergedPresets && !forceRefresh) {
    return _cachedMergedPresets;
  }
  if (_inflightPresetsPromise && !forceRefresh) {
    return _inflightPresetsPromise;
  }
  _inflightPresetsPromise = (async () => {
    try {
      const base = (import.meta as any)?.env?.VITE_API_URL || '/api';
      const resp = await fetch(`${base.replace(/\/+$/, '')}/avatars/presets/`, {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!resp.ok) return AVATAR_PRESETS;
      const data = await resp.json();
      const serverList: AvatarPreset[] = Array.isArray(data?.presets) ? data.presets : [];
      const seen = new Set(AVATAR_PRESETS.map((p) => p.dataUri));
      const extras = serverList.filter((p) => p?.dataUri && !seen.has(p.dataUri));
      _cachedMergedPresets = [...AVATAR_PRESETS, ...extras];
      return _cachedMergedPresets;
    } catch {
      return AVATAR_PRESETS;
    } finally {
      _inflightPresetsPromise = null;
    }
  })();
  return _inflightPresetsPromise;
}
