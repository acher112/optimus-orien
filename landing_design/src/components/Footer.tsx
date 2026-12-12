import React from 'react';
import { FOOTER_COLUMNS } from '../data/landingData';
import { AudienceThemeConfig, getThemeSoftSurface, hexToRgba } from '../types/theme';

interface FooterProps {
  theme: AudienceThemeConfig;
  onOpenModal: (mode: 'trial' | 'contact' | 'school' | 'signin', title?: string) => void;
  onOpenThemeStudio: () => void;
}

export const Footer: React.FC<FooterProps> = ({ theme, onOpenModal, onOpenThemeStudio }) => {
  return (
    <footer className="bg-white border-t-2 border-slate-100 pt-16 pb-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-200">
          {/* Brand Block */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  background: getThemeSoftSurface(theme),
                  borderColor: hexToRgba(theme.primary, 0.25),
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="3" y="4" width="8" height="8" rx="3" fill={theme.primary} />
                  <rect x="13" y="4" width="8" height="8" rx="4" fill={theme.secondary} />
                  <rect x="3" y="13" width="8" height="8" rx="4" fill="#10B981" />
                  <circle cx="17" cy="17" r="4" fill="#FBBF24" />
                </svg>
              </span>
              <span className="font-display text-lg font-extrabold tracking-tight text-[#1E1B4B]">
                OPTIMUS <span style={{ color: theme.primary }}>ORIEN</span>
              </span>
            </div>
            <p className="text-sm text-[#475569] leading-relaxed max-w-xs">
              School Performance Intelligence &amp; Early Intervention
            </p>
            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold" style={{ color: theme.primary }}>
              <button
                type="button"
                onClick={() => onOpenModal('signin', 'Sign in to Optimus Orien')}
                className="hover:underline cursor-pointer"
              >
                Sign in
              </button>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => onOpenModal('school', 'Register Your School')}
                className="hover:underline cursor-pointer"
              >
                Register your school
              </button>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <a
                href="https://optimusorien.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                optimusorien.com
              </a>
            </div>
          </div>

          {/* Column 1 — Platform */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1E1B4B] pb-1 border-b border-slate-100 inline-block">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-[#475569]">
              {FOOTER_COLUMNS.platform.map((item) => (
                <li key={item}>
                  <a href="#features" className="hover:text-[#1E1B4B] transition-colors">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2 — Portals */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1E1B4B] pb-1 border-b border-slate-100 inline-block">
              Portals
            </h3>
            <ul className="space-y-2 text-sm text-[#475569]">
              {FOOTER_COLUMNS.portals.map((item) => (
                <li key={item}>
                  {item === 'Owner / Admin' ? (
                    <button
                      type="button"
                      onClick={onOpenThemeStudio}
                      className="font-semibold hover:underline transition-colors cursor-pointer text-left"
                      style={{ color: theme.primary }}
                    >
                      {item} Theme Studio
                    </button>
                  ) : (
                    <a href="#portals" className="hover:text-[#1E1B4B] transition-colors">
                      {item}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 — Company */}
          <div className="lg:col-span-1 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1E1B4B] pb-1 border-b border-slate-100 inline-block">
              Company
            </h3>
            <ul className="space-y-2 text-sm text-[#475569]">
              {FOOTER_COLUMNS.company.map((item) => (
                <li key={item}>
                  {item === 'Contact' ? (
                    <button
                      type="button"
                      onClick={() => onOpenModal('contact', 'Contact Us')}
                      className="hover:text-[#1E1B4B] transition-colors cursor-pointer"
                    >
                      {item}
                    </button>
                  ) : (
                    <a
                      href="#top"
                      onClick={(e) => {
                        if (item !== 'About') {
                          e.preventDefault();
                          onOpenModal('contact', `${item} Inquiry`);
                        }
                      }}
                      className="hover:text-[#1E1B4B] transition-colors"
                    >
                      {item}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4 — Contact */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1E1B4B] pb-1 border-b border-slate-100 inline-block">
              Contact
            </h3>
            <ul className="space-y-2 text-sm text-[#475569]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('trial', 'Request Access')}
                  className="hover:text-[#1E1B4B] transition-colors cursor-pointer"
                >
                  Request Access
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('contact', 'Contact Us')}
                  className="hover:text-[#1E1B4B] transition-colors cursor-pointer"
                >
                  Contact Us
                </button>
              </li>
              <li>
                <a
                  href="mailto:optimusorien@gmail.com"
                  className="font-medium hover:underline break-all"
                  style={{ color: theme.primary }}
                >
                  optimusorien@gmail.com
                </a>
              </li>
              <li>
                <a
                  href="https://optimusorien.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium hover:underline break-all"
                  style={{ color: theme.secondary }}
                >
                  https://optimusorien.com/
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-[#475569]">
          <p>© 2026 Optimus Orien. All rights reserved.</p>
          <p>Built around care, not labels.</p>
        </div>
      </div>
    </footer>
  );
};
