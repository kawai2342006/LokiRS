import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonChart} from '../assets/charts.js';

const series = [
  {name:'A',points:[100,105,110,115,120]},
  {name:'B',points:[100, 80, 90, 83, 78]},
].map(s=>({...s,points:s.points.map((value,i)=>({date:`2026-10-0${i+1}`,value}))}));

test('phone chart fits the time axis and preserves common-date returns',()=>{
  const mobile=comparisonChart(series,{viewportWidth:390});
  const desktop=comparisonChart(series,{viewportWidth:1280});
  assert.match(mobile,/viewBox="0 0 334 251"/);
  assert.match(desktop,/viewBox="0 0 1040 340"/);
  const dates=svg=>svg.match(/10\/0\d/g);
  assert.deepEqual(dates(mobile),['10/01','10/03','10/05']);
  assert.equal(dates(desktop).length,5);
  assert.match(mobile,/font-size="13" text-anchor="end">10\/05/);
  assert.equal(mobile.split('</svg>')[1],desktop.split('</svg>')[1]);
  assert.match(mobile,/\+20\.00%/);
  assert.match(mobile,/-22\.00%/);
});

test('two common days keep both end labels inside the detail chart',()=>{
  const short=series.map(s=>({...s,points:s.points.slice(0,2)}));
  const detail={width:850,height:300};
  const mobile=comparisonChart(short,{...detail,viewportWidth:320});
  assert.match(mobile,/viewBox="0 0 310 233"/);
  assert.match(mobile,/text-anchor="start">10\/01/);
  assert.match(mobile,/text-anchor="end">10\/02/);
  assert.match(comparisonChart(short,detail),/viewBox="0 0 850 300"/);
});
