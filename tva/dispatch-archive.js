// Only observations belonging to this edition can enter the replay or stock file.
const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const priceFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = n => Number.isFinite(n) ? priceFormat.format(n) : '—';

export function indexSeries(indices = []) {
  return indices.flatMap(index => {
    const dates = index.spark_dates, closes = index.sparkline;
    if (!Array.isArray(dates) || !Array.isArray(closes) || dates.length !== closes.length) return [];
    if (!dates.every((d,i) => isoDay.test(d) && (!i || d > dates[i-1]))) return [];
    const start = Math.max(0, dates.length - 21);
    const points = dates.slice(start).map((date, i) => {
      const k = start + i;
      const close = closes[k], prev = closes[k-1];
      if (!Number.isFinite(close)) return {date};
      const change = k === dates.length-1 && Number.isFinite(index.pct) ? index.pct :
        Number.isFinite(prev) && prev > 0 ? (close/prev-1)*100 : null;
      return {date, close, change};
    });
    return points.filter(p => Number.isFinite(p.close)).length >= 2 ? [{index, points}] : [];
  });
}

export function plotCurve(points) {
  const valid = points.filter(p => Number.isFinite(p.close)).map(p => p.close);
  const low = Math.min(...valid), high = Math.max(...valid);
  const span = high - low;
  const samples = points.map((p,i) => ({
    x: i * 100 / (points.length - 1),
    y: !Number.isFinite(p.close) ? null : span ? 90 - (p.close-low)*80/span : 50
  }));
  const runs = [];
  samples.forEach(({x,y}, i) => {
    if (y === null) return;
    if (!i || samples[i-1].y === null) runs.push([]);
    runs.at(-1).push(`${(x*6).toFixed(2)},${(y*2).toFixed(2)}`);
  });
  return {low, high, samples, runs};
}

export function stockFile(report, ticker) {
  const find = stocks => stocks?.find(s => s.ticker === ticker);
  const mag = find(report.mag9?.stocks);
  const hot = find(report.futu_heat?.stocks);
  const mover = find(report.unusual_volume?.movers);
  const rrg = report.rrg?.status === 'ready' && find(report.rrg.stocks);
  if (!ticker || !(mag || hot || mover || rrg)) return null;
  const news = (report.news || []).filter(n => n.tickers?.some(t => t.sym === ticker));
  const stops = rrg && Array.isArray(report.rrg.dates) ? report.rrg.dates.flatMap((date, i) =>
    isoDay.test(date) && Number.isFinite(rrg.x6?.[i]) && Number.isFinite(rrg.y6?.[i]) && rrg.qs?.[i]
      ? [{date, phase:i, quadrant:rrg.qs[i]}] : []) : [];
  return {ticker, mag, hot, mover, rrg, news, stops};
}

export function createDispatchArchive({esc, fmtPct, signClass, icon, logo, quadrants, follow, readNews}) {
  const dialog = document.getElementById('reportArchive');
  const content = dialog.querySelector('.archive-content');
  const header = dialog.querySelector('#archiveTitle');
  const serial = dialog.querySelector('.archive-serial');
  const close = dialog.querySelector('.archive-close');
  const change = (n, inverted = false) => Number.isFinite(n)
    ? `<b class="${signClass(inverted ? -n : n)}">${fmtPct(n)}</b>` : '<b>—</b>';
  const shortDate = date => date.slice(5).replace('-', '/');
  let report, series = [], active, date;

  function show(title, category, markup) {
    header.textContent = title;
    serial.textContent = `${category}  /  № ${report.issue_no || report.report_date}`;
    content.innerHTML = markup;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  function openIndex(symbol) {
    active = series.find(s => s.index.symbol === symbol);
    if (!active) return;
    date = active.points.at(-1).date;
    show('指數時間線', 'TIME REPLAY', `
      <div class="replay-tabs" role="group" aria-label="選擇走勢">
        ${series.map(s => `<button type="button" data-series="${esc(s.index.symbol)}">
          <span>${esc(s.index.name)}</span><strong></strong><span class="tab-change"></span>
        </button>`).join('')}
      </div>
      <div class="replay-label">
        <strong></strong><span>每日收市 · 1D 變幅</span>
      </div>
      <div class="replay-graph" tabindex="0" role="slider" aria-valuemin="1" aria-label="選擇交易日">
        <div class="replay-plot">
          <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true"></svg>
          <i class="time-pin" aria-hidden="true"></i>
        </div>
        <span class="axis-high"></span><span class="axis-low"></span>
        <span class="axis-start"></span><span class="axis-end"></span>
      </div>
      <div class="date-stepper">
        <button type="button" data-step="-1" aria-label="上一個交易日">‹</button>
        <time></time>
        <button type="button" data-step="1" aria-label="下一個交易日">›</button>
        <button type="button" data-latest>最新</button>
      </div>
      <p class="replay-hint">左右掃走勢線回看同日市況 · 點指數切換走勢</p>`);
    const graph = content.querySelector('.replay-graph');
    const plot = graph.querySelector('.replay-plot');
    let curve, position;

    function seek(next) {
      const points = active.points;
      const i = Math.max(0, Math.min(next, points.length - 1));
      if (position === i) return;
      position = i;
      date = points[i].date;
      const {x, y} = curve.samples[i];
      const pin = plot.querySelector('.time-pin');
      pin.style.left = x+'%';
      pin.style.setProperty('--level', (y ?? 50)+'%');
      pin.classList.toggle('missing', y === null);
      graph.setAttribute('aria-valuenow', i+1);
      graph.setAttribute('aria-valuetext', `${date}，${active.index.name}，收市 ${money(points[i].close)}`);
      const time = content.querySelector('time');
      time.dateTime = date;
      time.textContent = date;
      content.querySelector('[data-step="-1"]').disabled = i === 0;
      content.querySelector('[data-step="1"]').disabled = i === points.length - 1;
      content.querySelector('[data-latest]').disabled = i === points.length - 1;
      for (const btn of content.querySelectorAll('[data-series]')) {
        const s = series.find(item => item.index.symbol === btn.dataset.series);
        const current = s.points.find(p => p.date === date);
        btn.querySelector('strong').textContent = money(current?.close);
        btn.querySelector('.tab-change').innerHTML = change(current?.change, s.index.inverted);
      }
    }
    function draw(s) {
      active = s;
      const {points,index} = active;
      curve = plotCurve(points);
      graph.setAttribute('aria-valuemax', points.length);
      content.querySelector('.replay-label strong').textContent = `${index.name} · ${points.length} 日`;
      for (const btn of content.querySelectorAll('[data-series]')) {
        btn.setAttribute('aria-pressed', String(btn.dataset.series === index.symbol));
      }
      graph.querySelector('.axis-high').textContent = money(curve.high);
      graph.querySelector('.axis-low').textContent = money(curve.low);
      graph.querySelector('.axis-start').textContent = shortDate(points[0].date);
      graph.querySelector('.axis-end').textContent = shortDate(points.at(-1).date);
      plot.querySelector('svg').innerHTML = `<defs><linearGradient id="replayInk" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/>
        </linearGradient></defs>` + curve.runs.map(run => `
          <polygon points="${run[0].split(',')[0]},200 ${run.join(' ')} ${run.at(-1).split(',')[0]},200" fill="url(#replayInk)"/>
          <polyline points="${run.join(' ')}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"
           fill="none" stroke-width="2.3" vector-effect="non-scaling-stroke"/>`).join('');
      position = -1;
      const matched = points.findIndex(p => p.date === date);
      seek(matched < 0 ? points.length - 1 : matched);
    }
    draw(active);
    // A vertical gesture belongs to the page, including when it begins on the plot.
    let pointer = null;
    const inspect = e => {
      const rect = plot.getBoundingClientRect();
      seek(Math.round((e.clientX - rect.left) / rect.width * (active.points.length - 1)));
    };
    graph.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId;
      graph.setPointerCapture(pointer);
      if (e.pointerType === 'mouse') inspect(e);
    };
    graph.onpointermove = e => {
      if (e.pointerId === pointer || e.pointerType === 'mouse') inspect(e);
    };
    graph.onpointerup = e => { if (pointer === e.pointerId) inspect(e); pointer = null; };
    graph.onpointercancel = () => { pointer = null; };
    graph.onkeydown = e => {
      const target = { ArrowLeft:position-1, ArrowDown:position-1, ArrowRight:position+1,
        ArrowUp:position+1, Home:0, End:active.points.length-1 }[e.key];
      if (Number.isInteger(target)) { e.preventDefault(); seek(target); }
    };
    content.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.series) draw(series.find(s => s.index.symbol === btn.dataset.series));
      if (btn.hasAttribute('data-latest')) seek(active.points.length - 1);
      if (btn.dataset.step) seek(position + Number(btn.dataset.step));
    };
  }

  function moverComparison(ticker, current) {
    const rows = report.unusual_volume.movers.filter(s => s.ticker);
    const position = value => Number.isFinite(value) ? value+'%' : esc(value ?? '—');
    return `<section>
      <h3><span>05</span>${rows.length > 1 ? '同日異動比較' : '異動紀錄'}</h3>
      <div class="file-peers">
        <div><span>代號</span><span>今日</span><span>RVOL</span><span>收位</span></div>
        ${rows.map(s => `<button type="button" data-peer="${esc(s.ticker)}" aria-pressed="${s.ticker === ticker}">
          <strong>${esc(s.ticker)}</strong><span>${esc(s.pct)}</span><span>${esc(s.rvol)}</span><span>${position(s.close_pos)}</span>
        </button>`).join('')}
      </div>
      <p>${esc(current.sector)} · 成交額 ${esc(current.turnover || current.vol || '—')} · 市值 ${esc(current.mcap || '—')}</p>
      <p>${esc(current.note)}</p>
    </section>`;
  }

  function openFile(ticker) {
    const file = stockFile(report, ticker);
    if (!file) return;
    const {mag, hot, rrg, mover, news, stops} = file;
    const title = (n, label) => `<h3><span>${n}</span>${label}</h3>`;
    const metrics = [
      ['收市 USD', money(mag?.close ?? hot?.price)],
      ['今日', change(mag?.chg_1d ?? hot?.pct)],
      ...(mag ? [['5 日', change(mag.chg_5d)]] : []),
      ...(hot ? [['熱度排名', `#${esc(hot.rank)}`]] : [])
    ];
    show('單股檔案', 'VARIANT FILE', `
      <div class="file-identity">
        ${logo(ticker)}<strong>${esc(ticker)}</strong>
        <span>${esc(mag?.name || hot?.name || mover?.name)}</span>
        <time>${esc(report.report_date)}</time>
      </div>
      ${mag || hot ? `<div class="file-quotes">${metrics.map(([label,value]) =>
        `<div><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>` : ''}
      ${stops.length ? `<section class="file-motion">
        ${title('06', 'RRG 象限路徑')}
        <div class="file-stops" style="--steps:${stops.length}">
          ${stops.map(({date, phase, quadrant}) => `<button type="button" data-phase="${phase}"
            class="${esc(quadrant)}" aria-label="回看 ${esc(ticker)} ${date} ${esc(quadrants[quadrant])}">
            <time>${shortDate(date)}</time><i></i><span>${esc(quadrants[quadrant])}</span>
          </button>`).join('')}
        </div>
        <p>${esc(rrg.summary)}<span class="stop-hint">點日期回看當日位置</span></p>
        <button class="file-follow" type="button" data-play>${icon('orbit')} 追蹤 ${esc(ticker)} 輪動 <span>↗</span></button>
      </section>` : ''}
      ${mag?.note ? `<section>${title('02', 'MAG9 點評')}<p>${esc(mag.note)}</p></section>` : ''}
      ${hot ? `<section>${title('03', '熱度榜')}
        <p>熱度 ${esc(hot.heat)} · 排名 ${esc(hot.rank)} / ${report.futu_heat.stocks.length}</p>
        ${(report.futu_heat.themes || []).filter(t => t.tickers?.includes(ticker))
          .map(t => `<details><summary>${esc(t.title)}</summary><p>${esc(t.body)}</p></details>`).join('')}
      </section>` : ''}
      ${mover ? moverComparison(ticker, mover) : ''}
      ${news.length ? `<section>${title('07', '相關新聞')}
        ${news.map(n => `<button type="button" class="file-story" data-story="${report.news.indexOf(n)}">
          <span>${esc(n.headline)}</span><span>↗</span></button>`).join('')}
      </section>` : ''}`);
    content.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.peer) {
        openFile(btn.dataset.peer);
        content.querySelector('[data-peer][aria-pressed="true"]').focus();
      } else if (btn.hasAttribute('data-story')) {
        dialog.close();
        readNews(Number(btn.dataset.story));
      } else if (btn.hasAttribute('data-play') || btn.hasAttribute('data-phase')) {
        dialog.close();
        follow(ticker, btn.hasAttribute('data-play') ? null : Number(btn.dataset.phase));
      }
    };
  }

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
  document.getElementById('dashboard').addEventListener('click', e => {
    const btn = e.target.closest('[data-replay],[data-dossier]');
    if (!btn) return;
    if (btn.dataset.replay) openIndex(btn.dataset.replay);
    if (btn.dataset.dossier) openFile(btn.dataset.dossier);
  });
  return {
    setReport(next) {
      if (dialog.open) dialog.close();
      report = next;
      series = indexSeries(report.indices);
    },
    index(symbol) { return series.some(s => s.index.symbol === symbol); },
    firstIndex() { return series[0]?.index.symbol; }
  };
}
