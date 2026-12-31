/* ==========================================================================
   TVA 財經日報 · LokiRS-Grade Interactive Daily Dispatch Controller v2.5
   - Exact LokiRS 00 Home sparkline KPI tiles
   - Side-by-side MAG9 table + observations
   - 60fps Luminous Meteor-Trail RRG Canvas with Catmull-Rom smooth loop
   - Default panoramic overview (rrgSelected = null) + auto-looping playback
   ========================================================================== */

import { branchDiagram } from '../assets/branches.js?v=1.0.0';
import { createDispatchArchive, stockFile } from './dispatch-archive.js?v=1.0.0';
import { arrangeLabels, arrangeMobileLabels, mobileMeteorInks, timelineFor, drawAstrolabe, drawLightTrail, drawMeteorHead, touchView, trajectoryExtent, fitTrajectories } from './observatory.js?v=3.6.1';

const desktop = matchMedia('(min-width: 1024px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const glyphs = {
  cup: 'M3 10h14v4a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 11h2a3 3 0 1 1-2 5M2 22h18M7 7c2-2-2-3 0-5m5 5c2-2-2-3 0-5',
  pulse: 'M2 12h5l3-8 4 16 3-8h5M4 5h2m12 14h2',
  file: 'M3 6h7l2 2h9v12H3zM6 6V3h11v5M7 12h6m-6 4h10',
  radar: 'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-3 0h3v3',
  flow: 'M2 12h20M5 9l-3 3 3 3m14-6 3 3-3 3M8 7h7l3-3M6 20l3-3h7',
  nexus: 'M12 2 22 12 12 22 2 12zM12 7v6m0 3v1',
  orbit: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM2 19C-2 13 20 1 22 5S5 23 2 19ZM12 11v2',
  wire: 'M3 4h15v16H5a2 2 0 0 1-2-2zM18 9h3v9a2 2 0 0 1-2 2H8M7 8h7m-7 4h7m-7 4h4',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l4 2M12 3v1m0 16v1M3 12h1m16 0h1',
  star: 'M12 2 15 8.5 22 9.5 17 14.5 18.25 21.5 12 18.1 5.75 21.5 7 14.5 2 9.5 9 8.5Z',
  focus: 'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  screen: 'M3 9V4h6m6 0h6v5m0 6v5h-6M9 20H3v-5',
  note: 'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5'
};
function icon(key) {
  return `<svg class="dispatch-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[key]}"/></svg>`;
}

const Q_ZH = { Leading: '領先', Weakening: '轉弱', Improving: '改善', Lagging: '落後' };
const GROUP_META = {
  strong:   { label: '01 有力',     en: 'STRONG LEADING', color: 'var(--positive)' },
  momentum: { label: '02 動能先行', en: 'MOMENTUM FIRST', color: 'var(--accent)' },
  weak:     { label: '03 力度轉弱', en: 'DECELERATING',   color: 'var(--amber)' },
  downward: { label: '回落 / 向下', en: 'PULLBACK',       color: 'var(--muted)' }
};

// High-contrast distinct per-ticker palette (luminous on dark obsidian, legible on light paper)
const RRG_PALETTE = [
  '#5bf096', '#ffbe55', '#42d4ff', '#ff7b6b', '#c19bff',
  '#3fe8d2', '#ff9f43', '#ff79b0', '#9ef066', '#6fa8ff',
  '#ffaa64', '#5ae0be', '#e78cff', '#bce35a', '#ff6b81',
  '#59c3f0', '#f0cf65', '#8aa5ff', '#72ebad', '#f79c7e'
];

const RRG_PALETTE_LIGHT = [
  '#15803d', '#b45309', '#0369a1', '#dc2626', '#7c3aed',
  '#0f766e', '#c2410c', '#be185d', '#4d7c0f', '#1d4ed8',
  '#b45309', '#047857', '#9333ea', '#65a30d', '#e11d48',
  '#0284c7', '#a16207', '#4338ca', '#059669', '#c2410c'
];

const state = {
  manifest: null,
  report: null,
  expandAll: false,
  magSortKey: 'chg_1d',
  magSortDir: 'desc',
  magSelected: null,
  heatTheme: null,
  heatFilter: 'all',
  heatSort: 'heat',
  heatQuery: '',
  sectorMode: 'diverging',
  // RRG Meteor Radar state
  rrgFilterGroup: 'all',
  rrgFilterQuad: 'all',
  rrgSelected: null,     // DEFAULT: null (panoramic full overview!)
  rrgHovered: null,
  rrgZoomCore: false,
  rrgZoom: 1.0,          // Button and pinch zoom [0.5 .. 6.0]
  rrgPanX: 0,            // Pan offset in RRG data X units
  rrgPanY: 0,            // Pan offset in RRG data Y units
  rrgPhase: 5.0,         // continuous float [0 .. N-1]
  rrgHoldTimer: 0,       // pause cleanly at final day before looping
  rrgDirection: 1,
  rrgPlaying: true,      // DEFAULT: auto-looping smooth animation!
  rrgSpeed: 2.0,         // DEFAULT: 2x crisp fluid loop speed
  rrgRaf: 0,
  rrgLastTs: 0,
  newsCat: 'all'
};

// Runtime cache for pre-sampled splines & smooth damped labels
const rrgEngine = {
  illuminated: true,
  splines: new Map(),    // ticker -> [{x, y}, ...] (40 samples per day)
  extents: new Map(),    // ticker -> full playback envelope
  samplesPerDay: 40,
  labelPos: new Map(),   // ticker -> last screen position and offset from observation
  mobileVisible: new Map(), // ticker -> last clear label slot
  mobileInks: new Map(),    // ticker -> [dark, paper] for the entire report
  hitTargets: [],        // [{ticker, x, y, r, lx, ly, lw, lh}]
  observer: null,
  onScreen: false,
  stars: Array.from({ length: 112 }, (_, i) => {
    const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.618) * 24634.6345;
    const s3 = Math.sin(i * 39.425 + 9.21) * 15731.743;
    return {
      u: s1 - Math.floor(s1),
      v: s2 - Math.floor(s2),
      r: 0.65 + (s3 - Math.floor(s3)) * 0.9,
      phase: (i * 1.37) % (Math.PI * 2),
      emerald: i % 3 === 0
    };
  }),
  bounds: null,
  plotRect: null,
  ro: null,
  canvas: null,
  ctx: null,
  w: 1160,
  h: 620
};

let jumpLockUntil = 0;

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtPct(n, showPlus = true) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'N/A';
  const v = Number(n);
  return `${v > 0 && showPlus ? '+' : ''}${v.toFixed(2)}%`;
}

function signClass(n) {
  if (n === null || n === undefined) return '';
  return Number(n) > 0 ? 'positive' : Number(n) < 0 ? 'negative' : '';
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function weekdayZh(dateStr) {
  if (!dateStr) return '';
  const dt = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '';
  return ['日', '一', '二', '三', '四', '五', '六'][dt.getUTCDay()];
}

/* --------------------------------------------------------------------------
   Bespoke Crisp Inline SVG Brand Logos for MAG9 Companies
   -------------------------------------------------------------------------- */
const COMPANY_LOGOS = {
  AAPL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.68c-.02-2.08 1.7-3.09 1.78-3.14-.97-1.42-2.48-1.61-3.02-1.63-1.28-.13-2.51.76-3.16.76-.66 0-1.66-.74-2.73-.72-1.4.02-2.7.82-3.42 2.08-1.46 2.54-.37 6.3 1.05 8.36.7 1.01 1.53 2.14 2.62 2.1 1.05-.04 1.45-.68 2.72-.68 1.27 0 1.63.68 2.74.66 1.13-.02 1.85-1.03 2.54-2.04.8-1.17 1.13-2.3 1.15-2.36-.03-.01-2.24-.86-2.27-3.39zM14.3 6.53c.58-.7.97-1.68.86-2.66-.84.03-1.86.56-2.46 1.26-.54.62-1.01 1.62-.88 2.57.93.07 1.89-.47 2.48-1.17z"/></svg>',
  MSFT: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8.5" height="8.5" fill="#f25022"/><rect x="12.5" y="3" width="8.5" height="8.5" fill="#7fba00"/><rect x="3" y="12.5" width="8.5" height="8.5" fill="#00a4ef"/><rect x="12.5" y="12.5" width="8.5" height="8.5" fill="#ffb900"/></svg>',
  NVDA: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#76b900" d="M12 4.5c-4.7 0-8.6 2.9-10 7.1 1.6 4.4 5.5 7.4 10.3 7.4 3.4 0 6.5-1.4 8.7-3.9l-1.9-1.5c-1.7 1.8-4.1 2.9-6.8 2.9-3.4 0-6.2-2-7.5-5 1.1-2.7 3.8-4.6 7.2-4.6 2.7 0 5.1 1.4 6.2 3.5h-5.8v2.2h8.8c.2-.7.3-1.4.3-2.1 0-3.4-4-6-9.5-6z"/><circle cx="11.8" cy="11.7" r="2.2" fill="#b4f042"/></svg>',
  GOOGL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4c-.2 1.2-1 2.3-2.1 3v2.5h3.4c2-1.8 2.9-4.5 2.9-7.4z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.4-2.5c-.9.6-2 1-3.3 1-2.5 0-4.7-1.7-5.5-4H3v2.6C4.7 19.9 8.1 22 12 22z"/><path fill="#fbbc05" d="M6.5 14.1c-.2-.6-.3-1.3-.3-2.1s.1-1.5.3-2.1V7.3H3C2.3 8.7 2 10.3 2 12s.3 3.3 1 4.7l3.5-2.6z"/><path fill="#ea4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3 14.7 2 12 2 8.1 2 4.7 4.1 3 7.3l3.5 2.6c.8-2.3 3-4 5.5-4z"/></svg>',
  AMZN: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14.8 13.7c-.2.2-.5.2-.7 0-.9-.7-1.1-1.1-1.6-1.8-1.5 1.5-2.6 2-4.6 2-2.3 0-4.2-1.4-4.2-4.3 0-2.2 1.2-3.8 3-4.5 1.5-.7 3.7-.8 5.3-1v-.4c0-.7.1-1.5-.3-2.1-.4-.5-1.1-.8-1.7-.8-1.2 0-2.2.6-2.5 1.8-.1.3-.3.5-.5.5l-2.6-.3c-.2-.1-.5-.3-.4-.6C4.6 1.8 7.1.8 9.6.8c1.3 0 3 .3 4 1.3 1.3 1.2 1.2 2.8 1.2 4.5v4.1c0 1.2.5 1.8 1 2.4.2.2.2.5 0 .7l-1-.1zm-2.8-5.3c-1.4 0-3 .3-3 2.2 0 1 .5 1.6 1.4 1.6.6 0 1.2-.4 1.5-1 .4-.7.4-1.4.4-2.3v-.5h-.3z" transform="translate(1.5,1.2) scale(0.92)"/><path fill="none" stroke="#ff9900" stroke-width="2" stroke-linecap="round" d="M4.2 17.6c4.4 2.7 10.6 2.8 15.1.1"/><path fill="#ff9900" d="M18.3 16.4l2.7.5-1.4 2.5z"/></svg>',
  META: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#1890ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M7.2 7.5c-2.5 0-4.4 2.4-4.4 5.3 0 2.5 1.4 3.9 3.1 3.9 1.9 0 3.1-1.6 4.7-4.5l1.4-2.5c1.5-2.6 2.7-4.2 4.8-4.2 2.4 0 4.4 2.4 4.4 5.5 0 2.6-1.4 4.7-3.4 4.7-1.9 0-3.1-1.4-4.6-4.1l-1.4-2.5c-1.2-2.1-2.5-1.6-4.6-1.6z"/></svg>',
  TSLA: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e82127" d="M12 5.4c3.3 0 6.7.6 9.3 1.7-.4.8-1 1.4-1.8 1.6-2-.7-4.3-1.1-6.5-1.1l-1 1.8-1-1.8c-2.2 0-4.5.4-6.5 1.1-.8-.2-1.4-.8-1.8-1.6C5.3 6 8.7 5.4 12 5.4zM12 10.4l3-1.8-3 12.6L9 8.6l3 1.8zM3.1 5.1c2.8-1.2 5.8-1.8 8.9-1.8s6.1.6 8.9 1.8l-.5.9C17.8 5 15 4.4 12 4.4S6.2 5 3.6 6l-.5-.9z"/></svg>',
  SPCX: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#56c8ff" stroke-width="2" stroke-linecap="round" d="M3.5 18.8C7.6 11.4 13.8 6.4 21.2 4.6"/><path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" d="M5.2 6.8l12.2 11.8"/><circle cx="20.4" cy="4.8" r="1.4" fill="#cdb477"/></svg>',
  ANT: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#d99b66" d="M9.6 4.5h2.7l5.2 15h-2.7l-1.1-3.3H8.3l-1.1 3.3H4.5l5.1-15zm1.3 3.7L9.1 13.8h3.7l-1.9-5.6zM15.4 4.5h2.5l4.1 15h-2.5l-4.1-15z"/></svg>'
};
COMPANY_LOGOS.GOOG = COMPANY_LOGOS.GOOGL;
COMPANY_LOGOS.ANTH = COMPANY_LOGOS.ANT;

function renderCompanyLogo(ticker) {
  const key = String(ticker || '').toUpperCase();
  const svg = COMPANY_LOGOS[key];
  if (svg) {
    return `<span class="mag-logo mag-logo-${esc(key.toLowerCase())}" aria-hidden="true">${svg}</span>`;
  }
  const ch = esc(key.slice(0, 2) || '•');
  return `<span class="mag-logo mag-logo-fallback numeric" aria-hidden="true">${ch}</span>`;
}

/* --------------------------------------------------------------------------
   Sparkline SVG (matching LokiRS charts.js + home.css glow)
   -------------------------------------------------------------------------- */
function renderSparklineSvg(values, isPositive) {
  const valid = (values || []).map(Number).filter(Number.isFinite);
  if (valid.length < 2) return '<span class="muted">—</span>';
  const width = 180, height = 32;
  const min = Math.min(...valid), max = Math.max(...valid);
  const span = max - min || 1;
  const pts = valid.map((v, i) => {
    const x = 2 + (i / (valid.length - 1)) * (width - 4);
    const y = height - 4 - ((v - min) / span) * (height - 8);
    return [x, y];
  });
  const linePts = pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const areaPts = `2,${height} ${linePts} ${(width - 2).toFixed(2)},${height}`;
  const pos = isPositive !== undefined ? isPositive : valid[valid.length - 1] >= valid[0];
  const stroke = pos ? 'var(--positive)' : 'var(--negative)';
  const fill = pos ? 'rgba(141, 221, 155, 0.12)' : 'rgba(241, 138, 115, 0.12)';
  const cls = pos ? 'spark-line-pos' : 'spark-line-neg';
  const last = pts[pts.length - 1];
  return `
    <svg class="sparkline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
      <polygon points="${areaPts}" fill="${fill}"/>
      <polyline class="${cls}" points="${linePts}" fill="none" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="spark-end" transform="translate(${last[0].toFixed(2)} ${last[1].toFixed(2)})" style="color:${stroke}">
        <circle class="pc-only spark-halo" r=".1" stroke="currentColor" stroke-width="13"/>
        <circle class="spark-price" r="2.4" fill="currentColor"/>
      </g>
    </svg>`;
}

/* --------------------------------------------------------------------------
   Smooth Section Jump, Zero-Jitter Pinned Bar & Scroll Spy
   -------------------------------------------------------------------------- */
let jumpbarTouching = false;

function setActiveJump(id, forceCenter = false) {
  const nav = document.getElementById('sectionNav');
  document.querySelectorAll('[data-jump]').forEach((btn) => {
    const match = btn.getAttribute('data-jump') === id;
    btn.classList.toggle('active', match);
    if (match) btn.setAttribute('aria-current', 'location');
    else btn.removeAttribute('aria-current');
    if (match && nav && !jumpbarTouching && btn.closest('#sectionNav') && btn.offsetWidth) {
      const btnL = btn.offsetLeft;
      const btnR = btnL + btn.offsetWidth;
      const viewL = nav.scrollLeft;
      const viewR = viewL + nav.clientWidth;
      if (forceCenter || btnL < viewL + 10 || btnR > viewR - 10) {
        const targetLeft = btnL - (nav.clientWidth - btn.offsetWidth) / 2;
        nav.scrollLeft = Math.max(0, targetLeft);
      }
    }
  });
}

function setupPinnedJumpbar() {
  const sentinel = document.getElementById('jumpbarSentinel');
  const slot = document.getElementById('dailyJumpbarSlot');
  const bar = document.getElementById('dailyJumpbar');
  const nav = document.getElementById('sectionNav');
  if (!sentinel || !slot || !bar || sentinel.dataset.pinReady) return;
  sentinel.dataset.pinReady = '1';

  const syncSlotHeight = () => {
    if (!bar.classList.contains('is-pinned')) {
      const h = Math.round(bar.getBoundingClientRect().height);
      if (h > 20) slot.style.minHeight = `${h}px`;
    }
  };
  syncSlotHeight();
  window.addEventListener('resize', syncSlotHeight, { passive: true });

  if (nav) {
    nav.addEventListener('scroll', () => {
      if (nav.scrollTop !== 0) nav.scrollTop = 0;
    }, { passive: true });
    nav.addEventListener('touchstart', () => { jumpbarTouching = true; }, { passive: true });
    nav.addEventListener('touchend', () => { setTimeout(() => { jumpbarTouching = false; }, 350); }, { passive: true });
    nav.addEventListener('touchcancel', () => { jumpbarTouching = false; }, { passive: true });
  }

  if ('IntersectionObserver' in window) {
    const pinIO = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const shouldPin = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      if (shouldPin !== bar.classList.contains('is-pinned')) {
        if (shouldPin) syncSlotHeight();
        bar.classList.toggle('is-pinned', shouldPin);
      }
    }, { threshold: 0 });
    pinIO.observe(sentinel);
  }
}

function jumpToSection(targetId, anchor = null) {
  if (!targetId) return;
  jumpLockUntil = Date.now() + 850;
  if (targetId === 'page-top') {
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
    setActiveJump('sec-overview', true);
    try { window.history.replaceState(null, '', location.href.split('#')[0]); } catch {}
    return;
  }
  const target = anchor || document.getElementById(targetId);
  if (!target) return;
  const bar = document.getElementById('dailyJumpbar');
  const offset = (bar ? bar.getBoundingClientRect().height : 50) + 14;
  const top = target.getBoundingClientRect().top + window.scrollY - offset;
  setActiveJump(targetId, true);
  window.scrollTo({ top: Math.max(0, top), behavior: reduced.matches ? 'instant' : 'smooth' });
  try { window.history.replaceState(null, '', `#${targetId}`); } catch (e) {}
}

function bindJumpControls() {
  document.querySelectorAll('[data-jump]').forEach((btn) => {
    if (btn.dataset.jumpBound) return;
    btn.dataset.jumpBound = '1';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      jumpToSection(btn.getAttribute('data-jump'));
    });
  });
}

/* --------------------------------------------------------------------------
   Header Controls & Theme Sync
   -------------------------------------------------------------------------- */
function syncThemeUI() {
  const cur = document.documentElement.dataset.theme || 'dark';
  const btn = document.getElementById('themeToggle');
  if (!btn) return;
  const icon = btn.querySelector('.theme-icon');
  const lbl = btn.querySelector('.theme-label');
  if (icon) icon.textContent = cur === 'light' ? '☾' : '☀';
  if (lbl) lbl.textContent = cur === 'light' ? '檔案暗黑' : '淺色報紙';
  btn.setAttribute('aria-pressed', String(cur === 'light'));
}

function initChapterMenu() {
  const menu = document.getElementById('chapterMenu');
  const list = menu.querySelector('nav');
  for (const link of document.querySelectorAll('#sectionNav .jump-btn[data-jump]')) {
    const item = link.cloneNode(true);
    item.classList.remove('jump-btn', 'jump-btn-accent');
    list.append(item);
  }
  document.getElementById('chapterToggle').addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', e => {
    if (e.target === menu || e.target.closest('[data-jump]')) menu.close();
  }, true);
  desktop.addEventListener('change', () => menu.close());
}

function initHeaderControls() {
  syncThemeUI();
  initChapterMenu();
  bindJumpControls();
  setupPinnedJumpbar();
  document.addEventListener('fullscreenchange', syncObservatory);
  window.addEventListener('resize', () => {
    if (rrgEngine.canvas?.isConnected) {
      resizeRrgCanvas();
      drawRrgFrame();
    }
  }, { passive: true });
  document.addEventListener('keydown', e => {
    const panel = document.querySelector('.rrg-full-chart-panel.expanded');
    if (e.key === 'Escape' && panel) {
      panel.classList.remove('expanded');
      syncObservatory();
    }
  });
  initArchiveDepth();

  document.getElementById('themeToggle')?.addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || 'dark';
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tva_theme_mode', next); } catch (e) {}
    syncThemeUI();
    resizeRrgCanvas();
    drawRrgFrame();
  });

  const expandBtn = document.getElementById('expandAllBtn');
  expandBtn?.addEventListener('click', () => {
    state.expandAll = !state.expandAll;
    expandBtn.setAttribute('aria-pressed', String(state.expandAll));
    const txt = expandBtn.querySelector('.btn-text');
    if (txt) txt.textContent = state.expandAll ? '精簡模式' : '展開全部';
    document.querySelectorAll('.acc-item, .news-card').forEach((el) => {
      el.classList.toggle('open', state.expandAll);
      const trig = el.querySelector('button[aria-expanded]');
      if (trig) trig.setAttribute('aria-expanded', String(state.expandAll));
    });
  });

  document.getElementById('dateSelect')?.addEventListener('change', (e) => {
    const date = e.target.value;
    if (!date) return;
    const url = new URL(window.location.href);
    url.searchParams.set('date', date);
    window.history.replaceState({}, '', url.toString());
    loadReport(date);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopRrgLoop(false);
    } else if (state.rrgPlaying && state.report?.rrg?.status === 'ready') {
      startRrgLoop();
    }
  });
}

/* --------------------------------------------------------------------------
   Boot & Data Loader
   -------------------------------------------------------------------------- */
async function boot() {
  initHeaderControls();
  const root = document.getElementById('dashboard');

  if (window.__INLINE_REPORT__) {
    const r = window.__INLINE_REPORT__;
    state.manifest = { latest: r.report_date, reports: [{ date: r.report_date, has_rrg: r.rrg?.status === 'ready' }] };
    populateDateSelect(state.manifest, r.report_date);
    applyReport(r);
    return;
  }

  try {
    const mRes = await fetch(`./tva/data/index.json?v=${Date.now()}`);
    if (!mRes.ok) throw new Error('找不到 tva/data/index.json');
    state.manifest = await mRes.json();

    const params = new URLSearchParams(window.location.search);
    const reqDate = params.get('date');
    const available = (state.manifest.reports || []).map((x) => x.date);
    const targetDate = (reqDate && available.includes(reqDate))
      ? reqDate
      : (state.manifest.latest || available[0]);

    populateDateSelect(state.manifest, targetDate);
    await loadReport(targetDate);

    const hashId = window.location.hash.replace('#', '');
    if (hashId && document.getElementById(hashId)) {
      setTimeout(() => jumpToSection(hashId), 120);
    }
  } catch (err) {
    root.innerHTML = `
      <div class="panel daily-panel" style="margin:28px 0;text-align:center;">
        <p class="panel-code">ARCHIVE ERROR</p>
        <h2 style="color:var(--negative);margin-bottom:8px;">無法讀取 TVA 財經日報資料</h2>
        <p style="color:var(--muted);">${esc(err.message)}</p>
      </div>`;
  }
}

function populateDateSelect(manifest, selectedDate) {
  const sel = document.getElementById('dateSelect');
  if (!sel) return;
  sel.innerHTML = (manifest.reports || []).map((r) => {
    const suffix = r.has_rrg ? '' : ' · 待RRG';
    return `<option value="${esc(r.date)}" ${r.date === selectedDate ? 'selected' : ''}>${esc(r.date)}${suffix}</option>`;
  }).join('');
}

async function loadReport(date) {
  stopRrgLoop(true);
  const res = await fetch(`./tva/data/${encodeURIComponent(date)}.json?v=${Date.now()}`);
  if (!res.ok) throw new Error(`找不到 ${date} 日報檔案`);
  const report = await res.json();
  applyReport(report);
}

const archive = createDispatchArchive({
  esc, fmtPct, signClass, icon, logo:renderCompanyLogo, quadrants:Q_ZH,
  follow: followMeteor, readNews: openStory
});

function fileButton(ticker) {
  return `<button type="button" class="dossier-link" data-dossier="${esc(ticker)}" aria-haspopup="dialog">
    ${icon('file')} ${esc(ticker)} 檔案 <span aria-hidden="true">↗</span>
  </button>`;
}

function applyReport(report) {
  const dateChanged = state.report && state.report.report_date !== report.report_date;
  state.report = report;
  archive.setReport(report);
  state.magSelected = report.mag9?.stocks?.[0]?.ticker || null;
  state.heatTheme = null;
  state.heatFilter = 'all';
  state.heatQuery = '';
  state.rrgFilterGroup = 'all';
  state.rrgFilterQuad = 'all';
  // DEFAULT: NO stock pre-selected — panoramic view first!
  state.rrgSelected = null;
  state.rrgHovered = null;
  state.rrgZoomCore = false;
  state.rrgZoom = 1.0;
  state.rrgPanX = 0;
  state.rrgPanY = 0;
  const maxStep = Math.max(1, (report.rrg?.dates?.length || 6) - 1);
  // Start smoothly playing from the start of the week, looping continuously
  state.rrgPhase = 0.0;
  state.rrgDirection = 1;
  state.rrgHoldTimer = 0;
  state.rrgPlaying = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!state.rrgPlaying) state.rrgPhase = maxStep;
  state.newsCat = 'all';

  document.title = `TVA 財經日報 · ${report.report_date}`;
  const topDate = document.getElementById('daily-archive-date');
  if (topDate) topDate.textContent = `${report.report_date.replace(/-/g, '.')} · № ${report.issue_no || '—'}`;
  const footStamp = document.getElementById('daily-footer-stamp');
  if (footStamp) footStamp.textContent = `ARCHIVE № ${report.issue_no || '—'} · UPDATED ${report.updated_at_hkt || report.report_date}`;

  if (report.rrg?.status === 'ready') {
    precomputeRrgSplines(report.rrg);
  }
  renderAll(report);
  if (dateChanged) document.querySelector('.dispatch-hero')?.classList.add('is-rewinding');
}

/* --------------------------------------------------------------------------
   Master Render
   -------------------------------------------------------------------------- */
function renderAll(r) {
  const root = document.getElementById('dashboard');
  root.innerHTML = `
    ${renderHero(r)}
    ${renderSectionOverview(r)}
    ${renderSectionMag9(r)}
    ${renderSectionHeat(r)}
    ${renderSectionSectors(r)}
    ${renderSectionMovers(r)}
    ${renderSectionRRG(r)}
    ${renderSectionNews(r)}
    ${renderSectionUpcoming(r)}
  `;
  const marks = { overview: 'pulse', mag9: 'file', heat: 'radar', sectors: 'flow',
    movers: 'nexus', rrg: 'orbit', news: 'wire', upcoming: 'clock' };
  for (const [id, mark] of Object.entries(marks)) {
    const section = root.querySelector(`#sec-${id}`);
    section?.querySelector('.daily-sec-head-left')?.insertAdjacentHTML('afterbegin', icon(mark));
    if (section) {
      section.classList.add('illustrated');
      section.querySelector('.daily-sec-head').insertAdjacentHTML('afterbegin',
        '<span class="pc-only chapter-art" aria-hidden="true"></span>');
    }
  }
  bindJumpControls();
  bindSectionEvents();
  setupScrollSpy();
  window.__TVA_PAGE_READY__ = true;
  window.dispatchEvent(new CustomEvent('tva:page-ready'));
}

function initArchiveDepth() {
  const sky = document.querySelector('.archive-sky');
  const tree = document.querySelector('.hero-tree');
  const plane = tree.querySelector('.tree-plane');
  // The illustration persists when changing reports. Stop painting its moving
  // threads as soon as the reader leaves the masthead.
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(([entry]) => {
      tree.classList.toggle('offscreen', !entry.isIntersecting);
    });
    visibility.observe(tree);
  }
  let frame = 0, pointer = 0;
  const update = () => {
    frame = 0;
    if (!desktop.matches || reduced.matches || document.documentElement.dataset.theme === 'light') return;
    const progress = window.scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    sky.style.transform = `translate3d(${pointer * 14}px,${-progress * 24}vh,0)`;
    if (!tree.classList.contains('offscreen')) {
      plane.style.transform = `translate3d(${-pointer * 7}px,${Math.min(14, window.scrollY * 0.07)}px,0)`;
    }
  };
  const queue = () => {
    if (!desktop.matches || reduced.matches || document.documentElement.dataset.theme === 'light') return;
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener('pointermove', (e) => { pointer = e.clientX / innerWidth - 0.5; queue(); }, { passive: true });
  window.addEventListener('scroll', queue, { passive: true });
  queue();
}

/* --------------------------------------------------------------------------
   Hero + LokiRS-Style Sparkline Index Tiles
   -------------------------------------------------------------------------- */
function renderHero(r) {
  const kpis = (r.indices || []).map((idx, index) => {
    const isGood1d = idx.inverted ? idx.pct < 0 : idx.pct >= 0;
    const cls1d = isGood1d ? 'positive' : 'negative';
    const has5d = idx.pct_5d !== null && idx.pct_5d !== undefined;
    const isGood5d = has5d ? (idx.inverted ? idx.pct_5d <= 0 : idx.pct_5d >= 0) : isGood1d;
    const cls5d = isGood5d ? 'positive' : 'negative';

    // Sparkline color follows 21-day net trajectory (inverted for VIX)
    const sp = idx.sparkline || [];
    const sparkUp = sp.length >= 2 ? (idx.inverted ? sp[sp.length - 1] <= sp[0] : sp[sp.length - 1] >= sp[0]) : isGood1d;

    return `
      <div class="daily-kpi-tile tilt-card">
        ${archive.index(idx.symbol) ? `<button type="button" class="monitor-open" data-replay="${esc(idx.symbol)}" aria-haspopup="dialog" aria-label="回看 ${esc(idx.name)} 收市走勢" title="回看收市走勢">${icon('focus')}</button>` : ''}
        <svg class="pc-only monitor-frame" aria-hidden="true" viewBox="0 0 360 250" preserveAspectRatio="none" fill="none">
          <path class="monitor-rim" d="M19 5H341L355 19V231L341 245H19L5 231V19Z"/>
          <path class="monitor-current" pathLength="1000" d="M17 2H343L358 17V233L343 248H17L2 233V17Z"/>
        </svg>
        <span class="pc-only monitor-scale" aria-hidden="true">TVA · MONITOR ${String(index + 1).padStart(2, '0')}</span>
        <span class="kpi-tile-label">${esc(idx.name)} <b>${esc(idx.symbol)}</b></span>
        <strong class="kpi-big-num">${esc(idx.close)}</strong>
        <div class="kpi-returns-row">
          <span>1D <b class="${cls1d}">${esc(fmtPct(idx.pct))}</b></span>
          <span>${has5d ? `5D <b class="${cls5d}">${esc(fmtPct(idx.pct_5d))}</b>` : `<b class="${cls1d}">${esc(idx.points)} pt</b>`}</span>
        </div>
        <span class="kpi-spark-wrap" title="最近 21 個交易日收市走勢">${renderSparklineSvg(sp, sparkUp)}</span>
        <small class="kpi-foot-note">${esc(idx.note || `${r.report_date} · 21D 走勢`)}</small>
      </div>`;
  }).join('');

  const { status, split, amplitude, events } = timelineFor(r);
  const statusText = { warning: 'NEXUS WARNING', stable: 'TIMELINE STABLE', monitored: 'BRANCH MONITORED' };
  const chapters = [...document.querySelectorAll('#sectionNav .jump-btn[data-jump]')];
  const nodes = chapters.map((button) => {
    const id = button.dataset.jump;
    const nexus = id === 'sec-upcoming' && events.length;
    const title = button.textContent.trim().replace(/^(\d{2})\s*/, '$1 ') + (nexus ? ` · ${events.map(e => e.event).join('、')}` : '');
    return `<button type="button" class="line-node${nexus ? ' nexus' : ''}" data-jump="${esc(id)}" aria-label="${esc(title)}" data-label="${esc(title)}"></button>`;
  }).join('');
  return `
    <div class="dispatch-hero is-${status}">
      ${archive.firstIndex() ? `<button type="button" class="tree-key" data-replay="${esc(archive.firstIndex())}" aria-label="世界樹 · 回看指數時間線" aria-haspopup="dialog">
        <svg viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="currentColor">
          <circle class="key-halo" cx="40" cy="40" r="36" stroke-dasharray="1 3.71" stroke-width="4"/>
          <circle cx="40" cy="40" r="32"/><circle cx="40" cy="40" r="27" stroke-opacity=".72"/>
          <path d="M40 1 44 8 40 15 36 8ZM40 79 44 72 40 65 36 72ZM1 40 8 36 15 40 8 44ZM79 40 72 36 65 40 72 44Z"/>
          <path class="key-glass" d="M28 24H52L31 56H49L28 24ZM28 56H52" stroke-width="2.1"/>
          <path d="M34 28H46L40 37ZM34 53H46L40 46Z" fill="currentColor"/>
        </svg>
        <span>回看走勢</span>
      </button>` : ''}
      <div class="page-heading">
        <div>
          <p class="eyebrow">
            <span class="file-tab">№ ${esc(r.issue_no || '—')}</span>
            <span>${esc(r.kicker || '時間線審判 · THE SACRED TIMELINE')}</span>
          </p>
          <h1>${esc(r.headline || '每日美股走勢分析')} <span>· ${esc(r.report_date_hk || r.report_date)}</span></h1>
        </div>
        <div class="snapshot-meta">
          <span class="meta-kicker">EDITION TELEMETRY</span>
          <span>${esc(r.report_date_hk || r.report_date)}</span>
          <span class="timeline-status-chip is-${status}"><i></i>${statusText[status]}</span>
        </div>
      </div>
      <div class="timeline-rule">
        <div class="timeline-track">
          ${branchDiagram(split, amplitude)}
          <nav class="pc-only timeline-nodes" aria-label="時間線章節">${nodes}</nav>
        </div>
        <span>MOBIUS DAILY DISPATCH</span>
      </div>
    </div>

    <div class="daily-hero-verdict">
      <div class="verdict-meta">
        <span>${icon('cup')} MOBIUS 一句總結</span>
        <span>30-SEC BRIEF</span>
      </div>
      <p class="verdict-text">${esc(r.summary_one_liner)}</p>
      <span class="tva-stamp is-verdict" aria-hidden="true">MOBIUS FILED</span>
    </div>

    <div class="daily-kpi-strip">${kpis}</div>`;
}

/* --------------------------------------------------------------------------
   Section 01: Market Internals & NQ100 Breadth (Excluded from Judgement)
   -------------------------------------------------------------------------- */
function renderSectionOverview(r) {
  const items = (r.market_commentary || []).map((c) => `
    <div class="acc-item">
      <button type="button" class="acc-trigger" aria-expanded="false">
        <span class="acc-head-left">
          ${c.tag ? `<span class="arch-tag">${esc(c.tag)}</span>` : ''}
          <span class="acc-title">${esc(c.title)}</span>
        </span>
        <span class="acc-arrow" aria-hidden="true">▾</span>
      </button>
      <div class="acc-body">${esc(c.body)}</div>
    </div>`).join('');

  const b = r.breadth || {};
  const gauges = (b.gauges || []).map((g) => {
    const pct = Math.max(0, Math.min(100, Number(g.value) || 0));
    return `
      <div>
        <div class="gauge-top">
          <span>${esc(g.label)}</span>
          <strong class="numeric">${Number(g.value).toFixed(2)}</strong>
        </div>
        <div class="gauge-bar-track">
          <div class="gauge-bar-fill" style="width:${pct}%"></div>
          <span class="gauge-tick" style="left:20%"></span>
          <span class="gauge-tick" style="left:50%"></span>
          <span class="gauge-tick" style="left:80%"></span>
        </div>
      </div>`;
  }).join('');

  const rg = b.regime || {};
  const rgCls = rg.mode === 'RISK_OFF' ? 'negative' : (rg.mode === 'FULL_RISK_ON' || rg.mode === 'AGGRESSIVE' ? 'positive' : '');

  return `
    <section class="report-section" id="sec-overview">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">01</span>
          <h2>大市情緒與結構</h2>
        </div>
        <span class="daily-sec-code">DISPATCH 01 / MARKET INTERNALS &amp; TELEMETRY</span>
      </div>

      <div class="bento-overview">
        <article class="panel daily-panel">
          <p class="panel-code">EDITORIAL / MOBIUS OBSERVATIONS</p>
          <div class="panel-heading">
            <h3>${icon('note')} 大市情緒與核心拆解</h3>
            <span class="source-tag">點擊標題展開理據</span>
          </div>
          <div class="lead-copy-box">${esc(r.market_sentiment)}</div>
          <div class="acc-stack">${items}</div>
        </article>

        <aside class="panel daily-panel breadth-panel-box">
          <p class="panel-code">TELEMETRY / BREADTH MONITOR</p>
          <div class="panel-heading">
            <h3>${icon('pulse')} 市場寬度與動能</h3>
            <span class="source-tag">${esc(b.index_name || 'NQ100')} · ${esc(b.source || 'StreetStats')}</span>
          </div>
          ${b.stale ? `<div class="stale-alert">⚠ ${esc(b.stale_note || '數據過期')}</div>` : ''}
          <div class="gauge-stack">${gauges}</div>
          <div class="regime-grid">
            <div>
              <span class="regime-pill ${rgCls}">${esc(rg.mode || '—')}</span>
              <div class="regime-sub">B = ${esc(rg.b)} · Δ5B ${esc(rg.delta5b)}</div>
            </div>
            <div class="regime-pos">
              <small>建議倉位</small>
              <strong>${esc(rg.suggested_pos || '—')}</strong>
            </div>
          </div>
          <div class="ref-only-note">ℹ ${esc(b.disclaimer || '此欄僅供參考，不計入下文任何投資判斷。')}</div>
        </aside>
      </div>
    </section>`;
}

/* --------------------------------------------------------------------------
   Section 02: MAG9 Surveillance — Side-by-Side Split Layout!
   -------------------------------------------------------------------------- */
function renderSectionMag9(r) {
  const m = r.mag9 || { stocks: [], commentary: [] };
  const commItems = (m.commentary || []).map((c, i) => `
    <div class="acc-item ${i === 0 ? 'open' : ''}">
      <button type="button" class="acc-trigger" aria-expanded="${i === 0 ? 'true' : 'false'}">
        <span class="acc-head-left"><span class="acc-title">${esc(c.title)}</span></span>
        <span class="acc-arrow" aria-hidden="true">▾</span>
      </button>
      <div class="acc-body">${esc(c.body)}</div>
    </div>`).join('');

  return `
    <section class="report-section" id="sec-mag9">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">02</span>
          <h2>MAG9 核心變異體追蹤</h2>
        </div>
        <span class="daily-sec-code">SURVEILLANCE 02 / TABLE &amp; OBSERVATIONS</span>
      </div>

      <div class="mag9-split">
        <article class="panel daily-panel">
          <div class="toolbar-row">
            <span class="arch-tag">${esc(m.summary_stat || 'MAG9')}</span>
            <span class="muted" style="font-size:11px;">點擊表頭排序 · 點擊行睇單股點評</span>
          </div>
          <div class="mag-table-wrap" id="mag9TableWrap"></div>
          <div id="mag9Spotlight"></div>
        </article>

        <article class="panel daily-panel">
          <p class="panel-code">MOBIUS NOTES / MAG9 COHORT</p>
          <div class="panel-heading">
            <h3>${icon('note')} MAG9 整體觀察（${(m.commentary || []).length} 點）</h3>
            <span class="source-tag">按需展開</span>
          </div>
          <div class="acc-stack">${commItems}</div>
        </article>
      </div>
    </section>`;
}

function updateMag9UI() {
  const wrap = document.getElementById('mag9TableWrap');
  const spot = document.getElementById('mag9Spotlight');
  if (!wrap || !state.report?.mag9) return;

  const list = [...state.report.mag9.stocks];
  const key = state.magSortKey;
  const mult = state.magSortDir === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    const va = a[key] == null ? -9999 : Number(a[key]);
    const vb = b[key] == null ? -9999 : Number(b[key]);
    return (va - vb) * mult;
  });

  const max1d = Math.max(...list.map((s) => Math.abs(s.chg_1d || 0)), 1);
  const max5d = Math.max(...list.map((s) => Math.abs(s.chg_5d || 0)), 1);
  const sortArrow = (k) => state.magSortKey !== k ? '<span style="opacity:.35">⇅</span>' : (state.magSortDir === 'desc' ? '▼' : '▲');

  const miniBar = (val, maxVal) => {
    if (val == null) return '';
    const pct = Math.min(49, (Math.abs(val) / maxVal) * 48);
    const style = val >= 0
      ? `left:50%;width:${pct}%;background:var(--positive);`
      : `right:50%;width:${pct}%;background:var(--negative);`;
    return `<span class="mini-div-track"><span class="mini-div-zero"></span><span class="mini-div-fill" style="${style}"></span></span>`;
  };

  wrap.innerHTML = `
    <table class="mag-table">
      <thead>
        <tr>
          <th>股票</th>
          <th class="num"><button type="button" class="sort-btn ${key === 'close' ? 'active' : ''}" data-mag-sort="close">收市 ${sortArrow('close')}</button></th>
          <th class="num"><button type="button" class="sort-btn ${key === 'chg_1d' ? 'active' : ''}" data-mag-sort="chg_1d">今日 ${sortArrow('chg_1d')}</button></th>
          <th class="num"><button type="button" class="sort-btn ${key === 'chg_5d' ? 'active' : ''}" data-mag-sort="chg_5d">5日 ${sortArrow('chg_5d')}</button></th>
        </tr>
      </thead>
      <tbody>
        ${list.map((s) => `
          <tr class="${state.magSelected === s.ticker ? 'selected' : ''}" data-mag-row="${esc(s.ticker)}">
            <td><span class="mag-stock-cell">${renderCompanyLogo(s.ticker)}<span class="sym-tag">${esc(s.ticker)}</span><span style="font-weight:600;">${esc(s.name)}</span></span></td>
            <td class="num numeric ${key === 'close' ? 'sorted-col' : ''}">$${Number(s.close).toFixed(2)}</td>
            <td class="num numeric ${signClass(s.chg_1d)} ${key === 'chg_1d' ? 'sorted-col' : ''}"><span class="bar-inline">${miniBar(s.chg_1d, max1d)}<span>${esc(fmtPct(s.chg_1d))}</span></span></td>
            <td class="num numeric ${signClass(s.chg_5d)} ${key === 'chg_5d' ? 'sorted-col' : ''}"><span class="bar-inline">${miniBar(s.chg_5d, max5d)}<span>${esc(fmtPct(s.chg_5d))}</span></span></td>
          </tr>`).join('')}
      </tbody>
    </table>`;

  const cur = list.find((s) => s.ticker === state.magSelected) || list[0];
  if (cur) {
    spot.innerHTML = `
      <div class="spotlight-panel">
        <span class="spotlight-head-id">${renderCompanyLogo(cur.ticker)}<span class="spotlight-badge">${esc(cur.ticker)}</span></span>
        <div>
          <strong style="color:var(--text);">${esc(cur.name)}（$${Number(cur.close).toFixed(2)} · 今日 <span class="${signClass(cur.chg_1d)}">${esc(fmtPct(cur.chg_1d))}</span> · 5日 <span class="${signClass(cur.chg_5d)}">${esc(fmtPct(cur.chg_5d))}</span>）</strong>
          <p style="margin-top:4px;font-size:13px;line-height:1.72;color:var(--text);opacity:.92;">${esc(cur.note || '暫無單股點評。')}</p>
          ${fileButton(cur.ticker)}
        </div>
      </div>`;
  }

  wrap.querySelectorAll('[data-mag-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-mag-sort');
      if (state.magSortKey === k) {
        state.magSortDir = state.magSortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.magSortKey = k;
        state.magSortDir = 'desc';
      }
      updateMag9UI();
    });
  });

  // Keep the note next to the tapped quote on small screens. The desktop
  // spotlight remains available when the window crosses the breakpoint.
  wrap.querySelectorAll('[data-mag-row]').forEach((tr) => {
    const ticker = tr.dataset.magRow;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mobile-only mag-details';
    button.setAttribute('aria-label', `${ticker} 單股點評`);
    button.setAttribute('aria-expanded', 'false');
    tr.cells[0].append(button);
    tr.addEventListener('click', () => {
      if (!desktop.matches && tr.nextElementSibling?.classList.contains('mag-comment')) {
        tr.nextElementSibling.remove();
        button.setAttribute('aria-expanded', 'false');
        return;
      }
      state.magSelected = ticker;
      updateMag9UI();
      if (desktop.matches) return;
      const row = wrap.querySelector('tr.selected');
      const detail = document.createElement('tr');
      detail.className = 'mobile-only mag-comment';
      const note = detail.insertCell();
      note.colSpan = 4;
      note.textContent = list.find(s => s.ticker === ticker)?.note || '暫無單股點評。';
      note.insertAdjacentHTML('beforeend', fileButton(ticker));
      row.after(detail);
      const control = row.querySelector('.mag-details');
      control.setAttribute('aria-expanded', 'true');
      control.focus({ preventScroll: true });
      if (detail.getBoundingClientRect().bottom > innerHeight || row.getBoundingClientRect().top < 60) {
        row.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
      }
    });
  });
}

/* --------------------------------------------------------------------------
   Section 03: Futu Heat TOP 20
   -------------------------------------------------------------------------- */
function renderSectionHeat(r) {
  const fh = r.futu_heat || { stocks: [], themes: [] };
  const upN = fh.stocks.filter((s) => s.pct > 0).length;
  const dnN = fh.stocks.filter((s) => s.pct < 0).length;

  const themes = (fh.themes || []).map((t) => {
    const dot = t.tone === 'down' ? 'var(--negative)' : t.tone === 'up' ? 'var(--positive)' : t.tone === 'amber' ? 'var(--amber)' : 'var(--accent)';
    return `<button type="button" class="theme-btn" data-heat-theme="${esc(t.id)}"><span class="theme-dot" style="background:${dot}"></span><span>${esc(t.title)}</span></button>`;
  }).join('');

  return `
    <section class="report-section" id="sec-heat">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">03</span>
          <h2>富途綜合熱度 TOP 20</h2>
        </div>
        <span class="daily-sec-code">FUTU HEAT 03 / INTERACTIVE THEME RADAR</span>
      </div>

      <article class="panel daily-panel no-panel-glow">
        <div class="panel-heading">
          <h3>${icon('radar')} 熱度主題標籤</h3>
          <span class="source-tag">再點取消篩選</span>
        </div>
        <div class="theme-bar">${themes}</div>
        <div id="heatThemeDetail"></div>

        <div class="filter-controls">
          <div class="ctrl-group">
            <button type="button" class="f-btn active" data-heat-filter="all">全部 (${fh.stocks.length})</button>
            <button type="button" class="f-btn" data-heat-filter="up">升 (${upN})</button>
            <button type="button" class="f-btn" data-heat-filter="down">跌 (${dnN})</button>
            <button type="button" class="f-btn" data-heat-filter="etf">ETF / 槓桿</button>
            <button type="button" class="f-btn" data-heat-filter="stock">正股</button>
          </div>
          <div class="ctrl-group" style="align-items:center;">
            <button type="button" class="f-btn active" id="heatSortBtn">排序：熱度 ↓</button>
            <input type="search" id="heatSearch" class="daily-search" aria-label="搜尋代號或名稱" placeholder="搜尋代號或名稱…">
          </div>
        </div>
        <div class="heat-grid" id="heatGrid"></div>
      </article>
    </section>`;
}

function updateHeatUI() {
  const grid = document.getElementById('heatGrid');
  const detail = document.getElementById('heatThemeDetail');
  if (!grid || !state.report?.futu_heat) return;

  const fh = state.report.futu_heat;
  const activeObj = fh.themes.find((t) => t.id === state.heatTheme) || null;
  const matchSet = new Set(activeObj ? activeObj.tickers : []);

  document.querySelectorAll('[data-heat-theme]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-heat-theme') === state.heatTheme);
  });

  if (activeObj) {
    detail.innerHTML = `
      <div class="theme-callout">
        <strong style="color:var(--accent);">【${esc(activeObj.title)}】</strong>${esc(activeObj.body)}
        <div class="numeric" style="margin-top:6px;font-size:11px;color:var(--amber);">相關標的：${activeObj.tickers.map(esc).join(' · ')}</div>
      </div>`;
  } else if (fh.themes[0]) {
    detail.innerHTML = `
      <div class="theme-callout">
        <strong style="color:var(--accent);">今日熱度主線：</strong>${esc(fh.themes[0].body)}
        <span style="color:var(--muted);font-size:12px;margin-left:6px;">（點選上方任何主題即標亮對應標的）</span>
      </div>`;
  }

  const q = state.heatQuery.trim().toLowerCase();
  let list = fh.stocks.filter((s) => {
    if (state.heatFilter === 'up' && !(s.pct > 0)) return false;
    if (state.heatFilter === 'down' && !(s.pct < 0)) return false;
    if (state.heatFilter === 'etf' && s.type !== 'etf') return false;
    if (state.heatFilter === 'stock' && s.type !== 'stock') return false;
    if (q && !s.ticker.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) return false;
    return true;
  });

  list = [...list].sort((a, b) => state.heatSort === 'pct' ? b.pct - a.pct : a.rank - b.rank);
  const maxHeat = Math.max(...fh.stocks.map((s) => s.heat || 0), 100);

  if (!list.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--muted);">沒有符合條件的標的</div>`;
    return;
  }

  grid.innerHTML = list.map((s) => {
    const hi = activeObj && matchSet.has(s.ticker);
    const dim = activeObj && !matchSet.has(s.ticker);
    const w = Math.max(6, Math.round((s.heat / maxHeat) * 100));
    return `
      <div class="heat-card ${hi ? 'highlighted' : ''} ${dim ? 'dimmed' : ''}">
        <button type="button" class="heat-open" data-dossier="${esc(s.ticker)}" aria-haspopup="dialog" aria-label="查看 ${esc(s.ticker)} ${esc(s.name)} 檔案" title="查看單股檔案"></button>
        <span class="heat-rank">${String(s.rank).padStart(2, '0')}</span>
        <div style="min-width:0;">
          <div style="display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;">
            <strong style="font-size:14px;">${esc(s.name)}</strong>
            <span class="numeric heat-symbol" style="font-size:11.5px;color:var(--muted);">${esc(s.ticker)}</span>
          </div>
          <div class="heat-meter">
            <div class="heat-bar-track"><div class="heat-bar-fill" style="width:${w}%"></div></div>
            <span class="numeric" style="font-size:10.5px;color:var(--accent);">[${esc(s.heat)}]</span>
          </div>
        </div>
        <div class="numeric" style="text-align:right;">
          <div style="font-size:13px;">$${Number(s.price).toFixed(2)}</div>
          <div class="${signClass(s.pct)}" style="font-size:12.5px;font-weight:600;margin-top:2px;">${esc(fmtPct(s.pct))}</div>
        </div>
      </div>`;
  }).join('');
}

/* --------------------------------------------------------------------------
   Section 04: 13 Sector ETFs Diverging Flow Chart
   -------------------------------------------------------------------------- */
// Symbol-keyed so that sorting, ties and both sector views share the same mark.
const sectorMarks = {
  XLE: 'M12 2C9 7 4.8 10.5 4.8 15a7.2 7.2 0 0 0 14.4 0C19.2 10.5 15 7 12 2ZM13 10l-4 5h4l-2 4',
  XLB: 'M12 2 4 7v10l8 5 8-5V7zM4 7l8 5 8-5M12 12v10M8 5l8 5v4',
  XLV: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  XLF: 'M2 9l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  XLP: 'M2 4h3l3 12h10l3-9H6M10 10v3m5-3v3M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0m9 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  XLY: 'M5 8h14l2 13H3L5 8Zm4 2V6a3 3 0 0 1 6 0v4m-6 4q3 4 6 0',
  XLU: 'M14 2 4 14h7l-1 8 10-13h-7z',
  XLI: 'M3 21V10l6 4v-4l6 4 1-11h4l1 18H3Zm4-4h1m3 0h1m3 0h2',
  XLK: 'M3 4h18v13H3zM9 21h6m-3-4v4m-3-8-2-2 2-2m6 0 2 2-2 2',
  XLRE: 'M2 21h20M5 21V6l9-3v18m0-12h5v12M8 9h2m-2 4h2m-2 4h2',
  XLC: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14m-7-5v7',
  SMH: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  BITW: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 7h6a2.5 2.5 0 0 1 0 5h-4 4a2.5 2.5 0 0 1 0 5H8m2-10v10m1-12v2m3-2v2m-3 10v2m3-2v2'
};

function sectorLabel(s) {
  const mark = sectorMarks[s.ticker] || glyphs.flow;
  return `<div class="sector-id">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${mark}"/></svg>
    <span class="numeric">${esc(s.ticker)}</span><span>${esc(s.name)}</span>
  </div>`;
}

function renderSectionSectors(r) {
  const sec = r.sectors || { items: [], highlights: [], commentary: '' };
  const upN = sec.items.filter((x) => x.pct > 0).length;
  const dnN = sec.items.filter((x) => x.pct < 0).length;

  return `
    <section class="report-section" id="sec-sectors">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">04</span>
          <h2>13 大板塊資金流向</h2>
        </div>
        <span class="daily-sec-code">SECTOR FLOWS 04 / ${upN} 升 ${dnN} 跌</span>
      </div>

      <article class="panel daily-panel no-panel-glow">
        <div class="filter-controls">
          <span class="arch-tag">領升 ${upN} 個 · 領跌 ${dnN} 個</span>
          <div class="ctrl-group">
            <button type="button" class="f-btn active" data-sec-mode="diverging">雙向對稱條形圖</button>
            <button type="button" class="f-btn" data-sec-mode="split">領升 / 領跌分組</button>
          </div>
        </div>
        <div id="sectorChartWrap"></div>
        <div class="sec-highlights">
          ${(sec.highlights || []).map((h) => `<div class="sec-hl-box">${esc(h)}</div>`).join('')}
        </div>
        <div class="acc-item" style="margin-top:15px;">
          <button type="button" class="acc-trigger" aria-expanded="false">
            <span class="acc-head-left">
              <span class="arch-tag">板塊點評</span>
              <span class="acc-title">展開 Mobius 完整板塊資金流向分析</span>
            </span>
            <span class="acc-arrow" aria-hidden="true">▾</span>
          </button>
          <div class="acc-body">${esc(sec.commentary)}</div>
        </div>
      </article>
    </section>`;
}

function updateSectorsUI() {
  const wrap = document.getElementById('sectorChartWrap');
  if (!wrap || !state.report?.sectors) return;
  const items = [...state.report.sectors.items].sort((a, b) => b.pct - a.pct);
  const maxAbs = Math.max(...items.map((x) => Math.abs(x.pct)), 0.5);

  if (state.sectorMode === 'diverging') {
    wrap.innerHTML = `<div class="sector-stack">${items.map((s) => {
      const w = Math.max(1.5, (Math.abs(s.pct) / maxAbs) * 48.5);
      const pos = s.pct >= 0;
      return `
        <div class="sector-row">
          ${sectorLabel(s)}
          <div class="sec-track">
            <span class="sec-zero"></span>
            <span class="sec-fill ${pos ? 'pos' : 'neg'}" style="width:${w.toFixed(2)}%"></span>
          </div>
          <div class="numeric ${pos ? 'positive' : 'negative'}" style="text-align:right;font-weight:600;">${esc(fmtPct(s.pct))}</div>
        </div>`;
    }).join('')}</div>`;
  } else {
    const leaders = items.filter((x) => x.pct > 0);
    const laggards = items.filter((x) => x.pct <= 0).sort((a, b) => a.pct - b.pct);
    const renderSide = (arr, isPos) => arr.map((s) => {
      const w = Math.max(2, (Math.abs(s.pct) / maxAbs) * 100);
      return `
        <div class="sector-row">
          ${sectorLabel(s)}
          <div class="sec-track">
            <span class="sec-fill" style="left:0;width:${w.toFixed(2)}%;background:${isPos ? 'var(--positive)' : 'var(--negative)'}"></span>
          </div>
          <div class="numeric ${isPos ? 'positive' : 'negative'}" style="text-align:right;font-weight:600;">${esc(fmtPct(s.pct))}</div>
        </div>`;
    }).join('');

    wrap.innerHTML = `
      <div class="bento-two">
        <div>
          <div class="og-col-head positive"><span>▲ 領升板塊 (${leaders.length})</span></div>
          <div class="sector-stack">${leaders.length ? renderSide(leaders, true) : '<p class="muted">今日無收升板塊</p>'}</div>
        </div>
        <div>
          <div class="og-col-head negative"><span>▼ 領跌板塊 (${laggards.length})</span></div>
          <div class="sector-stack">${laggards.length ? renderSide(laggards, false) : '<p class="muted">今日無收跌板塊</p>'}</div>
        </div>
      </div>`;
  }
}

/* --------------------------------------------------------------------------
   Section 05: Unusual Volume Screener (Clean Results Only)
   -------------------------------------------------------------------------- */
function renderSectionMovers(r) {
  const uv = r.unusual_volume || { movers: [] };
  const movers = uv.movers || [];
  const hasMovers = movers.length > 0;

  if (!hasMovers) {
    return `
      <section class="report-section" id="sec-movers">
        <div class="daily-sec-head">
          <div class="daily-sec-head-left">
            <span class="section-number">05</span>
            <h2>成交量異常個股篩選</h2>
          </div>
          <span class="daily-sec-code">ANOMALIES 05 / 0 MATCHED</span>
        </div>

        <article class="panel daily-panel">
          <div class="movers-empty-row">
            <div class="movers-empty-left">
              <span class="numeric movers-empty-zero">0</span>
              <div>
                <div style="font-weight:700;font-size:15px;color:var(--text);">今日無個股符合買盤主導爆量條件</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">無符合條件標的</div>
              </div>
            </div>
            <div class="movers-empty-right">
              ${uv.streak_zero_days ? `<span class="arch-tag">連續第 ${uv.streak_zero_days} 日零命中</span>` : ''}
              <span class="tva-stamp is-clear">TIMELINE CLEAR</span>
            </div>
          </div>
        </article>
      </section>`;
  }

  return `
    <section class="report-section" id="sec-movers">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">05</span>
          <h2>成交量異常個股篩選</h2>
        </div>
        <span class="daily-sec-code">ANOMALIES 05 / ${movers.length} MATCHED</span>
      </div>

      <article class="panel daily-panel">
        <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
          <span class="tva-stamp is-variant">VARIANT DETECTED</span>
        </div>
        <div class="bento-two">
          ${movers.map((m) => {
            const cp = parseFloat(String(m.close_pos || '50').replace('%', '')) || 50;
            return `
              <div class="funnel-box" style="border-color:var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--border-soft);">
                  <div><span class="sym-tag">${esc(m.ticker || m.name)}</span> ${m.sector ? `<span class="arch-tag" style="margin-left:6px;">${esc(m.sector)}</span>` : ''}</div>
                  <strong class="numeric positive" style="font-size:17px;">${esc(m.pct)}</strong>
                </div>
                <div class="tele-metrics" style="grid-template-columns:repeat(4,minmax(0,1fr));">
                  <div class="tele-cell"><small>RVOL</small><strong>${esc(m.rvol)}</strong></div>
                  <div class="tele-cell"><small>成交額</small><strong>${esc(m.turnover || m.vol || '—')}</strong></div>
                  <div class="tele-cell"><small>市值</small><strong>${esc(m.mcap)}</strong></div>
                  <div class="tele-cell"><small>收位</small><strong class="positive">${esc(m.close_pos)}</strong></div>
                </div>
                <div class="close-gauge"><div class="close-gauge-pass"></div><div class="close-gauge-pin" style="left:${Math.min(98, Math.max(2, cp))}%;background:var(--positive);"></div></div>
                ${m.note ? `<p style="font-size:13px;margin-top:8px;">${esc(m.note)}</p>` : ''}
                ${m.ticker ? fileButton(m.ticker) : ''}
              </div>`;
          }).join('')}
        </div>
      </article>
    </section>`;
}

/* --------------------------------------------------------------------------
   Section 06: 60FPS LUMINOUS METEOR-TRAIL RRG RADAR + BOTTOM CONTROL DECK
   -------------------------------------------------------------------------- */
function catmullRom(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * u +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * u3
  );
}

function precomputeRrgSplines(rrg) {
  rrgEngine.splines.clear();
  rrgEngine.extents.clear();
  rrgEngine.labelPos.clear();
  rrgEngine.mobileVisible.clear();
  rrgEngine.mobileInks = mobileMeteorInks(rrg.stocks);
  const S = rrgEngine.samplesPerDay;
  for (const st of rrg.stocks) {
    const xs = st.x6, ys = st.y6;
    const n = xs.length;
    const pts = [];
    for (let seg = 0; seg < n - 1; seg++) {
      const i0 = Math.max(0, seg - 1);
      const i1 = seg;
      const i2 = seg + 1;
      const i3 = Math.min(n - 1, seg + 2);
      for (let k = 0; k < S; k++) {
        const u = k / S;
        pts.push({
          x: catmullRom(xs[i0], xs[i1], xs[i2], xs[i3], u),
          y: catmullRom(ys[i0], ys[i1], ys[i2], ys[i3], u)
        });
      }
    }
    pts.push({ x: xs[n - 1], y: ys[n - 1] });
    rrgEngine.splines.set(st.ticker, pts);
    rrgEngine.extents.set(st.ticker, trajectoryExtent(pts));
  }
}

function renderSectionRRG(r) {
  const rrg = r.rrg;
  if (!rrg || rrg.status !== 'ready') {
    return `
      <section class="report-section" id="sec-rrg">
        <div class="daily-sec-head">
          <div class="daily-sec-head-left">
            <span class="section-number">06</span>
            <h2>RRG 相對強弱輪動圖 &amp; 一圖流</h2>
          </div>
          <span class="daily-sec-code">JOB C / PENDING 05:55 HKT</span>
        </div>
        <article class="panel daily-panel" style="text-align:center;padding:42px 20px;">
          <p class="panel-code">AWAITING ROTATION TELEMETRY</p>
          <h3 style="color:var(--accent);margin-bottom:8px;">${icon('clock')} 等待 Job C（05:55 HKT）自動合併 RRG 數據</h3>
          <p class="muted" style="font-size:13px;">運算完成後會自動更新至同一網址，無需更換連結。</p>
        </article>
      </section>`;
  }

  const qc = rrg.quadrant_counts || {};
  const grps = rrg.groups || {};
  const maxSlider = Math.max(1, (rrg.dates.length - 1)) * 100;

  return `
    <section class="report-section" id="sec-rrg">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">06</span>
          <h2>RRG 相對強弱輪動圖 &amp; 一圖流</h2>
        </div>
        <span class="daily-sec-code">METEOR RADAR V5 / ${esc(rrg.list_name)} vs ${esc(rrg.benchmark)} · ${rrg.n_valid}/${rrg.n_list}</span>
      </div>

      <!-- FULL-WIDTH LUMINOUS METEOR RRG CANVAS -->
      <article class="panel rrg-full-chart-panel" id="observatory" aria-label="RRG 觀測室">
        <div class="rrg-toolbar">
          <div class="mobile-only rrg-filters">
            <select id="rrgGroup" aria-label="按分組篩選"></select>
            <select id="rrgQuadrant" aria-label="按象限篩選"></select>
            <select id="rrgPicker" aria-label="鎖定股票"></select>
          </div>
          <div class="ctrl-group" id="rrgGroupFilters">
            <button type="button" class="f-btn active" data-rrg-grp="all">全部 (${rrg.n_valid})</button>
            <button type="button" class="f-btn" data-rrg-grp="strong">有力 (${(grps.strong || []).length})</button>
            <button type="button" class="f-btn" data-rrg-grp="momentum">動能先行 (${(grps.momentum || []).length})</button>
            <button type="button" class="f-btn" data-rrg-grp="weak">力度轉弱 (${(grps.weak || []).length})</button>
            <button type="button" class="f-btn" data-rrg-grp="downward">回落 (${(grps.downward || []).length})</button>
          </div>
          <div class="ctrl-group" id="rrgQuadFilters">
            <button type="button" class="f-btn active" data-rrg-quad="all">全象限</button>
            <button type="button" class="f-btn" data-rrg-quad="Leading">領先 ${qc.Leading || 0}</button>
            <button type="button" class="f-btn" data-rrg-quad="Weakening">轉弱 ${qc.Weakening || 0}</button>
            <button type="button" class="f-btn" data-rrg-quad="Improving">改善 ${qc.Improving || 0}</button>
            <button type="button" class="f-btn" data-rrg-quad="Lagging">落後 ${qc.Lagging || 0}</button>
            <div class="rrg-zoom-group" role="group" aria-label="圖表縮放控制">
              <button type="button" class="rrg-zoom-btn" id="rrgZoomOut" title="縮小">−</button>
              <button type="button" class="rrg-zoom-btn rrg-zoom-readout" id="rrgZoomReset" title="點擊還原 100% 視角">100%</button>
              <button type="button" class="rrg-zoom-btn" id="rrgZoomIn" title="放大">+</button>
            </div>
            <button type="button" class="f-btn" id="rrgZoomBtn" title="一鍵放大核心叢集區域">${icon('focus')} 聚焦中心</button>
            <button type="button" class="f-btn" id="rrgClearSel">重設<span class="pc-only">選取</span></button>
            <button type="button" class="f-btn pc-only" id="rrgScreen" aria-pressed="false">${icon('screen')} 全螢幕</button>
          </div>
        </div>

        <div class="rrg-canvas-frame" id="rrgCanvasWrap">
          <canvas id="rrgCanvas" class="rrg-canvas" aria-label="RRG 流星相對強弱輪動雷達" aria-describedby="rrgReadout"></canvas>
          <div id="rrgHoverTip" class="rrg-hover-tip" aria-hidden="true"></div>
        </div>
        <p id="rrgReadout" class="mobile-only"></p>

        <div class="rrg-playback-bar">
          <button type="button" class="button" id="rrgPlayBtn" style="min-height:32px;padding:4px 13px;">${state.rrgPlaying ? '⏸ 暫停循環' : '▶ 播放輪動'}</button>
          <button type="button" class="f-btn pc-only" id="rrgReverse" aria-pressed="false" title="切換時間方向">↶ 倒播</button>
          <div class="rrg-speed-group" role="group" aria-label="播放速度">
            <button type="button" class="rrg-speed-btn ${state.rrgSpeed === 1 ? 'active' : ''}" data-rrg-speed="1">1×</button>
            <button type="button" class="rrg-speed-btn ${state.rrgSpeed === 1.5 ? 'active' : ''}" data-rrg-speed="1.5">1.5×</button>
            <button type="button" class="rrg-speed-btn ${state.rrgSpeed === 2 ? 'active' : ''}" data-rrg-speed="2">2×</button>
          </div>
          <input type="range" id="rrgSlider" class="rrg-slider" min="0" max="${maxSlider}" value="${Math.round(state.rrgPhase * 100)}" aria-label="6 日輪動平滑時間軸">
          <span class="rrg-date-readout" id="rrgDateLabel">${esc(rrg.dates[Math.min(rrg.dates.length - 1, Math.round(state.rrgPhase))] || rrg.as_of)}</span>
          <button type="button" class="f-btn pc-only" id="rrgMagic" aria-pressed="${rrgEngine.illuminated}" aria-label="流星光效" title="開關夜空星雲與流星雨光效">${icon('orbit')} 流星光效</button>
        </div>

        ${rrg.mobius_note ? `
          <div class="theme-callout" style="margin:14px 0 0;">
            <strong style="color:var(--accent);">${icon('orbit')} Mobius 跨組點評：</strong>${esc(rrg.mobius_note)}
          </div>` : ''}
      </article>

      <!-- BOTTOM CONTROL & TELEMETRY DECK -->
      <div class="rrg-bottom-deck">
        <article class="panel daily-panel">
          <p class="panel-code">SELECTED VARIANT / LIVE TELEMETRY</p>
          <div class="panel-heading">
            <h3>${icon('focus')} 單股遙測讀數</h3>
            <span class="source-tag">點選流星或股票卡片鎖定</span>
          </div>
          <div id="rrgTelemetryWrap"></div>
          <div id="rrgDownwardWrap"></div>
          ${(rrg.skipped || []).length ? `
            <div class="ref-only-note">
              ⚠ 跳過：${rrg.skipped.map((sk) => `<strong>${esc(sk.ticker)}</strong>（${esc(sk.reason)}）`).join('、')}；榜單與 Section 3 同源，僅因歷史交易日不足未入圖。
            </div>` : ''}
        </article>

        <article class="panel daily-panel no-panel-glow">
          <p class="panel-code">ONE-GLANCE CONTROL DECK / CLICK TO SPOTLIGHT</p>
          <div class="panel-heading">
            <h3>${icon('orbit')} 一圖流三組控制台</h3>
            <span class="source-tag">${esc(rrg.headline)}</span>
          </div>
          <div id="rrgOneGlanceWrap"></div>
        </article>
      </div>
    </section>`;
}

async function toggleObservatory() {
  const panel = document.getElementById('observatory');
  if (document.fullscreenElement === panel) {
    panel.classList.remove('expanded');
    try { await document.exitFullscreen(); } catch { /* ignore */ }
    syncObservatory();
    return;
  }
  if (!panel.classList.contains('expanded') && document.fullscreenEnabled) {
    try {
      const req = panel.requestFullscreen();
      if (req && typeof req.then === 'function') {
        await Promise.race([req, new Promise((resolve) => setTimeout(resolve, 180))]);
      }
      if (document.fullscreenElement === panel) {
        syncObservatory();
        return;
      }
    } catch { /* Embedded preview: use the viewport fallback. */ }
  }
  panel.classList.toggle('expanded');
  syncObservatory();
}

function syncObservatory() {
  const panel = document.getElementById('observatory');
  if (!panel) return;
  const open = document.fullscreenElement === panel || panel.classList.contains('expanded');
  const toggle = document.getElementById('rrgScreen');
  toggle.setAttribute('aria-pressed', String(open));
  toggle.innerHTML = `${icon('screen')} ${open ? '退出全螢幕' : '全螢幕'}`;
  rrgEngine.labelPos.clear();
  rrgEngine.mobileVisible.clear();
  resizeRrgCanvas();
  drawRrgFrame();
}

// Build the native menus from the same labels and counts as the desktop buttons.
function initRrgMenus(rrg) {
  for (const [id, attr] of [['rrgGroup', 'data-rrg-grp'], ['rrgQuadrant', 'data-rrg-quad']]) {
    const select = document.getElementById(id);
    const buttons = [...document.querySelectorAll(`[${attr}]`)];
    for (const btn of buttons) select.add(new Option(btn.textContent, btn.getAttribute(attr)));
    select.addEventListener('change', () => buttons[select.selectedIndex].click());
  }
  const picker = document.getElementById('rrgPicker');
  picker.addEventListener('change', () => {
    state.rrgSelected = picker.value || null;
    if (state.rrgSelected) stopRrgLoop();
    renderRrgDeck(rrg);
    drawRrgFrame();
  });
}

function syncRrgMenus(rrg) {
  const group = document.getElementById('rrgGroup');
  if (!group) return;
  group.value = state.rrgFilterGroup;
  document.getElementById('rrgQuadrant').value = state.rrgFilterQuad;
  const picker = document.getElementById('rrgPicker');
  const stocks = getVisibleRrgStocks(rrg).sort((a,b) => a.ticker.localeCompare(b.ticker));
  picker.replaceChildren(new Option(stocks.length ? '揀股票' : '無符合', ''),
    ...stocks.map(s => new Option(s.ticker, s.ticker)));
  picker.disabled = !stocks.length;
  picker.value = state.rrgSelected || '';
}

function initRrgCanvas() {
  rrgEngine.observer?.disconnect();
  rrgEngine.onScreen = false;
  rrgEngine.ctx = null;
  const rrg = state.report?.rrg;
  if (!rrg || rrg.status !== 'ready') return;
  const canvas = document.getElementById('rrgCanvas');
  if (!canvas) return;
  rrgEngine.canvas = canvas;
  rrgEngine.ctx = canvas.getContext('2d');
  const frame = document.getElementById('rrgCanvasWrap');
  const magic = document.getElementById('rrgMagic');
  frame.classList.toggle('illuminated', rrgEngine.illuminated);
  magic.addEventListener('click', () => {
    rrgEngine.illuminated = !rrgEngine.illuminated;
    frame.classList.toggle('illuminated', rrgEngine.illuminated);
    magic.setAttribute('aria-pressed', String(rrgEngine.illuminated));
    drawRrgFrame();
  });
  initRrgMenus(rrg);
  resizeRrgCanvas();
  bindCanvasPointerEvents(canvas, rrg);
  renderRrgDeck(rrg);
  drawRrgFrame();
  document.getElementById('rrgScreen').addEventListener('click', toggleObservatory);
  document.getElementById('rrgReverse').addEventListener('click', (event) => {
    const button = event.currentTarget;
    state.rrgDirection *= -1;
    state.rrgHoldTimer = 0;
    const reverse = state.rrgDirection < 0;
    button.setAttribute('aria-pressed', String(reverse));
    button.classList.toggle('active', reverse);
    button.textContent = reverse ? '↷ 順播' : '↶ 倒播';
    if (reverse && state.rrgPhase <= 0) state.rrgPhase = rrg.dates.length - 1;
    if (!reverse && state.rrgPhase >= rrg.dates.length - 1) state.rrgPhase = 0;
    startRrgLoop();
  });
  if ('IntersectionObserver' in window) {
    rrgEngine.observer = new IntersectionObserver(([entry]) => {
      if (entry.target !== rrgEngine.canvas) return;
      rrgEngine.onScreen = entry.isIntersecting;
      if (!entry.isIntersecting) stopRrgLoop(false);
      else if (state.rrgPlaying) startRrgLoop();
    });
    rrgEngine.observer.observe(canvas);
  } else {
    rrgEngine.onScreen = true;
    if (state.rrgPlaying) startRrgLoop();
  }
}

function resizeRrgCanvas() {
  const canvas = rrgEngine.canvas;
  const wrap = document.getElementById('rrgCanvasWrap');
  if (!canvas || !wrap) return;
  // Skipped chapters can report zero during a resize. Keep the previous
  // backing store until ResizeObserver reports a usable chart again.
  const cssW = Math.round(wrap.clientWidth);
  if (!cssW) return;
  const isMobile = cssW < 640;
  const expanded = wrap.closest('#observatory:is(:fullscreen, .expanded)');
  let cssH = expanded ? wrap.clientHeight
    : isMobile ? Math.round(Math.min(500, Math.max(335, cssW * 1.13)))
    : Math.max(400, Math.min(680, Math.round(cssW * 0.52), window.innerHeight - (innerWidth < 1311 ? 343 : 305)));
  if (desktop.matches && !expanded && document.documentElement.dataset.theme === 'dark') {
    // Keep the scrubber visible after a chapter jump, including when the toolbar wraps.
    const section = wrap.closest('.report-section');
    const above = wrap.getBoundingClientRect().top - section.getBoundingClientRect().top;
    const bar = document.getElementById('dailyJumpbar').offsetHeight;
    const controls = section.querySelector('.rrg-playback-bar').offsetHeight;
    cssH = Math.max(350, Math.min(cssH, Math.floor(innerHeight - above - bar - controls - 44)));
  }
  if (!cssH) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  rrgEngine.w = cssW;
  rrgEngine.h = cssH;
  canvas.style.width = '100%';
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  rrgEngine.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getVisibleRrgStocks(rrg) {
  return rrg.stocks.filter((s) => {
    if (state.rrgFilterGroup !== 'all' && s.group !== state.rrgFilterGroup) return false;
    if (state.rrgFilterQuad !== 'all' && s.q1 !== state.rrgFilterQuad) return false;
    return true;
  });
}

function computeRrgBounds(rrg, visible) {
  const pool = visible.length ? visible : rrg.stocks;
  let originX = 100, originY = 100, baseSpanX, baseSpanY;
  if (state.rrgZoomCore && state.rrgFilterGroup === 'all' && state.rrgFilterQuad === 'all') {
    const dxs = pool.map((s) => Math.abs(s.x - 100)).sort((a, b) => a - b);
    const dys = pool.map((s) => Math.abs(s.y - 100)).sort((a, b) => a - b);
    const p85x = dxs[Math.min(dxs.length - 1, Math.floor(dxs.length * 0.85))] || 8;
    const p85y = dys[Math.min(dys.length - 1, Math.floor(dys.length * 0.85))] || 10;
    baseSpanX = Math.max(p85x * 1.48, 7.5);
    baseSpanY = Math.max(p85y * 1.48, 9.5);
  } else {
    const extents = pool.map(s => rrgEngine.extents.get(s.ticker));
    ({ originX, originY, baseSpanX, baseSpanY } = fitTrajectories(extents, rrgEngine.plotRect));
  }
  const zoom = Math.max(0.5, Math.min(6.0, state.rrgZoom || 1.0));
  const spanX = baseSpanX / zoom;
  const spanY = baseSpanY / zoom;
  const maxPanX = baseSpanX * 1.15;
  const maxPanY = baseSpanY * 1.15;
  const panX = Math.max(-maxPanX, Math.min(maxPanX, state.rrgPanX || 0));
  const panY = Math.max(-maxPanY, Math.min(maxPanY, state.rrgPanY || 0));
  state.rrgPanX = panX;
  state.rrgPanY = panY;
  const cxData = originX + panX;
  const cyData = originY + panY;
  return {
    originX, originY,
    xLo: cxData - spanX, xHi: cxData + spanX,
    yLo: cyData - spanY, yHi: cyData + spanY,
    spanX, spanY, baseSpanX, baseSpanY
  };
}

function syncRrgZoomUI() {
  const el = document.getElementById('rrgZoomReset');
  if (el) el.textContent = `${Math.round((state.rrgZoom || 1) * 100)}%`;
}

function resetRrgView(core = false) {
  state.rrgZoomCore = core;
  state.rrgZoom = 1;
  state.rrgPanX = 0;
  state.rrgPanY = 0;
  rrgEngine.labelPos.clear();
  rrgEngine.mobileVisible.clear();
  const btn = document.getElementById('rrgZoomBtn');
  btn.classList.toggle('active', core);
  btn.innerHTML = core ? `${icon('orbit')} 全景視圖` : `${icon('focus')} 聚焦中心`;
  syncRrgZoomUI();
}

function zoomRrg(nextZoom) {
  state.rrgZoom = Math.max(0.5, Math.min(6, nextZoom));
  rrgEngine.labelPos.clear();
  rrgEngine.mobileVisible.clear();
  syncRrgZoomUI();
  drawRrgFrame();
}

function drawRrgFrame() {
  const rrg = state.report?.rrg;
  const ctx = rrgEngine.ctx;
  if (!rrg || rrg.status !== 'ready' || !ctx) return;

  const W = rrgEngine.w, H = rrgEngine.h;
  const isLight = document.documentElement.dataset.theme === 'light';
  const isMob = W < 560;
  const illuminated = !isLight && rrgEngine.illuminated;
  const phase = reduced.matches ? 0 : state.rrgPhase / Math.max(1, rrg.dates.length - 1);
  const padL = isMob ? 40 : 58;
  const padR = isMob ? 16 : 28;
  const padT = isMob ? 31 : 36;
  const padB = isMob ? 36 : 44;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  if (plotW <= 0 || plotH <= 0) return;
  rrgEngine.plotRect = { padL, padR, padT, padB, plotW, plotH };

  const visible = getVisibleRrgStocks(rrg);
  const b = computeRrgBounds(rrg, visible);
  rrgEngine.bounds = b;

  const sx = (x) => padL + ((x - b.xLo) / (b.xHi - b.xLo)) * plotW;
  const sy = (y) => padT + ((b.yHi - y) / (b.yHi - b.yLo)) * plotH;
  const cx = sx(100), cy = sy(100);
  const cxClamped = Math.max(padL, Math.min(W - padR, cx));
  const cyClamped = Math.max(padT, Math.min(H - padB, cy));

  // 1. Deep Astronomical / Archival Background
  ctx.clearRect(0, 0, W, H);
  // The fixed sky is painted by CSS under the transparent chart, never resampled per frame.
  // Fade the corner colours to neutral as panning moves the benchmark offscreen.
  const drift = Math.max(Math.abs(cx - padL - plotW / 2) / plotW, Math.abs(cy - padT - plotH / 2) / plotH);
  ctx.fillStyle = isLight ? '#fbf8f0' : illuminated ? `rgba(1,11,12,${Math.min(1, .25 + drift * 1.5)})` : '#040d09';
  ctx.fillRect(0, 0, W, H);

  // 2 & 3. Quadrant Atmospheric Tints + Watermarks (clipped to plot frame when zoomed/panned)
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  const qFills = isLight
    ? { lead: 'rgba(24,121,67,0.06)', impr: 'rgba(14,116,144,0.055)', lagg: 'rgba(147,51,234,0.05)', weak: 'rgba(180,83,9,0.06)' }
    : { lead: 'rgba(46,138,84,0.10)', impr: 'rgba(24,118,132,0.10)', lagg: 'rgba(98,52,126,0.10)', weak: 'rgba(154,104,36,0.10)' };

  ctx.fillStyle = qFills.lead; ctx.fillRect(cxClamped, padT, W - padR - cxClamped, cyClamped - padT);
  ctx.fillStyle = qFills.impr; ctx.fillRect(padL, padT, cxClamped - padL, cyClamped - padT);
  ctx.fillStyle = qFills.lagg; ctx.fillRect(padL, cyClamped, cxClamped - padL, H - padB - cyClamped);
  ctx.fillStyle = qFills.weak; ctx.fillRect(cxClamped, cyClamped, W - padR - cxClamped, H - padB - cyClamped);

  const qCenters = [
    { num: '1', sub: '第 1 象限', x: cxClamped + (W - padR - cxClamped) * 0.52, y: padT + (cyClamped - padT) * 0.52, minW: W - padR - cxClamped, minH: cyClamped - padT, c: isLight ? 'rgba(24,121,67,0.09)' : 'rgba(141,221,155,0.075)' },
    { num: '2', sub: '第 2 象限', x: padL + (cxClamped - padL) * 0.48, y: padT + (cyClamped - padT) * 0.52, minW: cxClamped - padL, minH: cyClamped - padT, c: isLight ? 'rgba(14,116,144,0.09)' : 'rgba(98,214,226,0.075)' },
    { num: '3', sub: '第 3 象限', x: padL + (cxClamped - padL) * 0.48, y: cyClamped + (H - padB - cyClamped) * 0.52, minW: cxClamped - padL, minH: H - padB - cyClamped, c: isLight ? 'rgba(147,51,234,0.09)' : 'rgba(184,132,240,0.075)' },
    { num: '4', sub: '第 4 象限', x: cxClamped + (W - padR - cxClamped) * 0.52, y: cyClamped + (H - padB - cyClamped) * 0.52, minW: W - padR - cxClamped, minH: H - padB - cyClamped, c: isLight ? 'rgba(180,83,9,0.09)' : 'rgba(235,176,84,0.075)' }
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const qc of qCenters) {
    if (qc.minW < 64 || qc.minH < 64) continue;
    ctx.fillStyle = qc.c;
    ctx.font = `800 ${isMob ? 56 : 96}px "Noto Serif TC", Georgia, serif`;
    ctx.fillText(qc.num, qc.x, qc.y - 6);
    ctx.font = `600 ${isMob ? 11 : 14}px "Noto Sans TC", sans-serif`;
    ctx.fillText(qc.sub, qc.x, qc.y + (isMob ? 26 : 44));
  }

  // 3b. Clean Cosmic Night Sky Layer (No cluttered astrolabe rings, ripples, or radar sweeps)
  if (illuminated) {
    drawAstrolabe(ctx, cx, cy, plotW, plotH, phase, rrgEngine.stars, padL, padT);
  } else if (!isLight) {
    const holoT = reduced.matches ? 0 : performance.now() * 0.001;
    const radius = Math.min(plotW, plotH) * .45;
    const mist = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.8);
    mist.addColorStop(0, '#29895e28');
    mist.addColorStop(.55, '#18797010');
    mist.addColorStop(1, '#10354a00');
    ctx.fillStyle = mist;
    ctx.fillRect(padL, padT, plotW, plotH);
    // Subtle twinkling micro starfield specks
    for (const st of rrgEngine.stars) {
      const sxStar = padL + st.u * plotW;
      const syStar = padT + st.v * plotH;
      const tw = 0.45 + 0.55 * Math.sin(holoT * 1.4 + st.phase);
      ctx.fillStyle = st.emerald
        ? `rgba(110, 240, 162, ${(0.08 + tw * 0.16).toFixed(3)})`
        : `rgba(240, 228, 194, ${(0.08 + tw * 0.18).toFixed(3)})`;
      ctx.fillRect(sxStar, syStar, st.r, st.r);
    }
  }
  ctx.restore();

  // 4. Fine Coordinate Gridlines & Tick Labels (Adaptive Step for Deep Zoom)
  const gridCol = isLight ? 'rgba(140,106,34,0.13)' : 'rgba(205,180,119,0.09)';
  const tickCol = isLight ? '#5c6e62' : illuminated ? '#d1dac9' : '#7f9385';
  const pickStep = (span, pxSpan, minPx) => {
    for (const step of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]) {
      if ((step / span) * pxSpan >= minPx) return step;
    }
    return 100;
  };
  const stepX = pickStep(2 * b.spanX, plotW, isMob ? 32 : 40);
  const stepY = pickStep(2 * b.spanY, plotH, isMob ? 19 : 22);
  const fmtTick = (v, step) => (step < 1 ? v.toFixed(1) : v.toFixed(0));

  ctx.lineWidth = 1;
  ctx.strokeStyle = gridCol;
  ctx.font = `500 ${isMob ? 9.5 : 11}px "IBM Plex Mono", monospace`;
  ctx.fillStyle = tickCol;

  for (let v = Math.ceil(b.xLo / stepX) * stepX; v <= b.xHi + 1e-6; v += stepX) {
    if (Math.abs(v - 100) < 0.01) continue;
    const gx = Math.round(sx(v)) + 0.5;
    if (gx < padL + 2 || gx > W - padR - 2) continue;
    ctx.beginPath(); ctx.moveTo(gx, padT); ctx.lineTo(gx, H - padB); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(fmtTick(v, stepX), gx, H - padB + 7);
  }
  for (let v = Math.ceil(b.yLo / stepY) * stepY; v <= b.yHi + 1e-6; v += stepY) {
    if (Math.abs(v - 100) < 0.01) continue;
    const gy = Math.round(sy(v)) + 0.5;
    if (gy < padT + 2 || gy > H - padB - 2) continue;
    ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke();
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(fmtTick(v, stepY), padL - 8, gy);
  }

  // 5. Center Brass Crosshairs (100, 100) + Outer Plot Frame
  const brass = isLight ? '#8c6a22' : '#cdb477';
  const cxIn = cx >= padL && cx <= W - padR;
  const cyIn = cy >= padT && cy <= H - padB;
  ctx.save();
  ctx.strokeStyle = brass;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([5, 5]);
  if (cxIn) { ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, H - padB); ctx.stroke(); }
  if (cyIn) { ctx.beginPath(); ctx.moveTo(padL, cy); ctx.lineTo(W - padR, cy); ctx.stroke(); }
  ctx.restore();

  ctx.fillStyle = brass;
  ctx.font = `600 ${isMob ? 10 : 11.5}px "IBM Plex Mono", monospace`;
  if (cxIn) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('100', cx, H - padB + 7);
  }
  if (cyIn) {
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('100', padL - 8, cy);
  }

  ctx.strokeStyle = isLight ? 'rgba(140,106,34,0.34)' : 'rgba(205,180,119,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, plotW, plotH);

  // 6. Corner Quadrant Headers
  ctx.save();
  if (illuminated) {
    ctx.shadowColor = '#00090b';
    ctx.shadowBlur = 4;
  }
  const qFont = `700 ${isMob ? 11 : 13}px "Noto Sans TC", sans-serif`;
  ctx.font = qFont;
  const qPad = isMob ? 8 : 12;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'right';
  ctx.fillStyle = isLight ? '#187943' : '#8ddd9b';
  const fitsCorner = q => !illuminated || (q.minW > (isMob ? 46 : 138) && q.minH > 34);
  if (fitsCorner(qCenters[0])) ctx.fillText(isMob ? '領先' : 'LEADING 領先', W - padR - qPad, padT + 10);
  ctx.textAlign = 'left';
  ctx.fillStyle = isLight ? '#0e7490' : '#6be0e8';
  if (fitsCorner(qCenters[1])) ctx.fillText(isMob ? '改善' : 'IMPROVING 改善', padL + qPad, padT + 10);

  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'left';
  ctx.fillStyle = isLight ? '#7c3aed' : '#c79dff';
  if (fitsCorner(qCenters[2])) ctx.fillText(isMob ? '落後' : 'LAGGING 落後', padL + qPad, H - padB - 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = isLight ? '#b45309' : '#f2be63';
  if (fitsCorner(qCenters[3])) ctx.fillText(isMob ? '轉弱' : 'WEAKENING 轉弱', W - padR - qPad, H - padB - 10);
  ctx.restore();

  // Axis Titles
  ctx.fillStyle = tickCol;
  ctx.font = `500 ${isMob ? 9.5 : 11.5}px "Noto Sans TC", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText(isMob ? `RS-Ratio 相對強度（${rrg.benchmark}）→` : `RS-Ratio 相對強度（vs ${rrg.benchmark}）→`, padL + plotW / 2, H - 5);
  if (isMob) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('動能 ↑', 6, padT - 6);
  } else {
    ctx.save();
    ctx.translate(15, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'top';
    ctx.fillText('RS-Momentum 相對動能 ↑', 0, 0);
    ctx.restore();
  }

  // 7. Compute Current Meteor Head & Smooth Spline Tail for Every Visible Stock
  const isDesktop = desktop.matches;
  const pal = isLight ? RRG_PALETTE_LIGHT : RRG_PALETTE;
  const colorMap = {};
  rrg.stocks.forEach((s, i) => {
    colorMap[s.ticker] = isDesktop ? pal[i % pal.length] : rrgEngine.mobileInks.get(s.ticker)[isLight ? 1 : 0];
  });

  const S = rrgEngine.samplesPerDay;
  const maxPhase = Math.max(1, rrg.dates.length - 1);
  const tNow = Math.max(0, Math.min(maxPhase, state.rrgPhase));
  const headIdxFloat = tNow * S;
  const headIdx = Math.floor(headIdxFloat);
  const frac = headIdxFloat - headIdx;

  // Tail window: sleek 3.2-day meteor wake in flight; full 5-day wake at rest / when spotlighted
  const showFullTail = Boolean(state.rrgSelected) || !state.rrgPlaying || tNow >= maxPhase - 0.02;
  const tailDays = showFullTail ? maxPhase : 3.2;

  const activeItems = [];
  for (const st of visible) {
    const pts = rrgEngine.splines.get(st.ticker);
    if (!pts || !pts.length) continue;
    const pA = pts[Math.min(pts.length - 1, headIdx)];
    const pB = pts[Math.min(pts.length - 1, headIdx + 1)];
    const curX = pA.x + (pB.x - pA.x) * frac;
    const curY = pA.y + (pB.y - pA.y) * frac;
    const hx = sx(curX), hy = sy(curY);
    const inView = hx >= padL - 6 && hx <= W - padR + 6 && hy >= padT - 6 && hy <= H - padB + 6;
    if (!inView) continue;

    // Slice smooth tail points from startIdx -> headIdx + interpolated head
    const startIdx = Math.max(0, Math.floor((tNow - tailDays) * S));
    const tailPts = [];
    for (let k = startIdx; k <= Math.min(pts.length - 1, headIdx); k++) {
      tailPts.push([sx(pts[k].x), sy(pts[k].y)]);
    }
    tailPts.push([hx, hy]);

    const heatNorm = Math.max(0, Math.min(1, ((st.heat || 20) - 15) / 85));
    const baseR = (isMob ? 4.2 : 4.8) + heatNorm * (isMob ? 2.0 : 2.8);
    activeItems.push({ st, curX, curY, hx, hy, tailPts, baseR, color: colorMap[st.ticker] });
  }

  // Clip meteor trails inside plot frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  // Paint leading stars over the other trails on a crowded phone plot.
  const layer = ({ st }) => st.ticker === state.rrgSelected ? 3 : st.ticker === state.rrgHovered ? 2
    : !isDesktop && st.q1 === 'Leading' ? 1 : 0;
  activeItems.sort((a, b) => layer(a) - layer(b));

  // 8. Draw Sharp Aerodynamic Meteor-Shower Streaks + Starlight Flare Heads!
  for (let itemIdx = 0; itemIdx < activeItems.length; itemIdx++) {
    const item = activeItems[itemIdx];
    const { st, hx, hy, tailPts, baseR, color } = item;
    const isSel = state.rrgSelected === st.ticker;
    const isHov = state.rrgHovered === st.ticker;
    const isDim = Boolean(state.rrgSelected) && !isSel;
    const alphaMul = isDim ? 0.14 : (isSel || isHov ? 1.0 : (illuminated ? 0.96 : 0.9));
    const orbR = isSel ? baseR + 2.0 : isHov ? baseR + 1.2 : baseR;

    // 8a. Luminous Meteor-Shower Plasma Streak + Ionized Stardust Embers
    if (tailPts.length >= 2) {
      drawLightTrail(ctx, tailPts, orbR, color, alphaMul, isSel || isHov, phase, {
        isLight,
        isMob: !isDesktop,
        sparks: !isDim,
        seed: itemIdx + st.ticker.charCodeAt(0)
      });
    }

    // 8b. Exact daily close diamond markers when a specific stock is spotlighted
    if (isSel) {
      for (let d = 0; d < st.x6.length; d++) {
        if (d > tNow + 0.05) break;
        const dx = sx(st.x6[d]), dy = sy(st.y6[d]);
        const dr = 2.6;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(dx, dy - dr - 0.8);
        ctx.lineTo(dx + dr + 0.8, dy);
        ctx.lineTo(dx, dy + dr + 0.8);
        ctx.lineTo(dx - dr - 0.8, dy);
        ctx.closePath();
        ctx.fillStyle = isLight ? '#fffdf7' : '#ffffff';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8c. Compute velocity angle from last distinct tail segment
    let angle = -Math.PI / 4;
    for (let k = tailPts.length - 2; k >= 0; k--) {
      const dx = hx - tailPts[k][0];
      const dy = hy - tailPts[k][1];
      if (Math.hypot(dx, dy) > 0.5) {
        angle = Math.atan2(dy, dx);
        break;
      }
    }

    // Blazing Shooting-Star Flare Head (coma + diffraction spikes + pinpoint nucleus)
    drawMeteorHead(ctx, hx, hy, angle, orbR, color, alphaMul, {
      isLight,
      isMob: !isDesktop,
      focused: isSel || isHov,
      selected: isSel,
      phase,
      brass,
      reduced: reduced.matches
    });
  }

  // 9. Keep dynamic ticker labels crisp: PC keeps full displaced labels + dashed
  // leader lines; mobile anchors labels directly on meteors with zero dashed lines.
  const labelNodes = activeItems.map(it => {
    const isSel = state.rrgSelected === it.st.ticker;
    const isHov = state.rrgHovered === it.st.ticker;
    const highlight = !isDesktop && it.st.q1 === 'Leading';
    const fontSize = isDesktop
      ? (isSel ? 14 : 12)
      : (isSel ? 13 : (W >= 420 || (highlight && W >= 310) ? 12 : 11));
    return {
      item: it, ticker: it.st.ticker, ax: it.hx, ay: it.hy,
      w: it.st.ticker.length * fontSize * (isDesktop ? .64 : .61) + (isDesktop ? 10 : 7),
      h: fontSize + (isDesktop ? 6 : 5), fontSize, isSel, isHov, highlight
    };
  });
  const labelBounds = {
    left: padL + 4, right: W - padR - 4, top: padT + 26, bottom: H - padB - 27
  };
  const labels = isDesktop
    ? arrangeLabels(labelNodes, labelBounds, rrgEngine.labelPos)
    : arrangeMobileLabels(labelNodes, labelBounds, rrgEngine.mobileVisible);
  const labelByTicker = new Map();
  rrgEngine.hitTargets = [];
  for (const n of labels.reverse()) {
    labelByTicker.set(n.ticker, n);
    const isDim = Boolean(state.rrgSelected) && !n.isSel;
    const op = isDim ? 0.18 : (n.isSel || n.isHov ? 1 : 0.94);

    // Subtle leader hairline when nudged away from orb (PC only)
    const dist = Math.hypot(n.x - n.ax, n.y - n.ay);
    if (isDesktop && dist > n.item.baseR + 18) {
      ctx.save();
      ctx.strokeStyle = n.item.color;
      ctx.globalAlpha = op * 0.42;
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.moveTo(n.ax, n.ay); ctx.lineTo(n.x, n.y); ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = op;
    ctx.font = `${n.isSel || n.isHov || n.highlight ? 700 : 600} ${n.fontSize}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp subtle backing pill on selected/hovered, clean halo stroke on all others
    if (n.isSel || n.isHov) {
      ctx.fillStyle = isLight ? 'rgba(255,253,247,0.96)' : 'rgba(5,16,12,0.92)';
      ctx.fillRect(n.x - n.w / 2, n.y - n.h / 2, n.w, n.h);
      ctx.strokeStyle = n.item.color;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(n.x - n.w / 2, n.y - n.h / 2, n.w, n.h);
      ctx.fillStyle = isLight ? '#15261d' : '#f6ecd2';
      ctx.fillText(n.ticker, n.x, n.y + 0.5);
    } else if (n.highlight) {
      // The border is a second cue for leadership, independent of colour.
      ctx.fillStyle = isLight ? '#fffdf5' : '#031211';
      const left = n.x - n.w / 2, top = n.y - n.h / 2;
      ctx.fillRect(left, top, n.w, n.h);
      ctx.strokeStyle = n.item.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = op * .72;
      ctx.strokeRect(left, top, n.w, n.h);
      ctx.globalAlpha = op;
      ctx.fillStyle = n.item.color;
      ctx.fillText(n.ticker, n.x, n.y + .5);
    } else {
      ctx.lineWidth = illuminated ? 4.5 : 3.2;
      ctx.strokeStyle = isLight ? 'rgba(251,248,240,0.9)' : 'rgba(4,13,9,0.88)';
      ctx.strokeText(n.ticker, n.x, n.y + 0.5);
      ctx.fillStyle = n.item.color;
      ctx.fillText(n.ticker, n.x, n.y + 0.5);
    }
    ctx.restore();

    // Start & End date callouts for spotlighted comet
    if (n.isSel && tNow >= .5) {
      const sPts = n.item.st;
      const sx0 = sx(sPts.x6[0]), sy0 = sy(sPts.y6[0]);
      const dStart = (rrg.dates[0] || '').slice(5);
      const dEnd = (rrg.dates[Math.min(rrg.dates.length - 1, Math.round(tNow))] || '').slice(5);
      ctx.save();
      ctx.font = `600 ${isMob ? 9.5 : 11}px "IBM Plex Mono", monospace`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = isLight ? '#fbf8f0' : '#040d09';
      ctx.fillStyle = brass;
      ctx.textAlign = sx0 <= n.ax ? 'right' : 'left';
      ctx.strokeText(dStart, sx0 + (sx0 <= n.ax ? -8 : 8), sy0);
      ctx.fillText(dStart, sx0 + (sx0 <= n.ax ? -8 : 8), sy0);

      ctx.fillStyle = isLight ? '#15261d' : '#f6ecd2';
      ctx.textAlign = sx0 <= n.ax ? 'left' : 'right';
      ctx.strokeText(dEnd, n.ax + (sx0 <= n.ax ? 12 : -12), n.ay + 15);
      ctx.fillText(dEnd, n.ax + (sx0 <= n.ax ? 12 : -12), n.ay + 15);
      ctx.restore();
    }

    if (isDesktop) {
      rrgEngine.hitTargets.push({
        ticker: n.ticker,
        x: n.ax, y: n.ay, r: Math.max(isMob ? 20 : 15, n.item.baseR + 8),
        lx: n.x - n.w / 2, ly: n.y - n.h / 2, lw: n.w, lh: n.h,
        curX: n.item.curX, curY: n.item.curY, st: n.item.st
      });
    }
  }
  if (!isDesktop) {
    // Keep every active meteor tappable on mobile even when crowded labels are tucked away.
    for (const it of activeItems) {
      const n = labelByTicker.get(it.st.ticker);
      rrgEngine.hitTargets.push({
        ticker: it.st.ticker,
        x: it.hx, y: it.hy, r: Math.max(20, it.baseR + 8),
        lx: n ? n.x - n.w / 2 : it.hx,
        ly: n ? n.y - n.h / 2 : it.hy,
        lw: n ? n.w : 0,
        lh: n ? n.h : 0,
        curX: it.curX, curY: it.curY, st: it.st
      });
    }
  }

  ctx.restore(); // end clip

  // 10. Floating Live Date HUD Badge (pinned cleanly to plot top-center)
  const dateIdx = Math.min(rrg.dates.length - 1, Math.max(0, Math.round(tNow)));
  const curDate = rrg.dates[dateIdx] || rrg.as_of;
  const hudText = `${curDate.slice(5)} (${weekdayZh(curDate)})`;
  ctx.save();
  ctx.font = `600 ${isMob ? 11 : 13}px "IBM Plex Mono", "Noto Sans TC", monospace`;
  const hudW = ctx.measureText(hudText).width + 32;
  const hudH = isMob ? 24 : 28;
  const hudX = padL + plotW / 2 - hudW / 2;
  const hudY = (padT - hudH) / 2;
  ctx.fillStyle = isLight ? 'rgba(255,253,247,0.92)' : 'rgba(5,16,12,0.88)';
  ctx.fillRect(hudX, hudY, hudW, hudH);
  ctx.strokeStyle = isLight ? 'rgba(140,106,34,0.45)' : 'rgba(205,180,119,0.52)';
  ctx.lineWidth = 1;
  ctx.strokeRect(hudX, hudY, hudW, hudH);
  // Live dot
  ctx.fillStyle = state.rrgPlaying ? (isLight ? '#187943' : '#8ddd9b') : brass;
  ctx.beginPath();
  ctx.arc(hudX + 12, hudY + hudH / 2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isLight ? '#15261d' : '#f0e6cb';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(hudText, hudX + 21, hudY + hudH / 2 + 0.5);
  ctx.restore();

  // Leave the plot clear of instructions and the date during full-range playback.
  if (desktop.matches && W > 750) {
    ctx.save();
    ctx.font = '500 11px "Noto Sans TC", sans-serif';
    ctx.fillStyle = tickCol;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('＋／− 縮放  ·  拖曳平移  ·  雙擊還原全景', padL, padT / 2);
    ctx.restore();
  }
  const clippedCount = visible.length - activeItems.length;
  if (clippedCount > 0) {
    ctx.save();
    ctx.font = `500 ${isMob ? 9.5 : 11}px "Noto Sans TC", sans-serif`;
    ctx.fillStyle = isLight ? '#a85e16' : '#dba15d';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${clippedCount} 隻標的在目前視窗外（雙擊還原）`, W - padR - 12, H - padB - 28);
    ctx.restore();
  }

  if (!desktop.matches) {
    const readout = document.getElementById('rrgReadout');
    const selected = activeItems.find(it => it.st.ticker === state.rrgSelected);
    const open = document.getElementById('rrgScreen').getAttribute('aria-pressed') === 'true';
    const info = !visible.length ? '呢個組合暫時冇股票，請更改篩選或重設'
      : selected ? `${selected.st.ticker}   ·   強度 ${selected.curX.toFixed(1)}   ·   動能 ${selected.curY.toFixed(1)}`
      : state.rrgSelected ? `${state.rrgSelected} 已超出畫面，點百分比還原視角`
      : open ? '單指拖動畫面  ·  雙指縮放  ·  點選流星鎖定'
      : visible.some(s => s.q1 === 'Leading') ? '有框為本期領先股  ·  點選鎖定  ·  全螢幕雙指縮放'
      : '點選流星鎖定  ·  開啟全螢幕後可拖動及雙指縮放';
    if (readout.textContent !== info) readout.textContent = info;
  }

  // Sync slider & date label cleanly
  const slider = document.getElementById('rrgSlider');
  const lbl = document.getElementById('rrgDateLabel');
  if (slider && (state.rrgPlaying || document.activeElement !== slider)) slider.value = String(Math.round(tNow * 100));
  if (lbl && lbl.textContent !== curDate) lbl.textContent = curDate;
}

function tickRrgLoop(ts) {
  if (!state.rrgPlaying) {
    state.rrgRaf = 0;
    return;
  }
  const rrg = state.report?.rrg;
  if (!rrg || rrg.status !== 'ready') {
    state.rrgRaf = 0;
    return;
  }
  if (!state.rrgLastTs) state.rrgLastTs = ts;
  const dt = Math.min(0.06, (ts - state.rrgLastTs) / 1000);
  state.rrgLastTs = ts;

  const maxPhase = Math.max(1, rrg.dates.length - 1);
  // 1x speed: ~0.55 trading days / sec (~9s per week) + 2.4s calm hold at final day
  const reverse = state.rrgDirection === -1;
  if (reverse ? state.rrgPhase <= 0 : state.rrgPhase >= maxPhase) {
    state.rrgHoldTimer += dt;
    if (state.rrgHoldTimer >= 2.4) {
      state.rrgHoldTimer = 0;
      state.rrgPhase = reverse ? maxPhase : 0;
    }
  } else {
    const next = state.rrgPhase + state.rrgDirection * dt * .56 * state.rrgSpeed;
    state.rrgPhase = Math.max(0, Math.min(maxPhase, next));
  }

  drawRrgFrame();
  state.rrgRaf = requestAnimationFrame(tickRrgLoop);
}

function startRrgLoop() {
  if (state.rrgRaf) return;
  state.rrgPlaying = true;
  state.rrgLastTs = 0;
  const btn = document.getElementById('rrgPlayBtn');
  if (btn) btn.textContent = '⏸ 暫停循環';
  if (document.hidden || !rrgEngine.onScreen) return;
  state.rrgRaf = requestAnimationFrame(tickRrgLoop);
}

function stopRrgLoop(updateState = true) {
  if (state.rrgRaf) {
    cancelAnimationFrame(state.rrgRaf);
    state.rrgRaf = 0;
  }
  if (updateState) {
    state.rrgPlaying = false;
    const btn = document.getElementById('rrgPlayBtn');
    if (btn) btn.textContent = '▶ 播放輪動';
  }
}

function hitTestRrg(canvasX, canvasY, touch = false) {
  // Give a direct tap on a label priority over the halo of a nearby stock.
  if (!desktop.matches) {
    const label = rrgEngine.hitTargets.find(t => t.lw && canvasX >= t.lx && canvasX <= t.lx + t.lw &&
      canvasY >= t.ly && canvasY <= t.ly + t.lh);
    if (label) return label;
  }
  if (touch) {
    let nearest = null, best = 21;
    for (const t of rrgEngine.hitTargets) {
      const dx = Math.max(0, t.lx - canvasX, canvasX - t.lx - t.lw);
      const dy = Math.max(0, t.ly - canvasY, canvasY - t.ly - t.lh);
      const dist = Math.min(Math.hypot(canvasX - t.x, canvasY - t.y), 2 * Math.hypot(dx, dy));
      if (dist < best) { best = dist; nearest = t; }
    }
    return nearest;
  }
  // Check top-most targets first
  for (let i = rrgEngine.hitTargets.length - 1; i >= 0; i--) {
    const t = rrgEngine.hitTargets[i];
    if (Math.hypot(canvasX - t.x, canvasY - t.y) <= t.r) return t;
    if (canvasX >= t.lx - 3 && canvasX <= t.lx + t.lw + 3 && canvasY >= t.ly - 3 && canvasY <= t.ly + t.lh + 3) {
      return t;
    }
  }
  return null;
}

function bindCanvasPointerEvents(canvas, rrg) {
  const tip = document.getElementById('rrgHoverTip');
  let dragging = false;
  let moved = false;
  let suppressClick = false;
  let dragStartX = 0, dragStartY = 0;
  let panStartX = 0, panStartY = 0;

  // Inline, leave swipes to the page. In the expanded view the canvas owns
  // the gesture. Rebase when a finger lifts so the next drag never jumps.
  const fingers = new Map();
  let gesture = null;
  const position = e => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const rebase = () => {
    gesture = fingers.size ? {
      start: [...fingers.values()], bounds: rrgEngine.bounds, zoom: state.rrgZoom || 1
    } : null;
  };
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    if (!fingers.size) suppressClick = false;
    tip.classList.remove('visible');
    state.rrgHovered = null;
    if (!canvas.closest('#observatory:is(:fullscreen,.expanded)') || fingers.size === 2) return;
    fingers.set(e.pointerId, position(e));
    if (fingers.size > 1) suppressClick = true;
    canvas.setPointerCapture(e.pointerId);
    rebase();
  });
  canvas.addEventListener('pointermove', e => {
    if (!gesture || !fingers.has(e.pointerId)) return;
    const p = position(e);
    const first = gesture.start[0];
    if (!suppressClick && Math.hypot(p.x - first.x, p.y - first.y) < 6) return;
    suppressClick = true;
    fingers.set(e.pointerId, p);
    const view = touchView(gesture.start, [...fingers.values()], rrgEngine.plotRect, gesture.bounds, gesture.zoom);
    state.rrgZoom = view.zoom;
    state.rrgPanX = view.panX;
    state.rrgPanY = view.panY;
    rrgEngine.labelPos.clear();
    rrgEngine.mobileVisible.clear();
    syncRrgZoomUI();
    drawRrgFrame();
  });
  const releaseFinger = e => {
    if (fingers.delete(e.pointerId)) rebase();
  };
  canvas.addEventListener('pointerup', releaseFinger);
  canvas.addEventListener('pointercancel', releaseFinger);
  canvas.addEventListener('lostpointercapture', releaseFinger);

  // Leave wheel events to the browser, including over the chart.
  canvas.addEventListener('dblclick', (e) => {
    e.preventDefault();
    resetRrgView();
    drawRrgFrame();
    drawRrgFrame();
  });

  // Mouse click-and-drag panning
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    suppressClick = false;
    dragging = true;
    moved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    panStartX = state.rrgPanX || 0;
    panStartY = state.rrgPanY || 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (dragging && rrgEngine.bounds && rrgEngine.plotRect) {
      const dxPx = e.clientX - dragStartX;
      const dyPx = e.clientY - dragStartY;
      if (!moved && Math.hypot(dxPx, dyPx) > 4) {
        moved = true;
        canvas.classList.add('is-dragging');
        tip?.classList.remove('visible');
      }
      if (moved) {
        const b = rrgEngine.bounds;
        const pr = rrgEngine.plotRect;
        state.rrgPanX = panStartX - (dxPx / pr.plotW) * (b.xHi - b.xLo);
        state.rrgPanY = panStartY + (dyPx / pr.plotH) * (b.yHi - b.yLo);
        rrgEngine.labelPos.clear();
        rrgEngine.mobileVisible.clear();
        drawRrgFrame();
        return;
      }
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = hitTestRrg(x, y);
    const nextHover = hit ? hit.ticker : null;
    if (nextHover !== state.rrgHovered) {
      state.rrgHovered = nextHover;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
      if (!state.rrgPlaying) drawRrgFrame();
    }
    if (tip) {
      if (hit) {
        const s = hit.st;
        tip.innerHTML = `<strong style="color:var(--accent);">${esc(s.ticker)}</strong> · ${esc(s.q1_zh)} · X ${hit.curX.toFixed(1)} / Y ${hit.curY.toFixed(1)} · 熱度 ${s.heat}`;
        const tx = Math.min(rect.width - 210, Math.max(10, x + 14));
        const ty = Math.max(10, y - 36);
        tip.style.left = `${tx}px`;
        tip.style.top = `${ty}px`;
        tip.classList.add('visible');
      } else {
        tip.classList.remove('visible');
      }
    }
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('is-dragging');
    if (moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 60);
    }
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('pointerleave', () => {
    if (dragging) return;
    state.rrgHovered = null;
    canvas.style.cursor = 'grab';
    tip?.classList.remove('visible');
    if (!state.rrgPlaying) drawRrgFrame();
  });

  canvas.addEventListener('click', (e) => {
    if (suppressClick) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const touch = !desktop.matches || e.pointerType === 'touch';
    const hit = hitTestRrg(x, y, touch);
    if (hit) {
      state.rrgSelected = state.rrgSelected === hit.ticker ? null : hit.ticker;
      if (touch && state.rrgSelected) stopRrgLoop();
    } else if (state.rrgSelected) {
      state.rrgSelected = null;
    }
    renderRrgDeck(rrg);
    drawRrgFrame();
  });
}

function renderRrgDeck(rrg) {
  syncRrgMenus(rrg);
  const teleWrap = document.getElementById('rrgTelemetryWrap');
  const downWrap = document.getElementById('rrgDownwardWrap');
  const ogWrap = document.getElementById('rrgOneGlanceWrap');
  if (!teleWrap || !ogWrap) return;

  const byTicker = Object.fromEntries(rrg.stocks.map((s) => [s.ticker, s]));
  const sel = state.rrgSelected ? byTicker[state.rrgSelected] : null;

  if (sel) {
    const spd = sel.speed != null ? `×${sel.speed.toFixed(1)}` : '—';
    const pathStr = rrg.dates.map((d, i) => `${d.slice(5)} ${Q_ZH[sel.qs[i]]}`).join(' → ');
    teleWrap.innerHTML = `
      <div class="tele-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div style="display:flex;align-items:baseline;gap:10px;">
            <strong class="numeric" style="font-size:22px;color:var(--accent);">${esc(sel.ticker)}</strong>
            <span class="numeric" style="font-size:12px;color:var(--muted);">熱度 ${sel.heat} · ${esc(sel.dir_arrow)}</span>
          </div>
          <span class="q-badge ${esc(sel.q1)}">${esc(sel.q1_zh)} ${esc(sel.q1)}</span>
        </div>
        <div style="font-size:14px;font-weight:700;">${esc(sel.summary)}</div>
        <div style="font-size:12px;color:var(--muted);margin-top:3px;">${esc(sel.note)}</div>
        <div class="tele-metrics">
          <div class="tele-cell"><small>強度 X / Δ1D</small><strong>${sel.x.toFixed(1)} <span class="${signClass(sel.dx1)}">(${sel.dx1 >= 0 ? '+' : ''}${sel.dx1.toFixed(1)})</span></strong></div>
          <div class="tele-cell"><small>動能 Y / Δ1D</small><strong>${sel.y.toFixed(1)} <span class="${signClass(sel.dy1)}">(${sel.dy1 >= 0 ? '+' : ''}${sel.dy1.toFixed(1)})</span></strong></div>
          <div class="tele-cell"><small>推進速度</small><strong>${spd}</strong></div>
        </div>
        <div class="numeric" style="font-size:11px;color:var(--muted);padding-top:8px;border-top:1px dashed var(--border-soft);white-space:normal;line-height:1.65;">
          6 日象限路徑：${esc(pathStr)}
          ${fileButton(sel.ticker)}
        </div>
      </div>`;
  } else {
    const qc = rrg.quadrant_counts || {};
    teleWrap.innerHTML = `
      <div class="tele-box" style="border-style:dashed;">
        <strong style="color:var(--accent);font-size:13.5px;">${icon('orbit')} 全局全景模式（${rrg.n_valid} 隻流星同步輪動中）</strong>
        <div class="tele-metrics" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:0;">
          <div class="tele-cell"><small>領先</small><strong class="positive">${qc.Leading || 0}</strong></div>
          <div class="tele-cell"><small>轉弱</small><strong>${qc.Weakening || 0}</strong></div>
          <div class="tele-cell"><small>改善</small><strong style="color:var(--accent);">${qc.Improving || 0}</strong></div>
          <div class="tele-cell"><small>落後</small><strong class="negative">${qc.Lagging || 0}</strong></div>
        </div>
      </div>`;
  }

  const groups = rrg.groups || {};
  const downArr = (groups.downward || []).map((t) => byTicker[t]).filter(Boolean);
  if (downWrap) {
    downWrap.innerHTML = `
      <div class="og-col-head" style="color:var(--muted);margin-top:6px;">
        <span>其餘回落 / 向下標的 (${downArr.length})</span>
        <span class="numeric" style="font-size:10px;">點選高亮大圖</span>
      </div>
      <div class="downward-rail">
        ${downArr.map((s) => `
          <button type="button" class="down-btn ${state.rrgSelected === s.ticker ? 'selected' : ''}" data-rrg-card="${esc(s.ticker)}">
            ${esc(s.ticker)} · ${esc(s.q1_zh)}
          </button>`).join('')}
      </div>`;
  }

  const renderGroupCol = (key) => {
    const arr = (groups[key] || []).map((t) => byTicker[t]).filter(Boolean);
    const gm = GROUP_META[key];
    return `
      <div class="og-col">
        <div class="og-col-head" style="color:${gm.color};">
          <span>${gm.label} (${arr.length})</span>
          <small class="numeric" style="font-size:9px;color:var(--muted);">${gm.en}</small>
        </div>
        ${arr.length ? arr.map((s) => `
          <button type="button" class="og-card-btn ${state.rrgSelected === s.ticker ? 'selected' : ''}" data-rrg-card="${esc(s.ticker)}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong class="numeric" style="font-size:14px;color:var(--accent);">${esc(s.ticker)} ${esc(s.dir_arrow)}</strong>
              <span class="q-badge ${esc(s.q1)}">${esc(s.q1_zh)}</span>
            </div>
            <div style="font-size:12.5px;margin-top:4px;color:var(--text);">${esc(s.summary)}</div>
            <div class="numeric" style="font-size:10.5px;color:var(--muted);margin-top:3px;white-space:normal;">${esc(s.note)}</div>
          </button>`).join('') : `<p class="muted" style="font-size:12px;padding:6px 2px;">今日無標的符合此組條件</p>`}
      </div>`;
  };

  ogWrap.innerHTML = `<div class="og-groups-grid">${renderGroupCol('strong')}${renderGroupCol('momentum')}${renderGroupCol('weak')}</div>`;

  document.querySelectorAll('[data-rrg-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.getAttribute('data-rrg-card');
      state.rrgSelected = state.rrgSelected === t ? null : t;
      const st = byTicker[t];
      if (st && state.rrgFilterGroup !== 'all' && state.rrgFilterGroup !== st.group) {
        state.rrgFilterGroup = 'all';
      }
      if (st && state.rrgFilterQuad !== 'all' && state.rrgFilterQuad !== st.q1) {
        state.rrgFilterQuad = 'all';
      }
      if (!rrgEngine.hitTargets.some(item => item.ticker === t)) resetRrgView();
      syncRrgFilterButtons();
      renderRrgDeck(rrg);
      drawRrgFrame();
    });
  });
}

// The file opens a specific sample or starts the existing player. The unselected
// panorama remains the initial state on every report.
function followMeteor(ticker, phase) {
  const rrg = state.report.rrg;
  const stock = rrg?.stocks?.find(s => s.ticker === ticker);
  if (!stock || rrg.status !== 'ready') return;
  if (state.rrgFilterGroup !== stock.group) state.rrgFilterGroup = 'all';
  if (state.rrgFilterQuad !== stock.q1) state.rrgFilterQuad = 'all';
  stopRrgLoop();
  resetRrgView();
  state.rrgSelected = ticker;
  state.rrgHovered = null;
  state.rrgHoldTimer = 0;
  state.rrgPhase = phase ?? (state.rrgDirection < 0 ? rrg.dates.length - 1 : 0);
  syncRrgFilterButtons();
  renderRrgDeck(rrg);
  drawRrgFrame();
  if (phase === null) startRrgLoop();
  const panel = document.getElementById('observatory');
  panel.tabIndex = -1;
  panel.focus({preventScroll:true});
  jumpToSection('sec-rrg', panel);
}

function syncRrgFilterButtons() {
  const rrg = state.report.rrg;
  if (state.rrgSelected && !getVisibleRrgStocks(rrg).some(s => s.ticker === state.rrgSelected)) {
    state.rrgSelected = null;
    renderRrgDeck(rrg);
  } else {
    syncRrgMenus(rrg);
  }
  document.querySelectorAll('[data-rrg-grp]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-rrg-grp') === state.rrgFilterGroup);
  });
  document.querySelectorAll('[data-rrg-quad]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-rrg-quad') === state.rrgFilterQuad);
  });
}

/* --------------------------------------------------------------------------
   Section 07: Multiverse Wire News
   -------------------------------------------------------------------------- */
function renderSectionNews(r) {
  const news = r.news || [];
  const cats = ['all', ...Array.from(new Set(news.map((n) => n.category)))];

  return `
    <section class="report-section" id="sec-news">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">07</span>
          <h2>多元宇宙重大新聞</h2>
        </div>
        <span class="daily-sec-code">MULTIVERSE WIRE 07 / TAP TO EXPAND IMPACT</span>
      </div>

      <div class="filter-controls">
        <div class="ctrl-group">
          ${cats.map((c) => `<button type="button" class="f-btn ${c === 'all' ? 'active' : ''}" data-news-cat="${esc(c)}">${c === 'all' ? `全部 (${news.length})` : esc(c)}</button>`).join('')}
        </div>
        <span class="muted" style="font-size:11.5px;">預設顯示標題與核心影響 · 點擊展開詳細市場分析</span>
      </div>

      <div class="news-stack" id="newsListWrap"></div>
    </section>`;
}

function openStory(index) {
  const item = state.report.news[index];
  if (!item) return;
  if (state.newsCat !== 'all' && state.newsCat !== item.category) {
    document.querySelector('[data-news-cat="all"]').click();
  }
  const card = document.querySelector(`[data-story-id="${index}"]`);
  if (!card) return;
  const trigger = card.querySelector('.news-trigger');
  if (!card.classList.contains('open')) trigger.click();
  trigger.focus({preventScroll:true});
  jumpToSection('sec-news', card);
}

function updateNewsUI() {
  const wrap = document.getElementById('newsListWrap');
  if (!wrap || !state.report?.news) return;
  const list = state.report.news.filter((n) => state.newsCat === 'all' || n.category === state.newsCat);

  wrap.innerHTML = list.map((n) => {
    const pills = (n.tickers || []).map((t) => {
      const cls = String(t.chg).startsWith('+') || t.chg === '利好' ? 'positive' : String(t.chg).startsWith('-') || String(t.chg).startsWith('−') ? 'negative' : '';
      const text = `${esc(t.sym)} <span class="${cls}">${esc(t.chg)}</span>`;
      const alias = {SPX:'^GSPC', DJI:'^DJI', IXIC:'^IXIC', VIX:'^VIX'}[t.sym] || t.sym;
      const action = archive.index(alias) ? `data-replay="${esc(alias)}"`
        : stockFile(state.report, t.sym) ? `data-dossier="${esc(t.sym)}"` : '';
      return action ? `<button type="button" class="news-sym-pill" ${action} aria-haspopup="dialog">${text} ↗</button>`
        : `<span class="news-sym-pill">${text}</span>`;
    }).join('');
    return `
      <article class="news-card ${state.expandAll ? 'open' : ''}" data-story-id="${state.report.news.indexOf(n)}">
        <div class="news-top">
          <span class="arch-tag">${esc(n.category)}</span>
          <div class="news-pills">${pills}</div>
        </div>
        <button type="button" class="news-trigger" aria-expanded="${state.expandAll ? 'true' : 'false'}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
            <h3 class="news-h3">${esc(n.headline)}</h3>
            <span class="acc-arrow" aria-hidden="true">▾</span>
          </div>
          <p style="font-size:13px;color:var(--muted);line-height:1.65;">${esc(n.summary)}</p>
        </button>
        <div class="news-body">
          <p>${esc(n.detail)}</p>
          <div class="news-impact"><strong style="color:var(--accent);">市場影響：</strong>${esc(n.impact)}</div>
        </div>
      </article>`;
  }).join('');

  wrap.querySelectorAll('.news-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.news-card');
      const next = !card.classList.contains('open');
      card.classList.toggle('open', next);
      btn.setAttribute('aria-expanded', String(next));
    });
  });
}

/* --------------------------------------------------------------------------
   Section 08: Upcoming Calendar & Nexus Catalysts
   -------------------------------------------------------------------------- */
function renderSectionUpcoming(r) {
  const u = r.upcoming || { calendar: [], earnings: {}, catalysts: [] };
  const calHtml = (u.calendar || []).map((ev) => {
    const isHi = ev.impact === 'high';
    const badge = isHi
      ? '<span class="impact-tag high"><i class="nexus-dot"></i>NEXUS · HIGH IMPACT</span>'
      : ev.impact === 'holiday'
        ? '<span class="impact-tag holiday">休市</span>'
        : '';
    return `
      <div class="cal-node ${isHi ? 'is-high' : ''}">
        <button type="button" class="calendar-star" aria-label="標記關注 ${esc(ev.date)} ${esc(ev.event)}" aria-pressed="false">${icon('star')}</button>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
          <span class="numeric" style="font-size:11.5px;color:var(--accent);">${esc(ev.date)} · ${esc(ev.time_hkt)}（${esc(ev.time_et)}）</span>
          ${badge}
        </div>
        <div style="font-weight:700;font-size:15px;">${esc(ev.event)}</div>
        <div style="font-size:12.5px;color:var(--muted);margin-top:3px;">${esc(ev.meta)}</div>
      </div>`;
  }).join('');

  const cats = (u.catalysts || []).map((c) => `
    <div class="catalyst-card">
      <h4>${esc(c.title)}</h4>
      <p style="font-size:13px;line-height:1.72;">${esc(c.body)}</p>
    </div>`).join('');

  return `
    <section class="report-section" id="sec-upcoming">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">08</span>
          <h2>明日 / 下週重點關注</h2>
        </div>
        <span class="daily-sec-code">SACRED PATH 08 / ${esc(u.window_label || 'HKT')}</span>
      </div>

      <div class="bento-two">
        <article class="panel daily-panel">
          <p class="panel-code">CALENDAR / ECONOMIC TELEMETRY</p>
          <div class="panel-heading calendar-heading">
            <h3>${icon('clock')} 經濟日曆</h3>
            <span class="source-tag">HKT / ET 雙時間</span>
            <button type="button" id="calendarFilter" hidden></button>
          </div>
          <div class="cal-timeline">${calHtml}</div>
        </article>

        <article class="panel daily-panel no-panel-glow">
          <p class="panel-code">NEXUS EVENTS / EARNINGS &amp; CATALYSTS</p>
          <div class="panel-heading">
            <h3>${icon('file')} 財報與關鍵催化劑</h3>
            <span class="source-tag">${esc(u.earnings?.status || '—')}</span>
          </div>
          <div class="funnel-box" style="margin-bottom:14px;border-color:var(--border);">
            <strong style="color:var(--accent);">重量級財報窗口</strong>
            <p style="font-size:13.5px;margin-top:4px;">${esc(u.earnings?.summary || '')}</p>
            ${u.earnings?.next_wave ? `<p style="font-size:12px;color:var(--muted);margin-top:4px;">⟶ ${esc(u.earnings.next_wave)}</p>` : ''}
          </div>
          ${cats}
        </article>
      </div>
    </section>`;
}

// Stars belong to this edition. Keep event names, dates and time together if
// a corrected report changes the ordering of its calendar.
function bindCalendar(report) {
  const filter = document.getElementById('calendarFilter');
  const stars = [...document.querySelectorAll('.calendar-star')];
  const storageKey = 'tva.calendar.' + report.report_date;
  const keys = (report.upcoming?.calendar || []).map(e => JSON.stringify([e.date, e.time_hkt, e.event]));
  let marked = new Set();
  let onlyMarked = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) marked = new Set(saved.filter(key => keys.includes(key)));
  } catch { /* Still usable in private browsing. */ }

  function sync() {
    if (!marked.size) onlyMarked = false;
    stars.forEach((star, i) => {
      const on = marked.has(keys[i]);
      star.setAttribute('aria-pressed', String(on));
      star.title = on ? '取消標記' : '標記關注';
      star.closest('.cal-node').hidden = onlyMarked && !on;
    });
    filter.hidden = !marked.size;
    filter.previousElementSibling.hidden = !!marked.size;
    filter.textContent = onlyMarked ? '顯示全部 (' + keys.length + ')' :
      '只看標記 (' + marked.size + ')';
    document.querySelectorAll('[data-jump="sec-upcoming"]').forEach(item => {
      item.classList.toggle('has-stars', marked.size > 0);
    });
  }
  filter.addEventListener('click', () => { onlyMarked = !onlyMarked; sync(); });
  stars.forEach((star, i) => star.addEventListener('click', () => {
    const key = keys[i];
    if (marked.has(key)) marked.delete(key);
    else marked.add(key);
    try {
      if (marked.size) localStorage.setItem(storageKey, JSON.stringify([...marked]));
      else localStorage.removeItem(storageKey);
    } catch { /* Storage is optional. */ }
    sync();
    if (onlyMarked && !marked.has(key)) filter.focus({preventScroll:true});
  }));
  sync();
}

/* --------------------------------------------------------------------------
   Event Wiring & Scroll Spy
   -------------------------------------------------------------------------- */
function bindSectionEvents() {
  bindCalendar(state.report);
  document.querySelectorAll('.acc-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.acc-item');
      const next = !item.classList.contains('open');
      item.classList.toggle('open', next);
      btn.setAttribute('aria-expanded', String(next));
    });
  });

  updateMag9UI();

  document.querySelectorAll('[data-heat-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-heat-theme');
      state.heatTheme = state.heatTheme === id ? null : id;
      updateHeatUI();
    });
  });
  document.querySelectorAll('[data-heat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.heatFilter = btn.getAttribute('data-heat-filter');
      document.querySelectorAll('[data-heat-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      updateHeatUI();
    });
  });
  const heatSortBtn = document.getElementById('heatSortBtn');
  heatSortBtn?.addEventListener('click', () => {
    state.heatSort = state.heatSort === 'heat' ? 'pct' : 'heat';
    heatSortBtn.textContent = state.heatSort === 'heat' ? '排序：熱度 ↓' : '排序：漲跌幅 ↓';
    updateHeatUI();
  });
  document.getElementById('heatSearch')?.addEventListener('input', (e) => {
    state.heatQuery = e.target.value;
    updateHeatUI();
  });
  updateHeatUI();

  document.querySelectorAll('[data-sec-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sectorMode = btn.getAttribute('data-sec-mode');
      document.querySelectorAll('[data-sec-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      updateSectorsUI();
    });
  });
  updateSectorsUI();

  // RRG Controls
  const rrg = state.report?.rrg;
  for (const [attribute, key] of [['data-rrg-grp', 'rrgFilterGroup'], ['data-rrg-quad', 'rrgFilterQuad']]) {
    document.querySelectorAll(`[${attribute}]`).forEach(btn => {
      btn.addEventListener('click', () => {
        state[key] = btn.getAttribute(attribute);
        resetRrgView();
        syncRrgFilterButtons();
        drawRrgFrame();
      });
    });
  }
  document.getElementById('rrgZoomBtn')?.addEventListener('click', () => {
    resetRrgView(!state.rrgZoomCore);
    drawRrgFrame();
  });
  document.getElementById('rrgZoomIn')?.addEventListener('click', () => zoomRrg(state.rrgZoom * 1.28));
  document.getElementById('rrgZoomOut')?.addEventListener('click', () => zoomRrg(state.rrgZoom / 1.28));
  document.getElementById('rrgZoomReset')?.addEventListener('click', () => {
    resetRrgView();
    drawRrgFrame();
  });
  document.getElementById('rrgClearSel')?.addEventListener('click', () => {
    state.rrgSelected = null;
    state.rrgFilterGroup = 'all';
    state.rrgFilterQuad = 'all';
    resetRrgView();
    syncRrgFilterButtons();
    if (rrg) renderRrgDeck(rrg);
    drawRrgFrame();
  });
  document.getElementById('rrgPlayBtn')?.addEventListener('click', () => {
    if (state.rrgPlaying) {
      stopRrgLoop(true);
    } else {
      startRrgLoop();
    }
  });
  document.querySelectorAll('[data-rrg-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.rrgSpeed = Number(btn.getAttribute('data-rrg-speed')) || 1;
      document.querySelectorAll('[data-rrg-speed]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  document.getElementById('rrgSlider')?.addEventListener('input', (e) => {
    stopRrgLoop(true);
    state.rrgPhase = Number(e.target.value) / 100;
    state.rrgHoldTimer = 0;
    drawRrgFrame();
  });

  initRrgCanvas();

  // Responsive canvas resize (rAF-debounced to avoid ResizeObserver loop warning)
  if (typeof ResizeObserver !== 'undefined') {
    if (rrgEngine.ro) {
      rrgEngine.ro.disconnect();
      rrgEngine.ro = null;
    }
    const wrap = document.getElementById('rrgCanvasWrap');
    if (wrap) {
      let lastW = Math.round(wrap.clientWidth), lastH = wrap.clientHeight;
      let roRaf = 0;
      const ro = new ResizeObserver(() => {
        const w = Math.round(wrap.clientWidth);
        if (w && (w !== lastW || wrap.clientHeight !== lastH)) {
          lastH = wrap.clientHeight;
          lastW = w;
          if (roRaf) cancelAnimationFrame(roRaf);
          roRaf = requestAnimationFrame(() => {
            roRaf = 0;
            rrgEngine.labelPos.clear();
            rrgEngine.mobileVisible.clear();
            resizeRrgCanvas();
            drawRrgFrame();
          });
        }
      });
      ro.observe(wrap);
      rrgEngine.ro = ro;
    }
  }

  // News
  document.querySelectorAll('[data-news-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.newsCat = btn.getAttribute('data-news-cat');
      document.querySelectorAll('[data-news-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      updateNewsUI();
    });
  });
  updateNewsUI();
}

let scrollSpy;
function setupScrollSpy() {
  scrollSpy?.abort();
  scrollSpy = new AbortController();
  const sections = [...document.querySelectorAll('#dashboard .report-section')];
  // Observe the artwork itself. Opening a long commentary should not keep
  // the effects running once the reader has scrolled past its heading.
  if ('IntersectionObserver' in window) {
    const scenes = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle('in-view', entry.isIntersecting);
    });
    document.querySelectorAll('#dashboard .chapter-art, #dashboard .dispatch-hero').forEach(art => scenes.observe(art));
    scrollSpy.signal.addEventListener('abort', () => scenes.disconnect(), { once: true });
  }
  const bar = document.getElementById('dailyJumpbar');
  const line = document.getElementById('readingLine');
  let queued = false;
  const sync = () => {
    queued = false;
    const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const progress = Math.max(0, Math.min(1, window.scrollY / distance));
    line.style.transform = `translateX(${(progress - 1) * 100}%)`;
    if (Date.now() < jumpLockUntil || !sections.length) return;
    const edge = Math.max(bar.offsetHeight + 60, Math.min(240, innerHeight * .32));
    const end = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const current = end ? sections.at(-1) :
      sections.findLast(section => section.getBoundingClientRect().top <= edge) || sections[0];
    if (!document.querySelector(`#sectionNav .active[data-jump="${current.id}"]`)) setActiveJump(current.id);
  };
  const queue = () => {
    if (!queued) requestAnimationFrame(sync);
    queued = true;
  };
  for (const type of ['scroll', 'resize']) {
    window.addEventListener(type, queue, { passive: true, signal: scrollSpy.signal });
  }
  window.addEventListener('scrollend', () => { jumpLockUntil = 0; queue(); }, { signal: scrollSpy.signal });
  if ('ResizeObserver' in window) {
    const size = new ResizeObserver(queue);
    size.observe(document.getElementById('dashboard'));
    scrollSpy.signal.addEventListener('abort', () => size.disconnect(), {once:true});
  }
  setActiveJump(sections[0]?.id);
  sync();
}

boot();
