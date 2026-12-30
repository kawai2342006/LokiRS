/* Minimal Portal Hub — Theme Sync & Subtle Latest Date Chips */

const $ = (sel) => document.querySelector(sel);

function syncThemeLabel() {
  const cur = document.documentElement.dataset.theme || 'dark';
  const lbl = $('#portal-theme-label');
  const icon = document.querySelector('#portal-theme-toggle .theme-icon');
  const btn = $('#portal-theme-toggle');
  if (icon) icon.textContent = cur === 'light' ? '☾' : '☀';
  if (lbl) lbl.textContent = cur === 'light' ? '檔案暗黑' : '淺色報紙';
  if (btn) btn.setAttribute('aria-pressed', String(cur === 'light'));
}

function initTheme() {
  syncThemeLabel();
  const btn = $('#portal-theme-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || 'dark';
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tva_theme_mode', next); } catch (e) {}
    syncThemeLabel();
  });
}

async function loadDateChips() {
  try {
    const res = await fetch(`./data/home.json?v=${Date.now()}`);
    if (res.ok) {
      const home = await res.json();
      const d = home.asOf || home.stockAsOf;
      if (d && $('#rs-asof-tag')) $('#rs-asof-tag').textContent = d;
      if (d && $('#portal-date')) $('#portal-date').textContent = d.replace(/-/g, '.');
    }
  } catch (e) {}

  try {
    const res = await fetch(`./tva/data/index.json?v=${Date.now()}`);
    if (res.ok) {
      const manifest = await res.json();
      const top = manifest.reports?.[0];
      if (top && $('#tva-asof-tag')) {
        $('#tva-asof-tag').textContent = top.issue_no ? `№ ${top.issue_no} · ${top.date}` : top.date;
      }
      if (top?.date && $('#portal-date')) $('#portal-date').textContent = top.date.replace(/-/g, '.');
    }
  } catch (e) {}
}

function initBranchingNexus() {
  const nexus = $('#portalNexus');
  if (!nexus) return;
  document.querySelectorAll('.portal-visual-card[data-branch]').forEach((card) => {
    const side = card.getAttribute('data-branch');
    const cls = side === 'left' ? 'hover-left' : 'hover-right';
    const onEnter = () => {
      nexus.classList.remove('hover-left', 'hover-right');
      nexus.classList.add(cls);
    };
    const onLeave = () => {
      nexus.classList.remove(cls);
    };
    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointerleave', onLeave);
    card.addEventListener('focus', onEnter);
    card.addEventListener('blur', onLeave);
  });
}

initTheme();
initBranchingNexus();
loadDateChips();
