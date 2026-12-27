'use strict';
// Checks the pinned contract against itself, and each lane that is there against its signatures.
//   node tools/wave5/contract-check.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('./contract.js');
const here = (f) => path.join(__dirname, f);
const json = (f) => JSON.parse(fs.readFileSync(here(f), 'utf8'));

let n = 0;
const ok = (what, fn) => {
  fn();
  n++;
  console.log('  ok  ' + what);
};

const example = json('example.json');
const expected = json('expected.json');
const src = expected.sources[0];
const m = example.matches[0];

ok('the example says what it is', () => {
  assert.equal(example.format, C.FORMAT);
  assert.equal(example.schemaVersion, C.SCHEMA_VERSION);
  assert.ok(C.MATCH_ID.synthetic.test(m.matchId));
  assert.equal(m.source, 'synthetic');
});
ok('the example keeps the order, the score and the references it promises', () => {
  const seen = new Set();
  let seq = -1;
  let t = 0;
  for (const e of m.events) {
    assert.ok(e.seq > seq && e.t >= t && e.t <= m.result.liveMs && !seen.has(e.id));
    for (const r of [e.shotId, e.fightId, e.departId, e.reboundOf]) if (r) assert.ok(seen.has(r));
    seen.add(e.id);
    seq = e.seq;
    t = e.t;
  }
  const goals = [0, 1].map((s) => m.events.filter((e) => e.type === 'goal' && e.side === s).length);
  assert.deepEqual(goals, m.result.finalScore);
});
ok('the answers of the plan are the answers of expected.json', () => {
  const red = src.manpower.sides[1].rollup;
  assert.deepEqual(src.matches[0].finalScore, [1, 2]);
  assert.equal(src.flow.leadChanges.num, 1);
  assert.equal(src.flow.comebacks.num, 1);
  assert.equal(src.flow.lateGoals.num, 1);
  assert.equal(src.matches[0].flow.checkpoints[1].margin, 0);
  assert.equal(src.matches[0].flow.checkpoints[1].t, 45000);
  assert.deepEqual([red.up.goalsFor.num, red.up.exposureMs, red.up.goalsFor.value], [1, 15000, 4]);
  assert.deepEqual([red.level.goalsFor.num, red.level.exposureMs, red.level.goalsFor.value], [1, 75000, 0.8]);
  assert.deepEqual([src.shots.bySide[1].conversion.num, src.shots.bySide[1].conversion.den], [2, 4]);
  assert.deepEqual([src.shots.byType.chip.conversion.num, src.shots.byType.chip.conversion.den], [1, 1]);
});
ok('every measure written by hand agrees with the shared sum', () => {
  let seen = 0;
  (function walk(v) {
    if (!v || typeof v !== 'object') return;
    if (v.kind) {
      assert.deepEqual(v, C.measure(v.kind, v.num, v.den));
      seen++;
    } else Object.values(v).forEach(walk);
  })(expected);
  assert.ok(seen > 50);
});
ok('zones and keeper bands', () => {
  for (const s of src.shots.list) {
    assert.deepEqual(C.zoneOf(s.origin), s.zone);
    assert.equal(C.keeperBand(s.keeper), s.keeperBand);
  }
  assert.deepEqual(C.zoneOf({ x: 1, y: 1 }), { x: 4, y: 4 });
  assert.deepEqual(C.zoneOf({ x: 0.5, y: 0.2 }), { x: 1, y: 1 });
  assert.equal(C.zoneOf(null), null);
  assert.equal(C.keeperBand(null), 'unknown');
});
ok('nothing over nothing is unavailable, not nought', () => {
  assert.equal(C.measure('perMinute', 0, 0).value, null);
  assert.equal(C.measure('share', 0, 4).value, 0);
});
ok('filters', () => {
  const pick = (f) => C.applyFilter(example.matches, f).length;
  assert.equal(pick(null), 1);
  assert.equal(pick({ builds: ['syn-example'], controls: ['cpu+touch'], scenarios: ['none'] }), 1);
  assert.equal(pick({ builds: [] }), 0);
  assert.equal(pick({ builds: ['syn-example'], modes: ['online'] }), 0);
  assert.throws(() => pick({ colour: ['red'] }));
  assert.throws(() => pick({ builds: 'syn-example' }));
  assert.deepEqual(C.normalizeFilter(null), expected.filter);
  assert.deepEqual(C.THRESHOLDS, expected.thresholds);
});
ok('canonical ignores the order of keys and nothing else', () => {
  assert.equal(C.canonical({ a: 1, b: [1, 2] }), C.canonical({ b: [1, 2], a: 1 }));
  assert.notEqual(C.canonical({ a: [1, 2] }), C.canonical({ a: [2, 1] }));
});

// The lanes, as they arrive.
const lane = (file, names) => {
  if (!fs.existsSync(here(file))) return console.log('  --  ' + file + ' is not here yet');
  const api = require(here(file));
  ok(file + ' has ' + names.join(', '), () => names.forEach((k) => assert.equal(typeof api[k], 'function', k)));
};
lane('input/input.js', ['importFiles', 'validateMatch']);
lane('fixtures/fixtures.js', ['list', 'get']);
lane('metrics/metrics.js', ['analyze', 'compare']);
if (fs.existsSync(here('metrics/metrics.js'))) {
  ok('the metrics give expected.json', () => {
    const got = JSON.parse(JSON.stringify(require('./metrics/metrics.js').analyze(example.matches, null)));
    assert.deepEqual(got, expected);
  });
}
if (fs.existsSync(here('input/input.js'))) {
  ok('the importer takes example.json', () => {
    const got = require('./input/input.js').importFiles([{ name: 'example.json', text: fs.readFileSync(here('example.json'), 'utf8') }]);
    assert.deepEqual(got.counts, { files: 1, read: 1, accepted: 1, duplicates: 0, conflicts: 0, rejected: 0 });
    assert.deepEqual(got.matches, example.matches);
  });
}
console.log('contract-check: ' + n + ' checks passed');
