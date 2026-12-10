import React, { useEffect, useState } from 'react';
import { Palette, DollarSign, RotateCcw, Save, CheckCircle2, RefreshCw } from 'lucide-react';
import { request } from './api';

interface PlanRow {
  id: number;
  code: string;
  name: string;
  tagline: string;
  description: string;
  price_usd_per_student: string;
  price_pkr_per_student: string;
  display_order: number;
  is_active: boolean;
}

interface LandingColors {
  landing_primary_color: string;
  landing_secondary_color: string;
  landing_bg_color: string;
  landing_text_color: string;
  landing_navbar_accent_color: string;
  landing_role_pill_color: string;
  landing_pricing_badge_color: string;
  landing_cta_button_color: string;
  landing_cta_button_premium_color: string;
  landing_leaderboard_badge_color: string;
}

const DEFAULT_COLORS: LandingColors = {
  landing_primary_color: '#80FFFF',
  landing_secondary_color: '#0891b2',
  landing_bg_color: '#ffffff',
  landing_text_color: '#1a1a2e',
  landing_navbar_accent_color: '',
  landing_role_pill_color: '',
  landing_pricing_badge_color: '',
  landing_cta_button_color: '',
  landing_cta_button_premium_color: '',
  landing_leaderboard_badge_color: '',
};

const LANDING_THEME_STORAGE_KEY = 'optimus_landing_theme_v1';

function cacheLandingTheme(theme: LandingColors) {
  try {
    // Store all keys so the index.html inline script can apply them on next load
    localStorage.setItem(LANDING_THEME_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // ignore storage errors
  }
}

export const LandingAndPlansAdminTab: React.FC<{
  notify: (msg: string) => void;
}> = ({ notify }) => {
  const [colors, setColors] = useState<LandingColors>(DEFAULT_COLORS);
  const [loadingColors, setLoadingColors] = useState(true);
  const [savingColors, setSavingColors] = useState(false);

  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [savingPlanId, setSavingPlanId] = useState<number | null>(null);

  const loadData = async () => {
    setLoadingColors(true);
    setLoadingPlans(true);
    try {
      const [settingsRes, plansRes] = await Promise.all([
        request<{ settings: Record<string, string> }>('platform-admin/landing/settings/', {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' },
        }),
        request<{ results: PlanRow[] }>('platform-admin/billing/plans/'),
      ]);
      if (settingsRes?.settings) {
        const nextColors = {
          landing_primary_color: settingsRes.settings.landing_primary_color || DEFAULT_COLORS.landing_primary_color,
          landing_secondary_color: settingsRes.settings.landing_secondary_color || DEFAULT_COLORS.landing_secondary_color,
          landing_bg_color: settingsRes.settings.landing_bg_color || DEFAULT_COLORS.landing_bg_color,
          landing_text_color: settingsRes.settings.landing_text_color || DEFAULT_COLORS.landing_text_color,
          landing_navbar_accent_color: settingsRes.settings.landing_navbar_accent_color ?? '',
          landing_role_pill_color: settingsRes.settings.landing_role_pill_color ?? '',
          landing_pricing_badge_color: settingsRes.settings.landing_pricing_badge_color ?? '',
          landing_cta_button_color: settingsRes.settings.landing_cta_button_color ?? '',
          landing_cta_button_premium_color: settingsRes.settings.landing_cta_button_premium_color ?? '',
          landing_leaderboard_badge_color: settingsRes.settings.landing_leaderboard_badge_color ?? '',
        };
        setColors(nextColors);
        cacheLandingTheme(nextColors);
      }
      if (plansRes?.results) {
        setPlans(plansRes.results);
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to load landing & plan settings.');
    } finally {
      setLoadingColors(false);
      setLoadingPlans(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveColors = async () => {
    setSavingColors(true);
    try {
      const res = await request<{ message: string; settings: Record<string, string> }>(
        'platform-admin/landing/settings/',
        {
          method: 'PUT',
          body: JSON.stringify(colors),
        },
      );
      if (res?.settings) {
        const nextColors = {
          landing_primary_color: res.settings.landing_primary_color || colors.landing_primary_color,
          landing_secondary_color: res.settings.landing_secondary_color || colors.landing_secondary_color,
          landing_bg_color: res.settings.landing_bg_color || colors.landing_bg_color,
          landing_text_color: res.settings.landing_text_color || colors.landing_text_color,
          landing_navbar_accent_color: res.settings.landing_navbar_accent_color ?? colors.landing_navbar_accent_color,
          landing_role_pill_color: res.settings.landing_role_pill_color ?? colors.landing_role_pill_color,
          landing_pricing_badge_color: res.settings.landing_pricing_badge_color ?? colors.landing_pricing_badge_color,
          landing_cta_button_color: res.settings.landing_cta_button_color ?? colors.landing_cta_button_color,
          landing_cta_button_premium_color: res.settings.landing_cta_button_premium_color ?? colors.landing_cta_button_premium_color,
          landing_leaderboard_badge_color: res.settings.landing_leaderboard_badge_color ?? colors.landing_leaderboard_badge_color,
        };
        setColors(nextColors);
        cacheLandingTheme(nextColors);
      } else {
        cacheLandingTheme(colors);
      }
      notify(res?.message || 'Landing page colors updated.');
    } catch (err: any) {
      notify(err?.message || 'Failed to save landing colors.');
    } finally {
      setSavingColors(false);
    }
  };

  const handleResetColors = async () => {
    setSavingColors(true);
    try {
      const res = await request<{ message: string; settings: Record<string, string> }>(
        'platform-admin/landing/settings/',
        {
          method: 'PUT',
          body: JSON.stringify({ reset: true }),
        },
      );
      setColors(DEFAULT_COLORS);
      cacheLandingTheme(DEFAULT_COLORS);
      notify(res?.message || 'Landing page colors reset to defaults.');
    } catch (err: any) {
      notify(err?.message || 'Failed to reset landing colors.');
    } finally {
      setSavingColors(false);
    }
  };

  const updatePlanField = (id: number, field: keyof PlanRow, value: any) => {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const handleSavePlan = async (plan: PlanRow) => {
    setSavingPlanId(plan.id);
    try {
      const res = await request<{ message: string }>(`platform-admin/billing/plans/${plan.id}/`, {
        method: 'PUT',
        body: JSON.stringify({
          name: plan.name,
          tagline: plan.tagline,
          description: plan.description,
          price_usd_per_student: plan.price_usd_per_student,
          price_pkr_per_student: plan.price_pkr_per_student,
          is_active: plan.is_active,
        }),
      });
      notify(res?.message || `Plan '${plan.name}' updated (synced with landing page).`);
    } catch (err: any) {
      notify(err?.message || `Failed to update plan '${plan.name}'.`);
    } finally {
      setSavingPlanId(null);
    }
  };

  const colorFields: Array<{ key: keyof LandingColors; label: string; hint: string; optional?: boolean }> = [
    {
      key: 'landing_primary_color',
      label: 'Primary Brand Color',
      hint: 'Buttons, highlights, badges, and hero vortex particles',
    },
    {
      key: 'landing_secondary_color',
      label: 'Secondary / Accent Dark Color',
      hint: 'Links, hover states, and darker accent details',
    },
    {
      key: 'landing_bg_color',
      label: 'Page Background Color',
      hint: 'Main landing page background canvas',
    },
    {
      key: 'landing_text_color',
      label: 'Primary Text Color',
      hint: 'Headings and main body copy',
    },
    {
      key: 'landing_navbar_accent_color',
      label: 'Navbar "ORIEN" Accent',
      hint: 'Color of the "ORIEN" word in the top navigation bar. Leave empty to follow Primary.',
      optional: true,
    },
    {
      key: 'landing_role_pill_color',
      label: 'Role Tab Active Pill',
      hint: 'Active selected pill in the "Super Admin / Principal / Teacher / Student" tabs. Leave empty to follow Primary.',
      optional: true,
    },
    {
      key: 'landing_pricing_badge_color',
      label: 'Pricing Tier Badge',
      hint: '"STANDARD TIER" / "PREMIUM TIER" badge pill color. Leave empty to follow Primary.',
      optional: true,
    },
    {
      key: 'landing_cta_button_color',
      label: '"Get Started" CTA Button',
      hint: 'The "Get Started with Standard/Premium Tier" button color. Leave empty to follow Primary.',
      optional: true,
    },
    {
      key: 'landing_cta_button_premium_color',
      label: '"Choose Premium Tier" Button',
      hint: 'The "Choose Premium Tier" button in the Investment Calculator. Defaults to orange (#fb923c) if empty.',
      optional: true,
    },
    {
      key: 'landing_leaderboard_badge_color',
      label: '"Public Campus Leaderboard" Badge',
      hint: 'Border and background tint of the "PUBLIC CAMPUS LEADERBOARD" badge. Leave empty to follow Primary.',
      optional: true,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* SECTION 1: LANDING PAGE THEME COLORS */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Palette size={20} color="#4338ca" /> Landing Page Theme Colors
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              Customize the public landing page colors in real time. Changes apply immediately to the home page.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleResetColors}
              disabled={savingColors || loadingColors}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} /> Reset Default
            </button>
            <button
              type="button"
              onClick={handleSaveColors}
              disabled={savingColors || loadingColors}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 8,
                border: 'none',
                background: '#4338ca',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Save size={14} /> {savingColors ? 'Saving...' : 'Save Landing Colors'}
            </button>
          </div>
        </div>

        {loadingColors ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading landing color settings...</div>
        ) : (
          <>
            {/* Base theme colors */}
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                Base Theme Colors
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                {colorFields.filter(f => !f.optional).map((f) => (
                  <div key={f.key} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, background: '#f8fafc' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>{f.label}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 10 }}>{f.hint}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(colors[f.key]) ? colors[f.key] : '#80FFFF'}
                        onChange={(e) => setColors((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        style={{ width: 42, height: 36, border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', padding: 2, background: '#fff' }}
                      />
                      <input
                        type="text"
                        value={colors[f.key]}
                        onChange={(e) => setColors((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        placeholder="#80FFFF"
                        style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'monospace' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Element-specific overrides */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                Element-Specific Colors
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>
                Each element below defaults to the Primary color if left empty. Set a custom color to override individually.
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
                {colorFields.filter(f => f.optional).map((f) => {
                  const hasCustom = /^#[0-9a-fA-F]{3,6}$/.test(colors[f.key]);
                  return (
                    <div key={f.key} style={{ border: `1.5px solid ${hasCustom ? '#6366f1' : '#e2e8f0'}`, borderRadius: 12, padding: 14, background: hasCustom ? '#f5f3ff' : '#f8fafc' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{f.label}</div>
                        {hasCustom && (
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: '#6366f1', background: '#ede9fe', padding: '2px 7px', borderRadius: 999 }}>
                            CUSTOM
                          </span>
                        )}
                        {!hasCustom && (
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: '#94a3b8', background: '#f1f5f9', padding: '2px 7px', borderRadius: 999 }}>
                            FOLLOWS PRIMARY
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 10 }}>{f.hint}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="color"
                          value={hasCustom ? colors[f.key] : (colors.landing_primary_color || '#80FFFF')}
                          onChange={(e) => setColors((prev) => ({ ...prev, [f.key]: e.target.value }))}
                          style={{ width: 42, height: 36, border: '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', padding: 2, background: '#fff' }}
                          title="Pick a custom color"
                        />
                        <input
                          type="text"
                          value={colors[f.key]}
                          onChange={(e) => setColors((prev) => ({ ...prev, [f.key]: e.target.value }))}
                          placeholder="Leave empty to follow Primary"
                          style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5, fontFamily: 'monospace' }}
                        />
                        {hasCustom && (
                          <button
                            type="button"
                            title="Reset to follow Primary"
                            onClick={() => setColors((prev) => ({ ...prev, [f.key]: '' }))}
                            style={{ padding: '6px 8px', borderRadius: 7, border: '1px solid #e2e8f0', background: '#fff', color: '#94a3b8', cursor: 'pointer', fontSize: 12, flexShrink: 0 }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Mini Preview */}
            <div
              style={{
                marginTop: 18,
                padding: 18,
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                background: colors.landing_bg_color,
                color: colors.landing_text_color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 14,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: colors.landing_secondary_color }}>
                  Live Landing Preview
                </div>
                <div style={{ fontSize: 17, fontWeight: 800, marginTop: 2 }}>
                  Optimus Orien — School Performance Intelligence
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span
                  style={{
                    padding: '6px 14px',
                    borderRadius: 8,
                    border: `1.5px solid ${colors.landing_primary_color}`,
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  Secondary Button
                </span>
                <span
                  style={{
                    padding: '7px 16px',
                    borderRadius: 8,
                    background: colors.landing_primary_color,
                    color: '#0f172a',
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  Primary CTA
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* SECTION 2: SUBSCRIPTION PLAN PRICING */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <DollarSign size={20} color="#059669" /> Subscription Plan Pricing
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              Update per-student monthly prices in USD and PKR. Saving a plan updates both billing checkout and the public landing page pricing cards &amp; calculator.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {loadingPlans ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading subscription plans...</div>
        ) : plans.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: 13 }}>No subscription plans found.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
            {plans.map((plan) => (
              <div
                key={plan.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 14,
                  padding: 18,
                  background: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 800, textTransform: 'uppercase', color: '#4338ca', background: '#e0e7ff', padding: '3px 9px', borderRadius: 999 }}>
                    {plan.code}
                  </span>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={plan.is_active}
                      onChange={(e) => updatePlanField(plan.id, 'is_active', e.target.checked)}
                    />
                    Active
                  </label>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Plan Name</label>
                  <input
                    type="text"
                    value={plan.name}
                    onChange={(e) => updatePlanField(plan.id, 'name', e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>Tagline</label>
                  <input
                    type="text"
                    value={plan.tagline}
                    onChange={(e) => updatePlanField(plan.id, 'tagline', e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, boxSizing: 'border-box' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
                      USD / student / mo ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={plan.price_usd_per_student}
                      onChange={(e) => updatePlanField(plan.id, 'price_usd_per_student', e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5, fontWeight: 700, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
                      PKR / student / mo (Rs)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={plan.price_pkr_per_student}
                      onChange={(e) => updatePlanField(plan.id, 'price_pkr_per_student', e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5, fontWeight: 700, boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSavePlan(plan)}
                  disabled={savingPlanId === plan.id}
                  style={{
                    marginTop: 4,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '9px 14px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#059669',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <CheckCircle2 size={15} /> {savingPlanId === plan.id ? 'Saving...' : `Save ${plan.name} Price`}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
