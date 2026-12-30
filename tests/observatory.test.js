import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrangeLabels, arrangeMobileLabels, mobileMeteorInks, timelineFor, drawAstrolabe, drawLightTrail, drawMeteorHead, touchView, trajectoryExtent, fitTrajectories } from '../tva/observatory.js';

test('auto fit uses both asymmetric limits, keeps the benchmark and every sampled point in view', () => {
  const points = [{ x: 83, y: 134 }, { x: 89, y: 74 }, { x: 111, y: 105 }];
  for (const [plotW, plotH] of [[232, 280], [1250, 410]]) {
    const domain = fitTrajectories(points.map(p => trajectoryExtent([p])), { plotW, plotH });
    assert.equal(domain.originX, 97);
    assert.equal(domain.originY, 104);
    for (const { x, y } of [...points, { x: 100, y: 100 }]) {
      assert.ok(Math.abs(x - domain.originX) / domain.baseSpanX <= 1 - 29 / plotW);
      assert.ok(Math.abs(y - domain.originY) / domain.baseSpanY <= 1 - 29 / plotH);
    }
    assert.ok(domain.baseSpanX < 17 * 1.15 && domain.baseSpanY < 34 * 1.16);
  }
});

test('single quadrant and flat paths allow stable touch interaction at the fitted origin', () => {
  const plot = { padL: 40, padT: 30, plotW: 300, plotH: 400 };
  const fit = fitTrajectories([trajectoryExtent([{ x: 105, y: 100 }])], plot);
  assert.ok(fit.baseSpanY > 0 && fit.baseSpanX > 2.5);
  const b = { ...fit, xLo: fit.originX - fit.baseSpanX, xHi: fit.originX + fit.baseSpanX,
    yLo: 100 - fit.baseSpanY, yHi: 100 + fit.baseSpanY };
  const fingers = [{ x: 100, y: 150 }];
  assert.deepEqual(touchView(fingers, fingers, plot, b, 1), { zoom: 1, panX: 0, panY: 0 });
});

test('touch pan uses plot pixels and the RRG Y axis points up', () => {
  const plot = { padL: 40, padT: 20, plotW: 300, plotH: 400 };
  const bounds = { xLo: 92, xHi: 112, yLo: 75, yHi: 115, baseSpanX: 20, baseSpanY: 40 };
  const start = [{ x: 190, y: 220 }];
  assert.deepEqual(touchView(start, [{ x: 265, y: 320 }], plot, bounds, 2),
    { zoom: 2, panX: -3, panY: 5 });
});

test('pinching around an off-centre stock preserves it under the moving midpoint and limits zoom', () => {
  const plot = { padL: 40, padT: 20, plotW: 300, plotH: 400 };
  const bounds = { xLo: 80, xHi: 120, yLo: 60, yHi: 140, baseSpanX: 20, baseSpanY: 40 };
  const start = [{ x: 90, y: 120 }, { x: 140, y: 120 }];
  const end = [{ x: 140, y: 220 }, { x: 240, y: 220 }];
  assert.deepEqual(touchView(start, end, plot, bounds, 1), { zoom: 2, panX: -10, panY: 20 });
  assert.equal(touchView(start, end, plot, bounds, 5).zoom, 6);
  assert.equal(touchView(end, start, plot, bounds, .6).zoom, .5);
});

test('timeline shows the existing status independently from sector splits and calendar events', () => {
  const report = (pct, vix) => ({ indices: [{ pct }, { inverted: true, close: vix, pct: -10 }] });
  assert.equal(timelineFor(report(0, '14.99')).status, 'stable');
  assert.equal(timelineFor(report(-1.49, '21.99')).status, 'monitored');
  assert.equal(timelineFor(report(-1.5, '12')).status, 'warning');
  assert.equal(timelineFor(report(1, '22')).status, 'warning');
  assert.equal(timelineFor({}).status, 'monitored');
  const result = timelineFor({
    ...report(-0.61, '15.55'),
    sectors: { items: [{ pct: 1.3 }, { pct: -.02 }] },
    upcoming: { calendar: [{ impact: 'medium' }, { impact: 'high', event: 'FOMC' }] }
  });
  assert.equal(result.status, 'monitored');
  assert.equal(result.split, true);
  assert.deepEqual(result.events.map(e => e.event), ['FOMC']);
});

function checkLayout(nodes, bounds, previous) {
  const original = nodes.map(n => [n.ax, n.ay]);
  const output = arrangeLabels(nodes, bounds, previous);
  assert.equal(output.length, nodes.length);
  assert.deepEqual(nodes.map(n => [n.ax, n.ay]), original);
  for (let i = 0; i < output.length; i++) {
    const a = output[i];
    assert.ok(a.x - a.w / 2 >= bounds.left && a.x + a.w / 2 <= bounds.right);
    assert.ok(a.y - a.h / 2 >= bounds.top && a.y + a.h / 2 <= bounds.bottom);
    for (const b of output.slice(i + 1)) {
      assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2);
    }
    for (const b of nodes) {
      assert.ok(Math.abs(a.x - b.ax) >= a.w / 2 + b.item.baseR || Math.abs(a.y - b.ay) >= a.h / 2 + b.item.baseR);
    }
  }
}

test('labels survive dense clusters, corner observations and playback', () => {
  const previous = new Map();
  const bounds = { left: 62, top: 69, right: 920, bottom: 334 };
  for (let frame = 0; frame < 20; frame++) {
    const nodes = Array.from({length: 20}, (_, i) => ({
      ticker: 'T' + i, item: {baseR: 9}, w: 49, h: 18, isSel: i === 5,
      ax: i === 0 ? 58 : 490 + Math.cos(i) * frame,
      ay: i === 0 ? 34 : 217 + Math.sin(i) * frame
    }));
    checkLayout(nodes, bounds, previous);
  }
});

test('all three entrances and their styles resolve local visuals and scripts', () => {
  for (const file of ['index.html', 'rs.html', 'daily.html']) {
    const html = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    for (const [, path] of html.matchAll(/(?:src|href)="\.\/((?:tva|assets)\/[^"?]+)/g)) {
      const asset = new URL('../' + path, import.meta.url);
      const data = readFileSync(asset);
      assert.ok(data.length, path);
      if (!path.endsWith('.css')) continue;
      for (const [, illustration] of data.toString().matchAll(/url\(['"]?([^'")?]+\.webp)/g)) {
        const image = readFileSync(new URL(illustration, asset));
        assert.equal(image.toString('ascii', 8, 12), 'WEBP', illustration);
      }
    }
  }
});

test('desktop report retains eight timeline targets', () => {
  const html = readFileSync(new URL('../daily.html', import.meta.url), 'utf8');
  const nav = html.split('id="sectionNav"')[1].split('</nav>')[0];
  assert.equal(new Set(nav.match(/data-jump="sec-[a-z0-9]+"/g)).size, 8);
});

test('light trails follow every spline sample, including short tails and reversals', () => {
  for (const count of [1, 2, 17, 39, 201]) {
    const points = Array.from({ length: count }, (_, i) => Object.freeze([Math.sin(i / 7), i]));
    const drawn = [];
    const ctx = {
      save() {}, restore() {}, beginPath() {}, stroke() {},
      moveTo(x, y) { assert.deepEqual([x, y], drawn.at(-1) ?? points[0]); },
      lineTo(x, y) { drawn.push([x, y]); }
    };
    drawLightTrail(ctx, Object.freeze(points), 7, '#99eeff', .9, true, .75);
    assert.deepEqual(drawn, points.slice(1));
  }
});

test('the night sky follows a panned benchmark without orbital rings and is deterministic at a given phase', () => {
  const frame = phase => {
    const stops = [];
    const strokes = [];
    const ctx = {
      save() {}, restore() {}, fillRect() {}, beginPath() {},
      arc() { strokes.push('arc'); },
      stroke() { strokes.push('stroke'); },
      ellipse() { strokes.push('ellipse'); },
      moveTo() {}, lineTo() {}, closePath() {},
      translate(x, y) { assert.deepEqual([x, y], [307, 185]); },
      rotate() { strokes.push('rotate'); },
      createRadialGradient() { return { addColorStop(offset, color) { stops.push([offset, color]); } }; }
    };
    drawAstrolabe(ctx, 307, 185, 1090, 460, phase, [{ u: 0.2, v: 0.3, r: 1.8, phase: 0.5, emerald: true }], 58, 30);
    assert.deepEqual(strokes, []);
    return stops;
  };
  const paused = frame(.6);
  assert.notDeepEqual(frame(.7), paused);
  assert.deepEqual(frame(.6), paused);
});

test('meteor head renders directional coma, diffraction spikes, and nucleus without mutating inputs', () => {
  const calls = [];
  const grad = () => ({ addColorStop() {} });
  const ctx = {
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    translate(x, y) { calls.push(['translate', x, y]); },
    rotate(a) { calls.push(['rotate', Number(a.toFixed(2))]); },
    scale(sx, sy) { calls.push(['scale', sx, sy]); },
    beginPath() {}, closePath() {}, fill() { calls.push('fill'); },
    stroke() { calls.push('stroke'); },
    moveTo() {}, lineTo() {},
    arc(x, y, r) { calls.push(['arc', x, y, Number(r.toFixed(2))]); },
    createRadialGradient: grad,
    createLinearGradient: grad
  };
  drawMeteorHead(ctx, 120, 80, -0.5, 6.2, '#62f2c8', 0.95, { focused: false, isLight: false, phase: 0.2 });
  const baseSpikes = calls.filter(c => c === 'fill').length;
  assert.equal(calls.filter(c => c === 'stroke').length, 0);
  assert.deepEqual(calls.find(c => Array.isArray(c) && c[0] === 'translate'), ['translate', 120, 80]);

  calls.length = 0;
  drawMeteorHead(ctx, 120, 80, -0.5, 6.2, '#62f2c8', 1, { focused: true, isLight: false, phase: 0.2 });
  const focusSpikes = calls.filter(c => c === 'fill').length;
  assert.equal(focusSpikes, baseSpikes + 2);
  assert.equal(calls.filter(c => c === 'stroke').length, 4);
});

test('mobile labels anchor directly beside meteors without overlap and keep hysteresis stability', () => {
  const bounds = { left: 44, top: 63, right: 360, bottom: 390 };
  const prevVisible = new Set();
  const makeNodes = (shift = 0, selected = null) => Array.from({ length: 20 }, (_, i) => ({
    ticker: 'T' + String(i).padStart(2, '0'),
    item: { baseR: 5, st: { heat: 100 - i } },
    w: 38, h: 16,
    isSel: selected === 'T' + String(i).padStart(2, '0'),
    isHov: false,
    ax: i < 8 ? 200 + i * 3 + shift : 80 + ((i * 53) % 240),
    ay: i < 8 ? 220 + (i % 3) * 4 : 110 + ((i * 41) % 220)
  }));

  const nodes1 = makeNodes(0);
  const orig = nodes1.map(n => [n.ax, n.ay]);
  const out1 = arrangeMobileLabels(nodes1, bounds, prevVisible);
  assert.deepEqual(nodes1.map(n => [n.ax, n.ay]), orig);
  assert.ok(out1.length > 0 && out1.length < nodes1.length);
  for (let i = 0; i < out1.length; i++) {
    const a = out1[i];
    // Must stay glued tightly to its own meteor (no spiral flinging).
    assert.ok(Math.hypot(a.x - a.ax, a.y - a.ay) <= 32);
    for (const b of out1.slice(i + 1)) {
      assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2);
    }
  }
  assert.deepEqual([...prevVisible].sort(), out1.map(n => n.ticker).sort());

  // Slight movement preserves previously visible tickers due to hysteresis.
  const out2 = arrangeMobileLabels(makeNodes(1), bounds, prevVisible);
  assert.ok(out2.some(n => n.ticker === 'T00'));

  // Selected ticker is always shown even in a dense cluster.
  const out3 = arrangeMobileLabels(makeNodes(0, 'T07'), bounds, prevVisible);
  assert.equal(out3[0].ticker, 'T07');
});

test('a crowded mobile plot reserves its two open slots for leaders, unless explicitly selected', () => {
  const bounds = { left: 60, top: 60, right: 140, bottom: 140 };
  const stock = (ticker, q1, heat) => ({
    ticker, ax: 100, ay: 100, w: 38, h: 16, isSel: false, isHov: false,
    item: { baseR: 5, st: { q1, heat } }
  });
  const hot = stock('HOT', 'Improving', 99);
  const lead = stock('LEAD', 'Leading', 10);
  const second = stock('NEXT', 'Leading', 7);
  const nodes = [hot, second, lead];
  const previous = new Map([['HOT', 0]]);
  const labels = arrangeMobileLabels(nodes, bounds, previous);
  assert.deepEqual(labels.map(n => n.ticker), ['LEAD', 'NEXT']);
  assert.ok(labels[0].y < 100 && labels[1].y > 100);
  const slots = [...previous];
  arrangeMobileLabels(nodes.reverse(), bounds, previous);
  assert.deepEqual([...previous], slots);
  hot.isSel = true;
  assert.equal(arrangeMobileLabels(nodes, bounds, previous)[0].ticker, 'HOT');
});

test('mobile colours stay distinct on both backgrounds and the bright core does not wash out trails', () => {
  const stocks = Object.freeze(Array.from({ length: 20 }, (_, i) => ({
    ticker: 'T' + i, q1: i % 3 ? 'Improving' : 'Leading'
  })));
  const colours = mobileMeteorInks(stocks);
  for (const theme of [0, 1]) {
    const inks = [...colours.values()].map(pair => pair[theme]);
    assert.equal(new Set(inks).size, stocks.length);
    const ink = colours.get('T0')[theme];
    const strokes = [];
    const ctx = {
      save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
      stroke() { strokes.push(this.strokeStyle); }
    };
    drawLightTrail(ctx, [[0, 0], [2, 4], [3, 8]], 5, ink, 1, false, 1,
      { isMob: true, isLight: theme === 1 });
    assert.ok(strokes.length > 0 && strokes.every(colour => colour === ink));
    assert.notEqual(ctx.globalCompositeOperation, 'lighter');
  }
});
