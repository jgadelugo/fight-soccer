'use strict';
// Checks the fixtures against the contract's table, counting straight from the events.
//   node tools/wave5/fixtures/check.js
const assert = require('assert');
const C = require('../contract.js');
const I = require('../input/input.js');
const F = require('./fixtures.js');

let passed = 0;
let failed = 0;
const check = (what, fn) => {
  try {
    fn();
    passed++;
    console.log('  ok    ' + what);
  } catch (err) {
    failed++;
    console.log('  FAIL  ' + what + '\n        ' + String(err.message).split('\n').join('\n        '));
  }
};

const IDS = ['demo', 'golden-goal', 'extra-time', 'shootout', 'nonzero-start', 'quit', 'disconnect', 'double-dismissal', 'full-bench', 'open-bin', 'own-goal', 'missing-families', 'paired-builds', 'unmatched', 'duplicate', 'conflict', 'malformed'];
const INVALID = ['duplicate', 'conflict', 'malformed'];
const load = (id) => I.importFiles(F.get(id));
const one = (id) => load(id).matches[0];
const of = (m, type) => m.events.filter((e) => e.type === type);

check('the list has every fixture of the table', () => {
  assert.deepStrictEqual(F.list().map((f) => f.id), IDS);
  for (const f of F.list()) {
    assert.deepStrictEqual(Object.keys(f), ['id', 'title', 'about', 'valid', 'expect']);
    assert.strictEqual(f.valid, !INVALID.includes(f.id));
  }
});
for (const f of F.list()) {
  check(f.id + ' imports as promised', () => {
    const got = load(f.id);
    const { accepted, duplicates, conflicts, rejected } = got.counts;
    assert.deepStrictEqual({ accepted, duplicates, conflicts, rejected }, f.expect, JSON.stringify(got.diagnostics.slice(0, 3)));
    if (f.valid) assert.deepStrictEqual(got.diagnostics, []);
  });
}
check('the same bytes every time', () => {
  for (const id of IDS) assert.strictEqual(JSON.stringify(F.get(id)), JSON.stringify(F.get(id)));
  assert.strictEqual(JSON.stringify(F.list()), JSON.stringify(F.list()));
});
check('match IDs are unique across the valid fixtures and demo holds them all', () => {
  const ids = IDS.slice(1).filter((id) => !INVALID.includes(id)).flatMap((id) => load(id).matches.map((m) => m.matchId));
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.deepStrictEqual(load('demo').matches.map((m) => m.matchId), ids.slice().sort());
  assert.strictEqual(F.get('demo').length, 1);
});
check('everything is synthetic', () => {
  for (const m of load('demo').matches) assert.deepStrictEqual([m.source, m.authority, m.build.startsWith('syn-')], ['synthetic', 'fixture', true]);
});

check('golden goal, extra time and a scoreless shootout', () => {
  assert.strictEqual(one('golden-goal').result.ending, 'golden');
  assert.strictEqual(one('extra-time').result.ending, 'extra');
  const m = one('shootout');
  assert.strictEqual(m.result.ending, 'pens');
  assert.deepStrictEqual(m.result.finalScore, [0, 0]);
  assert.strictEqual(of(m, 'goal').length, 0);
});
check('a side 0 comeback from 0-1', () => {
  const m = one('nonzero-start');
  assert.deepStrictEqual(m.result.startScore, [0, 1]);
  assert.strictEqual(m.result.winner, 0);
});
check('unfinished matches', () => {
  assert.strictEqual(one('quit').result.status, 'quit');
  assert.strictEqual(one('disconnect').result.status, 'disconnect');
});

// Who is out after each departure, and the most out at once.
function bin(m) {
  const out = new Map();
  let most = [0, 0];
  let both = false;
  for (const e of m.events) {
    if (e.type === 'depart') out.set(e.id, e.side);
    if (e.type === 'return') out.delete(e.departId);
    const n = [0, 1].map((s) => [...out.values()].filter((x) => x === s).length);
    most = most.map((v, s) => Math.max(v, n[s]));
    both = both || (n[0] > 0 && n[1] > 0);
  }
  return { most, both, left: out.size };
}
check('two out at once, on opposite sides and on one, and a winner off for a second yellow', () => {
  const m = one('double-dismissal');
  const b = bin(m);
  assert.ok(b.both && b.most[0] === 2);
  const second = of(m, 'depart').find((d) => d.reason === 'second-yellow');
  const fight = of(m, 'fight').find((f) => f.id === second.fightId);
  assert.strictEqual(fight.winnerSide, second.side);
  const cards = of(m, 'card').filter((c) => c.side === second.side && c.slot === second.slot);
  assert.deepStrictEqual(cards.map((c) => c.color), ['yellow', 'red']);
});
check('a full bench: a lost fight and nobody leaves', () => {
  const m = one('full-bench');
  assert.strictEqual(bin(m).most[0], 2);
  const quiet = of(m, 'fight').filter((f) => !of(m, 'depart').some((d) => d.fightId === f.id));
  assert.strictEqual(quiet.length, 1);
});
check('a bin still open at the whistle', () => assert.strictEqual(bin(one('open-bin')).left, 1));
check('an own goal, a deflection and a rebound', () => {
  const m = one('own-goal');
  assert.ok(of(m, 'goal').some((g) => g.ownGoal));
  assert.ok(of(m, 'shot').some((s) => s.deflected));
  assert.ok(of(m, 'shot').some((s) => s.reboundOf));
});
check('missing families', () => {
  const m = one('missing-families');
  assert.deepStrictEqual([m.coverage.shots, m.coverage.fights, m.coverage.cards, m.coverage.presence], ['partial', 'absent', 'absent', 'absent']);
  assert.ok(of(m, 'shot').some((s) => s.outcome === 'unknown') && of(m, 'shot').some((s) => s.origin === null));
});

check('paired builds: the pinned totals', () => {
  const matches = load('paired-builds').matches;
  for (const [build, chipGoals] of [['syn-a', 30], ['syn-b', 18]]) {
    const own = matches.filter((m) => m.build === build);
    assert.strictEqual(own.length, 24);
    const shots = own.flatMap((m) => of(m, 'shot'));
    const chips = shots.filter((s) => s.flags.chip === true);
    const ordinary = shots.filter((s) => C.FLAGS.every((f) => s.flags[f] === false));
    const goals = (list) => list.filter((s) => s.outcome === 'goal').length;
    assert.deepStrictEqual([chips.length, goals(chips), ordinary.length, goals(ordinary)], [48, chipGoals, 96, 24]);
    assert.strictEqual(new Set(own.map((m) => m.pairing.pairKey)).size, 12);
    for (const m of own) assert.strictEqual(m.pairing.scenario, 'wide-chips');
  }
});
check('paired builds: one stratum, both sides of each seed, otherwise the same events', () => {
  const matches = load('paired-builds').matches;
  const key = (m) => [m.pairing.pairKey, m.pairing.seed, m.pairing.sides].join();
  const b = new Map(matches.filter((m) => m.build === 'syn-b').map((m) => [key(m), m]));
  const strata = new Set(matches.map((m) => [m.source, m.setup.mode, m.setup.ruleset, m.setup.difficulty, C.controlKey(m), m.setup.durationMs, m.pairing.scenario].join()));
  assert.strictEqual(strata.size, 1);
  assert.strictEqual(new Set(matches.map(key)).size, 24);
  let flipped = 0;
  const flipsByPair = new Map();
  for (const a of matches.filter((m) => m.build === 'syn-a')) {
    const other = b.get(key(a));
    assert.ok(other, 'no partner for ' + a.matchId);
    const shots = of(a, 'shot');
    const theirs = of(other, 'shot');
    assert.strictEqual(shots.length, theirs.length);
    shots.forEach((s, i) => {
      const t = theirs[i];
      const strip = (x) => ({ ...x, id: 0, seq: 0, outcome: 0, reboundOf: 0 });
      assert.deepStrictEqual(strip(t), strip(s));
      if (s.outcome === t.outcome) return;
      assert.ok(s.flags.chip && s.outcome === 'goal' && t.outcome !== 'goal', 'only a scoring chip may change');
      flipped++;
      flipsByPair.set(a.pairing.pairKey, (flipsByPair.get(a.pairing.pairKey) || 0) + 1);
    });
    const rest = (m) => m.events.filter((e) => e.type !== 'shot' && e.type !== 'goal').map((e) => ({ ...e, id: 0, seq: 0, fightId: 0, departId: 0 }));
    assert.deepStrictEqual(rest(other), rest(a));
  }
  assert.strictEqual(flipped, 12);
  // The difference must vary from pair to pair, or an interval would have nothing to measure.
  const spread = new Set([...new Set(matches.map((m) => m.pairing.pairKey))].map((k) => flipsByPair.get(k) || 0));
  assert.ok(spread.size > 1);
});
check('paired builds: goals, fights, dismissals, lead changes and varied goals', () => {
  const matches = load('paired-builds').matches;
  for (const m of matches) assert.ok(m.setup.durationMs >= 90000 && m.setup.durationMs <= 150000);
  assert.ok(matches.some((m) => of(m, 'fight').length > 1) && matches.some((m) => of(m, 'depart').length));
  const changes = (m) => {
    let score = [0, 0];
    let led = null;
    let n = 0;
    for (const g of of(m, 'goal')) {
      score[g.side]++;
      if (score[0] === score[1]) continue;
      const now = score[0] > score[1] ? 0 : 1;
      if (led !== null && now !== led) n++;
      led = now;
    }
    return n;
  };
  assert.ok(matches.some((m) => changes(m) > 0));
  assert.ok(new Set(matches.map((m) => of(m, 'goal').length)).size > 2);
  // Chips come mostly from wide and close.
  const chips = matches.flatMap((m) => of(m, 'shot')).filter((s) => s.flags.chip);
  assert.ok(chips.every((s) => s.origin.x >= 0.75 && (s.origin.y < 0.3768 || s.origin.y > 0.6232)));
});
check('nobody shoots while they are out', () => {
  for (const m of load('demo').matches) {
    const out = new Map();
    for (const e of m.events) {
      if (e.type === 'depart') out.set(e.id, e.side + e.slot);
      if (e.type === 'return') out.delete(e.departId);
      if (e.type === 'shot') assert.ok(![...out.values()].includes(e.side + e.slot), m.matchId + ' ' + e.id);
    }
  }
});
check('the unmatched match has a pair syn-b never played', () => {
  const m = one('unmatched');
  assert.deepStrictEqual([m.build, m.pairing.scenario], ['syn-a', 'wide-chips']);
  assert.ok(!load('paired-builds').matches.some((x) => x.pairing.pairKey === m.pairing.pairKey));
});
check('broken files: each kind of fault is reported', () => {
  const codes = load('malformed').diagnostics.map((d) => d.code);
  for (const code of ['bad-json', 'bad-version', 'unexpected-field', 'bad-time', 'bad-reference', 'bad-score']) assert.ok(codes.includes(code), code);
});

console.log('fixtures check: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
