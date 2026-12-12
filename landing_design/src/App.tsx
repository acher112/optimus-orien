import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { FeaturesGrid } from './components/FeaturesGrid';
import { HowItWorks } from './components/HowItWorks';
import { PortalsShowcase } from './components/PortalsShowcase';
import { PricingSection } from './components/PricingSection';
import { CloserAndFaq } from './components/CloserAndFaq';
import { Footer } from './components/Footer';
import { ActionModal, ModalMode } from './components/ActionModal';
import { OpeningSplash } from './components/OpeningSplash';
import { ForSchoolsExperience } from './components/ForSchoolsExperience';
import { AdminThemeStudio } from './components/AdminThemeStudio';
import {
  AudienceMode,
  AudienceThemeConfig,
  DEFAULT_THEMES,
  DualThemeState,
} from './types/theme';

const THEME_STORAGE_KEY = 'optimus_orien_themes_v1';

function loadInitialThemes(): DualThemeState {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEMES;
    const parsed = JSON.parse(raw) as Partial<DualThemeState>;
    return {
      teachers: {
        styleMode:
          parsed.teachers?.styleMode === 'solid' ? 'solid' : DEFAULT_THEMES.teachers.styleMode,
        primary: parsed.teachers?.primary || DEFAULT_THEMES.teachers.primary,
        secondary: parsed.teachers?.secondary || DEFAULT_THEMES.teachers.secondary,
      },
      schools: {
        styleMode:
          parsed.schools?.styleMode === 'solid' ? 'solid' : DEFAULT_THEMES.schools.styleMode,
        primary: parsed.schools?.primary || DEFAULT_THEMES.schools.primary,
        secondary: parsed.schools?.secondary || DEFAULT_THEMES.schools.secondary,
      },
    };
  } catch {
    return DEFAULT_THEMES;
  }
}

export default function App() {
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('teachers');
  const [themes, setThemes] = useState<DualThemeState>(loadInitialThemes);
  const [themeStudioOpen, setThemeStudioOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [modalTitle, setModalTitle] = useState<string | undefined>(undefined);
  const [selectedPlan, setSelectedPlan] = useState<'basic' | 'premium'>('premium');

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themes));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [themes]);

  const activeTheme = themes[audienceMode];

  const handleUpdateTheme = (target: AudienceMode, next: AudienceThemeConfig) => {
    setThemes((prev) => ({
      ...prev,
      [target]: next,
    }));
  };

  const handleResetThemes = () => {
    setThemes(DEFAULT_THEMES);
  };

  const openTrial = (plan: 'basic' | 'premium' = 'premium') => {
    setSelectedPlan(plan);
    setModalTitle(undefined);
    setModalMode(audienceMode === 'schools' ? 'school' : 'trial');
  };

  const openModal = (mode: Exclude<ModalMode, null>, title?: string) => {
    setModalTitle(title);
    setModalMode(mode);
  };

  const handleSelectMode = (mode: AudienceMode, scrollToContent = true) => {
    setAudienceMode(mode);
    if (scrollToContent) {
      setTimeout(() => {
        const targetId = mode === 'schools' ? 'content-start' : 'features';
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#475569] flex flex-col">
      <Navbar
        mode={audienceMode}
        theme={activeTheme}
        onSelectMode={(mode) => handleSelectMode(mode, true)}
        onOpenTrial={(plan) => openTrial(plan)}
        onOpenThemeStudio={() => setThemeStudioOpen(true)}
      />

      <main className="flex-1 bg-white">
        <OpeningSplash
          mode={audienceMode}
          themes={themes}
          onSelectMode={(mode) => handleSelectMode(mode, true)}
        />

        {audienceMode === 'teachers' ? (
          <>
            <FeaturesGrid theme={activeTheme} />
            <HowItWorks theme={activeTheme} />
            <PortalsShowcase theme={activeTheme} />
            <PricingSection theme={activeTheme} onSelectPlan={(plan) => openTrial(plan)} />
            <CloserAndFaq theme={activeTheme} onOpenTrial={(plan) => openTrial(plan)} />
          </>
        ) : (
          <ForSchoolsExperience
            theme={activeTheme}
            onOpenSchoolInquiry={(planLabel) =>
              openModal(
                'school',
                planLabel ? `Optimus Orien for Schools — ${planLabel}` : 'Optimus Orien for Schools'
              )
            }
            onSwitchToTeachers={() => handleSelectMode('teachers', true)}
          />
        )}
      </main>

      <Footer
        theme={activeTheme}
        onOpenModal={openModal}
        onOpenThemeStudio={() => setThemeStudioOpen(true)}
      />

      <ActionModal
        mode={modalMode}
        theme={activeTheme}
        customTitle={modalTitle}
        initialPlan={selectedPlan}
        onClose={() => setModalMode(null)}
      />

      <AdminThemeStudio
        activeAudience={audienceMode}
        themes={themes}
        onUpdateTheme={handleUpdateTheme}
        onResetThemes={handleResetThemes}
        isOpen={themeStudioOpen}
        onToggleOpen={setThemeStudioOpen}
      />
    </div>
  );
}
