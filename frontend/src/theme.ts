export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemePreset {
  id: string;
  name: string;
  hex: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'yellow', name: 'Vibrant Yellow', hex: '#eab308' },
  { id: 'purple', name: 'Imperial Purple', hex: '#715ee8' },
  { id: 'indigo', name: 'Royal Indigo', hex: '#6366f1' },
  { id: 'blue', name: 'Ocean Blue', hex: '#2563eb' },
  { id: 'cobalt', name: 'Deep Cobalt', hex: '#1d4ed8' },
  { id: 'cyan', name: 'Aqua Cyan', hex: '#06b6d4' },
  { id: 'teal', name: 'Teal Oasis', hex: '#0d9488' },
  { id: 'emerald', name: 'Emerald Green', hex: '#10b981' },
  { id: 'jade', name: 'Forest Jade', hex: '#059669' },
  { id: 'gold', name: 'Warm Gold', hex: '#d97706' },
  { id: 'orange', name: 'Sunset Amber', hex: '#ea580c' },
  { id: 'coral', name: 'Coral Red', hex: '#f43f5e' },
  { id: 'rose', name: 'Crimson Rose', hex: '#e11d48' },
  { id: 'pink', name: 'Berry Pink', hex: '#db2777' },
  { id: 'violet', name: 'Amethyst Violet', hex: '#8b5cf6' },
  { id: 'plum', name: 'Royal Plum', hex: '#9333ea' },
  { id: 'slate', name: 'Midnight Slate', hex: '#475569' },
  { id: 'charcoal', name: 'Deep Charcoal', hex: '#1e293b' },
];

export const THEME_COLORS = THEME_PRESETS.map(p => ({
  id: p.id,
  name: p.name,
  primary: p.hex,
  light: p.hex + '22',
  hover: p.hex,
}));

export type ThemeColor = string;

export function resolveHex(input?: string): string {
  if (!input) return '#06b6d4';
  const trimmed = input.trim();
  const found = THEME_PRESETS.find(
    p => p.id.toLowerCase() === trimmed.toLowerCase() || p.hex.toLowerCase() === trimmed.toLowerCase()
  );
  if (found) return found.hex;
  if (trimmed.startsWith('#')) return trimmed;
  if (/^[0-9a-fA-F]{3,8}$/.test(trimmed)) return `#${trimmed}`;
  return '#06b6d4';
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  hex = hex.replace('#', '').trim();
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('');
  }
  const num = parseInt(hex, 16);
  if (isNaN(num)) {
    return { r: 6, g: 182, b: 212 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function adjustBrightness(hex: string, percent: number): string {
  const { r, g, b } = hexToRgb(hex);
  const adjust = (c: number) => Math.min(255, Math.max(0, Math.round(c * (1 + percent / 100))));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(adjust(r))}${toHex(adjust(g))}${toHex(adjust(b))}`;
}

export interface ThemeOverrides {
  textColor?: string;
  sidebarActiveColor?: string;
  sidebarHoverColor?: string;
}

export interface StoredTheme extends ThemeOverrides {
  mode: ThemeMode;
  colorHex: string;
  color: string;
  textColor: string;
  sidebarActiveColor: string;
  sidebarHoverColor: string;
}

export function resolveOptionalHex(input?: string | null): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';
  const found = THEME_PRESETS.find(
    p => p.id.toLowerCase() === trimmed.toLowerCase() || p.hex.toLowerCase() === trimmed.toLowerCase()
  );
  if (found) return found.hex;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed}`;
  return '';
}

export function getStoredTheme(): StoredTheme {
  if (typeof window === 'undefined') {
    return {
      mode: 'light',
      colorHex: '#06b6d4',
      color: '#06b6d4',
      textColor: '',
      sidebarActiveColor: '',
      sidebarHoverColor: '',
    };
  }
  const mode = (localStorage.getItem('optimus_theme_mode') as ThemeMode) || 'light';
  
  // Migrate legacy default purple/indigo to new default Aqua Cyan (#06b6d4)
  if (localStorage.getItem('optimus_theme_migrated_cyan') !== 'true') {
    const existing = localStorage.getItem('optimus_accent_hex');
    if (!existing || existing === '#715ee8' || existing === '#6366f1' || existing === 'purple' || existing === 'indigo' || existing === '#8276da') {
      localStorage.setItem('optimus_accent_hex', '#06b6d4');
    }
    localStorage.setItem('optimus_theme_migrated_cyan', 'true');
  }

  const raw = localStorage.getItem('optimus_accent_hex') || '#06b6d4';
  const colorHex = resolveHex(raw);
  const textColor = resolveOptionalHex(localStorage.getItem('optimus_portal_text_hex'));
  const sidebarActiveColor = resolveOptionalHex(localStorage.getItem('optimus_sidebar_active_hex'));
  const sidebarHoverColor = resolveOptionalHex(localStorage.getItem('optimus_sidebar_hover_hex'));
  return { mode, colorHex, color: colorHex, textColor, sidebarActiveColor, sidebarHoverColor };
}

export function applyTheme(mode: ThemeMode, colorInput?: string, overrides?: ThemeOverrides) {
  if (typeof window === 'undefined') return;

  const hex = resolveHex(colorInput || localStorage.getItem('optimus_accent_hex') || '#06b6d4');
  localStorage.setItem('optimus_theme_mode', mode);
  localStorage.setItem('optimus_accent_hex', hex);

  const textColor = overrides && overrides.textColor !== undefined
    ? resolveOptionalHex(overrides.textColor)
    : resolveOptionalHex(localStorage.getItem('optimus_portal_text_hex'));
  const sidebarActiveColor = overrides && overrides.sidebarActiveColor !== undefined
    ? resolveOptionalHex(overrides.sidebarActiveColor)
    : resolveOptionalHex(localStorage.getItem('optimus_sidebar_active_hex'));
  const sidebarHoverColor = overrides && overrides.sidebarHoverColor !== undefined
    ? resolveOptionalHex(overrides.sidebarHoverColor)
    : resolveOptionalHex(localStorage.getItem('optimus_sidebar_hover_hex'));

  if (textColor) localStorage.setItem('optimus_portal_text_hex', textColor);
  else localStorage.removeItem('optimus_portal_text_hex');

  if (sidebarActiveColor) localStorage.setItem('optimus_sidebar_active_hex', sidebarActiveColor);
  else localStorage.removeItem('optimus_sidebar_active_hex');

  if (sidebarHoverColor) localStorage.setItem('optimus_sidebar_hover_hex', sidebarHoverColor);
  else localStorage.removeItem('optimus_sidebar_hover_hex');

  const rgb = hexToRgb(hex);
  const hoverHex = adjustBrightness(hex, -15);
  const lighterHex = adjustBrightness(hex, 25);
  const lightBg = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.16)`;
  const lightBorder = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.38)`;
  const glow = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`;
  const gradient = `linear-gradient(135deg, ${lighterHex} 0%, ${hex} 55%, ${hoverHex} 100%)`;
  const darkBg = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.24)`;

  // Luminance: for bright yellow (#eab308), ensure readable dark text on buttons
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  const contrastText = lum > 0.62 ? '#1e2433' : '#ffffff';
  // Text color on light backgrounds: deep shade for bright hues so it remains legible
  const lightBgText = lum > 0.62 ? adjustBrightness(hex, -35) : hex;
  const heroContrast = lum > 0.62 ? '#1e2433' : '#ffffff';

  const isDark =
    mode === 'dark' ||
    (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const root = document.documentElement;
  root.style.setProperty('--brand-primary', hex);
  root.style.setProperty('--brand-primary-hover', hoverHex);
  root.style.setProperty('--brand-primary-lighter', lighterHex);
  root.style.setProperty('--brand-primary-light', lightBg);
  root.style.setProperty('--brand-primary-border', lightBorder);
  root.style.setProperty('--brand-primary-glow', glow);
  root.style.setProperty('--brand-primary-gradient', gradient);
  root.style.setProperty('--brand-primary-dark-bg', darkBg);
  root.style.setProperty('--brand-primary-dark-text', lighterHex);
  root.style.setProperty('--brand-primary-contrast', contrastText);
  root.style.setProperty('--brand-primary-text', isDark ? lighterHex : lightBgText);
  root.style.setProperty('--hero-contrast', heroContrast);

  // Canonical cross-module CSS variables
  root.style.setProperty('--primary', hex);
  root.style.setProperty('--primary-color', hex);
  root.style.setProperty('--primary-hover', hoverHex);
  root.style.setProperty('--primary-contrast', contrastText);
  root.style.setProperty('--brand-purple', hex);
  root.style.setProperty('--brand-purple-dark', hoverHex);
  root.style.setProperty('--brand-purple-light', lightBg);
  root.style.setProperty('--brand-purple-glow', glow);

  // Portal Text Color
  if (textColor) {
    const textRgb = hexToRgb(textColor);
    root.style.setProperty('--portal-text-color', textColor);
    root.style.setProperty('--text-primary', textColor);
    root.style.setProperty('--text-secondary', `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.72)`);
    root.dataset.customText = 'true';
  } else {
    root.style.setProperty('--portal-text-color', isDark ? '#f1f5f9' : '#252b44');
    root.style.setProperty('--text-primary', isDark ? '#f8fafc' : '#1e293b');
    root.style.setProperty('--text-secondary', isDark ? '#94a3b8' : '#64748b');
    delete root.dataset.customText;
  }

  // Sidebar Active Link Color
  const effectiveActiveHex = sidebarActiveColor || (hex.toLowerCase() === '#06b6d4' ? '#0e7490' : adjustBrightness(hex, -22));
  const activeRgb = hexToRgb(effectiveActiveHex);
  const activeLum = (0.299 * activeRgb.r + 0.587 * activeRgb.g + 0.114 * activeRgb.b) / 255;
  const activeContrastText = activeLum > 0.62 ? '#1e2433' : '#ffffff';
  const activeBadgeBg = activeLum > 0.62 ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.20)';
  const activeBadgeBorder = activeLum > 0.62 ? 'rgba(15, 23, 42, 0.25)' : 'rgba(255, 255, 255, 0.50)';
  const activeBorder = activeLum > 0.85
    ? 'rgba(15, 23, 42, 0.16)'
    : `rgba(${activeRgb.r}, ${activeRgb.g}, ${activeRgb.b}, 0.55)`;

  root.style.setProperty('--sidebar-active-bg', effectiveActiveHex);
  root.style.setProperty('--sidebar-active-text', activeContrastText);
  root.style.setProperty('--sidebar-active-border', activeBorder);
  root.style.setProperty('--sidebar-active-badge-bg', activeBadgeBg);
  root.style.setProperty('--sidebar-active-badge-border', activeBadgeBorder);

  // Sidebar Hover Color
  const effectiveHoverHex = sidebarHoverColor || hex;
  const hoverRgb = hexToRgb(effectiveHoverHex);
  const hoverTextInMode = isDark && !sidebarHoverColor ? lighterHex : effectiveHoverHex;
  root.style.setProperty('--sidebar-hover-color', hoverTextInMode);
  root.style.setProperty('--sidebar-hover-bg', `rgba(${hoverRgb.r}, ${hoverRgb.g}, ${hoverRgb.b}, ${isDark ? 0.16 : 0.10})`);
  root.style.setProperty('--sidebar-hover-border', effectiveHoverHex);

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  window.dispatchEvent(new CustomEvent('optimus_theme_change', {
    detail: {
      mode,
      hex,
      isDark,
      textColor,
      sidebarActiveColor,
      sidebarHoverColor,
    }
  }));
}

if (typeof window !== 'undefined' && window.matchMedia) {
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      const stored = getStoredTheme();
      if (stored.mode === 'system') {
        applyTheme('system', stored.colorHex);
      }
    });
  } catch {}
}
