import React, { useState } from 'react';
import { Palette, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  AudienceMode,
  AudienceThemeConfig,
  DEFAULT_THEMES,
  DualThemeState,
  getThemeBackground,
  THEME_PRESETS,
} from '../types/theme';

interface AdminThemeStudioProps {
  activeAudience: AudienceMode;
  themes: DualThemeState;
  onUpdateTheme: (target: AudienceMode, next: AudienceThemeConfig) => void;
  onResetThemes: () => void;
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
}

export const AdminThemeStudio: React.FC<AdminThemeStudioProps> = ({
  activeAudience,
  themes,
  onUpdateTheme,
  onResetThemes,
  isOpen,
  onToggleOpen,
}) => {
  const [editingTab, setEditingTab] = useState<AudienceMode>(activeAudience);

  const currentTheme = themes[editingTab];

  const handleStyleMode = (styleMode: 'gradient' | 'solid') => {
    onUpdateTheme(editingTab, { ...currentTheme, styleMode });
  };

  return (
    <>
      {/* Floating Owner / Admin Theme Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => {
            setEditingTab(activeAudience);
            onToggleOpen(true);
          }}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#1E1B4B] hover:bg-[#0F172A] text-white text-xs font-semibold px-4 py-3 shadow-[0_12px_32px_rgba(15,23,42,0.28)] border border-white/15 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
        >
          <Palette className="w-4 h-4 text-[#38BDF8]" />
          <span>Owner Theme Studio</span>
        </button>
      )}

      {/* Slide-over Owner Theme Control Panel */}
      {isOpen && (
        <aside
          aria-label="Website Owner & Admin Theme Studio"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-[380px] rounded-3xl bg-white border-2 border-slate-200 shadow-[0_24px_60px_rgba(15,23,42,0.18)] overflow-hidden"
        >
          {/* Header */}
          <div
            className="px-5 py-4 text-white flex items-center justify-between"
            style={{ background: getThemeBackground(themes[activeAudience]) }}
          >
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4" />
              <div>
                <p className="font-display text-sm font-bold leading-tight">
                  Owner &amp; Admin Theme Studio
                </p>
                <p className="text-[11px] text-white/85">
                  Independent color &amp; fill controls
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleOpen(false)}
              aria-label="Close theme studio"
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Independent Audience Tabs */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Configure Audience Theme
              </p>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingTab('teachers')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    editingTab === 'teachers'
                      ? 'bg-white text-[#1E1B4B] shadow-xs border border-slate-200'
                      : 'text-[#475569] hover:text-[#1E1B4B]'
                  }`}
                >
                  Independent Teachers
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTab('schools')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    editingTab === 'schools'
                      ? 'bg-white text-[#1E1B4B] shadow-xs border border-slate-200'
                      : 'text-[#475569] hover:text-[#1E1B4B]'
                  }`}
                >
                  For Schools
                </button>
              </div>
            </div>

            {/* Gradient vs Solid Colourful Toggle */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Fill Style
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleStyleMode('gradient')}
                  className={`rounded-2xl border-2 p-3 text-left transition-all cursor-pointer ${
                    currentTheme.styleMode === 'gradient'
                      ? 'border-[#1E1B4B] bg-[#F8FAFC]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className="h-5 w-full rounded-lg mb-2"
                    style={{
                      background: `linear-gradient(135deg, ${currentTheme.primary}, ${currentTheme.secondary})`,
                    }}
                  />
                  <p className="text-xs font-bold text-[#1E1B4B]">Gradient</p>
                  <p className="text-[10px] text-[#475569]">Multi-tone blend</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleStyleMode('solid')}
                  className={`rounded-2xl border-2 p-3 text-left transition-all cursor-pointer ${
                    currentTheme.styleMode === 'solid'
                      ? 'border-[#1E1B4B] bg-[#F8FAFC]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className="h-5 w-full rounded-lg mb-2"
                    style={{ backgroundColor: currentTheme.primary }}
                  />
                  <p className="text-xs font-bold text-[#1E1B4B]">Solid Colourful</p>
                  <p className="text-[10px] text-[#475569]">Crisp single accent</p>
                </button>
              </div>
            </div>

            {/* Preset Swatches */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Quick Palettes
              </p>
              <div className="grid grid-cols-2 gap-2">
                {THEME_PRESETS.map((preset) => {
                  const isSelected =
                    currentTheme.primary.toLowerCase() === preset.primary.toLowerCase() &&
                    currentTheme.secondary.toLowerCase() === preset.secondary.toLowerCase();
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        onUpdateTheme(editingTab, {
                          ...currentTheme,
                          primary: preset.primary,
                          secondary: preset.secondary,
                        })
                      }
                      className={`rounded-xl border px-3 py-2 flex items-center gap-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#1E1B4B] bg-[#F8FAFC] font-bold'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full shrink-0 border border-white shadow-xs"
                        style={{
                          background:
                            currentTheme.styleMode === 'solid'
                              ? preset.primary
                              : `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})`,
                        }}
                      />
                      <span className="text-[11px] text-[#1E1B4B] truncate">{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Hex Color Pickers */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Custom Brand Colors
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="color"
                    value={currentTheme.primary}
                    onChange={(e) =>
                      onUpdateTheme(editingTab, { ...currentTheme, primary: e.target.value })
                    }
                    className="w-7 h-7 rounded-lg border-none cursor-pointer bg-transparent"
                  />
                  <div>
                    <p className="text-[10px] font-semibold text-[#475569]">Primary</p>
                    <p className="font-mono text-[11px] font-bold text-[#1E1B4B] uppercase">
                      {currentTheme.primary}
                    </p>
                  </div>
                </label>

                <label className="rounded-xl border border-slate-200 p-2.5 flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="color"
                    value={currentTheme.secondary}
                    onChange={(e) =>
                      onUpdateTheme(editingTab, { ...currentTheme, secondary: e.target.value })
                    }
                    className="w-7 h-7 rounded-lg border-none cursor-pointer bg-transparent"
                  />
                  <div>
                    <p className="text-[10px] font-semibold text-[#475569]">Secondary</p>
                    <p className="font-mono text-[11px] font-bold text-[#1E1B4B] uppercase">
                      {currentTheme.secondary}
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Footer Reset */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-[#475569]">
                Saved automatically in browser
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetThemes();
                  setEditingTab(activeAudience);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#1E1B4B] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
};

export { DEFAULT_THEMES };
