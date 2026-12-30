/* ==========================================================================
   TVA 財經日報 · LokiRS-Grade Interactive Daily Dispatch Controller
   - Fixed smooth jump scrolling (top jumpbar + floating bookmarks dock + hash)
   - Full-width large SVG RRG chart with bottom telemetry & One-Glance deck
   - Dark TVA Obsidian & Brass (default) + Archival Paper Light mode
   ========================================================================== */

const Q_ZH = { Leading: '領先', Weakening: '轉弱', Improving: '改善', Lagging: '落後' };
const GROUP_META = {
  strong:   { label: '01 有力',     en: 'STRONG LEADING', color: 'var(--positive)' },
  momentum: { label: '02 動能先行', en: 'MOMENTUM FIRST', color: 'var(--accent)' },
  weak:     { label: '03 力度轉弱', en: 'DECELERATING',   color: 'var(--amber)' },
  downward: { label: '回落 / 向下', en: 'PULLBACK',       color: 'var(--muted)' }
};

const RRG_PALETTE = [
  '#8ddd9b', '#e6bc6e', '#6cc0eb', '#f18a73', '#b89af8',
  '#56d4c4', '#f2a44c', '#ee82ab', '#92de76', '#83acf8',
  '#e5a56d', '#6ecdb7', '#da91d8', '#b0d16b', '#f27e7e',
  '#6db8dd', '#d9be6c', '#91a9ea', '#82dbae', '#e8997e'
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
  rrgFilterGroup: 'all',
  rrgFilterQuad: 'all',
  rrgSelected: null,
  rrgZoomCore: false,
  rrgStep: 5,
  rrgPlaying: false,
  rrgTimer: null,
  newsCat: 'all'
};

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

/* --------------------------------------------------------------------------
   Bulletproof Smooth Section Jump & Active State
   -------------------------------------------------------------------------- */
let jumpLockUntil = 0;

function setActiveJump(id) {
  const nav = document.getElementById('sectionNav');
  document.querySelectorAll('#sectionNav .jump-btn, #daily-bookmarks button').forEach((btn) => {
    const match = btn.getAttribute('data-jump') === id;
    btn.classList.toggle('active', match);
    // Scroll ONLY the horizontal jumpbar container — NEVER call scrollIntoView() which cancels window.scrollTo!
    if (match && nav && btn.closest('#sectionNav')) {
      const targetLeft = btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2;
      nav.scrollLeft = Math.max(0, targetLeft);
    }
  });
}

function jumpToSection(targetId) {
  if (!targetId) return;
  jumpLockUntil = Date.now() + 850;
  if (targetId === 'page-top') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setActiveJump('page-top');
    return;
  }
  const target = document.getElementById(targetId);
  if (!target) return;
  const bar = document.getElementById('dailyJumpbar');
  const offset = (bar ? bar.getBoundingClientRect().height : 54) + 14;
  const top = target.getBoundingClientRect().top + window.scrollY - offset;
  setActiveJump(targetId);
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  try {
    window.history.replaceState(null, '', `#${targetId}`);
  } catch (e) {}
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
   Top Controls & Theme Sync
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

function initHeaderControls() {
  syncThemeUI();
  bindJumpControls();

  document.getElementById('themeToggle')?.addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || 'dark';
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tva_theme_mode', next); } catch (e) {}
    syncThemeUI();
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
}

/* --------------------------------------------------------------------------
   Data Loader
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

    // Honor deep-link hash (e.g. daily.html#sec-rrg) after DOM mounts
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
  stopRrgPlayback();
  const res = await fetch(`./tva/data/${encodeURIComponent(date)}.json?v=${Date.now()}`);
  if (!res.ok) throw new Error(`找不到 ${date} 日報檔案`);
  const report = await res.json();
  applyReport(report);
}

function applyReport(report) {
  state.report = report;
  state.magSelected = report.mag9?.stocks?.[0]?.ticker || null;
  state.heatTheme = null;
  state.heatFilter = 'all';
  state.heatQuery = '';
  state.rrgFilterGroup = 'all';
  state.rrgFilterQuad = 'all';
  state.rrgZoomCore = false;
  state.rrgStep = (report.rrg?.dates?.length || 6) - 1;
  const g = report.rrg?.groups || {};
  state.rrgSelected = g.strong?.[0] || g.momentum?.[0] || g.weak?.[0] || report.rrg?.stocks?.[0]?.ticker || null;
  state.newsCat = 'all';

  document.title = `TVA 財經日報 · ${report.report_date}`;
  const topDate = document.getElementById('daily-archive-date');
  if (topDate) topDate.textContent = `${report.report_date.replace(/-/g, '.')} · № ${report.issue_no || '—'}`;
  const syncLbl = document.getElementById('daily-sync-label');
  if (syncLbl) {
    syncLbl.textContent = report.rrg?.status === 'ready'
      ? `JOB A + JOB C RRG 已合併 · ${report.updated_at_hkt || ''}`
      : 'JOB A 日報已發布 · 等待 05:55 RRG 更新';
  }
  const footStamp = document.getElementById('daily-footer-stamp');
  if (footStamp) footStamp.textContent = `ARCHIVE № ${report.issue_no || '—'} · UPDATED ${report.updated_at_hkt || report.report_date}`;

  renderAll(report);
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
  enhanceTimelineRule();
  bindSectionEvents();
  setupScrollSpy();
}

function enhanceTimelineRule() {
  const svg = document.querySelector('#dashboard .timeline-rule svg');
  if (!svg || svg.dataset.enhanced) return;
  svg.dataset.enhanced = 'true';
  const ns = 'http://www.w3.org/2000/svg';
  const mainP = svg.querySelector('.timeline-main');
  const branchP = svg.querySelector('.timeline-branch');
  if (branchP) {
    const eb = document.createElementNS(ns, 'path');
    eb.setAttribute('d', branchP.getAttribute('d') || '');
    eb.setAttribute('class', 'timeline-energy-branch');
    branchP.insertAdjacentElement('afterend', eb);
  }
  if (mainP) {
    const em = document.createElementNS(ns, 'path');
    em.setAttribute('d', mainP.getAttribute('d') || '');
    em.setAttribute('class', 'timeline-energy-main');
    mainP.insertAdjacentElement('afterend', em);
  }
  svg.querySelectorAll('circle').forEach((node) => {
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', node.getAttribute('cx') || '0');
    ring.setAttribute('cy', node.getAttribute('cy') || '0');
    ring.setAttribute('r', '3.2');
    ring.setAttribute('class', 'timeline-pulse-ring');
    svg.appendChild(ring);
  });
}

/* --------------------------------------------------------------------------
   Hero Masthead + Living Sacred Timeline + Verdict + 4 KPIs + Macro Pulse
   -------------------------------------------------------------------------- */
function renderHero(r) {
  const kpis = (r.indices || []).map((idx) => {
    const isGood = idx.inverted ? idx.pct < 0 : idx.pct >= 0;
    const toneCls = isGood ? 'positive' : 'negative';
    const arrow = idx.pct > 0 ? '▲' : idx.pct < 0 ? '▼' : '·';
    return `
      <div class="daily-kpi-tile tilt-card">
        <div class="kpi-top-row">
          <span class="kpi-label">${esc(idx.name)}</span>
          <span class="kpi-pct-tag ${toneCls}">${arrow} ${esc(fmtPct(idx.pct))}</span>
        </div>
        <div class="kpi-big-num">${esc(idx.close)}</div>
        <div class="kpi-sub-row">
          <span class="${toneCls}">${esc(idx.points)} pt</span>
          <span>${esc(idx.symbol)}</span>
        </div>
        ${idx.note ? `<div class="kpi-foot-note">${esc(idx.note)}</div>` : ''}
      </div>`;
  }).join('');

  const pulse = (r.macro_pulse || []).map((p) => {
    const cls = p.tone === 'up' ? 'positive' : p.tone === 'down' ? 'negative' : '';
    return `
      <span class="macro-chip">
        <span class="mc-lb">${esc(p.label)}</span>
        <span class="mc-val">${esc(p.value)}</span>
        <span class="mc-dt ${cls}">${esc(p.delta)}</span>
      </span>`;
  }).join('');

  const rrgReady = r.rrg?.status === 'ready';

  return `
    <div class="page-heading">
      <div>
        <p class="eyebrow">
          <span class="file-tab">LEAD / № ${esc(r.issue_no || '—')}</span>
          <span>${esc(r.kicker || '時間線審判 · THE SACRED TIMELINE')}</span>
        </p>
        <h1>${esc(r.headline || '每日美股走勢分析')} <span>· ${esc(r.report_date_hk || r.report_date)}</span></h1>
        <p class="page-subtitle">由 Mobius 財經組每日自動整理收市結構、板塊流向、富途熱度與互動 RRG 相對強弱輪動軌跡。</p>
      </div>
      <div class="snapshot-meta">
        <span class="meta-kicker">EDITION TELEMETRY</span>
        <span>${esc(r.report_date_hk || r.report_date)}</span>
        <div>
          <span class="status-dot ${rrgReady ? '' : 'warning'}"></span>
          <span>${rrgReady ? `RRG ${r.rrg.n_valid}/${r.rrg.n_list} 已合併` : '待 05:55 RRG 合併'}</span>
        </div>
      </div>
    </div>

    <div class="timeline-rule" aria-hidden="true">
      <svg viewBox="0 0 1200 38" preserveAspectRatio="none">
        <path class="timeline-grid" d="M0 8h1200M0 19h1200M0 30h1200M150 0v38M450 0v38M750 0v38M1050 0v38"/>
        <path class="timeline-branch" d="M0 24h250c50 0 50-14 100-14h185c50 0 50 20 100 20h215c45 0 45-12 90-12h260"/>
        <path class="timeline-main" d="M0 24h620c55 0 55-17 110-17h180c50 0 50 17 100 17h190"/>
        <circle cx="250" cy="24" r="2.8"/><circle cx="730" cy="7" r="2.8"/><circle cx="1010" cy="24" r="2.8"/>
      </svg>
      <span>MOBIUS DAILY DISPATCH / SACRED TIMELINE</span>
    </div>

    <div class="daily-hero-verdict">
      <div class="verdict-meta">
        <span>☕ MOBIUS 一句總結 · EXECUTIVE VERDICT</span>
        <span>30-SEC BRIEF</span>
      </div>
      <p class="verdict-text">${esc(r.summary_one_liner)}</p>
    </div>

    <div class="daily-kpi-strip">${kpis}</div>
    ${pulse ? `<div class="macro-pulse-bar">${pulse}</div>` : ''}`;
}

/* --------------------------------------------------------------------------
   Section 01: Market Internals & NQ100 Breadth (Excluded from Judgement)
   -------------------------------------------------------------------------- */
function renderSectionOverview(r) {
  const items = (r.market_commentary || []).map((c, i) => `
    <div class="acc-item ${i === 0 ? 'open' : ''}">
      <button type="button" class="acc-trigger" aria-expanded="${i === 0 ? 'true' : 'false'}">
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
            <h3>💬 大市情緒與核心拆解</h3>
            <span class="source-tag">點擊標題展開理據</span>
          </div>
          <div class="lead-copy-box">${esc(r.market_sentiment)}</div>
          <div class="acc-stack">${items}</div>
        </article>

        <aside class="panel daily-panel breadth-panel-box">
          <p class="panel-code">TELEMETRY / BREADTH MONITOR</p>
          <div class="panel-heading">
            <h3>🌐 市場寬度與動能</h3>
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
   Section 02: MAG9 Surveillance
   -------------------------------------------------------------------------- */
function renderSectionMag9(r) {
  const m = r.mag9 || { stocks: [], commentary: [] };
  const commItems = (m.commentary || []).map((c) => `
    <div class="acc-item">
      <button type="button" class="acc-trigger" aria-expanded="false">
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
        <span class="daily-sec-code">SURVEILLANCE 02 / CLICK ROW TO INSPECT</span>
      </div>

      <article class="panel daily-panel">
        <div class="toolbar-row">
          <span class="arch-tag">${esc(m.summary_stat || 'MAG9')}</span>
          <span class="muted" style="font-size:11.5px;">點擊表頭可按收市 / 今日 / 5日排序 · 點擊任何一行查看單股點評</span>
        </div>
        <div class="mag-table-wrap" id="mag9TableWrap"></div>
        <div id="mag9Spotlight"></div>
        <div style="margin-top:18px;">
          <div class="panel-heading" style="margin-bottom:12px;">
            <h3>💬 MAG9 整體觀察（${(m.commentary || []).length} 點）</h3>
            <span class="source-tag">按需展開</span>
          </div>
          <div class="acc-stack">${commItems}</div>
        </div>
      </article>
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
            <td><span class="sym-tag">${esc(s.ticker)}</span> <span style="margin-left:8px;font-weight:600;">${esc(s.name)}</span></td>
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
        <span class="spotlight-badge">${esc(cur.ticker)}</span>
        <div>
          <strong style="color:var(--text);">${esc(cur.name)}（$${Number(cur.close).toFixed(2)} · 今日 <span class="${signClass(cur.chg_1d)}">${esc(fmtPct(cur.chg_1d))}</span> · 5日 <span class="${signClass(cur.chg_5d)}">${esc(fmtPct(cur.chg_5d))}</span>）</strong>
          <p style="margin-top:4px;font-size:13.5px;line-height:1.75;color:var(--text);opacity:.92;">${esc(cur.note || '暫無單股點評。')}</p>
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

  wrap.querySelectorAll('[data-mag-row]').forEach((tr) => {
    tr.addEventListener('click', () => {
      state.magSelected = tr.getAttribute('data-mag-row');
      updateMag9UI();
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

      <article class="panel daily-panel">
        <div class="panel-heading">
          <h3>🔥 熱度主題標籤（點選自動亮燈對應標的）</h3>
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
            <input type="search" id="heatSearch" class="daily-search" placeholder="搜尋代號或名稱…">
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
        <span class="heat-rank">${String(s.rank).padStart(2, '0')}</span>
        <div style="min-width:0;">
          <div style="display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;">
            <strong style="font-size:14px;">${esc(s.name)}</strong>
            <span class="numeric" style="font-size:11.5px;color:var(--muted);">${esc(s.ticker)}</span>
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

      <article class="panel daily-panel">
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
          <div style="display:flex;align-items:baseline;gap:8px;white-space:nowrap;">
            <span class="numeric" style="color:var(--accent);font-weight:600;width:44px;">${esc(s.ticker)}</span>
            <span style="font-size:13px;">${esc(s.name)}</span>
          </div>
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
          <div style="display:flex;align-items:baseline;gap:8px;white-space:nowrap;">
            <span class="numeric" style="color:var(--accent);font-weight:600;width:44px;">${esc(s.ticker)}</span>
            <span style="font-size:13px;">${esc(s.name)}</span>
          </div>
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
   Section 05: Unusual Volume Screener
   -------------------------------------------------------------------------- */
function renderSectionMovers(r) {
  const uv = r.unusual_volume || { movers: [], commentary: [] };
  const hasMovers = (uv.movers || []).length > 0;

  let bodyHtml = '';
  if (hasMovers) {
    bodyHtml = `
      <div class="bento-two" style="margin-bottom:14px;">
        ${uv.movers.map((m) => {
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
            </div>`;
        }).join('')}
      </div>`;
  } else {
    const rej = uv.rejected_spotlight;
    const steps = (uv.funnel_steps || []).map((st) => `
      <div class="funnel-box">
        <div class="panel-code" style="margin-bottom:4px;">${esc(st.stage)}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">${esc(st.rule)}</div>
        <div style="font-size:13.5px;font-weight:700;">${esc(st.result)}</div>
      </div>`).join('');

    const nears = (uv.near_misses || []).map((nm) =>
      `<span class="macro-chip"><strong class="numeric">${esc(nm.ticker)}</strong><span class="numeric positive">${esc(nm.chg)}</span><span style="color:var(--muted);">RVOL ${esc(nm.rvol)} · ${esc(nm.note)}</span></span>`
    ).join('');

    bodyHtml = `
      <div class="stale-alert" style="justify-content:space-between;flex-wrap:wrap;padding:12px 15px;">
        <div style="display:flex;align-items:baseline;gap:14px;">
          <span class="numeric" style="font-size:30px;font-weight:600;line-height:1;">0</span>
          <div>
            <div style="font-weight:700;font-size:14.5px;color:var(--text);">今日 0 隻符合買盤主導爆量條件</div>
            <div style="font-size:11.5px;color:var(--muted);">${esc(uv.stage_label || '')}</div>
          </div>
        </div>
        ${uv.streak_zero_days ? `<span class="arch-tag">連續第 ${uv.streak_zero_days} 日零命中（${(uv.streak_dates || []).join(' / ')}）</span>` : ''}
      </div>

      <div class="funnel-grid">${steps}</div>

      ${rej ? `
        <div class="funnel-box" style="margin-bottom:14px;border-color:var(--border);">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <span class="arch-tag" style="color:var(--negative);border-color:var(--negative);">收位門檻攔截示範</span>
              <strong class="numeric" style="margin-left:8px;font-size:15px;">${esc(rej.ticker)}</strong>
              <span class="numeric positive" style="margin-left:6px;">${esc(rej.chg)}</span>
              <span class="numeric" style="margin-left:8px;color:var(--muted);">RVOL ${esc(rej.rvol)} · 市值 ${esc(rej.mcap)}</span>
            </div>
            <strong class="numeric negative">收位 ${rej.close_pos}% &lt; 50% 門檻</strong>
          </div>
          <div class="close-gauge"><div class="close-gauge-pass"></div><div class="close-gauge-pin" style="left:${rej.close_pos}%;background:var(--negative);"></div></div>
          <div class="numeric" style="display:flex;justify-content:space-between;font-size:10px;color:var(--muted);">
            <span>0% 日內低位</span>
            <span>50% 買盤主導門檻 ⟶ 通過區</span>
            <span>100% 日內高位</span>
          </div>
          <p style="font-size:13px;margin-top:9px;">${esc(rej.reason)}</p>
          ${nears ? `<div class="macro-pulse-bar" style="margin:12px 0 0;">${nears}</div>` : ''}
        </div>` : ''}`;
  }

  const commBody = (uv.commentary || []).map((line) => `<p style="margin-bottom:7px;">• ${esc(line)}</p>`).join('');

  return `
    <section class="report-section" id="sec-movers">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">05</span>
          <h2>成交量異常個股篩選</h2>
        </div>
        <span class="daily-sec-code">ANOMALIES 05 / TWO-STAGE LONG-ONLY FUNNEL</span>
      </div>

      <article class="panel daily-panel">
        ${bodyHtml}
        <div class="acc-item">
          <button type="button" class="acc-trigger" aria-expanded="false">
            <span class="acc-head-left">
              <span class="arch-tag">篩選點評</span>
              <span class="acc-title">為何今日不應強行在 Section 5 湊數？（${(uv.commentary || []).length} 點）</span>
            </span>
            <span class="acc-arrow" aria-hidden="true">▾</span>
          </button>
          <div class="acc-body">${commBody}</div>
        </div>
      </article>
    </section>`;
}

/* --------------------------------------------------------------------------
   Section 06: MASSIVE FULL-WIDTH RRG CHART + BOTTOM CONTROL & TELEMETRY DECK
   -------------------------------------------------------------------------- */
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
          <h3 style="color:var(--accent);margin-bottom:8px;">🔄 等待 Job C（05:55 HKT）自動合併 RRG 數據</h3>
          <p class="muted" style="font-size:13px;">運算完成後會自動更新至同一網址，無需更換連結。</p>
        </article>
      </section>`;
  }

  const qc = rrg.quadrant_counts || {};
  const grps = rrg.groups || {};

  return `
    <section class="report-section" id="sec-rrg">
      <div class="daily-sec-head">
        <div class="daily-sec-head-left">
          <span class="section-number">06</span>
          <h2>RRG 相對強弱輪動圖 &amp; 一圖流</h2>
        </div>
        <span class="daily-sec-code">RRG V5 MERGED / ${esc(rrg.list_name)} vs ${esc(rrg.benchmark)} · ${rrg.n_valid}/${rrg.n_list}</span>
      </div>

      <!-- FULL-WIDTH LARGE RRG CANVAS PANEL -->
      <article class="panel rrg-full-chart-panel">
        <div class="rrg-toolbar">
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
            <button type="button" class="f-btn" id="rrgZoomBtn" title="放大核心叢集區域，避免極端槓桿股壓縮中心">🔍 聚焦中心</button>
            <button type="button" class="f-btn" id="rrgClearSel">重設選取</button>
          </div>
        </div>

        <div class="rrg-canvas-frame" id="rrgSvgWrap"></div>

        <div class="rrg-playback-bar">
          <button type="button" class="button" id="rrgPlayBtn" style="min-height:32px;padding:4px 13px;">▶ 播放 6 日輪動</button>
          <input type="range" id="rrgSlider" class="rrg-slider" min="0" max="${(rrg.dates.length || 6) - 1}" value="${state.rrgStep}" aria-label="6 日輪動時間軸">
          <span class="rrg-date-readout" id="rrgDateLabel">${esc(rrg.dates[state.rrgStep] || rrg.as_of)}</span>
        </div>

        ${rrg.mobius_note ? `
          <div class="theme-callout" style="margin:14px 0 0;">
            <strong style="color:var(--accent);">🧭 Mobius 跨組點評：</strong>${esc(rrg.mobius_note)}
          </div>` : ''}
      </article>

      <!-- BOTTOM CONTROL & TELEMETRY DECK (BELOW THE LARGE CHART) -->
      <div class="rrg-bottom-deck">
        <article class="panel daily-panel">
          <p class="panel-code">SELECTED VARIANT / LIVE TELEMETRY</p>
          <div class="panel-heading">
            <h3>🎯 單股遙測讀數</h3>
            <span class="source-tag">點擊圖上或右方卡片切換</span>
          </div>
          <div id="rrgTelemetryWrap"></div>
          <div id="rrgDownwardWrap"></div>
          ${(rrg.skipped || []).length ? `
            <div class="ref-only-note">
              ⚠ 跳過：${rrg.skipped.map((sk) => `<strong>${esc(sk.ticker)}</strong>（${esc(sk.reason)}）`).join('、')}；榜單與 Section 3 同源，僅因歷史交易日不足未入圖。
            </div>` : ''}
        </article>

        <article class="panel daily-panel">
          <p class="panel-code">ONE-GLANCE CONTROL DECK / CLICK TO SPOTLIGHT</p>
          <div class="panel-heading">
            <h3>🧭 一圖流三組控制台</h3>
            <span class="source-tag">${esc(rrg.headline)}</span>
          </div>
          <div id="rrgOneGlanceWrap"></div>
        </article>
      </div>
    </section>`;
}

function updateRrgUI() {
  const rrg = state.report?.rrg;
  if (!rrg || rrg.status !== 'ready') return;
  renderRrgSvg(rrg);
  renderRrgDeck(rrg);
  const lbl = document.getElementById('rrgDateLabel');
  const slider = document.getElementById('rrgSlider');
  if (lbl) lbl.textContent = rrg.dates[state.rrgStep] || rrg.as_of;
  if (slider) slider.value = String(state.rrgStep);
}

function renderRrgSvg(rrg) {
  const wrap = document.getElementById('rrgSvgWrap');
  if (!wrap) return;

  // HUGE full-width SVG canvas for crystal-clear readability
  const isMobile = window.innerWidth <= 700;
  const W = isMobile ? 680 : 1160;
  const H = isMobile ? 540 : 600;
  const padL = 62, padR = 32, padT = 30, padB = 48;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const step = state.rrgStep;

  const visible = rrg.stocks.filter((s) => {
    if (state.rrgFilterGroup !== 'all' && s.group !== state.rrgFilterGroup) return false;
    if (state.rrgFilterQuad !== 'all' && s.q1 !== state.rrgFilterQuad) return false;
    return true;
  });

  const boundPool = visible.length ? visible : rrg.stocks;
  let spanX = 6, spanY = 6;
  if (state.rrgZoomCore && state.rrgFilterGroup === 'all' && state.rrgFilterQuad === 'all') {
    const dxs = boundPool.map((s) => Math.abs(s.x - 100)).sort((a, b) => a - b);
    const dys = boundPool.map((s) => Math.abs(s.y - 100)).sort((a, b) => a - b);
    const p85x = dxs[Math.min(dxs.length - 1, Math.floor(dxs.length * 0.85))] || 8;
    const p85y = dys[Math.min(dys.length - 1, Math.floor(dys.length * 0.85))] || 10;
    spanX = Math.max(p85x * 1.45, 7);
    spanY = Math.max(p85y * 1.45, 9);
  } else {
    let minX = 96, maxX = 104, minY = 96, maxY = 104;
    boundPool.forEach((s) => {
      s.x6.forEach((v) => { if (v < minX) minX = v; if (v > maxX) maxX = v; });
      s.y6.forEach((v) => { if (v < minY) minY = v; if (v > maxY) maxY = v; });
    });
    spanX = Math.max(maxX - 100, 100 - minX, 4) * 1.15;
    spanY = Math.max(maxY - 100, 100 - minY, 4) * 1.16;
  }

  const xLo = 100 - spanX, xHi = 100 + spanX;
  const yLo = 100 - spanY, yHi = 100 + spanY;
  const sx = (x) => padL + ((x - xLo) / (xHi - xLo)) * plotW;
  const sy = (y) => padT + ((yHi - y) / (yHi - yLo)) * plotH;
  const cx = sx(100), cy = sy(100);

  const colorMap = {};
  rrg.stocks.forEach((s, i) => { colorMap[s.ticker] = RRG_PALETTE[i % RRG_PALETTE.length]; });

  const items = visible.map((s) => {
    const pts = [];
    for (let i = 0; i <= step; i++) pts.push([sx(s.x6[i]), sy(s.y6[i])]);
    const [hx, hy] = pts[pts.length - 1];
    const inView = hx >= padL - 2 && hx <= W - padR + 2 && hy >= padT - 2 && hy <= H - padB + 2;
    return { s, pts, hx, hy, inView };
  }).filter((it) => it.inView || it.s.ticker === state.rrgSelected);

  // Force-repulsion label layout with generous spacing on large canvas
  const nodes = items.map((it, idx) => {
    const w = it.s.ticker.length * 8.4 + 14;
    const h = 19;
    const ang = ((idx * 137.5) % 360) * Math.PI / 180;
    return {
      ticker: it.s.ticker,
      ax: it.hx, ay: it.hy,
      x: it.hx + Math.cos(ang) * 22,
      y: it.hy + Math.sin(ang) * 18,
      w, h
    };
  });

  for (let iter = 0; iter < 48; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      a.x += (a.ax - a.x) * 0.04;
      a.y += (a.ay - a.y) * 0.04;
      const dxa = a.x - a.ax, dya = a.y - a.ay;
      const distA = Math.hypot(dxa, dya) || 0.1;
      if (distA < 18) {
        a.x += (dxa / distA) * 3;
        a.y += (dya / distA) * 3;
      }
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const ox = (a.w + b.w) * 0.56 - Math.abs(a.x - b.x);
        const oy = (a.h + b.h) * 0.62 - Math.abs(a.y - b.y);
        if (ox > 0 && oy > 0) {
          if (ox < oy) {
            const push = ox * 0.52;
            const dir = a.x < b.x ? -1 : 1;
            a.x += dir * push; b.x -= dir * push;
          } else {
            const push = oy * 0.52;
            const dir = a.y < b.y ? -1 : 1;
            a.y += dir * push; b.y -= dir * push;
          }
        }
      }
      a.x = Math.max(padL + a.w / 2 + 6, Math.min(W - padR - a.w / 2 - 6, a.x));
      a.y = Math.max(padT + 32, Math.min(H - padB - 24, a.y));
    }
  }
  const labelMap = Object.fromEntries(nodes.map((n) => [n.ticker, n]));
  const ordered = [...items].sort((a, b) => (a.s.ticker === state.rrgSelected ? 1 : b.s.ticker === state.rrgSelected ? -1 : 0));

  const trailsSvg = ordered.map(({ s, pts, hx, hy }) => {
    const col = colorMap[s.ticker];
    const isSel = state.rrgSelected === s.ticker;
    const dim = state.rrgSelected && !isSel;
    const op = dim ? 0.14 : (isSel ? 1 : 0.92);
    const poly = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const lb = labelMap[s.ticker];
    const distLbl = Math.hypot(lb.x - hx, lb.y - hy);

    const dots = pts.slice(0, -1).map((p, idx) =>
      `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${isSel ? 4.2 : 2.6}" fill="${col}" opacity="${(0.36 + idx * 0.12).toFixed(2)}"/>`
    ).join('');

    let arrowTip = '';
    if (pts.length >= 2) {
      const [px0, py0] = pts[pts.length - 2];
      const ang = Math.atan2(hy - py0, hx - px0);
      const len = isSel ? 11 : 8.5;
      const x1 = hx - len * Math.cos(ang - 0.48), y1 = hy - len * Math.sin(ang - 0.48);
      const x2 = hx - len * Math.cos(ang + 0.48), y2 = hy - len * Math.sin(ang + 0.48);
      arrowTip = `<polygon points="${hx.toFixed(1)},${hy.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="${col}" pointer-events="none"/>`;
    }

    let selDates = '';
    if (isSel && pts.length >= 2) {
      const [sx0, sy0] = pts[0];
      const dStart = (rrg.dates[0] || '').slice(5);
      const dEnd = (rrg.dates[pts.length - 1] || '').slice(5);
      const startLeft = sx0 <= hx;
      selDates = `
        <text x="${(sx0 + (startLeft ? -10 : 10)).toFixed(1)}" y="${(sy0 + 4).toFixed(1)}" text-anchor="${startLeft ? 'end' : 'start'}" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace" fill="var(--accent)" paint-order="stroke" stroke="var(--deep)" stroke-width="3">${esc(dStart)}</text>
        <text x="${(hx + (startLeft ? 12 : -12)).toFixed(1)}" y="${(hy + 18).toFixed(1)}" text-anchor="${startLeft ? 'start' : 'end'}" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace" fill="var(--text)" paint-order="stroke" stroke="var(--deep)" stroke-width="3">${esc(dEnd)}</text>`;
    }

    const leader = distLbl > 20
      ? `<line x1="${hx.toFixed(1)}" y1="${hy.toFixed(1)}" x2="${lb.x.toFixed(1)}" y2="${lb.y.toFixed(1)}" stroke="${col}" stroke-width="1" stroke-dasharray="2 2" opacity="${isSel ? 0.88 : 0.48}"/>`
      : '';

    return `
      <g class="rrg-node" data-rrg-pick="${esc(s.ticker)}" data-ticker="${esc(s.ticker)}" style="cursor:pointer;opacity:${op};transition:opacity .18s ease;" pointer-events="all">
        ${pts.length > 1 ? `<polyline points="${poly}" fill="none" stroke="${col}" stroke-width="${isSel ? 3.5 : 2.1}" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
        ${dots}
        ${leader}
        ${isSel ? `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="13" fill="${col}" opacity="0.22"/>` : ''}
        <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${isSel ? 6 : 4.2}" fill="${col}" stroke="var(--deep)" stroke-width="1.4"/>
        ${arrowTip}
        <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="16" fill="transparent"/>
        <rect x="${(lb.x - lb.w / 2).toFixed(1)}" y="${(lb.y - 13).toFixed(1)}" width="${lb.w.toFixed(1)}" height="18" fill="var(--panel)" opacity="${isSel ? 0.96 : 0.84}" stroke="${isSel ? col : 'rgba(205,180,119,0.22)'}" stroke-width="${isSel ? 1.4 : 0.8}"/>
        <text x="${lb.x.toFixed(1)}" y="${(lb.y + 0.5).toFixed(1)}" text-anchor="middle" font-size="${isSel ? 13 : 11.5}" font-weight="${isSel ? 700 : 600}" font-family="IBM Plex Mono, monospace" fill="${isSel ? 'var(--text)' : col}">${esc(s.ticker)}</text>
        ${selDates}
      </g>`;
  }).join('');

  const stepTick = spanX > 16 ? 5 : spanX > 7 ? 2 : 1;
  let gridSvg = '';
  for (let v = Math.ceil(xLo / stepTick) * stepTick; v <= xHi; v += stepTick) {
    if (Math.abs(v - 100) < 0.01) continue;
    const gx = sx(v);
    gridSvg += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${H - padB}" stroke="var(--border-soft)" stroke-width="1"/>`;
    gridSvg += `<text x="${gx.toFixed(1)}" y="${H - padB + 18}" text-anchor="middle" font-size="11" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${v.toFixed(0)}</text>`;
  }
  const stepTickY = spanY > 16 ? 5 : spanY > 7 ? 2 : 1;
  for (let v = Math.ceil(yLo / stepTickY) * stepTickY; v <= yHi; v += stepTickY) {
    if (Math.abs(v - 100) < 0.01) continue;
    const gy = sy(v);
    gridSvg += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="var(--border-soft)" stroke-width="1"/>`;
    gridSvg += `<text x="${padL - 10}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="11" font-family="IBM Plex Mono, monospace" fill="var(--muted)">${v.toFixed(0)}</text>`;
  }

  const clippedCount = visible.length - items.length;
  const zoomNote = clippedCount > 0
    ? `<text x="${W - padR - 12}" y="${H - padB - 32}" text-anchor="end" font-size="11" fill="var(--amber)">已聚焦中心區（${clippedCount} 隻極端標的在視窗外，點「全景視圖」還原）</text>`
    : '';

  wrap.innerHTML = `
    <svg class="rrg-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="RRG 相對強弱輪動圖">
      <defs><clipPath id="rrgPlotClip"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath></defs>
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent" data-rrg-clear="1"/>
      <rect x="${cx.toFixed(1)}" y="${padT}" width="${Math.max(0, W - padR - cx).toFixed(1)}" height="${Math.max(0, cy - padT).toFixed(1)}" fill="var(--q-lead-bg)" data-rrg-clear="1"/>
      <rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${Math.max(0, W - padR - cx).toFixed(1)}" height="${Math.max(0, H - padB - cy).toFixed(1)}" fill="var(--q-weak-bg)" data-rrg-clear="1"/>
      <rect x="${padL}" y="${padT}" width="${Math.max(0, cx - padL).toFixed(1)}" height="${Math.max(0, cy - padT).toFixed(1)}" fill="var(--q-impr-bg)" data-rrg-clear="1"/>
      <rect x="${padL}" y="${cy.toFixed(1)}" width="${Math.max(0, cx - padL).toFixed(1)}" height="${Math.max(0, H - padB - cy).toFixed(1)}" fill="var(--q-lagg-bg)" data-rrg-clear="1"/>
      ${gridSvg}
      <line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${H - padB}" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.82"/>
      <line x1="${padL}" y1="${cy.toFixed(1)}" x2="${W - padR}" y2="${cy.toFixed(1)}" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.82"/>
      <text x="${cx.toFixed(1)}" y="${H - padB + 18}" text-anchor="middle" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace" fill="var(--accent)">100</text>
      <text x="${padL - 10}" y="${(cy + 4).toFixed(1)}" text-anchor="end" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace" fill="var(--accent)">100</text>
      <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="var(--border)" stroke-width="1.2"/>

      <text x="${W - padR - 14}" y="${padT + 22}" text-anchor="end" font-size="13" font-weight="700" fill="var(--q-lead)" opacity="0.92">領先 LEADING</text>
      <text x="${W - padR - 14}" y="${H - padB - 12}" text-anchor="end" font-size="13" font-weight="700" fill="var(--q-weak)" opacity="0.92">轉弱 WEAKENING</text>
      <text x="${padL + 14}" y="${padT + 22}" text-anchor="start" font-size="13" font-weight="700" fill="var(--q-impr)" opacity="0.92">改善 IMPROVING</text>
      <text x="${padL + 14}" y="${H - padB - 12}" text-anchor="start" font-size="13" font-weight="700" fill="var(--q-lagg)" opacity="0.92">落後 LAGGING</text>
      ${zoomNote}

      <text x="${padL + plotW / 2}" y="${H - 10}" text-anchor="middle" font-size="12" fill="var(--muted)">RS-Ratio 相對強度（vs ${esc(rrg.benchmark)}）→</text>
      <text x="18" y="${padT + plotH / 2}" text-anchor="middle" font-size="12" fill="var(--muted)" transform="rotate(-90 18 ${padT + plotH / 2})">RS-Momentum 相對動能 ↑</text>

      <g clip-path="url(#rrgPlotClip)">${trailsSvg}</g>
    </svg>`;

  wrap.querySelectorAll('[data-rrg-pick]').forEach((g) => {
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = g.getAttribute('data-rrg-pick');
      state.rrgSelected = state.rrgSelected === t ? null : t;
      updateRrgUI();
    });
  });

  wrap.querySelectorAll('[data-rrg-clear]').forEach((rect) => {
    rect.addEventListener('click', () => {
      if (state.rrgSelected) {
        state.rrgSelected = null;
        updateRrgUI();
      }
    });
  });
}

function renderRrgDeck(rrg) {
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
        </div>
      </div>`;
  } else {
    teleWrap.innerHTML = `
      <div class="tele-box" style="border-style:dashed;">
        <strong style="color:var(--accent);font-size:13.5px;">💡 點選上方輪動圖或右方任何一圖流卡片</strong>
        <p style="font-size:12.5px;color:var(--muted);margin-top:5px;">即刻在上方全寬大圖單獨亮起該股 6 日軌跡，並顯示即時強度、動能、推進速度與 6 日象限路徑。</p>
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
        syncRrgFilterButtons();
      }
      if (st && state.rrgFilterQuad !== 'all' && state.rrgFilterQuad !== st.q1) {
        state.rrgFilterQuad = 'all';
        syncRrgFilterButtons();
      }
      updateRrgUI();
    });
  });
}

function syncRrgFilterButtons() {
  document.querySelectorAll('[data-rrg-grp]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-rrg-grp') === state.rrgFilterGroup);
  });
  document.querySelectorAll('[data-rrg-quad]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-rrg-quad') === state.rrgFilterQuad);
  });
}

function stopRrgPlayback() {
  if (state.rrgTimer) {
    clearInterval(state.rrgTimer);
    state.rrgTimer = null;
  }
  state.rrgPlaying = false;
  const btn = document.getElementById('rrgPlayBtn');
  if (btn) btn.textContent = '▶ 播放 6 日輪動';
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

function updateNewsUI() {
  const wrap = document.getElementById('newsListWrap');
  if (!wrap || !state.report?.news) return;
  const list = state.report.news.filter((n) => state.newsCat === 'all' || n.category === state.newsCat);

  wrap.innerHTML = list.map((n) => {
    const pills = (n.tickers || []).map((t) => {
      const cls = String(t.chg).startsWith('+') || t.chg === '利好' ? 'positive' : String(t.chg).startsWith('-') || String(t.chg).startsWith('−') ? 'negative' : '';
      return `<span class="news-sym-pill">${esc(t.sym)} <span class="${cls}">${esc(t.chg)}</span></span>`;
    }).join('');
    return `
      <article class="news-card ${state.expandAll ? 'open' : ''}">
        <button type="button" class="news-trigger" aria-expanded="${state.expandAll ? 'true' : 'false'}">
          <div class="news-top">
            <span class="arch-tag">${esc(n.category)}</span>
            <div class="news-pills">${pills}</div>
          </div>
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
      ? '<span class="impact-tag high">HIGH IMPACT</span>'
      : ev.impact === 'holiday'
        ? '<span class="impact-tag holiday">休市</span>'
        : '';
    return `
      <div class="cal-node ${isHi ? 'is-high' : ''}">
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
          <div class="panel-heading">
            <h3>🏦 經濟日曆</h3>
            <span class="source-tag">HKT / ET 雙時間</span>
          </div>
          <div class="cal-timeline">${calHtml}</div>
        </article>

        <article class="panel daily-panel">
          <p class="panel-code">NEXUS EVENTS / EARNINGS &amp; CATALYSTS</p>
          <div class="panel-heading">
            <h3>💰 財報與關鍵催化劑</h3>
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

/* --------------------------------------------------------------------------
   Event Wiring & Scroll Spy
   -------------------------------------------------------------------------- */
function bindSectionEvents() {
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

  document.querySelectorAll('[data-rrg-grp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.rrgFilterGroup = btn.getAttribute('data-rrg-grp');
      syncRrgFilterButtons();
      updateRrgUI();
    });
  });
  document.querySelectorAll('[data-rrg-quad]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.rrgFilterQuad = btn.getAttribute('data-rrg-quad');
      syncRrgFilterButtons();
      updateRrgUI();
    });
  });
  const zoomBtn = document.getElementById('rrgZoomBtn');
  zoomBtn?.addEventListener('click', () => {
    state.rrgZoomCore = !state.rrgZoomCore;
    zoomBtn.classList.toggle('active', state.rrgZoomCore);
    zoomBtn.textContent = state.rrgZoomCore ? '🌐 全景視圖' : '🔍 聚焦中心';
    updateRrgUI();
  });
  document.getElementById('rrgClearSel')?.addEventListener('click', () => {
    state.rrgSelected = null;
    state.rrgFilterGroup = 'all';
    state.rrgFilterQuad = 'all';
    state.rrgZoomCore = false;
    if (zoomBtn) {
      zoomBtn.classList.remove('active');
      zoomBtn.textContent = '🔍 聚焦中心';
    }
    syncRrgFilterButtons();
    updateRrgUI();
  });
  document.getElementById('rrgSlider')?.addEventListener('input', (e) => {
    stopRrgPlayback();
    state.rrgStep = Number(e.target.value);
    updateRrgUI();
  });
  const playBtn = document.getElementById('rrgPlayBtn');
  if (playBtn && state.report?.rrg?.dates?.length) {
    const maxStep = state.report.rrg.dates.length - 1;
    playBtn.addEventListener('click', () => {
      if (state.rrgPlaying) {
        stopRrgPlayback();
        return;
      }
      state.rrgPlaying = true;
      playBtn.textContent = '⏸ 暫停播放';
      if (state.rrgStep >= maxStep) state.rrgStep = 0;
      updateRrgUI();
      state.rrgTimer = setInterval(() => {
        if (state.rrgStep >= maxStep) {
          stopRrgPlayback();
          return;
        }
        state.rrgStep += 1;
        updateRrgUI();
      }, 780);
    });
  }
  updateRrgUI();

  document.querySelectorAll('[data-news-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.newsCat = btn.getAttribute('data-news-cat');
      document.querySelectorAll('[data-news-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      updateNewsUI();
    });
  });
  updateNewsUI();

  // Re-render responsive SVG viewBox smoothly if crossing 700px breakpoint
  let lastMob = window.innerWidth <= 700;
  window.addEventListener('resize', () => {
    const curMob = window.innerWidth <= 700;
    if (curMob !== lastMob) {
      lastMob = curMob;
      updateRrgUI();
    }
  }, { passive: true });
}

function setupScrollSpy() {
  const ids = ['sec-overview', 'sec-mag9', 'sec-heat', 'sec-sectors', 'sec-movers', 'sec-rrg', 'sec-news', 'sec-upcoming'];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const io = new IntersectionObserver((entries) => {
    if (Date.now() < jumpLockUntil) return;
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        setActiveJump(entry.target.id);
      }
    });
  }, { rootMargin: '-90px 0px -60% 0px', threshold: 0.04 });

  sections.forEach((sec) => io.observe(sec));
}

boot();
