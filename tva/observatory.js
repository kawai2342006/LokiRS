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

// Mobile label placement: anchor every visible ticker directly beside its own
// meteor head (no spiral jumping, no dashed leader lines). Dense clusters hide
// lower-priority overlapping labels with hysteresis so names stay rock-steady
// across 6-day playback frames.
export function arrangeMobileLabels(nodes, bounds, prevVisible) {
  const placed = [];
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const hasSelected = nodes.some(n => n.isSel);
  const order = [...nodes].sort((a, b) =>
    Number(b.isSel) - Number(a.isSel)
    || Number(b.isHov) - Number(a.isHov)
    || ((b.item.st?.heat || 0) - (a.item.st?.heat || 0))
    || a.ticker.localeCompare(b.ticker)
  );
  for (const n of order) {
    const x = clamp(n.ax, bounds.left + n.w / 2, bounds.right - n.w / 2);
    const gap = n.item.baseR + n.h / 2 + 4;
    const aboveY = n.ay - gap;
    const belowY = n.ay + gap;
    const preferredY = aboveY >= bounds.top + n.h / 2 ? aboveY : belowY;
    const y = clamp(preferredY, bounds.top + n.h / 2, bounds.bottom - n.h / 2);
    if (!n.isSel) {
      const pad = hasSelected ? 8 : (prevVisible?.has(n.ticker) ? 1 : 6);
      if (placed.some(p => Math.abs(x - p.x) < (n.w + p.w) / 2 + pad &&
                           Math.abs(y - p.y) < (n.h + p.h) / 2 + pad)) {
        continue;
      }
    }
    n.x = x;
    n.y = y;
    placed.push(n);
  }
  if (prevVisible instanceof Set) {
    prevVisible.clear();
    for (const p of placed) prevVisible.add(p.ticker);
  }
  return placed;
}

// Fit the whole sampled path once per stock, including spline overshoot
// between closes. Interpolation during playback stays inside this envelope.
export function trajectoryExtent(points) {
  let minX = 100, minY = 100, maxX = 100, maxY = 100;
  for (const { x, y } of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

// The quadrant origin is still 100 / 100. Let it move off the screen
// centre to give asymmetric markets more room without cropping a trail.
export function fitTrajectories(extents, plot) {
  let minX = 100, minY = 100, maxX = 100, maxY = 100;
  for (const box of extents) {
    minX = Math.min(minX, box.minX);
    maxX = Math.max(maxX, box.maxX);
    minY = Math.min(minY, box.minY);
    maxY = Math.max(maxY, box.maxY);
  }
  const span = (range, size) => Math.max(1, range) / (2 * (1 - Math.min(.36, 30 / Math.max(1, size))));
  return {
    originX: (minX + maxX) / 2, originY: (minY + maxY) / 2,
    baseSpanX: span(maxX - minX, plot.plotW),
    baseSpanY: span(maxY - minY, plot.plotH)
  };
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
    panX: (bounds.xLo + bounds.xHi) / 2 - (bounds.originX ?? 100) +
      bounds.baseSpanX * (offsetX(a, b) / zoom - offsetX(c, d) / scale),
    panY: (bounds.yLo + bounds.yHi) / 2 - (bounds.originY ?? 100) +
      bounds.baseSpanY * (offsetY(a, b) / zoom - offsetY(c, d) / scale)
  };
}

// Clean cosmic night sky and soft breathing nebula centered on the benchmark.
// All cluttered astrolabe dials, concentric rings, elliptical hoops, and compass
// geometry are removed so the meteor shower trails read crisply.
export function drawAstrolabe(ctx, cx, cy, width, height, phase, stars, left, top) {
  const tau = 2 * Math.PI;
  const radius = Math.min(width, height) * .45;
  ctx.save();
  for (const star of stars) {
    const x = left + star.u * width;
    const y = top + star.v * height;
    const pulse = .5 + .5 * Math.sin(phase * tau * 2 + star.phase);
    ctx.globalAlpha = .16 + .48 * pulse;
    ctx.fillStyle = star.emerald ? '#7fffd1' : (star.phase > 4 ? '#dcf7ff' : '#fff3d2');
    ctx.fillRect(x, y, star.r, star.r);
    if (star.r > 1.44) {
      ctx.globalAlpha *= .65;
      ctx.fillRect(x - 2.5, y + star.r * .5 - .5, star.r + 5, 1);
      ctx.fillRect(x + star.r * .5 - .5, y - 2.5, 1, star.r + 5);
    }
  }
  ctx.globalAlpha = 1;
  ctx.translate(cx, cy);
  const breathe = 1 + .06 * Math.sin(phase * tau);
  const mistR = radius * 1.75 * breathe;
  const glowA = (.22 + .06 * Math.sin(phase * tau)).toFixed(3);
  const midA = (.12 + .04 * Math.cos(phase * tau)).toFixed(3);
  const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, mistR);
  mist.addColorStop(0, `rgba(49,221,165,${glowA})`);
  mist.addColorStop(.32, `rgba(0,139,113,${midA})`);
  mist.addColorStop(.68, 'rgba(44,192,174,0.06)');
  mist.addColorStop(1, 'rgba(0,66,61,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(-mistR, -mistR, mistR * 2, mistR * 2);
  ctx.restore();
}

function hashSpark(index, seed) {
  const x = Math.sin((index + 1) * 127.1 + (seed + 1) * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Paint a razor-tapered meteor-shower plasma streak along the real spline
// samples. Wide translucent sheath -> vivid ionized streak -> incandescent
// white-hot needle core tapering smoothly into the head, plus deterministic
// trailing stardust embers.
export function drawLightTrail(ctx, points, radius, color, alpha, focused, phase, opts = {}) {
  const last = points.length - 1;
  if (last < 1) return;
  const isLight = Boolean(opts.isLight);
  const isMob = Boolean(opts.isMob);
  const sparks = opts.sparks !== false;
  const seed = Number.isFinite(opts.seed) ? opts.seed : 0;
  const bands = Math.min(20, last);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  if (!isLight) ctx.globalCompositeOperation = 'lighter';
  for (let step = 0; step < bands; step++) {
    const a = Math.floor(last * step / bands);
    const b = Math.floor(last * (step + 1) / bands);
    const t = (step + .5) / bands;
    const gleam = .5 + .5 * Math.cos((t - phase * 2) * 2 * Math.PI);
    ctx.beginPath();
    ctx.moveTo(points[a][0], points[a][1]);
    for (let i = a + 1; i <= b; i++) ctx.lineTo(points[i][0], points[i][1]);

    // Layer 1: Wide soft atmospheric plasma sheath
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * (isLight ? (.01 + Math.pow(t, 2.1) * (focused ? .18 : .12))
      : (.015 + Math.pow(t, 2.0) * (focused ? .24 : .16)));
    ctx.lineWidth = .5 + radius * Math.pow(t, 2.15) * (focused ? 1.55 : 1.2);
    ctx.stroke();

    // Layer 2: Vivid ionized color streak
    ctx.globalAlpha = alpha * (isLight ? (.08 + Math.pow(t, 1.55) * (focused ? .82 : .64))
      : (.06 + Math.pow(t, 1.55) * (focused ? .85 : .68)));
    ctx.lineWidth = .35 + radius * Math.pow(t, 1.7) * (focused ? .62 : .46);
    ctx.stroke();

    // Layer 3: Incandescent white-hot needle core concentrated near the head
    if (t > 0.28 || focused) {
      const coreT = Math.max(0, (t - 0.22) / 0.78);
      ctx.strokeStyle = isLight ? '#fffdf8' : (focused ? '#fff7d6' : '#ffffff');
      ctx.globalAlpha = alpha * (isLight ? (coreT * coreT * .42)
        : (Math.pow(coreT, 1.8) * (focused ? .88 : .72) + gleam ** 6 * (focused ? .22 : .10)));
      ctx.lineWidth = focused ? (.55 + Math.pow(t, 2.4) * 1.4) : (.35 + Math.pow(t, 2.4) * .95);
      ctx.stroke();
    }
  }

  // Deterministic ionized stardust embers shedding softly along the wake
  if (sparks && typeof ctx.fillRect === 'function' && last >= 3) {
    const sparkCount = focused ? 10 : (isMob ? 4 : 6);
    for (let s = 0; s < sparkCount; s++) {
      const h1 = hashSpark(s * 3, seed);
      const h2 = hashSpark(s * 3 + 1, seed);
      const h3 = hashSpark(s * 3 + 2, seed);
      const t = 0.22 + (s / sparkCount) * 0.72 + (h1 - 0.5) * 0.08;
      const clampedT = Math.max(0.12, Math.min(0.95, t));
      const idx = Math.min(last, Math.max(1, Math.round(clampedT * last)));
      const p = points[idx];
      const pPrev = points[Math.max(0, idx - 1)];
      const dx = p[0] - pPrev[0];
      const dy = p[1] - pPrev[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const side = h2 > 0.5 ? 1 : -1;
      const spread = (1.2 + (1 - clampedT) * 4.3) * (0.45 + h3 * 0.85);
      const drift = Math.sin(phase * 2 * Math.PI + s * 1.7 + seed) * 0.8;
      const ex = p[0] + nx * side * spread + (dx / len) * drift;
      const ey = p[1] + ny * side * spread + (dy / len) * drift;
      const sz = 0.85 + h1 * (focused ? 0.95 : 0.65);
      const fade = 0.22 + clampedT * 0.46;
      ctx.globalAlpha = alpha * fade * (isLight ? 0.55 : 0.95);
      ctx.fillStyle = s % 2 === 0 ? (isLight ? color : '#fff9e2') : color;
      ctx.fillRect(ex - sz * 0.5, ey - sz * 0.5, sz, sz);
    }
  }
  ctx.restore();
}

// Sharp shooting-star flare head replacing the bulbous round sphere:
// directional atmospheric coma + crisp 4-point (8-point when focused) diffraction
// starlight spikes + blazing pinpoint white-hot nucleus.
export function drawMeteorHead(ctx, hx, hy, angle, radius, color, alpha, opts = {}) {
  const isLight = Boolean(opts.isLight);
  const focused = Boolean(opts.focused);
  const phase = opts.phase || 0;
  const brass = opts.brass || '#f0cb78';
  const coreR = Math.max(1.5, Math.min(3.0, radius * 0.34)) + (focused ? 0.7 : 0);
  const spikeL = radius * (focused ? 2.65 : 1.95);

  ctx.save();
  if (!isLight && alpha > 0.25) ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.translate(hx, hy);

  // Layer A: Velocity-aligned elongated atmospheric entry coma
  ctx.save();
  ctx.rotate(angle);
  ctx.scale(2.15, 0.72);
  const comaR = coreR * (focused ? 3.9 : 3.2);
  const coma = ctx.createRadialGradient(-coreR * 0.45, 0, 0, -coreR * 0.85, 0, comaR);
  if (isLight) {
    coma.addColorStop(0, '#ffffff');
    coma.addColorStop(0.28, color);
    coma.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    coma.addColorStop(0, 'rgba(255,253,240,0.92)');
    coma.addColorStop(0.28, color);
    coma.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = coma;
  ctx.beginPath();
  ctx.arc(-coreR * 0.85, 0, comaR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layer B: Crisp starlight diffraction spikes (✦)
  const drawSpike = (rot, len, halfW, primary) => {
    ctx.save();
    ctx.rotate(rot);
    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.32, color);
    grad.addColorStop(0.5, isLight ? (primary ? '#ffffff' : color) : '#fffdf4');
    grad.addColorStop(0.68, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -halfW);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, halfW);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpike(0, spikeL, focused ? 1.45 : 1.05, true);
  drawSpike(Math.PI / 2, spikeL * 0.78, focused ? 1.25 : 0.9, true);
  if (focused) {
    drawSpike(Math.PI / 4, spikeL * 0.52, 0.85, false);
    drawSpike(-Math.PI / 4, spikeL * 0.52, 0.85, false);
  }

  // Layer C: Pinpoint corona + blazing white-hot star nucleus
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * (isLight ? 0.55 : 0.75);
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLight ? '#ffffff' : '#fffdf5';
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Subtle rotating brass reticle arcs when focused (drawn in normal composite)
  if (focused) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = brass;
    ctx.lineWidth = 1.4;
    const reticleAngle = opts.reduced ? 0 : phase * Math.PI;
    const r = coreR + 9.5;
    for (let i = 0; i < 4; i++) {
      const a = reticleAngle + i * Math.PI / 2;
      ctx.beginPath();
      ctx.arc(hx, hy, r, a, a + 0.95);
      ctx.stroke();
    }
    ctx.restore();
  }
}
