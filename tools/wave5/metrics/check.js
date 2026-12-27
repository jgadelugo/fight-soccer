'use strict';
// Checks the statistics against numbers worked out by hand: node tools/wave5/metrics/check.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../contract.js');
const { analyze, compare } = require('./metrics.js');

let passed = 0;
let failed = 0;
const check = (what, fn) => {
  try {
    fn();
    passed++;
    console.log('  ok    ' + what);
  } catch (e) {
    failed++;
    console.log('  FAIL  ' + what + '\n' + e.message);
  }
};
const eq = assert.deepStrictEqual;
const near = (got, want, within = 1e-9) => assert.ok(Math.abs(got - want) <= within, got + ' is not ' + want);
const frac = (measure, num, den) => eq([measure.num, measure.den], [num, den]);

// ---- Building small matches -----------------------------------------------

const goal = (t, side, more) => ({ type: 'goal', t, side, slot: 'fwdA', ownGoal: false, shotId: null, ...more });
const shot = (t, side, more) => ({
  type: 'shot',
  t,
  side,
  slot: 'fwdA',
  origin: { x: 0.8, y: 0.5 },
  keeper: { x: 0.97, y: 0.5 },
  flags: { chip: false, timed: false, volley: false, special: false },
  deflected: false,
  move: null,
  outcome: 'save',
  reboundOf: null,
  ...more,
});
const chip = { chip: true, timed: false, volley: false, special: false };
const fight = (id, t, side, winnerSide, more) => ({ id, type: 'fight', t, side, slot: 'def', foeSlot: 'def', winnerSide, ...more });
const card = (t, side, color, fightId) => ({ type: 'card', t, side, slot: 'def', color, fightId });
const depart = (id, t, side, slot, fightId = null, reason = 'fight-loss') => ({ id, type: 'depart', t, side, slot, reason, fightId });
const back = (t, side, slot, departId) => ({ type: 'return', t, side, slot, departId });

let made = 0;
const ALL = [];
// o: events, start, liveMs, status, ending, ruleset, periods, pens, coverage, and any of the top-level fields.
function match(o = {}) {
  made++;
  const events = (o.events || []).map((e, i) => ({ id: 'e' + i, seq: i + 1, period: 'reg', ...e }));
  const durationMs = o.durationMs || 90000;
  const liveMs = o.liveMs === undefined ? durationMs : o.liveMs;
  const startScore = o.start || [0, 0];
  const finalScore = [0, 1].map((s) => startScore[s] + events.filter((e) => e.type === 'goal' && e.side === s).length);
  const status = o.status || 'completed';
  const ending = status !== 'completed' ? null : o.ending || (finalScore[0] === finalScore[1] ? 'draw' : 'regulation');
  const pens = o.pens || null;
  const by = pens || finalScore;
  const winner = status !== 'completed' || by[0] === by[1] ? null : by[0] > by[1] ? 0 : 1;
  const source = o.source || 'synthetic';
  const m = {
    matchId: (source === 'cpu-sim' ? 'sim-' : 'syn-') + String(made).padStart(4, '0'),
    build: o.build || 'syn-a',
    source,
    authority: source === 'cpu-sim' ? 'bench' : 'fixture',
    pairing: o.pairing || null,
    setup: {
      mode: 'cpu',
      ruleset: o.ruleset || (ending === 'regulation' || ending === null ? 'golden' : ending),
      venue: 'rio',
      difficulty: o.difficulty === undefined ? 'normal' : o.difficulty,
      durationMs,
      sides: [0, 1].map(() => ({ control: 'cpu', humans: 0, cpus: 4, activeSlots: C.SLOTS.slice() })),
    },
    periods: o.periods || [{ period: 'reg', fromMs: 0, toMs: liveMs }],
    result: { status, ending, startScore, finalScore, winner, pens, liveMs },
    coverage: { ...Object.fromEntries(C.FAMILIES.map((f) => [f, 'complete'])), ...o.coverage },
    events,
  };
  if (o.context) m.context = o.context;
  ALL.push(m);
  return m;
}
const one = (matches) => {
  const a = analyze(matches, null);
  eq(a.sources.length, 1);
  return a.sources[0];
};
const stateOf = (table, own, opp) => table.states.find((s) => s.own === own && s.opp === opp);
const exposures = (table) => table.states.map((s) => [s.own, s.opp, s.exposureMs]);

// ---- The pinned example ----------------------------------------------------

const json = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const example = json('example.json').matches;

check('the example gives expected.json, keys in the same order', () => {
  eq(JSON.stringify(analyze(example, null)), JSON.stringify(json('expected.json')));
});

check('nothing chosen gives no sources', () => {
  const a = analyze(example, { builds: [] });
  eq([a.matchCount, a.sources], [0, []]);
});

check('a match quit at kick-off has no exposure: null, not nought', () => {
  const s = one([match({ status: 'quit', liveMs: 0 })]);
  eq(s.flow.tied, { kind: 'timeShare', num: 0, den: 0, value: null, sparse: true });
  eq(s.flow.comebacks.value, null); // no completed match
  eq(s.flow.firstGoal, { matches: 0, medianMs: null, scorerWon: C.measure('share', 0, 0) });
  eq(s.flow.checkpoints.map((c) => c.unavailable), [1, 1, 1]);
  eq(s.manpower.both.states, []);
  eq(s.manpower.both.rollup.up.goalsFor.value, null);
  eq(s.shots.all.conversion.value, null);
  eq(s.matches[0].manpower, []);
  eq(s.completion.share.value, 0); // 0 of 1
});

check('every ending and every unfinished status', () => {
  const golden = [{ period: 'reg', fromMs: 0, toMs: 90000 }, { period: 'golden', fromMs: 90000, toMs: 95000 }];
  const extra = [
    { period: 'reg', fromMs: 0, toMs: 90000 },
    { period: 'et1', fromMs: 90000, toMs: 120000 },
    { period: 'et2', fromMs: 120000, toMs: 150000 },
  ];
  const s = one([
    match({ events: [goal(5000, 0)] }),
    match({ events: [goal(20000, 0), goal(30000, 1)] }),
    match({ ending: 'golden', liveMs: 95000, periods: golden, events: [goal(95000, 1, { period: 'golden' })] }),
    match({ ending: 'extra', liveMs: 150000, periods: extra, events: [goal(100000, 0, { period: 'et1' })] }),
    match({ ending: 'pens', pens: [3, 2] }),
    match({ status: 'quit', liveMs: 40000, events: [goal(10000, 0)] }),
    match({ status: 'disconnect', liveMs: 40000 }),
    match({ status: 'interrupted', liveMs: 40000 }),
    match({ status: 'unknown', liveMs: 40000 }),
  ]);
  eq([s.completion.total, s.completion.completed, s.completion.quit, s.completion.disconnect, s.completion.interrupted, s.completion.unknown], [9, 5, 1, 1, 1, 1]);
  frac(s.completion.share, 5, 9);
  frac(s.flow.overtime, 3, 5); // golden, extra, pens of the 5 completed
  eq([s.flow.extraGoals, s.flow.shootouts, s.flow.rematches], [2, 1, 0]);
  eq(s.flow.results, { side0: 2, side1: 1, draws: 1, pens0: 1, pens1: 0 });
  // First goals at 5000, 20000, 95000, 100000, 10000: the middle one is 20000.
  eq([s.flow.firstGoal.matches, s.flow.firstGoal.medianMs], [5, 20000]);
  frac(s.flow.firstGoal.scorerWon, 3, 4); // the quit match is out, the drawn one not won
});

check('a median of an even number is the mean of the middle two; rematches are counted', () => {
  const s = one([
    match({ events: [goal(10000, 0)], context: { rematchOf: 'syn-elsewhere' } }),
    match({ events: [goal(30001, 0)] }),
  ]);
  eq(s.flow.firstGoal.medianMs, 20000.5);
  eq(s.flow.rematches, 1);
});

check('a nonzero start: the start is a lead, and side 0 comes back from it', () => {
  const s = one([match({ start: [0, 1], events: [goal(20000, 0), goal(60000, 0)] })]);
  const f = s.matches[0].flow;
  eq(f.firstGoal, { t: 20000, side: 0 });
  eq([f.leadChanges, f.comeback, f.tiedMs, f.leadMs], [1, true, 40000, [30000, 20000]]);
  eq(f.checkpoints.map((c) => [c.t, c.score, c.margin]), [[22500, [1, 1], 0], [45000, [1, 1], 0], [67500, [2, 1], 1]]);
  eq(s.matches[0].scoreline, [{ t: 0, score: [0, 1] }, { t: 20000, score: [1, 1] }, { t: 60000, score: [2, 1] }]);
});

check('a lead changes across a tie, and not when the same side leads again', () => {
  // 1-0, 1-1, 2-1 (side 0 again: no change), 2-2, 2-3 (side 1: one change).
  const s = one([match({ events: [goal(10000, 0), goal(20000, 1), goal(30000, 0), goal(40000, 1), goal(50000, 1)] })]);
  frac(s.flow.leadChanges, 1, 1);
  eq(s.matches[0].flow.comeback, true); // the winner, side 1, was behind
});

check('behind, level and then winning only on penalties is no comeback', () => {
  const s = one([match({ ending: 'pens', pens: [4, 3], events: [goal(10000, 1), goal(20000, 0)] })]);
  frac(s.flow.comebacks, 0, 1);
  frac(s.flow.firstGoal.scorerWon, 0, 1);
  eq(s.flow.results, { side0: 0, side1: 0, draws: 0, pens0: 1, pens1: 0 });
});

check('late goals start exactly 10 s before time, and golden goals are not late goals', () => {
  const periods = [{ period: 'reg', fromMs: 0, toMs: 93000 }];
  const s = one([match({ liveMs: 93000, periods, events: [goal(79999, 0), goal(80000, 1), goal(92000, 0)] })]);
  frac(s.flow.lateGoals, 2, 3);
});

check('checkpoints take a goal on their millisecond, not after, and stop where a match quit', () => {
  const s = one([match({ status: 'quit', liveMs: 45000, events: [goal(22500, 0), goal(45000, 1)] })]);
  eq(s.matches[0].flow.checkpoints, [
    { fraction: 0.25, t: 22500, score: [1, 0], margin: 1 },
    { fraction: 0.5, t: 45000, score: [1, 1], margin: 0 },
    null,
  ]);
  eq(s.flow.checkpoints[2], { fraction: 0.75, tied: 0, side0: 0, side1: 0, unavailable: 1 });
  const late = one([match({ events: [goal(22501, 0)] })]);
  eq(late.matches[0].flow.checkpoints[0].margin, 0);
});

check('two dismissals on opposite sides, overlapping', () => {
  const s = one([
    match({
      events: [
        fight('f1', 10000, 0, 0),
        depart('d1', 10000, 1, 'fwdA', 'f1'),
        fight('f2', 20000, 1, 1),
        depart('d2', 20000, 0, 'def', 'f2'),
        back(25000, 1, 'fwdA', 'd1'),
        back(35000, 0, 'def', 'd2'),
      ],
    }),
  ]);
  // [4,4] 0-10, [4,3] 10-20, [3,3] 20-25, [3,4] 25-35, [4,4] 35-90.
  eq(exposures(s.manpower.sides[0]), [[4, 4, 65000], [4, 3, 10000], [3, 4, 10000], [3, 3, 5000]]);
  eq(exposures(s.manpower.sides[1]), [[4, 4, 65000], [4, 3, 10000], [3, 4, 10000], [3, 3, 5000]]);
  eq(exposures(s.manpower.both), [[4, 4, 130000], [4, 3, 20000], [3, 4, 20000], [3, 3, 10000]]);
  eq(s.matches[0].manpower.map((x) => [x.fromMs, x.toMs, ...x.players]), [
    [0, 10000, 4, 4],
    [10000, 20000, 4, 3],
    [20000, 25000, 3, 3],
    [25000, 35000, 3, 4],
    [35000, 90000, 4, 4],
  ]);
});

check('two dismissals on one side', () => {
  const s = one([
    match({
      events: [depart('d1', 10000, 1, 'fwdA'), depart('d2', 20000, 1, 'def'), back(30000, 1, 'fwdA', 'd1'), back(40000, 1, 'def', 'd2')],
    }),
  ]);
  // Side 0: 4v4 for 10 + 50 s, 4v3 for 10 + 10 s, 4v2 for 10 s.
  eq(exposures(s.manpower.sides[0]), [[4, 4, 60000], [4, 3, 20000], [4, 2, 10000]]);
  eq(exposures(s.manpower.sides[1]), [[4, 4, 60000], [3, 4, 20000], [2, 4, 10000]]);
  eq(s.manpower.sides[0].rollup.up.exposureMs, 30000);
});

check('a bin still open at the end runs to the last live millisecond, through a change of period', () => {
  const periods = [{ period: 'reg', fromMs: 0, toMs: 90000 }, { period: 'golden', fromMs: 90000, toMs: 96000 }];
  const s = one([
    match({
      ending: 'golden',
      liveMs: 96000,
      periods,
      events: [fight('f1', 85000, 0, 1), depart('d1', 85000, 0, 'def', 'f1'), goal(96000, 1, { period: 'golden' })],
    }),
  ]);
  eq(exposures(s.manpower.sides[1]), [[4, 4, 85000], [4, 3, 11000]]);
  eq(s.fights.list[0].departures, [{ side: 0, slot: 'def', reason: 'fight-loss', fromMs: 85000, toMs: 96000, open: true }]);
  eq(stateOf(s.manpower.sides[1], 4, 3).goalsFor.num, 1);
});

check('a shootout adds no live time', () => {
  const kick = (side) => ({ type: 'kick', t: 90000, side, slot: 'fwdA', period: 'pens', scored: side === 0 });
  const s = one([match({ ending: 'pens', pens: [1, 0], events: [depart('d1', 80000, 0, 'def'), kick(0), kick(1)] })]);
  eq(exposures(s.manpower.both), [[4, 4, 160000], [4, 3, 10000], [3, 4, 10000]]); // 180000 = 2 x 90000
});

check('events in one millisecond are placed by seq, not by time', () => {
  const s = one([
    match({
      events: [
        shot(30000, 1, { outcome: 'goal' }),
        goal(30000, 1),
        fight('f1', 30000, 0, 1),
        depart('d1', 30000, 0, 'def', 'f1'),
        shot(30000, 1),
      ],
    }),
  ]);
  eq(s.shots.list.map((x) => x.players), [[4, 4], [4, 3]]);
  eq(stateOf(s.manpower.sides[1], 4, 4).goalsFor.num, 1);
  eq(stateOf(s.manpower.sides[1], 4, 4).shotsFor.num, 1);
  eq(stateOf(s.manpower.sides[1], 4, 3).shotsFor.num, 1);
  const f = s.fights.list[0];
  // The goal came first, so the initiator was already behind, and it is not "after".
  eq([f.marginBefore, f.situation], [-1, 'trailing']);
  eq(f.after, { goalsFor: 0, goalsAgainst: 0, shotsFor: 0, shotsAgainst: 1 });
});

check('a state that lasts no time is still listed when something happened in it', () => {
  const s = one([match({ events: [depart('d1', 40000, 1, 'def'), shot(40000, 0), depart('d2', 40000, 0, 'def')] })]);
  const st = stateOf(s.manpower.sides[0], 4, 3);
  eq([st.exposureMs, st.shotsFor.num, st.shotsFor.value], [0, 1, null]);
  eq(s.matches[0].manpower.map((x) => x.players), [[4, 4], [3, 3]]);
});

check('partial and absent families are excluded, never counted as zero', () => {
  const full = match({ events: [shot(10000, 0, { outcome: 'goal', flags: chip }), goal(10500, 0)] });
  const poor = match({
    coverage: { goals: 'partial', shots: 'absent', fights: 'partial', cards: 'absent', presence: 'absent' },
    events: [goal(20000, 1), fight('f1', 30000, 0, 0)],
  });
  const s = one([full, poor]);
  eq(s.coverage.goals, { complete: 1, partial: 1, absent: 0 });
  eq(s.coverage.shots, { complete: 1, partial: 0, absent: 1 });
  for (const part of ['flow', 'shots', 'manpower', 'fights']) eq([part, s[part].eligible, s[part].excluded], [part, 1, 1]);
  frac(s.flow.leadChanges, 0, 1);
  frac(s.flow.tied, 10500, 90000);
  frac(s.shots.byType.chip.conversion, 1, 1);
  eq(s.fights.total, 0); // the partial fight is left out
  const row = s.matches[1];
  eq([row.flow, row.scoreline, row.manpower], [null, null, null]);
  frac(s.completion.share, 2, 2);
});

check('fights with goals, cards or presence unwatched say unknown, not zero', () => {
  const s = one([
    match({
      coverage: { goals: 'partial', cards: 'absent', presence: 'absent' },
      events: [fight('f1', 10000, 0, 0), shot(12000, 0), goal(13000, 0)],
    }),
    match({ events: [fight('f1', 10000, 0, 0), shot(12000, 0, { outcome: 'goal' }), goal(13000, 0)] }),
  ]);
  const [dim, clear] = s.fights.list;
  eq([dim.marginBefore, dim.situation, dim.cards, dim.departures], [null, 'unknown', null, null]);
  eq(dim.after, { goalsFor: null, goalsAgainst: null, shotsFor: 1, shotsAgainst: 0 });
  eq([clear.marginBefore, clear.situation], [0, 'level']);
  const u = s.fights.bySituation.unknown;
  eq([u.fights, u.windowMs], [1, 15000]);
  frac(u.goalsFor, 0, 0); // that window adds neither count nor time
  frac(u.shotsFor, 1, 15000);
  eq([s.fights.cards.eligible, s.fights.dismissals.eligible], [1, 1]);
});

check('presence complete but goals partial: goal rates have less time than the exposure', () => {
  const s = one([match({ coverage: { goals: 'partial' }, events: [goal(5000, 0)] }), match({ events: [goal(5000, 0)] })]);
  const st = stateOf(s.manpower.sides[0], 4, 4);
  eq(st.exposureMs, 180000);
  frac(st.goalsFor, 1, 90000);
  frac(st.shotsFor, 0, 180000);
});

check('unknown outcomes and missing coordinates', () => {
  const s = one([
    match({
      events: [shot(1000, 0, { outcome: 'goal' }), goal(1500, 0), shot(2000, 0, { outcome: 'unknown' }), shot(3000, 0, { origin: null, keeper: null })],
    }),
  ]);
  const all = s.shots.all;
  eq([all.attempts, all.unresolved, all.unlocated], [3, 1, 1]);
  frac(all.conversion, 1, 2);
  eq(s.shots.byZone.map((z) => [z.x, z.y, z.attempts]), [[3, 2, 2]]); // 0.8, 0.5
  eq([s.shots.list[2].zone, s.shots.list[2].keeperBand], [null, 'unknown']);
  eq(s.shots.byKeeper.unknown.attempts, 1);
});

check('types of shot overlap, and unknown flags are not false ones', () => {
  const flags = (c, t) => ({ chip: c, timed: t, volley: false, special: false });
  const s = one([
    match({
      events: [
        shot(1000, 0, { flags: flags(true, true), outcome: 'goal' }),
        goal(1500, 0),
        shot(2000, 0),
        shot(3000, 0, { flags: flags(false, null) }),
        shot(4000, 0, { flags: flags(true, null) }),
      ],
    }),
  ]);
  const t = s.shots.byType;
  eq([t.chip.attempts, t.timed.attempts, t.ordinary.attempts, t.unclassified.attempts], [2, 1, 1, 1]);
  frac(t.chip.conversion, 1, 2);
});

check('fight windows stop at the next fight, at 15 s and at the end, and never overlap', () => {
  const s = one([
    match({
      events: [
        fight('f1', 10000, 0, 0),
        shot(20000, 0),
        fight('f2', 20000, 1, 0),
        shot(20000, 1),
        shot(35000, 1),
        shot(35001, 1),
        fight('f3', 50000, 0, null),
        fight('f4', 85000, 0, 1),
        shot(90000, 1),
      ],
    }),
  ]);
  eq(s.fights.list.map((f) => f.windowEndMs), [20000, 35000, 65000, 90000]);
  eq(s.fights.list.map((f) => [f.after.shotsFor, f.after.shotsAgainst]), [[1, 0], [2, 0], [0, 0], [0, 1]]);
  eq(s.fights.bySituation.level.windowMs, 45000); // 10 + 15 + 15 + 5 s
  eq([s.fights.total, s.fights.unknownWinner], [4, 1]);
  frac(s.fights.initiatorWins, 1, 3); // only f1 of the three decided
});

check('cards and dismissals', () => {
  const s = one([
    match({
      events: [
        // The winner's second yellow takes him off; the loser leaves too.
        fight('f1', 10000, 0, 0),
        card(10000, 0, 'red', 'f1'),
        depart('d1', 10000, 1, 'def', 'f1'),
        depart('d2', 10000, 0, 'def', 'f1', 'second-yellow'),
        // Full bench: nobody leaves.
        fight('f2', 40000, 1, 0),
        card(40000, 0, 'yellow', 'f2'),
        fight('f3', 70000, 1, null),
        card(75000, 1, 'yellow', null),
      ],
    }),
  ]);
  eq(s.fights.cards, { eligible: 1, yellow: 1, red: 1, initiator: 1, foe: 1 });
  eq(s.fights.dismissals, { eligible: 1, fights: 2, loserOut: 1, winnerOut: 1, nobodyOut: 1 });
});

check('sources are never pooled and come in the order of C.SOURCES', () => {
  const pairing = { scenario: 'wide', seed: 1, sides: 'normal', pairKey: 'k1' };
  const a = analyze([match({ source: 'cpu-sim', pairing }), match(), match()], null);
  eq(a.sources.map((s) => [s.source, s.completion.total, s.authorities]), [['synthetic', 2, ['fixture']], ['cpu-sim', 1, ['bench']]]);
  eq(a.matchCount, 3);
});

// ---- Comparisons -------------------------------------------------------------

const AB = { a: 'syn-a', b: 'syn-b' };
const get = (stratum, id) => stratum.measures.find((m) => m.id === id);

check('strata are never pooled', () => {
  const c = compare(
    [match(), match({ build: 'syn-b' }), match({ difficulty: null }), match({ build: 'syn-b', durationMs: 60000 })],
    null,
    AB
  );
  eq(c.strata.map((s) => s.key), [
    'synthetic|cpu|draw|none|cpu+cpu|90000|none',
    'synthetic|cpu|draw|normal|cpu+cpu|60000|none',
    'synthetic|cpu|draw|normal|cpu+cpu|90000|none',
  ]);
  eq(c.strata.map((s) => [s.comparable, s.matched.a, s.matched.b, s.matched.units, s.measures.length]), [
    [false, 1, 0, 0, 0],
    [false, 0, 1, 0, 0],
    [true, 1, 1, 1, 11],
  ]);
  eq(c.strata[2].measures.map((m) => m.id), C.COMPARE_MEASURES);
  eq(c.strata[0].difficulty, null);
});

check('the builds filter is ignored, and two different builds are needed', () => {
  const list = [match(), match({ build: 'syn-b' })];
  eq(compare(list, { builds: ['syn-a'] }, AB).strata[0].matched, { a: 1, b: 1, units: 1 });
  assert.throws(() => compare(list, null, { a: 'syn-a', b: 'syn-a' }));
});

const paired = (build, pairKey, sides, events, more) =>
  match({ build, pairing: { scenario: 'wide', seed: 7, sides, pairKey }, events, ...more });

check('only exact partners are measured; a repeated key is unmatched on both sides', () => {
  const list = [
    paired('syn-a', 'k1', 'normal'),
    paired('syn-b', 'k1', 'normal'),
    paired('syn-a', 'k1', 'swapped'),
    paired('syn-b', 'k1', 'swapped'),
    paired('syn-a', 'k2', 'normal'),
    paired('syn-a', 'k3', 'normal'),
    paired('syn-b', 'k3', 'normal'),
    paired('syn-b', 'k3', 'normal'),
  ];
  const s = compare(list, null, AB).strata[0];
  eq(s.matched, { a: 2, b: 2, units: 1 });
  eq(s.unmatched.a, [list[4].matchId, list[5].matchId]);
  eq(s.unmatched.b, [list[6].matchId, list[7].matchId]);
});

// Side 0 scores, then side 1 equalises and leads: one lead change. Or side 0 just wins.
// Both end with a winner, so that they share a stratum.
const changes = (n) => (n ? [goal(10000, 0), goal(20000, 1), goal(30000, 1)] : [goal(10000, 0)]);
// n matches a build; in syn-a the first k have a lead change, in syn-b none.
const leadSet = (n, k) => {
  const list = [];
  for (let i = 0; i < n; i++) list.push(match({ events: changes(i < k) }), match({ build: 'syn-b', events: changes(false) }));
  return list;
};

check('no interval under 10 units', () => {
  const s = compare(leadSet(9, 4), null, AB).strata[0];
  eq(s.matched.units, 9);
  eq(s.measures.map((m) => m.interval), C.COMPARE_MEASURES.map(() => null));
});

check('an unpaired interval worked by hand', () => {
  // a: five 1s and five 0s. The jackknife of a mean is its standard error: s2 = 10 x 0.25 / 9, se = sqrt(s2 / 10) = 1/6.
  // b: all 0, se = 0. diff = 0 - 0.5. half = t(9) x 1/6 = 2.262 / 6 = 0.377.
  const m = get(compare(leadSet(10, 5), null, AB).strata[0], 'leadChanges');
  eq([m.a.num, m.a.den, m.b.num, m.b.den, m.diff, m.diffUnit], [5, 10, 0, 10, -0.5, 'perMatch']);
  eq([m.interval.level, m.interval.units, m.interval.method], [0.95, 10, 'jackknife']);
  near(m.interval.lo, -0.5 - 2.262 / 6, 0.001);
  near(m.interval.hi, -0.5 + 2.262 / 6, 0.001);
});

check('t quantiles against the table, within 0.005', () => {
  for (const [df, t] of [[9, 2.262], [11, 2.201], [23, 2.069], [30, 2.042], [60, 2.0], [120, 1.98]]) {
    const n = df + 1;
    const k = Math.floor(n / 2);
    const i = get(compare(leadSet(n, k), null, AB).strata[0], 'leadChanges').interval;
    const se = Math.sqrt(((k / n) * (1 - k / n)) / (n - 1));
    near((i.hi - i.lo) / 2 / se, t, 0.005);
  }
});

check('a paired interval recomputed from its definition', () => {
  // 12 pairKeys, both sides. In each match 2 chips; goals by pair below.
  const goalsA = [2, 1, 2, 1, 2, 2, 0, 1, 2, 1, 2, 1];
  const goalsB = [1, 1, 0, 1, 1, 2, 0, 0, 1, 1, 0, 1];
  const chips = (n) => {
    const events = [];
    for (let i = 0; i < 2; i++) {
      events.push(shot(1000 + i * 1000, 0, { flags: chip, outcome: i < n ? 'goal' : 'save' }));
      if (i < n) events.push(goal(1000 + i * 1000, 0));
    }
    // Side 1 always wins, so every match shares a stratum.
    events.push(goal(50000, 1), goal(60000, 1), goal(70000, 1));
    return events;
  };
  const list = [];
  goalsA.forEach((g, i) => {
    for (const sides of ['normal', 'swapped']) {
      list.push(paired('syn-a', 'p' + i, sides, chips(g)), paired('syn-b', 'p' + i, sides, chips(goalsB[i])));
    }
  });
  const s = compare(list, null, AB).strata[0];
  eq(s.matched, { a: 24, b: 24, units: 12 });
  const m = get(s, 'chipConversion');
  // Goals: 17 pairs-worth x 2 sides = 34 of 48 in a, 9 x 2 = 18 of 48 in b.
  frac(m.a, 34, 48);
  frac(m.b, 18, 48);
  near(m.diff, ((18 - 34) / 48) * 100);
  // Without pair i each build has 11 pairs x 4 chips = 44 attempts.
  const theta = goalsA.map((g, i) => ((18 - 2 * goalsB[i] - (34 - 2 * g)) / 44) * 100);
  const mean = theta.reduce((a, b) => a + b, 0) / 12;
  const se = Math.sqrt((11 / 12) * theta.reduce((a, x) => a + (x - mean) ** 2, 0));
  near(m.interval.lo, m.diff - 2.201 * se, 0.005 * se);
  near(m.interval.hi, m.diff + 2.201 * se, 0.005 * se);
  eq(m.interval.units, 12);
});

check('a pair with one half unwatched is out of that measure on both sides, and out of its units', () => {
  // 11 pairs of one ordinary shot each, all goals in a, all saves in b. Pair 0 has no shots recorded in b.
  const list = [];
  for (let i = 0; i < 11; i++) {
    const lost = i === 0 ? { coverage: { shots: 'absent' } } : {};
    list.push(paired('syn-a', 'q' + i, 'normal', [shot(9000, 0, { outcome: 'goal' }), goal(10000, 0)]));
    list.push(paired('syn-b', 'q' + i, 'normal', i ? [shot(9000, 0, { outcome: 'save' }), goal(10000, 0)] : [goal(10000, 0)], lost));
  }
  const s = compare(list, null, AB).strata[0];
  eq(s.matched, { a: 11, b: 11, units: 11 });
  const m = get(s, 'ordinaryConversion');
  frac(m.a, 10, 10); // not 11: its partner says nothing
  frac(m.b, 0, 10);
  eq([m.diff, m.interval.units], [-100, 10]);
  eq(get(s, 'goalsPerMinute').interval.units, 11); // goals were watched in every match
  // With two such pairs there are 9 left: too few for an interval.
  list[3].coverage.shots = 'absent';
  list[3].events = list[3].events.filter((e) => e.type !== 'shot');
  const fewer = get(compare(list, null, AB).strata[0], 'ordinaryConversion');
  eq([fewer.a.den, fewer.b.den, fewer.interval], [9, 9, null]);
});

check('no interval when leaving one unit out leaves nothing to divide by', () => {
  const list = leadSet(10, 5);
  // Only one match in each build has a chip.
  const events = [shot(1000, 0, { flags: chip }), goal(10000, 0)];
  list.push(match({ events }), match({ build: 'syn-b', events }));
  const m = get(compare(list, null, AB).strata[0], 'chipConversion');
  eq([m.diff, m.interval], [0, null]);
  const none = get(compare(list, null, AB).strata[0], 'specialConversion');
  eq([none.a.value, none.diff, none.interval], [null, null, null]);
});

check('measures use live time per match, and only watched matches', () => {
  const list = [
    match({ events: [shot(1000, 0), shot(2000, 1), fight('f1', 3000, 0, 0)] }),
    match({ coverage: { shots: 'partial', fights: 'absent' }, events: [shot(1000, 0)] }),
    match({ build: 'syn-b' }),
  ];
  const s = compare(list, null, AB).strata[0];
  frac(get(s, 'shotsPerMinute').a, 2, 90000);
  near(get(s, 'shotsPerMinute').a.value, 2 / 1.5);
  frac(get(s, 'fightsPerMinute').a, 1, 90000);
  frac(get(s, 'completion').a, 2, 2);
  frac(get(s, 'goalsUpAPlayer').a, 0, 0);
});

// ---- Whole-result promises ----------------------------------------------------

check('invariants over every match made here', () => {
  const a = analyze(ALL, null);
  for (const s of a.sources) {
    const b = s.manpower.both;
    for (const half of ['states', 'rollup']) {
      const rows = half === 'states' ? b.states : Object.values(b.rollup);
      const total = (k) => rows.reduce((n, r) => n + r[k].num, 0);
      eq(total('goalsFor'), total('goalsAgainst'));
      eq(total('shotsFor'), total('shotsAgainst'));
    }
    const live = s.matches.filter((m) => m.coverage.presence === 'complete').reduce((n, m) => n + m.liveMs, 0);
    for (const side of s.manpower.sides) eq(side.states.reduce((n, r) => n + r.exposureMs, 0), live);
    eq(b.states.reduce((n, r) => n + r.exposureMs, 0), 2 * live);
    for (const m of s.matches.filter((x) => x.flow)) eq(m.flow.tiedMs + m.flow.leadMs[0] + m.flow.leadMs[1], m.liveMs);
  }
});

check('the order of the matches changes nothing', () => {
  const back = ALL.slice().reverse();
  eq(JSON.stringify(analyze(back, null)), JSON.stringify(analyze(ALL, null)));
  eq(JSON.stringify(compare(back, null, AB)), JSON.stringify(compare(ALL, null, AB)));
});

check('the input is not changed and no object is shared with it', () => {
  const list = [...example, ALL[0]];
  const before = JSON.stringify(list);
  const theirs = new Set();
  const walk = (v, see) => {
    if (!v || typeof v !== 'object') return;
    see(v);
    Object.values(v).forEach((x) => walk(x, see));
  };
  walk(list, (v) => theirs.add(v));
  walk(C.THRESHOLDS, (v) => theirs.add(v));
  for (const out of [analyze(list, null), compare(list, null, { a: 'syn-a', b: 'syn-example' })]) {
    walk(out, (v) => assert.ok(!theirs.has(v), 'shared: ' + JSON.stringify(v)));
  }
  eq(JSON.stringify(list), before);
});

console.log('metrics check: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
