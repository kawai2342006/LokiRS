import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexSeries, plotCurve, stockFile } from '../tva/dispatch-archive.js';

const read = day => JSON.parse(readFileSync(new URL('../tva/data/' + day + '.json', import.meta.url), 'utf8'));
const report = read('2026-12-30');

test('the replay uses exactly the trading days and official final changes of each issue', () => {
  for (const issue of [report, read('2026-12-29')]) {
    const series = indexSeries(issue.indices);
    assert.equal(series.length, 4);
    for (const {index, points} of series) {
      assert.equal(points.length, 21);
      assert.deepEqual(points.map(p => p.date), index.spark_dates);
      assert.deepEqual(points.map(p => p.close), index.sparkline);
      assert.equal(points[0].change, null);
      assert.equal(points.at(-1).date, issue.report_date);
      assert.equal(points.at(-1).change, index.pct);
    }
    const vix = series.find(s => s.index.symbol === '^VIX');
    assert.equal(vix.index.inverted, true);
    assert.ok(vix.points.at(-1).change > 0, 'inverted colour must not change the reported VIX direction');
  }
});

test('no observations are invented for missing days, prices or ambiguous ordering', () => {
  const index = report.indices[0];
  assert.deepEqual(indexSeries([{...index, spark_dates:undefined}, {...index, sparkline:[]},
    {...index, spark_dates:[...index.spark_dates].reverse()}]), []);
  const prices = [...index.sparkline];
  prices[7] = null;
  const [{points}] = indexSeries([{...index, sparkline:prices}]);
  assert.equal(points[7].close, undefined);
  assert.equal(points[8].change, null);
  const curve = plotCurve(points);
  assert.equal(curve.samples[7].y, null);
  assert.equal(curve.runs.length, 2);
  assert.equal(curve.runs[0].length, 7);
  assert.equal(curve.runs[1].length, 13);
});

test('the cursor and chart share their endpoints and handle constant prices', () => {
  const [{points}] = indexSeries(report.indices);
  const {samples, low, high} = plotCurve(points);
  assert.equal(samples[0].x, 0);
  assert.equal(samples.at(-1).x, 100);
  assert.equal(samples[points.findIndex(p => p.close === low)].y, 90);
  assert.equal(samples[points.findIndex(p => p.close === high)].y, 10);
  assert.ok(plotCurve([points[0],points[0]]).samples.every(p => p.y === 50));
  const previous = points.at(-3).close, current = points.at(-2);
  assert.ok(Math.abs(current.change - 100 * (current.close - previous) / previous) < 1e-10);
});

test('a stock file links original commentary, heat, matching headlines and exact RRG frames', () => {
  const file = stockFile(report, 'NVDA');
  assert.ok(file.mag.note && file.hot.rank && file.news.length);
  assert.ok(file.news.every(n => n.tickers.some(t => t.sym === 'NVDA')));
  assert.deepEqual(file.stops.map(s => s.date), report.rrg.dates);
  assert.deepEqual(file.stops.map(s => s.quadrant), file.rrg.qs);
  const g = stockFile(report, 'GOOG');
  assert.equal(g.mag, undefined, 'GOOGL must not be merged with GOOG');
  assert.ok(stockFile(report, 'IONQ').mover);
  assert.equal(stockFile(report, 'UNKNOWN'), null);
});

test('an incomplete or pending RRG never reuses another day or another ticker', () => {
  assert.deepEqual(stockFile(report, 'ANT').stops, []);
  const rrg = report.rrg;
  for (const data of [undefined, {...rrg, status:'pending'}, {...rrg, dates:undefined}]) {
    assert.deepEqual(stockFile({...report, rrg:data}, 'NVDA').stops, []);
  }
  const stock = stockFile(report, 'NVDA').rrg;
  const x6 = [...stock.x6];
  x6[2] = null;
  const partial = stockFile({...report, rrg:{...rrg, stocks:[{...stock,x6}]}}, 'NVDA');
  assert.deepEqual(partial.stops.map(s => s.phase), [0,1,3,4,5]);
  assert.equal(partial.stops[2].date, rrg.dates[3]);
});
