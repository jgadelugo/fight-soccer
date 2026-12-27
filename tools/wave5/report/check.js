'use strict';
// Wave 5A report: checks of the view logic, and of what the page's files may not contain.
// node tools/wave5/report/check.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const V = require('./view.js');
const C = require('../contract.js');
const expected = require('../expected.json');
const example = require('../example.json');

let done = 0;
function test(name, fn) {
  try {
    fn();
    done++;
    console.log('  ok  ' + name);
  } catch (err) {
    console.error('FAIL ' + name + '\n' + err.message);
    process.exitCode = 1;
  }
}

const source = expected.sources[0];
const record = example.matches[0];

test('times round down', () => {
  assert.deepStrictEqual([0, 999, 9400, 90000, 600000].map(V.time), ['0:00', '0:00', '0:09', '1:30', '10:00']);
});

test('a measure shows what it is out of', () => {
  assert.deepStrictEqual(V.measure(source.shots.all.conversion), { value: '50%', detail: '3 of 6', missing: false, sparse: true });
  assert.strictEqual(V.measure(source.flow.tied).detail, '0:55 of 1:30');
  assert.strictEqual(V.measure(source.manpower.both.rollup.up.goalsFor).value, '4.00');
  assert.strictEqual(V.measure(source.flow.leadChanges).detail, '1 in 1 match');
});

test('nothing to divide by is unavailable, and zero is zero', () => {
  const none = V.measure(source.shots.byType.volley.conversion);
  assert.strictEqual(none.value, 'unavailable');
  assert.ok(none.missing);
  const zero = V.measure(source.shots.byType.timed.conversion);
  assert.strictEqual(zero.value, '0%');
  assert.ok(!zero.missing);
  assert.strictEqual(V.measure(null).value, 'unavailable');
});

test('differences and intervals', () => {
  const row = { diff: -25, diffUnit: 'pp', interval: { lo: -31.24, hi: -18.76 } };
  assert.strictEqual(V.diff(row), '−25.0 points');
  assert.strictEqual(V.interval(row), '−31.2 to −18.8');
  assert.strictEqual(V.diff({ diff: 0.2, diffUnit: 'perMinute' }), '+0.20 a minute');
  assert.strictEqual(V.signed(-0.001, 'perMatch'), '0.00');
  assert.strictEqual(V.diff({ diff: null, diffUnit: 'pp' }), 'unavailable');
  assert.strictEqual(V.interval({ interval: null }), 'no interval');
  const line = (lo, hi) => V.intervalLine({ diffUnit: 'pp', interval: { lo, hi, units: 12 } });
  assert.strictEqual(line(-31.24, -18.76), '95% interval −31.2 to −18.8 (12 units)');
  assert.strictEqual(line(0, 0), 'the same difference in every unit (12 units), so no interval');
  assert.strictEqual(V.intervalLine({ interval: null }), 'no interval');
  assert.strictEqual(V.diffExtent([row, { diff: 5, diffUnit: 'pp', interval: null }], 'pp'), 31.24);
  assert.strictEqual(V.diffExtent([], 'pp'), 1);
});

test('coverage line', () => {
  assert.strictEqual(V.coverageLine('shots', { eligible: 1, excluded: 0 }), '1 of 1 match records shots completely.');
  assert.strictEqual(V.coverageLine('shots', { eligible: 3, excluded: 2 }), '3 of 5 matches record shots completely; 2 left out.');
});

test('the filter row makes a filter the contract accepts', () => {
  const chosen = V.noFilter();
  assert.strictEqual(C.applyFilter([record], V.toFilter('synthetic', chosen)).length, 1);
  chosen.venues = 'nowhere';
  assert.strictEqual(C.applyFilter([record], V.toFilter('synthetic', chosen)).length, 0);
  assert.strictEqual(C.applyFilter([record], V.toFilter('cpu-sim', V.noFilter())).length, 0);
  C.normalizeFilter(V.toFilter(null, chosen));
  const options = V.options([record], 'synthetic');
  assert.deepStrictEqual(options.builds, ['syn-example']);
  assert.deepStrictEqual(options.controls, ['cpu+touch']);
  assert.deepStrictEqual(options.scenarios, ['none']);
});

test('one source at a time', () => {
  const other = Object.assign({}, record, { source: 'cpu-sim' });
  assert.deepStrictEqual(V.sourcesIn([other, record]), ['synthetic', 'cpu-sim']);
  assert.strictEqual(V.pickSource([other, record], 'cpu-sim'), 'cpu-sim');
  assert.strictEqual(V.pickSource([record], 'human-playtest'), 'synthetic');
  assert.strictEqual(V.pickSource([], null), null);
  for (const s of C.SOURCES) assert.ok(V.BANNER[s]);
});

test('loaded files', () => {
  const a = { name: 'a' };
  const b = { name: 'b' };
  const both = V.addFiles([a], [b]);
  assert.deepStrictEqual(both, [a, b]);
  assert.deepStrictEqual(V.removeFile(both, 0), [b]);
  assert.strictEqual(both.length, 2);
});

test('the example match is modelled from its record and its analysis', () => {
  const model = V.matchModel(record, source.matches[0], source);
  assert.strictEqual(model.domainMs, 90000);
  assert.ok(!model.unfinished);
  assert.deepStrictEqual(model.departures.map((d) => [d.side, d.fromMs, d.toMs, d.open]), [[0, 30000, 45000, false]]);
  const byId = new Map(model.events.map((e) => [e.id, e]));
  assert.deepStrictEqual(byId.get('s3').info.players, [4, 3]);
  assert.strictEqual(byId.get('f1').info.situation, 'trailing');
  assert.strictEqual(new Set(model.events.map((e) => e.key)).size, model.events.length);
  assert.strictEqual(V.describe(byId.get('s1')), '0:09 Blue forward A shot: goal');
  assert.strictEqual(V.result(source.matches[0]), 'Red won, in regulation');
  assert.strictEqual(V.score(source.matches[0]), '1–2');
});

test('a player who never returns is still out', () => {
  const open = Object.assign({}, record, { events: record.events.filter((e) => e.type !== 'return') });
  const model = V.matchModel(open, source.matches[0], source);
  assert.deepStrictEqual([model.departures[0].toMs, model.departures[0].open], [90000, true]);
});

test('overlapping bars get their own rows', () => {
  const bars = [{ fromMs: 0, toMs: 10 }, { fromMs: 5, toMs: 20 }, { fromMs: 10, toMs: 12 }];
  assert.deepStrictEqual(V.stackRows(bars), [0, 1, 0]);
});

test('shot types', () => {
  assert.strictEqual(V.flags({ chip: true, timed: true, volley: false, special: false }), 'chip, timed');
  assert.strictEqual(V.flags({ chip: false, timed: null, volley: false, special: false }), 'unclassified');
  assert.strictEqual(V.flags({ chip: false, timed: false, volley: false, special: false }), 'ordinary');
  for (const id of C.COMPARE_MEASURES) assert.ok(V.MEASURE[id], id);
});

// ---------- The files themselves ----------
const files = fs.readdirSync(__dirname).filter((f) => /\.(js|css|html)$/.test(f) && f !== 'check.js');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

test('no markup from strings, no network, no storage', () => {
  const banned = [/innerHTML/, /outerHTML/, /insertAdjacentHTML/, /document\.write/, /\beval\s*\(/, /new Function/,
    /localStorage/, /sessionStorage/, /indexedDB/i, /document\.cookie/, /serviceWorker/, /XMLHttpRequest/, /WebSocket/, /sendBeacon/, /@import/];
  assert.ok(files.length >= 6);
  for (const f of files) {
    const text = read(f);
    for (const rule of banned) assert.ok(!rule.test(text), f + ' has ' + rule);
    for (const url of text.match(/https?:\/\/[^\s'"`)]+/g) || []) assert.strictEqual(url, 'http://www.w3.org/2000/svg', f);
    // The example, and in one file the two paths central.js answers, which only ?central leads to.
    const fine = { 'app.js': "fetch('../example.json')", 'shared-ui.js': "fetch('/central/' + path, { signal })" };
    for (const call of text.match(/fetch\([^)]*\)/g) || []) assert.strictEqual(call, fine[f], f);
  }
});

test('the page has no inline script or style, and loads the scripts in order', () => {
  const html = read('index.html');
  assert.ok(!/<style/i.test(html));
  assert.ok(!/\sstyle=/i.test(html));
  assert.ok(!/\son[a-z]+=/i.test(html));
  assert.ok(!/<script(?![^>]*\ssrc=)/i.test(html));
  const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.deepStrictEqual(order, ['../contract.js', '../input/input.js', '../fixtures/fixtures.js', '../metrics/metrics.js', '../../../js/playstore.js',
    'view.js', 'shared.js', 'charts.js', 'sections.js', 'shared-ui.js', 'app.js']);
});

test('the scripts parse', () => {
  const vm = require('vm');
  for (const f of files.filter((n) => n.endsWith('.js'))) new vm.Script(read(f), { filename: f });
});

console.log(process.exitCode ? 'Report checks failed.' : 'Report checks passed: ' + done + '.');
