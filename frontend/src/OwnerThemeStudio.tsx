import React, { useEffect, useState } from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { request } from './api';

export type OwnerAudience = 'teachers' | 'schools';
export type OwnerFillStyle = 'gradient' | 'solid';

export interface OwnerThemeProfile {
  fill: OwnerFillStyle;
  palette: string;
  primary: string;
  secondary: string;
}

export interface OwnerThemeState {
  audience: OwnerAudience;
  profiles: {
    teachers: OwnerThemeProfile;
    schools: OwnerThemeProfile;
  };
}

const THEME_STORAGE_KEY = 'optimus-orien-owner-theme-v1';

export const OWNER_PALETTES: Record<
  string,
  { name: string; primary: string; secondary: string }
> = {
  'violet-sky': { name: 'Violet & Sky', primary: '#7048ee', secondary: '#20a9e0' },
  'ocean-mint': { name: 'Ocean & Mint', primary: '#078eaa', secondary: '#22c79a' },
  'indigo-teal': { name: 'Indigo & Teal', primary: '#4057c9', secondary: '#0c9f91' },
  'emerald-lime': { name: 'Emerald & Lime', primary: '#0c9b72', secondary: '#8abf28' },
  'amber-coral': { name: 'Amber & Coral', primary: '#ed9c22', secondary: '#f05d55' },
  'cobalt-navy': { name: 'Cobalt & Navy', primary: '#2767d8', secondary: '#18315f' },
};

const DEFAULT_PROFILES: OwnerThemeState['profiles'] = {
  teachers: { fill: 'gradient', palette: 'violet-sky', primary: '#7048ee', secondary: '#20a9e0' },
  schools: { fill: 'gradient', palette: 'ocean-mint', primary: '#078eaa', secondary: '#22c79a' },
};

function findPalette(primary: string, secondary: string, fallback: string): string {
  return Object.entries(OWNER_PALETTES).find(
    ([, palette]) =>
      palette.primary.toLowerCase() === primary.toLowerCase()
      && palette.secondary.toLowerCase() === secondary.toLowerCase()
  )?.[0] || fallback;
}

function normalizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  return fallback;
}

function normalizeProfile(
  profile: Partial<OwnerThemeProfile> | undefined,
  fallback: OwnerThemeProfile
): OwnerThemeProfile {
  return {
    fill: profile?.fill === 'solid' ? 'solid' : 'gradient',
    palette:
      profile?.palette && (OWNER_PALETTES[profile.palette] || profile.palette === 'custom')
        ? profile.palette
        : fallback.palette,
    primary: normalizeHex(profile?.primary, fallback.primary),
    secondary: normalizeHex(profile?.secondary, fallback.secondary),
  };
}

function loadInitialThemeState(): OwnerThemeState {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return {
        audience: 'teachers',
        profiles: {
          teachers: { ...DEFAULT_PROFILES.teachers },
          schools: { ...DEFAULT_PROFILES.schools },
        },
      };
    }
    const saved = JSON.parse(raw);
    const profiles = {
      teachers: { ...DEFAULT_PROFILES.teachers },
      schools: { ...DEFAULT_PROFILES.schools },
    };
    if (saved?.profiles) {
      profiles.teachers = normalizeProfile(saved.profiles.teachers, DEFAULT_PROFILES.teachers);
      profiles.schools = normalizeProfile(saved.profiles.schools, DEFAULT_PROFILES.schools);
    } else if (saved && typeof saved === 'object') {
      const aud: OwnerAudience = saved.audience === 'schools' ? 'schools' : 'teachers';
      profiles[aud] = normalizeProfile(saved, DEFAULT_PROFILES[aud]);
    }
    return {
      audience: saved?.audience === 'schools' ? 'schools' : 'teachers',
      profiles,
    };
  } catch {
    return {
      audience: 'teachers',
      profiles: {
        teachers: { ...DEFAULT_PROFILES.teachers },
        schools: { ...DEFAULT_PROFILES.schools },
      },
    };
  }
}

function hexRgb(hex: string): [number, number, number] {
  const v = hex.replace('#', '');
  return [
    parseInt(v.slice(0, 2), 16) || 112,
    parseInt(v.slice(2, 4), 16) || 72,
    parseInt(v.slice(4, 6), 16) || 238,
  ];
}

function darkenHex(hex: string, factor = 0.68): string {
  return (
    '#' +
    hexRgb(hex)
      .map((n) => Math.round(n * factor).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function applyOwnerThemeToRoot(profile: OwnerThemeProfile) {
  const root = document.documentElement;
  const [r, g, b] = hexRgb(profile.primary);
  root.style.setProperty('--brand-primary', profile.primary);
  root.style.setProperty('--brand-secondary', profile.secondary);
  root.style.setProperty('--brand-primary-rgb', `${r},${g},${b}`);
  root.style.setProperty('--brand-deep', darkenHex(profile.primary, 0.62));
  root.style.setProperty('--brand-deep-secondary', darkenHex(profile.secondary, 0.62));
  root.style.setProperty('--brand-soft', `color-mix(in srgb, ${profile.primary} 9%, white)`);
  root.style.setProperty('--brand-border', `color-mix(in srgb, ${profile.primary} 22%, white)`);
  root.style.setProperty(
    '--brand-fill',
    profile.fill === 'solid'
      ? `linear-gradient(110deg, ${darkenHex(profile.primary, 0.72)}, ${darkenHex(profile.primary, 0.72)})`
      : `linear-gradient(110deg, ${darkenHex(profile.primary, 0.72)}, ${darkenHex(profile.secondary, 0.72)})`
  );
  root.style.setProperty(
    '--brand-header-fill',
    profile.fill === 'solid'
      ? `linear-gradient(110deg, ${profile.primary}, ${profile.primary})`
      : `linear-gradient(110deg, ${profile.primary}, ${profile.secondary})`
  );
}

export function useOwnerTheme() {
  const [themeState, setThemeState] = useState<OwnerThemeState>(loadInitialThemeState);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'loading' | 'saving' | 'saved' | 'error'>('loading');
  const [saveError, setSaveError] = useState('');
  const activeProfile = themeState.profiles[themeState.audience];

  useEffect(() => {
    let cancelled = false;
    request<{ settings: Record<string, string> }>('platform-admin/landing/settings/', {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' },
    })
      .then((response) => {
        if (cancelled) return;
        if (!response?.settings) {
          throw new Error('Landing color settings were not returned by the server.');
        }
        const { settings } = response;
        setThemeState((previous) => {
          const teacherPrimary = normalizeHex(settings.independent_landing_primary_color, DEFAULT_PROFILES.teachers.primary);
          const teacherSecondary = normalizeHex(settings.independent_landing_secondary_color, DEFAULT_PROFILES.teachers.secondary);
          const schoolPrimary = normalizeHex(settings.landing_primary_color, DEFAULT_PROFILES.schools.primary);
          const schoolSecondary = normalizeHex(settings.landing_secondary_color, DEFAULT_PROFILES.schools.secondary);
          return {
            ...previous,
            profiles: {
              teachers: {
                ...previous.profiles.teachers,
                palette: findPalette(teacherPrimary, teacherSecondary, 'custom'),
                primary: teacherPrimary,
                secondary: teacherSecondary,
              },
              schools: {
                ...previous.profiles.schools,
                palette: findPalette(schoolPrimary, schoolSecondary, 'custom'),
                primary: schoolPrimary,
                secondary: schoolSecondary,
              },
            },
          };
        });
        setSettingsLoaded(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setSaveError(error instanceof Error ? error.message : 'Could not load saved landing colors.');
        setSaveStatus('error');
        setSettingsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applyOwnerThemeToRoot(activeProfile);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themeState));
    } catch {
      // ignore storage quota errors
    }
  }, [themeState, activeProfile]);

  useEffect(() => {
    if (!settingsLoaded) return;
    const timer = window.setTimeout(() => {
      const settings = themeState.audience === 'teachers'
        ? {
            independent_landing_primary_color: activeProfile.primary,
            independent_landing_secondary_color: activeProfile.secondary,
          }
        : {
            landing_primary_color: activeProfile.primary,
            landing_secondary_color: activeProfile.secondary,
          };
      setSaveStatus('saving');
      setSaveError('');
      request('platform-admin/landing/settings/', {
        method: 'PUT',
        body: JSON.stringify(settings),
      })
        .then(() => {
          setSaveStatus('saved');
          try {
            if (themeState.audience === 'teachers') {
              const prevRaw = localStorage.getItem('optimus_independent_landing_theme_v1');
              const prev = prevRaw ? JSON.parse(prevRaw) : {};
              localStorage.setItem('optimus_independent_landing_theme_v1', JSON.stringify({
                ...prev,
                independent_landing_primary_color: activeProfile.primary,
                independent_landing_secondary_color: activeProfile.secondary,
              }));
            } else {
              const prevRaw = localStorage.getItem('optimus_landing_theme_v1');
              const prev = prevRaw ? JSON.parse(prevRaw) : {};
              localStorage.setItem('optimus_landing_theme_v1', JSON.stringify({
                ...prev,
                landing_primary_color: activeProfile.primary,
                landing_secondary_color: activeProfile.secondary,
              }));
            }
          } catch {
            // ignore storage errors
          }
        })
        .catch((error: unknown) => {
          setSaveStatus('error');
          setSaveError(error instanceof Error ? error.message : 'Could not save landing colors.');
        });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [settingsLoaded, themeState.audience, activeProfile]);

  const setAudience = (audience: OwnerAudience) => {
    setThemeState((prev) => ({ ...prev, audience }));
  };

  const setFill = (fill: OwnerFillStyle) => {
    setThemeState((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.audience]: { ...prev.profiles[prev.audience], fill },
      },
    }));
  };

  const selectPalette = (paletteKey: string) => {
    const pal = OWNER_PALETTES[paletteKey];
    if (!pal) return;
    setThemeState((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.audience]: {
          ...prev.profiles[prev.audience],
          palette: paletteKey,
          primary: pal.primary,
          secondary: pal.secondary,
        },
      },
    }));
  };

  const setCustomColor = (key: 'primary' | 'secondary', value: string) => {
    const normalized = normalizeHex(value, '');
    if (!normalized) return;
    setThemeState((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.audience]: {
          ...prev.profiles[prev.audience],
          palette: 'custom',
          [key]: normalized,
        },
      },
    }));
  };

  const resetTheme = () => {
    setThemeState((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.audience]: { ...DEFAULT_PROFILES[prev.audience] },
      },
    }));
  };

  return {
    themeState,
    activeProfile,
    setAudience,
    setFill,
    selectPalette,
    setCustomColor,
    resetTheme,
    saveStatus,
    saveError,
  };
}

interface OwnerThemeStudioProps {
  isOpen: boolean;
  onClose: () => void;
  themeState: OwnerThemeState;
  activeProfile: OwnerThemeProfile;
  onSetAudience: (audience: OwnerAudience) => void;
  onSetFill: (fill: OwnerFillStyle) => void;
  onSelectPalette: (paletteKey: string) => void;
  onSetCustomColor: (key: 'primary' | 'secondary', value: string) => void;
  onReset: () => void;
  saveStatus: 'loading' | 'saving' | 'saved' | 'error';
  saveError: string;
}

export const OwnerThemeStudio: React.FC<OwnerThemeStudioProps> = ({
  isOpen,
  onClose,
  themeState,
  activeProfile,
  onSetAudience,
  onSetFill,
  onSelectPalette,
  onSetCustomColor,
  onReset,
  saveStatus,
  saveError,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <div className="theme-backdrop" onClick={onClose} />
      <aside
        className="theme-studio"
        role="dialog"
        aria-modal="true"
        aria-labelledby="themeStudioTitle"
      >
        <div className="theme-studio-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <span className="head-icon">
              <SlidersHorizontal size={17} />
            </span>
            <span style={{ minWidth: 0 }}>
              <strong
                id="themeStudioTitle"
                style={{ display: 'block', fontSize: 12.5, fontWeight: 800, letterSpacing: '-0.01em' }}
              >
                Owner &amp; Admin Theme Studio
              </strong>
              <span style={{ display: 'block', fontSize: 10.5, color: 'rgba(255,255,255,0.82)', marginTop: 2 }}>
                Your brand. Your colours.
              </span>
            </span>
          </div>
          <button
            type="button"
            className="theme-close"
            onClick={onClose}
            aria-label="Close theme studio"
          >
            <X size={16} />
          </button>
        </div>

        <div className="theme-studio-body">
          <section className="theme-section">
            <div className="theme-section-title">Configure audience theme</div>
            <div className="audience-switch" role="group" aria-label="Audience theme">
              <button
                type="button"
                className={`audience-option${themeState.audience === 'teachers' ? ' active' : ''}`}
                aria-pressed={themeState.audience === 'teachers'}
                onClick={() => onSetAudience('teachers')}
              >
                Independent Teachers
              </button>
              <button
                type="button"
                className={`audience-option${themeState.audience === 'schools' ? ' active' : ''}`}
                aria-pressed={themeState.audience === 'schools'}
                onClick={() => onSetAudience('schools')}
              >
                For Schools
              </button>
            </div>
          </section>

          <section className="theme-section">
            <div className="theme-section-title">Fill style</div>
            <div className="fill-options" role="group" aria-label="Fill style">
              <button
                type="button"
                className={`fill-option${activeProfile.fill === 'gradient' ? ' active' : ''}`}
                onClick={() => onSetFill('gradient')}
              >
                <span className="fill-preview" />
                <strong>Gradient</strong>
                <small>Multi-tone blend</small>
              </button>
              <button
                type="button"
                className={`fill-option${activeProfile.fill === 'solid' ? ' active' : ''}`}
                onClick={() => onSetFill('solid')}
              >
                <span className="fill-preview solid" />
                <strong>Solid colourful</strong>
                <small>Single accent</small>
              </button>
            </div>
          </section>

          <section className="theme-section">
            <div className="theme-section-title">Quick palettes</div>
            <div className="palette-grid">
              {Object.entries(OWNER_PALETTES).map(([key, pal]) => (
                <button
                  key={key}
                  type="button"
                  className={`palette-option${activeProfile.palette === key ? ' active' : ''}`}
                  onClick={() => onSelectPalette(key)}
                >
                  <span
                    className="palette-swatch"
                    style={{ background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})` }}
                  />
                  {pal.name}
                </button>
              ))}
            </div>
          </section>

          <section className="theme-section">
            <div className="theme-section-title">Custom brand colours</div>
            <div className="custom-colors">
              <div className="color-field">
                <input
                  id="ownerCustomPrimary"
                  type="color"
                  value={activeProfile.primary}
                  aria-label="Primary brand colour"
                  onChange={(e) => onSetCustomColor('primary', e.target.value)}
                />
                <span style={{ minWidth: 0 }}>
                  <label htmlFor="ownerCustomPrimary">Primary</label>
                  <output>{activeProfile.primary.toUpperCase()}</output>
                </span>
              </div>
              <div className="color-field">
                <input
                  id="ownerCustomSecondary"
                  type="color"
                  value={activeProfile.secondary}
                  aria-label="Secondary brand colour"
                  onChange={(e) => onSetCustomColor('secondary', e.target.value)}
                />
                <span style={{ minWidth: 0 }}>
                  <label htmlFor="ownerCustomSecondary">Secondary</label>
                  <output>{activeProfile.secondary.toUpperCase()}</output>
                </span>
              </div>
            </div>
          </section>
        </div>

        <div className="theme-studio-foot">
          <span>
            <i className="theme-saved-dot" />
            {saveStatus === 'loading' ? 'Loading saved landing colors...' :
              saveStatus === 'saving' ? 'Saving landing page colors...' :
                saveStatus === 'error' ? (saveError || 'Could not save landing colors') :
                  `Saved for ${themeState.audience === 'teachers' ? 'Independent Teachers' : 'Schools'}`}
          </span>
          <button type="button" className="theme-reset" onClick={onReset}>
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </aside>
    </>
  );
};
