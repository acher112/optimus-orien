export type AudienceMode = 'teachers' | 'schools';
export type ThemeStyleMode = 'gradient' | 'solid';

export interface AudienceThemeConfig {
  styleMode: ThemeStyleMode;
  primary: string;
  secondary: string;
}

export interface DualThemeState {
  teachers: AudienceThemeConfig;
  schools: AudienceThemeConfig;
}

export const DEFAULT_THEMES: DualThemeState = {
  teachers: {
    styleMode: 'gradient',
    primary: '#7C3AED',
    secondary: '#0EA5E9',
  },
  schools: {
    styleMode: 'gradient',
    primary: '#0284C7',
    secondary: '#10B981',
  },
};

export interface ThemePreset {
  name: string;
  primary: string;
  secondary: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { name: 'Violet & Sky', primary: '#7C3AED', secondary: '#0EA5E9' },
  { name: 'Ocean & Mint', primary: '#0284C7', secondary: '#10B981' },
  { name: 'Indigo & Teal', primary: '#4F46E5', secondary: '#0D9488' },
  { name: 'Emerald & Lime', primary: '#059669', secondary: '#65A30D' },
  { name: 'Amber & Coral', primary: '#D97706', secondary: '#E11D48' },
  { name: 'Cobalt & Navy', primary: '#2563EB', secondary: '#1E293B' },
];

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return `rgba(79, 70, 229, ${alpha})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getThemeBackground(theme: AudienceThemeConfig): string {
  if (theme.styleMode === 'solid') {
    return theme.primary;
  }
  return `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`;
}

export function getThemeSoftSurface(theme: AudienceThemeConfig): string {
  if (theme.styleMode === 'solid') {
    return hexToRgba(theme.primary, 0.08);
  }
  return `linear-gradient(135deg, ${hexToRgba(theme.primary, 0.09)}, ${hexToRgba(
    theme.secondary,
    0.09
  )})`;
}

export function buildDotPalette(theme: AudienceThemeConfig): string[] {
  if (theme.styleMode === 'solid') {
    return [
      theme.primary,
      hexToRgba(theme.primary, 0.85),
      hexToRgba(theme.primary, 0.7),
      hexToRgba(theme.primary, 0.95),
    ];
  }
  return [
    theme.primary,
    theme.secondary,
    hexToRgba(theme.primary, 0.78),
    hexToRgba(theme.secondary, 0.82),
  ];
}
