// Layout and ornament only. Neither the report nor the RRG coordinates are mutated.
export function timelineFor(report) {
  const changes = (report.sectors?.items || []).map(s => s.pct).filter(Number.isFinite);
  const split = changes.some(v => v > 0) && changes.some(v => v < 0);
  const events = (report.upcoming?.calendar || []).filter(e => e.impact === 'high');
  const vix = (report.indices || []).find(i => i.inverted || i.symbol?.includes('VIX'));
  const level = Number.parseFloat(String(vix?.close).replace(/,/g, ''));
  const equities = (report.indices || []).filter(i => i !== vix && !i.inverted && Number.isFinite(i.pct));
  const worst = equities.length ? Math.min(...equities.map(i => i.pct)) : 0;
  // Keep the daily report's existing status thresholds. Only the curve shape changes.
  const status = level >= 22 || worst <= -1.5 ? 'warning'
    : level < 15 && worst >= 0 ? 'stable' : 'monitored';
  const amplitude = Math.min(18, Math.round(3 + Math.abs(worst) * 4 + Math.max(0, (level || 0) - 15) / 2));
  return { status, split, amplitude, events };
}

// Move only labels, never observations. Prefer the previous offset so tracking
// a group of crossing trajectories does not make their labels change sides on every frame.
export function arrangeLabels(nodes, bounds, previous) {
  const placed = [];
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const order = [...nodes].sort((a, b) => Number(b.isSel) - Number(a.isSel)
    || a.ticker.localeCompare(b.ticker));
  for (const n of order) {
    const old = previous.get(n.ticker);
    const r = n.item.baseR + (n.isSel ? 12 : 4);
    const dx = r + n.w / 2, dy = r + n.h / 2;
    const options = [[0, -dy], [0, dy], [dx, 0], [-dx, 0], [dx, -dy], [-dx, -dy], [dx, dy], [-dx, dy]];
    if (old) options.unshift([old.dx, old.dy]);
    let best = Infinity;
    function candidate(ox, oy) {
      const x = clamp(n.ax + ox, bounds.left + n.w / 2, bounds.right - n.w / 2);
      const y = clamp(n.ay + oy, bounds.top + n.h / 2, bounds.bottom - n.h / 2);
      const cost = Math.hypot(x - n.ax, y - n.ay) + (old ? 0.52 * Math.hypot(x - old.x, y - old.y) : 0);
      if (cost >= best) return;
      if (placed.some(p => Math.abs(x - p.x) < (n.w + p.w) / 2 + 3 &&
                           Math.abs(y - p.y) < (n.h + p.h) / 2 + 3)) return;
      for (const p of nodes) {
        const radius = p.item.baseR + (p.isSel ? 11 : 2);
        if (Math.abs(x - p.ax) < n.w / 2 + radius && Math.abs(y - p.ay) < n.h / 2 + radius) return;
      }
      best = cost;
      n.x = x; n.y = y;
    }
    for (const [x, y] of options) candidate(x, y);
    for (let step = 1; best === Infinity && step <= nodes.length; step++) {
      const pitch = n.h + 4;
      for (let j = -step; j <= step; j++) {
        for (const side of [-1, 1]) {
          candidate(j * pitch, side * step * pitch);
          candidate(side * step * pitch, j * pitch);
        }
      }
    }
    if (best === Infinity) continue;
    previous.set(n.ticker, { x: n.x, y: n.y, dx: n.x - n.ax, dy: n.y - n.ay });
    placed.push(n);
  }
  return placed;
}

// Keep the market coordinate under the midpoint of the fingers, even when
// their midpoint moves during a pinch. Coordinates are canvas CSS pixels.
export function touchView(start, current, plot, bounds, zoom) {
  const [a, b = a] = start;
  const [c, d = c] = current;
  const distance = (p, q) => Math.max(8, Math.hypot(p.x - q.x, p.y - q.y));
  const scale = Math.min(6, Math.max(.5, zoom * distance(c, d) / distance(a, b)));
  const offsetX = (p, q) => (p.x + q.x - 2 * plot.padL) / plot.plotW - 1;
  const offsetY = (p, q) => 1 - (p.y + q.y - 2 * plot.padT) / plot.plotH;
  return {
    zoom: scale,
    panX: (bounds.xLo + bounds.xHi) / 2 - 100 +
      bounds.baseSpanX * (offsetX(a, b) / zoom - offsetX(c, d) / scale),
    panY: (bounds.yLo + bounds.yHi) / 2 - 100 +
      bounds.baseSpanY * (offsetY(a, b) / zoom - offsetY(c, d) / scale)
  };
}

// Decorative geometry always uses the same screen-space origin as the benchmark.
// A normalized playback phase keeps the dial still on pause and turns it back
// when the reader reverses or scrubs the timeline.
export function drawAstrolabe(ctx, cx, cy, width, height, phase, stars, left, top) {
  const tau = 2 * Math.PI;
  const radius = Math.min(width, height) * .405;
  ctx.save();
  ctx.lineWidth = 1;
  for (const star of stars) {
    const x = left + star.u * width;
    const y = top + star.v * height;
    const pulse = .5 + .5 * Math.sin(phase * tau * 2 + star.phase);
    ctx.globalAlpha = .15 + .37 * pulse;
    ctx.fillStyle = star.emerald ? '#7fffd1' : '#ffebbc';
    ctx.fillRect(x, y, star.r, star.r);
    if (star.r > 1.44) {
      ctx.globalAlpha *= .6;
      ctx.fillRect(x - 2, y, 6, 1);
      ctx.fillRect(x, y - 2, 1, 6);
    }
  }
  ctx.globalAlpha = 1;
  ctx.translate(cx, cy);
  const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.7);
  mist.addColorStop(0, '#31dda55c');
  mist.addColorStop(.28, '#008b7148');
  mist.addColorStop(.62, '#2cc0ae1c');
  mist.addColorStop(1, '#00423d00');
  ctx.fillStyle = mist;
  ctx.fillRect(-radius * 1.7, -radius * 1.7, radius * 3.4, radius * 3.4);

  // Elliptical brass hoops tilted like the armillary sphere above the chart.
  for (const side of [-1, 1]) {
    const tilt = side * (.20 + .055 * Math.sin(phase * tau));
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.77, radius * .52, tilt, 0, tau);
    ctx.strokeStyle = side === 1 ? '#e9bc6450' : '#71ffdc4d';
    ctx.stroke();
    const a = side * phase * tau + (side > 0 ? 0 : Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.77, radius * .52, tilt, a, a + .32);
    ctx.strokeStyle = side === 1 ? '#ffe798b0' : '#86ffdf94';
    ctx.stroke();
  }
  for (const size of [.25, .53, .73, .94, 1, 1.024]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * size, 0, tau);
    ctx.strokeStyle = size === 1 ? '#f7ce776b' : size === .73 ? '#71f8d947' : '#e8c98738';
    ctx.stroke();
  }
  ctx.save();
  ctx.rotate(phase * tau / 12);
  ctx.strokeStyle = '#f3cc8270';
  ctx.beginPath();
  for (let i = 0; i < 144; i++) {
    const major = i % 12 === 0;
    const length = major ? 15 : i % 3 === 0 ? 8 : 3.5;
    ctx.moveTo(radius - length, 0);
    ctx.lineTo(radius, 0);
    if (major) {
      ctx.moveTo(radius, 0);
      ctx.lineTo(radius + 6, -3.3);
      ctx.lineTo(radius + 13, 0);
      ctx.lineTo(radius + 6, 3.3);
      ctx.closePath();
    }
    ctx.rotate(tau / 144);
  }
  ctx.stroke();
  ctx.restore();

  // An open compass rose leaves the crosshair visible even at high zoom.
  ctx.strokeStyle = '#ffda8a9e';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(4, -4);
    ctx.lineTo(20, 0);
    ctx.lineTo(4, 4);
    ctx.rotate(tau / 4);
  }
  ctx.stroke();
  ctx.restore();
}

// Paint connected pieces of the existing spline. Each tapered piece uses
// the real sampled positions, even where a stock turns back on itself.
export function drawLightTrail(ctx, points, radius, color, alpha, focused, phase) {
  const last = points.length - 1;
  if (last < 1) return;
  const bands = Math.min(16, last);
  ctx.save();
  ctx.lineJoin = 'round';
  // Round caps overlap under additive blending and look like extra daily observations.
  ctx.lineCap = 'butt';
  ctx.globalCompositeOperation = 'lighter';
  for (let step = 0; step < bands; step++) {
    const a = Math.floor(last * step / bands);
    const b = Math.floor(last * (step + 1) / bands);
    const t = (step + .5) / bands;
    const weight = t * t;
    const gleam = .5 + .5 * Math.cos((t - phase * 2) * 2 * Math.PI);
    ctx.beginPath();
    ctx.moveTo(points[a][0], points[a][1]);
    for (let i = a + 1; i <= b; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * (.03 + weight * .12);
    ctx.lineWidth = 1.2 + radius * weight * 1.85;
    ctx.stroke();
    ctx.globalAlpha = alpha * (.12 + weight * .62);
    ctx.lineWidth = .6 + radius * weight * .58;
    ctx.stroke();
    ctx.strokeStyle = focused ? '#fff0b4' : '#f4fffc';
    ctx.globalAlpha = alpha * (.08 + weight * .22 + gleam ** 6 * (focused ? .48 : .16));
    ctx.lineWidth = focused ? 1.35 : .8;
    ctx.stroke();
  }
  ctx.restore();
}
