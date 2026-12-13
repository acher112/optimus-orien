export function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '').trim().replace('#', '');
  let r = 124;
  let g = 58;
  let b = 237;
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isLightHex(hex: string): boolean {
  const clean = (hex || '').trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68;
}

export function getLandingThemeCss(
  primary: string,
  secondary: string,
  ink = '#1E1B4B',
  bgColor = '#ffffff'
): string {
  const gradient = `linear-gradient(135deg, ${primary}, ${secondary})`;
  const btnTextOnPrimary = isLightHex(primary) ? '#0f172a' : '#ffffff';

  return `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.ito { --p:${primary}; --s:${secondary}; --ink:${ink}; --grad:${gradient}; --on-p:${btnTextOnPrimary};
  font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif; color:#475569; background:${bgColor}; overflow-x:hidden; min-height:100vh; }
.ito *, .ito *::before, .ito *::after { box-sizing:border-box; }
.ito h1,.ito h2,.ito h3,.ito h4 { font-family:'Outfit',system-ui,sans-serif; color:var(--ink); margin:0; }
.ito p { margin:0; }
.ito button { font-family:inherit; cursor:pointer; }
.ito section[id] { scroll-margin-top:72px; }
.ito .ito-wrap { max-width:1280px; margin:0 auto; padding:0 clamp(1rem,3vw,2rem); }

/* Buttons & pills */
.ito .ito-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:1.5px solid transparent; border-radius:999px; padding:13px 26px; font-size:14.5px; font-weight:700; white-space:nowrap; transition:transform .18s ease, box-shadow .18s ease, background .18s ease; }
.ito .ito-btn:hover { transform:translateY(-2px); }
.ito .ito-btn-sm { padding:8px 16px; font-size:13px; }
.ito .ito-btn-lg { padding:15px 30px; font-size:15px; }
.ito .ito-btn-grad { background:var(--grad); color:#fff; box-shadow:0 10px 24px -6px ${hexToRgba(primary, 0.45)}; }
.ito .ito-btn-primary { background:var(--p); color:var(--on-p); box-shadow:0 10px 24px -6px ${hexToRgba(primary, 0.42)}; }
.ito .ito-btn-dark { background:var(--ink); color:#fff; }
.ito .ito-btn-ghost { background:#fff; color:#475569; border-color:#e2e8f0; }
.ito .ito-btn-outline { background:rgba(255,255,255,.92); color:var(--ink); border-color:${hexToRgba(primary, 0.35)}; }
.ito .ito-btn-soft { background:${hexToRgba(primary, 0.1)}; color:var(--s); }
.ito .ito-btn-light { background:#fff; color:var(--ink); }
.ito .ito-btn-ok { background:#ECFDF5; color:#047857; border-color:#A7F3D0; }
.ito .ito-pill { display:inline-flex; align-items:center; gap:8px; align-self:flex-start; background:#f4f4f5; border:1px solid #e4e4e7; color:#52525b; border-radius:999px; padding:6px 14px; font-size:11px; font-weight:700; letter-spacing:.16em; text-transform:uppercase; }
.ito .ito-pill-dark { background:rgba(255,255,255,.08); border-color:rgba(255,255,255,.15); color:#cbd5e1; align-self:center; }
.ito .ito-pill-hero { background:${hexToRgba(primary, 0.08)}; border-color:${hexToRgba(primary, 0.25)}; color:var(--ink); align-self:center; }

/* Navbar */
.ito .ito-nav { position:fixed; top:0; left:0; width:100%; z-index:200; transition:background .3s ease, box-shadow .3s ease; }
.ito .ito-nav.is-solid { background:rgba(255,255,255,.96); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); box-shadow:0 1px 0 #e2e8f0, 0 4px 20px rgba(15,23,42,.06); }
.ito .ito-nav-inner { max-width:1280px; margin:0 auto; padding:0 clamp(1rem,3vw,2rem); height:68px; display:flex; align-items:center; justify-content:space-between; gap:16px; }
.ito .ito-brand { display:flex; align-items:center; gap:10px; background:none; border:none; padding:0; }
.ito .ito-wordmark { font-family:'Outfit',sans-serif; font-size:20px; font-weight:800; letter-spacing:.02em; color:#0A0A0A; white-space:nowrap; }
.ito .ito-wordmark span { color:var(--s); }
.ito .ito-tag { font-size:10.5px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--ink); background:${hexToRgba(primary, 0.12)}; border:1px solid ${hexToRgba(primary, 0.35)}; border-radius:999px; padding:3px 9px; white-space:nowrap; }
.ito .ito-links { display:flex; align-items:center; gap:2px; }
.ito .ito-links button { background:none; border:none; font-size:13.5px; font-weight:600; color:#475569; padding:8px 12px; border-radius:999px; transition:color .2s, background .2s; white-space:nowrap; }
.ito .ito-links button:hover { color:var(--ink); background:rgba(30,27,75,.06); }
.ito .ito-nav-actions { display:flex; align-items:center; gap:8px; }
.ito .ito-switch { background:none; border:none; font-size:13px; font-weight:600; color:#475569; padding:8px 10px; white-space:nowrap; }
.ito .ito-switch:hover { color:var(--ink); }
.ito .ito-burger { display:none; background:none; border:none; padding:8px; }
.ito .ito-mobile-menu { background:#fff; border-top:1px solid #e2e8f0; padding:.75rem clamp(1rem,3vw,2rem) 1.25rem; display:flex; flex-direction:column; gap:2px; }
.ito .ito-mobile-menu button { background:none; border:none; text-align:left; font-size:15px; font-weight:600; color:var(--ink); padding:11px 0; border-bottom:1px solid #f1f5f9; }
.ito .ito-mobile-menu .ito-btn { margin-top:10px; border-bottom:none; text-align:center; }

/* Hero */
.ito .ito-hero { position:relative; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#fff; overflow:hidden; padding:84px 1rem 84px; cursor:grab; user-select:none; -webkit-user-select:none; touch-action:pan-y; }
.ito .ito-hero.is-down { cursor:grabbing; }
.ito .ito-hero::after { content:''; position:absolute; inset:0; background:radial-gradient(ellipse 52% 46% at 50% 50%, rgba(255,255,255,.92) 0%, rgba(255,255,255,.6) 55%, transparent 100%); pointer-events:none; transition:opacity .25s ease; }
.ito .ito-hero.is-down::after { opacity:.25; }
.ito .ito-canvas { position:absolute; inset:0; width:100%; height:100%; }
.ito .ito-hero-inner { position:relative; z-index:2; text-align:center; max-width:780px; display:flex; flex-direction:column; align-items:center; gap:22px; }
.ito .ito-hero h1 { font-size:clamp(2.6rem,7vw,5.2rem); font-weight:700; letter-spacing:.05em; line-height:1.02; color:#0A0A0A; }
.ito .ito-hero p { font-size:clamp(1rem,2vw,1.18rem); line-height:1.65; max-width:620px; font-weight:500; }
.ito .ito-hero-cta { display:flex; gap:12px; flex-wrap:wrap; justify-content:center; }
.ito .ito-hero small { font-size:12.5px; color:#94a3b8; font-weight:600; }

/* Sections */
.ito .ito-section { padding:clamp(4rem,7vw,7rem) 0; }
.ito .ito-section-white { background:#fff; }
.ito .ito-section-grey { background:#FAFAFC; border-top:1px solid #f1f5f9; border-bottom:1px solid #f1f5f9; }
.ito .ito-center { text-align:center; max-width:760px; margin:0 auto 2.5rem; display:flex; flex-direction:column; align-items:center; gap:14px; }
.ito .ito-center .ito-pill { align-self:center; }
.ito .ito-h2 { font-size:clamp(1.9rem,4vw,3rem); font-weight:800; letter-spacing:-.025em; line-height:1.1; }
.ito .ito-lead { font-size:clamp(1rem,1.4vw,1.075rem); line-height:1.7; color:#475569; max-width:620px; }
.ito .ito-bar { height:6px; width:96px; border-radius:999px; background:var(--grad); }
.ito .ito-stack { display:flex; flex-direction:column; gap:20px; }
.ito .ito-grad-text { background:var(--grad); -webkit-background-clip:text; background-clip:text; color:transparent; }
.ito .ito-split { display:grid; grid-template-columns:1fr 1fr; gap:clamp(2rem,4vw,3.5rem); align-items:center; margin-bottom:clamp(3rem,6vw,5rem); }
.ito .ito-two { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.ito .ito-note { border:1px solid; border-radius:18px; padding:16px; }
.ito .ito-note h3 { font-size:14px; font-weight:700; display:flex; align-items:center; gap:8px; margin-bottom:6px; }
.ito .ito-note p { font-size:12.5px; line-height:1.55; }
.ito .ito-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
.ito .ito-stats div { background:#F8FAFC; border:1px solid #e2e8f0; border-radius:16px; padding:12px 14px; display:flex; flex-direction:column; gap:2px; }
.ito .ito-stats b { font-family:'Outfit',sans-serif; font-size:17px; font-weight:800; }
.ito .ito-stats span { font-size:11px; font-weight:600; color:#64748b; }

/* Shared bits */
.ito .ito-progress { height:8px; border-radius:999px; background:#EEF2F7; overflow:hidden; }
.ito .ito-progress i { display:block; height:100%; border-radius:inherit; transition:width .4s ease; }

/* Studio preview */
.ito .ito-preview { border-radius:28px; padding:10px; background:linear-gradient(135deg,#f1f5f9,#fff,#f1f5f9); border:1px solid #e2e8f0; box-shadow:0 24px 60px -15px rgba(15,23,42,.12); }
.ito .ito-preview-bar { display:flex; align-items:center; gap:6px; padding:10px 12px; }
.ito .ito-preview-bar .dot { width:10px; height:10px; border-radius:50%; }
.ito .ito-preview-title { margin-left:8px; font-size:12px; font-weight:700; color:#64748b; }
.ito .ito-preview-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; padding:4px; }
.ito .ito-card { background:#fff; border:1px solid #e2e8f0; border-radius:20px; padding:16px; display:flex; flex-direction:column; gap:12px; }
.ito .ito-card-wide { grid-column:1 / -1; flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap; }
.ito .ito-card-head { display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12px; font-weight:700; color:var(--ink); }
.ito .ito-card-head > span { display:inline-flex; align-items:center; gap:6px; }
.ito .ito-card-head b { font-family:'Outfit',sans-serif; font-size:18px; }
.ito .ito-att-list { display:flex; flex-direction:column; gap:6px; }
.ito .ito-att { display:flex; align-items:center; justify-content:space-between; gap:8px; border:1px solid #e2e8f0; background:#F8FAFC; border-radius:12px; padding:8px 10px; font-size:12.5px; font-weight:600; color:#334155; text-align:left; transition:all .2s; }
.ito .ito-att em { font-style:normal; font-size:11px; font-weight:700; color:#B45309; }
.ito .ito-att.on { background:${hexToRgba(primary, 0.08)}; border-color:${hexToRgba(primary, 0.35)}; }
.ito .ito-att.on em { color:var(--s); }
.ito .ito-dots { display:flex; gap:5px; }
.ito .ito-dots button { width:8px; height:8px; padding:0; border-radius:50%; border:none; background:#CBD5E1; transition:all .2s; }
.ito .ito-dots button.on { background:var(--s); transform:scale(1.25); }
.ito .ito-slip { border:1.5px dashed ${hexToRgba(primary, 0.45)}; background:${hexToRgba(primary, 0.05)}; border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:6px; }
.ito .ito-slip strong { font-size:13.5px; color:var(--ink); }
.ito .ito-slip small { font-size:11px; color:#64748b; margin-bottom:4px; }
.ito .ito-slip-row { display:flex; justify-content:space-between; align-items:center; font-size:11.5px; }
.ito .ito-slip code { font-family:'JetBrains Mono',ui-monospace,monospace; font-size:12px; font-weight:600; color:var(--ink); background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:2px 8px; }

/* Dark showcase */
.ito .ito-dark { border-radius:28px; padding:clamp(2rem,5vw,4rem) clamp(1.25rem,4vw,3rem); background:linear-gradient(180deg,#000 0%,#1e1244 100%); box-shadow:0 25px 50px -12px rgba(30,18,68,.42); }
.ito .ito-dark-head { max-width:720px; margin:0 auto 2rem; text-align:center; display:flex; flex-direction:column; align-items:center; gap:14px; }
.ito .ito-dark-head h3 { color:#fff; font-size:clamp(1.8rem,3.6vw,2.7rem); font-weight:600; letter-spacing:-.025em; }
.ito .ito-dark-head p { color:#aeb1b8; font-size:15px; line-height:1.6; }
.ito .ito-tabs { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; width:fit-content; max-width:100%; margin:0 auto 2rem; padding:6px; border-radius:999px; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.15); }
.ito .ito-tabs button { border:none; background:transparent; color:#cbd5e1; font-size:13px; font-weight:600; padding:9px 18px; border-radius:999px; transition:all .2s; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; }
.ito .ito-tabs button:hover { color:#fff; }
.ito .ito-tabs button.on { background:var(--grad); color:#fff; box-shadow:0 4px 16px ${hexToRgba(primary, 0.45)}; }
.ito .ito-tabs-light { background:#F1F5F9; border-color:#e2e8f0; margin-bottom:2rem; }
.ito .ito-tabs-light button { color:#475569; }
.ito .ito-tabs-light button:hover { color:var(--ink); }
.ito .ito-modules { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:14px; }
.ito .ito-module { background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.12); border-radius:20px; padding:20px; display:flex; flex-direction:column; gap:10px; transition:transform .2s, background .2s; }
.ito .ito-module:hover { transform:translateY(-3px); background:rgba(255,255,255,.08); }
.ito .ito-module-icon { width:38px; height:38px; border-radius:12px; display:inline-flex; align-items:center; justify-content:center; }
.ito .ito-module h4 { color:#fff; font-size:15.5px; font-weight:700; }
.ito .ito-module p { color:#aeb1b8; font-size:13px; line-height:1.55; }

/* How it works */
.ito .ito-how { display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:clamp(1.5rem,3vw,2.5rem); align-items:stretch; }
.ito .ito-steps { display:flex; flex-direction:column; gap:10px; }
.ito .ito-steps > button:not(.ito-play) { display:flex; align-items:center; gap:14px; text-align:left; background:#fff; border:1px solid #e2e8f0; border-radius:18px; padding:14px 16px; transition:all .2s; }
.ito .ito-steps > button.on { border-color:${hexToRgba(primary, 0.4)}; box-shadow:0 10px 28px -12px ${hexToRgba(primary, 0.4)}; }
.ito .ito-steps .num { width:38px; height:38px; border-radius:12px; background:#F1F5F9; color:#64748b; font-family:'Outfit',sans-serif; font-weight:800; font-size:14px; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
.ito .ito-steps .txt b { font-family:'Outfit',sans-serif; font-size:16px; color:var(--ink); }
.ito .ito-play { align-self:flex-start; display:inline-flex; align-items:center; gap:8px; background:none; border:none; color:#64748b; font-size:13px; font-weight:700; padding:8px 4px; }
.ito .ito-how-panel { background:#fff; border:1px solid #e2e8f0; border-radius:28px; padding:clamp(1.5rem,3vw,2.5rem); display:flex; flex-direction:column; gap:14px; box-shadow:0 20px 50px -20px rgba(15,23,42,.12); animation:itoIn .3s ease; }
.ito .ito-how-num { width:46px; height:46px; border-radius:14px; color:#fff; font-family:'Outfit',sans-serif; font-weight:800; display:inline-flex; align-items:center; justify-content:center; }
.ito .ito-how-panel h3 { font-size:clamp(1.4rem,2.6vw,2rem); font-weight:800; }
.ito .ito-how-panel > p { font-size:15px; line-height:1.65; }
.ito .ito-how-progress { margin-top:auto; }
.ito .ito-sv { background:#F8FAFC; border:1px solid #e2e8f0; border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:10px; font-size:13px; }
.ito .ito-sv b { color:var(--ink); font-size:13.5px; }
.ito .ito-sv small { color:#64748b; font-size:12px; font-weight:600; }
.ito .ito-sv .chips { display:flex; flex-wrap:wrap; gap:8px; }
.ito .ito-sv .chips span { background:#F5F3FF; color:#6D28D9; border:1px solid #DDD6FE; border-radius:999px; padding:5px 12px; font-weight:700; font-size:12px; }
.ito .ito-sv .row { display:flex; align-items:center; justify-content:space-between; gap:8px; font-weight:600; color:#334155; }
.ito .ito-sv .row em { font-style:normal; display:inline-flex; align-items:center; gap:4px; color:#059669; font-size:12px; font-weight:700; }
.ito .ito-sv code { font-family:'JetBrains Mono',ui-monospace,monospace; background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:2px 8px; font-size:12px; }
.ito .ito-sv .dots { display:flex; gap:6px; }
.ito .ito-sv .dots i { width:22px; height:22px; border-radius:7px; background:#FDE68A; }
.ito .ito-sv .dots i.on { background:#C4B5FD; }
.ito .ito-sv .bars { display:flex; align-items:flex-end; gap:10px; height:84px; }
.ito .ito-sv .bars i { flex:1; border-radius:8px 8px 3px 3px; opacity:.9; }
@keyframes itoIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }

/* Portals */
.ito .ito-portal { display:grid; grid-template-columns:1fr 1fr; gap:clamp(1.5rem,4vw,3.5rem); align-items:center; animation:itoIn .3s ease; }
.ito .ito-portal-single { max-width:1120px; margin:0 auto; background:#fff; border:1px solid #e2e8f0; border-radius:28px; padding:clamp(1.5rem,3.5vw,2.75rem); box-shadow:0 20px 50px -20px rgba(15,23,42,.08); animation:itoIn .3s ease; }
.ito .ito-portal-grid { display:grid; grid-template-columns:1fr 1fr; gap:18px 28px; margin:24px 0; }
.ito .ito-portal-cap { display:flex; align-items:flex-start; gap:14px; padding:10px 6px; border-radius:14px; transition:transform .2s ease; }
.ito .ito-portal-cap:hover { transform:translateX(4px); }
.ito .ito-portal-num { width:38px; height:38px; border-radius:10px; display:inline-flex; align-items:center; justify-content:center; font-family:'JetBrains Mono',ui-monospace,monospace; font-size:12px; font-weight:800; flex-shrink:0; background:${hexToRgba(primary, 0.12)}; color:var(--s); }
.ito .ito-portal-foot { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; padding-top:20px; border-top:1px solid #f1f5f9; }
.ito .ito-portal-counter { font-family:'JetBrains Mono',ui-monospace,monospace; font-size:16px; font-weight:800; color:var(--s); background:#f8fafc; border:1px solid #e2e8f0; padding:6px 14px; border-radius:999px; }
.ito .ito-funcs { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:12px; }
.ito .ito-funcs li { display:flex; gap:12px; align-items:flex-start; }
.ito .ito-funcs .ico { width:34px; height:34px; border-radius:11px; background:${hexToRgba(primary, 0.1)}; color:var(--s); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
.ito .ito-funcs b { font-family:'Outfit',sans-serif; color:var(--ink); font-size:15px; }
.ito .ito-funcs p { font-size:13.5px; line-height:1.55; margin-top:2px; }
.ito .ito-mock { background:linear-gradient(135deg,${hexToRgba(primary, 0.07)},${hexToRgba(secondary, 0.07)}); border:1px solid ${hexToRgba(primary, 0.18)}; border-radius:28px; padding:clamp(1rem,2.5vw,1.75rem); display:flex; flex-direction:column; gap:14px; }
.ito .ito-mock-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
.ito .ito-mock-stats-3 { grid-template-columns:repeat(3,1fr); }
.ito .ito-mock-stats div { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:12px; display:flex; flex-direction:column; gap:2px; }
.ito .ito-mock-stats b { font-family:'Outfit',sans-serif; font-size:20px; color:var(--s); }
.ito .ito-mock-stats span { font-size:11px; font-weight:600; color:#64748b; }
.ito .ito-mock-list { display:flex; flex-direction:column; gap:8px; }
.ito .ito-mock-row { display:grid; grid-template-columns:110px 1fr auto; align-items:center; gap:12px; background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:12px 14px; font-size:13px; font-weight:600; color:#334155; }
.ito .ito-mock-row em { font-style:normal; font-size:11.5px; font-weight:700; color:#64748b; }
.ito .ito-mock-row.flag { background:#FFFBEB; border-color:#FDE68A; }
.ito .ito-mock-row.flag em { color:#B45309; }
.ito .ito-task { display:flex; align-items:center; gap:10px; background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:12px 14px; text-align:left; font-size:13px; font-weight:600; color:#334155; }
.ito .ito-task .box { width:20px; height:20px; border-radius:6px; border:2px solid #CBD5E1; display:inline-flex; align-items:center; justify-content:center; color:#fff; flex-shrink:0; }
.ito .ito-task.done .box { background:var(--grad); border-color:transparent; }
.ito .ito-task.done .t { text-decoration:line-through; color:#94a3b8; }
.ito .ito-task .t { flex:1; }
.ito .ito-task em { font-style:normal; font-size:11.5px; color:#64748b; font-weight:700; white-space:nowrap; }

/* Pricing */
.ito .ito-pricing { display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:clamp(2rem,4vw,3.5rem); align-items:start; }
.ito .ito-pricing-intro { position:sticky; top:96px; display:flex; flex-direction:column; gap:20px; }
.ito .ito-currency { display:inline-flex; align-items:center; gap:12px; }
.ito .ito-currency > button:not(.switch) { background:none; border:none; font-size:14px; font-weight:700; color:#a1a1aa; padding:0; }
.ito .ito-currency > button:not(.switch).on { color:var(--s); }
.ito .ito-currency .switch { position:relative; width:52px; height:28px; border-radius:999px; border:none; padding:0; transition:background .2s; }
.ito .ito-currency .switch i { position:absolute; top:3px; left:3px; width:22px; height:22px; border-radius:50%; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.2); transition:transform .25s; }
.ito .ito-currency .switch i.right { transform:translateX(24px); }
.ito .ito-checks { list-style:none; margin:0; padding:18px; display:flex; flex-direction:column; gap:10px; background:#fff; border:1px solid #e2e8f0; border-radius:20px; font-size:13.5px; font-weight:600; color:#334155; }
.ito .ito-checks li { display:flex; gap:10px; align-items:center; }
.ito .ito-plans { display:grid; grid-template-columns:1fr 1fr; gap:18px; }
.ito .ito-plan { background:#fff; border:1px solid #e2e8f0; border-radius:26px; padding:clamp(1.25rem,2.5vw,2rem); display:flex; flex-direction:column; gap:14px; box-shadow:0 12px 32px -16px rgba(15,23,42,.14); }
.ito .ito-plan.premium { border:2px solid transparent; background:linear-gradient(#fff,#fff) padding-box, var(--grad) border-box; box-shadow:0 30px 70px -24px ${hexToRgba(primary, 0.4)}; }
.ito .ito-plan-top { display:flex; flex-direction:column; gap:8px; }
.ito .ito-plan-badge { align-self:flex-start; display:inline-flex; align-items:center; gap:6px; background:${hexToRgba(primary, 0.1)}; color:var(--s); border:1px solid ${hexToRgba(primary, 0.28)}; border-radius:999px; padding:5px 12px; font-size:11px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; }
.ito .ito-plan-top small { font-size:12.5px; color:#64748b; font-weight:600; }
.ito .ito-price { font-family:'Outfit',sans-serif; font-size:clamp(2.2rem,3.6vw,3.1rem); font-weight:800; letter-spacing:-.04em; line-height:1; color:#0f172a; }
.ito .ito-price span { font-family:'Plus Jakarta Sans',sans-serif; font-size:13.5px; font-weight:600; letter-spacing:0; color:#64748b; }
.ito .ito-equiv { font-size:12.5px; color:#94a3b8; margin-top:-6px; }
.ito .ito-meter { display:flex; flex-direction:column; gap:6px; font-size:12px; font-weight:700; color:#475569; }
.ito .ito-plan ul { list-style:none; margin:0; padding:16px 0 0; border-top:1px solid #f1f5f9; display:flex; flex-direction:column; gap:10px; flex:1; }
.ito .ito-plan li { display:flex; gap:10px; align-items:center; font-size:13.5px; color:#334155; }
.ito .ito-plan li svg { flex-shrink:0; }

/* Calculator */
.ito .ito-calc-grid { display:grid; grid-template-columns:1fr 1fr; gap:24px; max-width:960px; margin:0 auto; }
.ito .ito-calc-card { background:#fff; border:1px solid #e2e8f0; border-radius:26px; padding:clamp(1.5rem,3vw,2.25rem); display:flex; flex-direction:column; gap:14px; box-shadow:0 12px 32px -16px rgba(15,23,42,.1); }
.ito .ito-calc-card.premium { border:2px solid transparent; background:linear-gradient(#fff,#fff) padding-box, var(--grad) border-box; box-shadow:0 24px 54px -20px ${hexToRgba(primary, 0.35)}; }
.ito .ito-calc-box { background:#F8FAFC; border:1px solid #e2e8f0; border-radius:18px; padding:18px; display:flex; flex-direction:column; gap:12px; }
.ito .ito-calc-range { width:100%; height:8px; border-radius:999px; outline:none; -webkit-appearance:none; appearance:none; cursor:pointer; }
.ito .ito-calc-range::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:22px; height:22px; border-radius:50%; background:var(--s); border:3px solid #fff; box-shadow:0 2px 8px rgba(15,23,42,.25); cursor:pointer; }

/* Leaderboard Teaser */
.ito .ito-search-bar { display:flex; gap:8px; background:#fff; padding:6px 8px; border-radius:14px; border:1.5px solid #cbd5e1; align-items:center; }
.ito .ito-search-bar input { width:100%; background:transparent; border:none; outline:none; color:#0f172a; padding:8px 12px 8px 38px; font-size:14px; }
.ito .ito-city-pill { background:#fff; border:1px solid #cbd5e1; color:#475569; padding:5px 14px; border-radius:999px; font-size:12.5px; font-weight:600; transition:all .15s ease; }
.ito .ito-city-pill:hover { border-color:var(--s); color:var(--ink); }

/* Closer */
.ito .ito-closer { max-width:960px; margin:0 auto; text-align:center; align-items:center; display:flex; flex-direction:column; gap:20px; border-radius:30px; padding:clamp(2rem,5vw,4rem) clamp(1.25rem,4vw,3rem); background:linear-gradient(135deg,${hexToRgba(primary, 0.09)},${hexToRgba(secondary, 0.09)}); border:1px solid ${hexToRgba(primary, 0.24)}; }
.ito .ito-closer .ito-pill { align-self:center; background:#fff; }
.ito .ito-closer-points { display:flex; flex-wrap:wrap; gap:10px 24px; justify-content:center; font-size:13.5px; font-weight:700; color:#0f172a; }
.ito .ito-closer-points span { display:inline-flex; align-items:center; gap:6px; }

/* FAQ */
.ito .ito-faq { background:#110d1e; padding:clamp(4rem,7vw,7rem) 0; }
.ito .ito-center-dark h2 { color:#fff; }
.ito .ito-center-dark .ito-lead { color:#aeb1b8; }
.ito .ito-faq-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr)); gap:12px; align-items:start; max-width:1100px; margin:0 auto; }
.ito .ito-faq-item { background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.1); border-radius:18px; transition:background .2s, border-color .2s; }
.ito .ito-faq-item:hover { background:rgba(255,255,255,.07); }
.ito .ito-faq-item.open { border-color:${hexToRgba(secondary, 0.45)}; }
.ito .ito-faq-item button { width:100%; background:none; border:none; display:flex; align-items:center; justify-content:space-between; gap:16px; text-align:left; color:#fff; font-size:15px; font-weight:700; padding:18px 20px; }
.ito .ito-faq-item p, .ito .ito-faq-ans { color:#aeb1b8; font-size:14px; line-height:1.7; padding:0 20px 18px; }
.ito .ito-faq-ans p { padding:0; margin:0; }
.ito .ito-faq-foot { display:flex; align-items:center; justify-content:center; gap:14px; flex-wrap:wrap; margin-top:2rem; color:#cbd5e1; font-weight:600; font-size:14px; }

/* Wordmark */
.ito .ito-giant-wordmark { background:#fff; padding:clamp(3.5rem,7vw,6rem) 1rem; overflow:hidden; display:flex; justify-content:center; align-items:center; }
.ito .ito-giant-wordmark h2 { font-family:'Outfit',sans-serif; font-size:clamp(36px,8vw,136px); font-weight:900; letter-spacing:-0.06em; color:#1a1a1a; line-height:0.82; text-transform:uppercase; user-select:none; text-align:center; }

/* Footer */
.ito .ito-footer { background:#fff; border-top:1px solid #e2e8f0; padding:clamp(2.5rem,5vw,4rem) 0 1.5rem; }
.ito .ito-footer-grid { display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:2rem; margin-bottom:2rem; }
.ito .ito-footer-grid p { font-size:13.5px; color:#64748b; line-height:1.6; margin:8px 0 16px; max-width:260px; }
.ito .ito-wordmark-footer { font-size:20px; color:var(--ink); }
.ito .ito-footer-btns { display:flex; gap:8px; flex-wrap:wrap; }
.ito .ito-footer h3 { font-size:12px; font-weight:700; color:#94a3b8; letter-spacing:.1em; text-transform:uppercase; margin-bottom:14px; }
.ito .ito-footer a, .ito .ito-link-btn { display:block; background:none; border:none; padding:0; margin-bottom:8px; font-size:13.5px; font-weight:500; color:#64748b; text-decoration:none; text-align:left; transition:color .2s; }
.ito .ito-footer a:hover, .ito .ito-link-btn:hover { color:var(--ink); }
.ito .ito-footer-bottom { border-top:1px solid #f1f5f9; padding-top:1.25rem; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:13px; color:#94a3b8; }

/* Responsive */
@media (max-width:1024px) {
  .ito .ito-split, .ito .ito-portal, .ito .ito-how, .ito .ito-pricing, .ito .ito-calc-grid { grid-template-columns:1fr; }
  .ito .ito-pricing-intro { position:static; }
  .ito .ito-footer-grid { grid-template-columns:1fr 1fr; }
}
@media (max-width:900px) {
  .ito .ito-links, .ito .ito-nav-actions { display:none; }
  .ito .ito-burger { display:flex; }
}
@media (max-width:720px) {
  .ito .ito-plans, .ito .ito-two, .ito .ito-portal-grid { grid-template-columns:1fr; }
  .ito .ito-stats, .ito .ito-mock-stats { grid-template-columns:repeat(2,1fr); }
  .ito .ito-mock-stats-3 { grid-template-columns:repeat(3,1fr); }
  .ito .ito-mock-row { grid-template-columns:90px 1fr auto; }
  .ito .ito-preview-grid { grid-template-columns:1fr; }
  .ito .ito-tabs { border-radius:22px; }
}
@media (max-width:480px) {
  .ito .ito-tag { display:none; }
  .ito .ito-footer-grid { grid-template-columns:1fr; }
  .ito .ito-hero-cta { flex-wrap:wrap; justify-content:center; }
  .ito .ito-hero-cta .ito-btn { flex:0 1 auto; min-width:0; }
}
@media (prefers-reduced-motion: reduce) {
  .ito *, .ito *::before, .ito *::after { animation:none !important; transition:none !important; }
}
`;
}
