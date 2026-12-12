import React, { useState } from 'react';
import { Menu, Palette, X } from 'lucide-react';
import {
  AudienceMode,
  AudienceThemeConfig,
  getThemeBackground,
  getThemeSoftSurface,
  hexToRgba,
} from '../types/theme';

interface NavbarProps {
  mode: AudienceMode;
  theme: AudienceThemeConfig;
  onSelectMode: (mode: AudienceMode) => void;
  onOpenTrial: (plan?: 'basic' | 'premium') => void;
  onOpenThemeStudio: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  mode,
  theme,
  onSelectMode,
  onOpenTrial,
  onOpenThemeStudio,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks =
    mode === 'schools'
      ? [
          { label: 'Platform', href: '#features' },
          { label: 'Portals', href: '#portals' },
          { label: 'Pricing', href: '#pricing' },
          { label: 'FAQ', href: '#faq' },
        ]
      : [
          { label: 'Features', href: '#features' },
          { label: 'How It Works', href: '#how-it-works' },
          { label: 'Portals', href: '#portals' },
          { label: 'Pricing', href: '#pricing' },
          { label: 'FAQ', href: '#faq' },
        ];

  const isSchools = mode === 'schools';

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Clean OPTIMUS ORIEN wordmark */}
        <a
          href="#top"
          className="flex items-center whitespace-nowrap shrink-0 focus:outline-none rounded-xl"
        >
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight uppercase">
            <span className="text-[#0A0A0A]">OPTIMUS</span>{' '}
            <span style={{ color: theme.primary }}>ORIEN</span>
          </span>
        </a>

        {/* Center Links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-[#475569]">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 hover:text-[#1E1B4B] transition-colors py-1"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Mode switcher + Theme button + Primary CTA */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectMode(isSchools ? 'teachers' : 'schools')}
            className="text-xs text-[#475569] hover:text-[#1E1B4B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSchools ? (
              <>
                Teaching privately?{' '}
                <span className="font-bold underline underline-offset-4" style={{ color: theme.primary }}>
                  For Independent Teachers
                </span>
              </>
            ) : (
              <>
                Looking for the school system?{' '}
                <span
                  className="font-bold text-[#1E1B4B] underline underline-offset-4"
                  style={{ textDecorationColor: theme.primary }}
                >
                  Optimus Orien for Schools
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenThemeStudio}
            title="Owner Theme Studio"
            aria-label="Open Owner Theme Studio"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border-2 border-slate-200 hover:border-slate-300 bg-white text-[#1E1B4B] transition-colors cursor-pointer"
          >
            <Palette className="w-4 h-4" style={{ color: theme.primary }} />
          </button>

          <button
            type="button"
            onClick={() => onOpenTrial('premium')}
            style={{ background: getThemeBackground(theme) }}
            className="inline-flex items-center justify-center rounded-full text-white text-xs sm:text-sm font-semibold px-4 py-2.5 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSchools ? 'Start 3-Day Trial' : 'Start Free 30-Day Trial'}
          </button>
        </div>

        {/* Mobile menu button */}
        <div className="lg:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenThemeStudio}
            aria-label="Open Owner Theme Studio"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 text-[#1E1B4B] cursor-pointer"
          >
            <Palette className="w-4 h-4" style={{ color: theme.primary }} />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 text-[#1E1B4B] hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-3">
          <div
            className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              background: getThemeSoftSurface(theme),
              borderColor: hexToRgba(theme.primary, 0.25),
              color: theme.primary,
            }}
          >
            {isSchools ? 'School Performance Intelligence' : 'Independent Teacher System'}
          </div>
          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 rounded-xl text-sm font-medium text-[#1E1B4B] hover:bg-slate-50 transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onSelectMode(isSchools ? 'teachers' : 'schools');
              }}
              className="text-left px-3 py-2 text-xs text-[#475569] cursor-pointer"
            >
              {isSchools ? (
                <>
                  Teaching privately?{' '}
                  <span className="font-bold underline" style={{ color: theme.primary }}>
                    For Independent Teachers
                  </span>
                </>
              ) : (
                <>
                  Looking for the school system?{' '}
                  <span className="font-bold text-[#1E1B4B] underline">
                    Optimus Orien for Schools
                  </span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenTrial('premium');
              }}
              style={{ background: getThemeBackground(theme) }}
              className="w-full rounded-full text-white text-sm font-semibold px-5 py-3 shadow-sm transition-opacity hover:opacity-95 cursor-pointer"
            >
              {isSchools ? 'Start 3-Day Trial' : 'Start Free 30-Day Trial'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
