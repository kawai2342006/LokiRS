/* TVA Financial Intelligence Portal Hub — Live Dual-Division Telemetry Loader */

const $ = (sel) => document.querySelector(sel);

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtPct(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
}

function cls(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '';
  return Number(v) > 0 ? 'positive' : Number(v) < 0 ? 'negative' : '';
}

function syncThemeLabel() {
  const cur = document.documentElement.dataset.theme || 'dark';
  const lbl = $('#portal-theme-label');
  const btn = $('#portal-theme-toggle');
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

async function loadRsTelemetry() {
  try {
    const res = await fetch(`./data/home.json?v=${Date.now()}`);
    if (!res.ok) throw new Error('home.json unavailable');
    const home = await res.json();
    const asOf = home.asOf || home.stockAsOf || '—';
    const tag = $('#rs-asof-tag');
    if (tag) tag.textContent = `AS OF ${asOf}`;

    const rows = home.rows || [];
    const spy = rows.find((r) => r.symbol === 'SPY');
    const top1 = rows[0];
    const validN = home.meta?.currentCount ?? rows.length;
    const univN = home.meta?.universeCount ?? 32;

    const spyPrice = spy?.price != null ? `$${Number(spy.price).toFixed(2)}` : '—';
    const spy1d = spy?.absolute?.['1'];
    const topName = top1 ? top1.name : '—';
    const top20d = top1?.excess?.['20'];

    const wrap = $('#rs-telemetry');
    if (wrap) {
      wrap.innerHTML = `
        <div class="portal-metric">
          <span>基準 SPY</span>
          <strong class="numeric">${esc(spyPrice)}</strong>
          <small class="${cls(spy1d)}">1D ${esc(fmtPct(spy1d))}</small>
        </div>
        <div class="portal-metric">
          <span>跨市場最強</span>
          <strong>${esc(topName)}</strong>
          <small class="${cls(top20d)}">20D ${esc(fmtPct(top20d))}</small>
        </div>
        <div class="portal-metric">
          <span>資產覆蓋</span>
          <strong class="numeric">${esc(validN)} / ${esc(univN)}</strong>
          <small>596 美股池</small>
        </div>`;
    }
    return asOf;
  } catch (err) {
    const tag = $('#rs-asof-tag');
    if (tag) tag.textContent = 'LIVE ARCHIVE';
    return null;
  }
}

async function loadTvaTelemetry() {
  try {
    const idxRes = await fetch(`./tva/data/index.json?v=${Date.now()}`);
    if (!idxRes.ok) throw new Error('tva index unavailable');
    const manifest = await idxRes.json();
    const latest = manifest.latest || manifest.reports?.[0]?.date;
    if (!latest) throw new Error('no latest report');

    const repRes = await fetch(`./tva/data/${encodeURIComponent(latest)}.json?v=${Date.now()}`);
    if (!repRes.ok) throw new Error('report unavailable');
    const rep = await repRes.json();

    const tag = $('#tva-asof-tag');
    if (tag) tag.textContent = `№ ${rep.issue_no || '—'} · ${rep.report_date}`;

    const hText = $('#tva-headline-text');
    const sText = $('#tva-summary-text');
    if (hText) hText.textContent = rep.headline || '每日美股走勢分析';
    if (sText) sText.textContent = rep.summary_one_liner || '';

    const spx = (rep.indices || []).find((i) => i.symbol === '^GSPC' || String(i.name).includes('S&P'));
    const ndx = (rep.indices || []).find((i) => i.symbol === '^IXIC' || String(i.name).includes('納斯達克'));
    const rrg = rep.rrg;
    const rrgText = rrg?.status === 'ready' ? `${rrg.n_valid}/${rrg.n_list} 已合併` : '待 05:55 更新';
    const rrgSub = rrg?.status === 'ready' ? `領先 ${rrg.quadrant_counts?.Leading ?? 0} · 改善 ${rrg.quadrant_counts?.Improving ?? 0}` : 'Futu Top20';

    const wrap = $('#tva-telemetry');
    if (wrap) {
      wrap.innerHTML = `
        <div class="portal-metric">
          <span>S&amp;P 500</span>
          <strong class="numeric">${esc(spx?.close || '—')}</strong>
          <small class="${cls(spx?.pct)}">${esc(fmtPct(spx?.pct))}</small>
        </div>
        <div class="portal-metric">
          <span>納斯達克</span>
          <strong class="numeric">${esc(ndx?.close || '—')}</strong>
          <small class="${cls(ndx?.pct)}">${esc(fmtPct(ndx?.pct))}</small>
        </div>
        <div class="portal-metric">
          <span>互動 RRG 圖</span>
          <strong class="numeric ${rrg?.status === 'ready' ? 'positive' : ''}">${esc(rrgText)}</strong>
          <small>${esc(rrgSub)}</small>
        </div>`;
    }
    return rep.report_date;
  } catch (err) {
    const tag = $('#tva-asof-tag');
    if (tag) tag.textContent = 'DAILY DISPATCH';
    return null;
  }
}

async function boot() {
  initTheme();
  const [rsDate, tvaDate] = await Promise.all([loadRsTelemetry(), loadTvaTelemetry()]);
  const dateStr = tvaDate || rsDate || '2026';
  const topDate = $('#portal-date');
  const syncDate = $('#portal-sync-date');
  const syncNote = $('#portal-sync-note');
  if (topDate) topDate.textContent = dateStr.replace(/-/g, '.');
  if (syncDate) syncDate.textContent = `最新交易日 ${dateStr}`;
  if (syncNote) {
    syncNote.textContent = `情報局 ${rsDate || '—'} · 財經日報 ${tvaDate || '—'}`;
  }
}

boot();
