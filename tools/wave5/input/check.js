'use strict';
// Checks the importer: breaks the valid example one rule at a time, and checks that fair variants pass.
//   node tools/wave5/input/check.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../contract.js');
const { importFiles, validateMatch } = require('./input.js');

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

const text = fs.readFileSync(path.join(__dirname, '..', 'example.json'), 'utf8');
const example = JSON.parse(text).matches[0];
const clone = (v) => JSON.parse(JSON.stringify(v));
const event = (m, id) => m.events.find((e) => e.id === id);
const drop = (m, ...ids) => (m.events = m.events.filter((e) => !ids.includes(e.id)));
const codes = (m) => validateMatch(m).map((d) => d.code);
const fileOf = (matches, more) => JSON.stringify({ format: C.FORMAT, schemaVersion: 1, matches, ...more });
const load = (...texts) => importFiles(texts.map((t, i) => ({ name: 'f' + i + '.json', text: t })));

// The example, changed, must be refused with this code.
function refused(what, code, change) {
  check('refuses ' + what, () => {
    const m = clone(example);
    change(m);
    const got = codes(m);
    assert.ok(got.includes(code), 'wanted ' + code + ', got ' + JSON.stringify(validateMatch(m).map((d) => d.code + ' ' + d.path)));
  });
}
function accepted(what, change) {
  check('accepts ' + what, () => {
    const m = clone(example);
    change(m);
    assert.deepStrictEqual(validateMatch(m), []);
  });
}

// ---- other valid shapes to start from ----

// Levels the example at 2-2 with one more Blue goal.
function level(m) {
  m.events.push({ ...event(m, 's4'), id: 's7', seq: 14, t: 86000, outcome: 'goal' });
  m.events.push({ ...event(m, 'g1'), id: 'g4', seq: 15, t: 86500, shotId: 's7' });
  m.result.finalScore = [2, 2];
}
function toDraw(m) {
  level(m);
  m.setup.ruleset = 'draw';
  Object.assign(m.result, { ending: 'draw', winner: null });
}
function toGolden(m) {
  level(m);
  m.periods.push({ period: 'golden', fromMs: 90000, toMs: 95000 });
  m.events.push({ ...event(m, 'g1'), id: 'g5', seq: 16, t: 95000, period: 'golden', shotId: null });
  Object.assign(m.result, { ending: 'golden', finalScore: [3, 2], winner: 0, liveMs: 95000 });
}
function toExtra(m) {
  toGolden(m);
  m.setup.ruleset = 'extra';
  m.periods = [m.periods[0], { period: 'et1', fromMs: 90000, toMs: 120000 }, { period: 'et2', fromMs: 120000, toMs: 150000 }];
  Object.assign(event(m, 'g5'), { period: 'et1' });
  Object.assign(m.result, { ending: 'extra', liveMs: 150000 });
}
const kick = (n, side, scored) => ({ id: 'k' + n, seq: 20 + n, type: 'kick', period: 'pens', t: 90000, side, slot: 'fwdA', scored });
function toPens(m) {
  level(m);
  m.setup.ruleset = 'pens';
  m.events.push(kick(1, 0, true), kick(2, 1, false));
  Object.assign(m.result, { ending: 'pens', winner: 0, pens: [1, 0] });
}
function toExtraPens(m) {
  level(m);
  m.setup.ruleset = 'extra';
  m.periods.push({ period: 'et1', fromMs: 90000, toMs: 120000 }, { period: 'et2', fromMs: 120000, toMs: 150000 });
  m.events.push({ ...kick(1, 0, false), t: 150000 }, { ...kick(2, 1, true), t: 150000 });
  Object.assign(m.result, { ending: 'pens', winner: 1, pens: [0, 1], liveMs: 150000 });
}
function toQuit(m) {
  Object.assign(m.result, { status: 'quit', ending: null, winner: null });
}
const from = (start, change) => (m) => {
  start(m);
  change(m);
};

check('accepts the example', () => assert.deepStrictEqual(validateMatch(example), []));
accepted('a draw', toDraw);
accepted('a golden goal', toGolden);
accepted('extra time', toExtra);
accepted('a shootout', toPens);
accepted('a shootout after extra time', toExtraPens);
accepted('an unfinished match', toQuit);
for (const status of ['disconnect', 'interrupted', 'unknown']) accepted('status ' + status, from(toQuit, (m) => (m.result.status = status)));
accepted('an unfinished match that stops early', (m) => {
  toQuit(m);
  m.periods[0].toMs = m.result.liveMs = 85000;
});
accepted('a whistle held up 5000 ms', (m) => (m.periods[0].toMs = m.result.liveMs = 95000));
accepted('a decided match under each ruleset', (m) => (m.setup.ruleset = 'draw'));
accepted('a human playtest', (m) => Object.assign(m, { source: 'human-playtest', authority: 'server', build: 'v37', matchId: 'm-' + '0a'.repeat(16) }));
accepted('a CPU simulation', (m) =>
  Object.assign(m, { source: 'cpu-sim', authority: 'bench', build: 'v37', matchId: 'sim-1', pairing: { scenario: 'a', seed: 0, sides: 'swapped', pairKey: 'k' } }));
accepted('context, roster and no difficulty', (m) => {
  m.context = { fixture: 'f1', attempt: 1, assistance: 'none', replay: false, tactic: 't', rematchOf: 'm-' + 'f'.repeat(32) };
  m.setup.sides[0].roster = [{ slot: 'gk', rating: 200, moves: ['a'], evolution: 0 }, { slot: 'def', rating: null, moves: [], evolution: null }];
  m.setup.difficulty = null;
});
accepted('unknown slots, points, flags and outcome', (m) => {
  Object.assign(event(m, 's4'), { slot: null, origin: null, keeper: null, move: 'x', outcome: 'unknown', flags: { chip: null, timed: null, volley: null, special: null } });
});
accepted('coordinates on the lines', (m) => Object.assign(event(m, 's4'), { origin: { x: 0, y: 1 }, keeper: { x: 1, y: 0 } }));
accepted('a rebound and a deflection', (m) => Object.assign(event(m, 's4'), { reboundOf: 's3', deflected: true }));
accepted('an own goal', (m) => Object.assign(event(m, 'g1'), { ownGoal: true, shotId: null }) && (event(m, 's1').outcome = 'block'));
accepted('partial goals with one missing', from((m) => (m.coverage.goals = 'partial'), (m) => drop(m, 'g3')));
accepted('absent families with no events', (m) => {
  for (const f of C.FAMILIES) m.coverage[f] = 'absent';
  m.events = [];
});
accepted('unknown slots when presence is not complete', (m) => {
  m.coverage.presence = 'partial';
  m.setup.sides[0].activeSlots = null;
});
accepted('leaving and not returning', (m) => drop(m, 'r1'));
accepted('leaving, returning and leaving again', (m) => m.events.push({ ...event(m, 'd1'), id: 'd2', seq: 20, t: 85000 }));
accepted('partial kicks', from(toPens, (m) => {
  m.coverage.kicks = 'partial';
  drop(m, 'k1');
}));

// ---- the match and its setup ----

for (const key of ['matchId', 'build', 'source', 'authority', 'pairing', 'setup', 'periods', 'result', 'coverage', 'events']) {
  refused('no ' + key, 'missing-field', (m) => delete m[key]);
}
const places = {
  match: (m) => m,
  setup: (m) => m.setup,
  'a side': (m) => m.setup.sides[1],
  'a roster line': (m) => (m.setup.sides[0].roster = [{ slot: 'gk', rating: 1, moves: [], evolution: 1 }])[0],
  context: (m) => (m.context = {}),
  pairing: (m) => (m.pairing = { scenario: 'a', seed: 1, sides: 'normal', pairKey: 'k' }),
  'a period': (m) => m.periods[0],
  result: (m) => m.result,
  coverage: (m) => m.coverage,
  origin: (m) => event(m, 's1').origin,
  keeper: (m) => event(m, 's1').keeper,
  flags: (m) => event(m, 's1').flags,
};
for (const id of ['s1', 'g1', 'f1', 'c1', 'd1', 'r1']) places['the ' + event(example, id).type + ' event'] = (m) => event(m, id);
for (const [where, pick] of Object.entries(places)) refused('an extra key in ' + where, 'unexpected-field', (m) => (pick(m).playerName = 'Someone'));
refused('an extra key in a kick', 'unexpected-field', from(toPens, (m) => (event(m, 'k1').name = 'x')));
for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
  check('refuses a key called ' + key, () => {
    const raw = fileOf([example]).replace('"setup":{', '"setup":{"' + key + '":{"a":1},');
    const got = load(raw);
    assert.strictEqual(got.counts.rejected, 1);
    assert.strictEqual(got.diagnostics[0].code, 'unexpected-field');
  });
}

refused('a record that is not an object', 'bad-value', (m) => (m.setup = null));
check('refuses records of the wrong kind', () => {
  for (const v of [null, 1, 'x', true, [], [example]]) assert.ok(codes(v).includes('bad-value'));
});
refused('a match ID of the wrong source', 'bad-value', (m) => (m.matchId = 'sim-1'));
refused('a match ID with a capital', 'bad-value', (m) => (m.matchId = 'syn-A'));
refused('a long match ID', 'bad-value', (m) => (m.matchId = 'syn-' + 'a'.repeat(61)));
refused('a playtest ID that is short', 'bad-value', (m) => Object.assign(m, { source: 'human-playtest', authority: 'host', build: 'v1', matchId: 'm-abc' }));
refused('a build that is not a code', 'bad-value', (m) => (m.build = 'syn a'));
refused('a long build', 'bad-value', (m) => (m.build = 'syn-' + 'a'.repeat(37)));
refused('a synthetic build without syn-', 'bad-value', (m) => (m.build = 'v1'));
refused('a real build starting syn-', 'bad-value', (m) => Object.assign(m, { source: 'human-playtest', authority: 'host', matchId: 'm-' + '0'.repeat(32) }));
refused('an unknown source', 'bad-value', (m) => (m.source = 'real'));
refused('an unknown authority', 'bad-value', (m) => (m.authority = 'me'));
refused('synthetic by a server', 'bad-value', (m) => (m.authority = 'server'));
refused('a playtest by a fixture', 'bad-value', (m) => Object.assign(m, { source: 'human-playtest', build: 'v1', matchId: 'm-' + '0'.repeat(32) }));
refused('a playtest by a bench', 'bad-value', (m) => Object.assign(m, { source: 'human-playtest', authority: 'bench', build: 'v1', matchId: 'm-' + '0'.repeat(32) }));
const sim = { source: 'cpu-sim', authority: 'bench', build: 'v1', matchId: 'sim-1' };
refused('a CPU simulation without pairing', 'bad-value', (m) => Object.assign(m, sim));
refused('a CPU simulation by a host', 'bad-value', (m) => Object.assign(m, sim, { authority: 'host', pairing: { scenario: 'a', seed: 1, sides: 'normal', pairKey: 'k' } }));
refused('a paired playtest', 'bad-value', (m) =>
  Object.assign(m, { source: 'human-playtest', authority: 'host', build: 'v1', matchId: 'm-' + '0'.repeat(32), pairing: { scenario: 'a', seed: 1, sides: 'normal', pairKey: 'k' } }));
for (const [key, value] of [['scenario', 'a b'], ['seed', -1], ['seed', 1.5], ['seed', '1'], ['sides', 'both'], ['pairKey', '']]) {
  refused('pairing.' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (m.pairing = { scenario: 'a', seed: 1, sides: 'normal', pairKey: 'k', [key]: value }));
}
refused('pairing without a seed', 'missing-field', (m) => (m.pairing = { scenario: 'a', sides: 'normal', pairKey: 'k' }));

for (const [key, value] of [['mode', 'lan'], ['ruleset', 'none'], ['venue', 'São Paulo'], ['difficulty', 'insane'], ['durationMs', 9999], ['durationMs', 3600001], ['durationMs', 90000.5], ['sides', []]]) {
  refused('setup.' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (m.setup[key] = value));
}
refused('three sides', 'bad-value', (m) => m.setup.sides.push(clone(m.setup.sides[0])));
refused('no difficulty key', 'missing-field', (m) => delete m.setup.difficulty);
for (const [key, value] of [['control', 'wheel'], ['humans', 5], ['cpus', -1], ['humans', 1.5], ['activeSlots', ['gk', 'gk']], ['activeSlots', ['striker']], ['activeSlots', 'gk'], ['roster', {}]]) {
  refused('a side with ' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (m.setup.sides[0][key] = value));
}
refused('unknown slots with complete presence', 'bad-coverage', (m) => (m.setup.sides[0].activeSlots = null));
for (const [key, value] of [['slot', 'x'], ['rating', 201], ['rating', -1], ['rating', '80'], ['moves', ['a b']], ['moves', null], ['evolution', -1], ['evolution', 0.5]]) {
  refused('a roster with ' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (m.setup.sides[0].roster = [{ slot: 'gk', rating: 1, moves: [], evolution: 1, [key]: value }]));
}
refused('a roster line without moves', 'missing-field', (m) => (m.setup.sides[0].roster = [{ slot: 'gk', rating: 1, evolution: 1 }]));
for (const [key, value] of [['fixture', 'a b'], ['attempt', 0], ['assistance', 1], ['replay', 'no'], ['tactic', null], ['rematchOf', 'bob']]) {
  refused('context.' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (m.context = { [key]: value }));
}
refused('context null', 'bad-value', (m) => (m.context = null));
for (const f of C.FAMILIES) {
  refused('no coverage of ' + f, 'missing-field', (m) => delete m.coverage[f]);
  refused('coverage of ' + f + ' misspelt', 'bad-value', (m) => (m.coverage[f] = 'full'));
}

// ---- periods ----

refused('no periods', 'bad-time', (m) => (m.periods = []));
refused('periods that are not a list', 'bad-time', (m) => (m.periods = {}));
refused('a pens period', 'bad-time', from(toPens, (m) => m.periods.push({ period: 'pens', fromMs: 90000, toMs: 90000 })));
refused('reg twice', 'bad-time', (m) => m.periods.push(clone(m.periods[0])));
refused('a first period that is not reg', 'bad-time', (m) => (m.periods[0].period = 'golden'));
refused('et2 before et1', 'bad-time', from(toExtra, (m) => ([m.periods[1].period, m.periods[2].period] = ['et2', 'et1'])));
refused('reg not starting at 0', 'bad-time', (m) => (m.periods[0].fromMs = 1));
refused('a gap between periods', 'bad-time', from(toGolden, (m) => (m.periods[1].fromMs = 90001)));
refused('a period ending before it starts', 'bad-time', from(toGolden, (m) => (m.periods[1].toMs = m.result.liveMs = 80000)));
refused('periods not ending at liveMs', 'bad-time', (m) => (m.result.liveMs = 91000));
refused('a completed match cut short', 'bad-time', (m) => (m.periods[0].toMs = m.result.liveMs = 89999));
refused('a whistle held too long', 'bad-time', (m) => (m.periods[0].toMs = m.result.liveMs = 95001));
refused('an unfinished match running long', 'bad-time', from(toQuit, (m) => (m.periods[0].toMs = m.result.liveMs = 95001)));
refused('golden goal under a draw ruleset', 'bad-time', from(toGolden, (m) => (m.setup.ruleset = 'draw')));
refused('a fractional period end', 'bad-time', (m) => (m.periods[0].toMs = 90000.5));
refused('a fractional liveMs', 'bad-time', (m) => (m.result.liveMs = 90000.5));

// ---- result and the ending table ----

for (const key of ['status', 'ending', 'startScore', 'finalScore', 'winner', 'pens', 'liveMs']) refused('no result.' + key, 'missing-field', (m) => delete m.result[key]);
for (const [key, value] of [['status', 'done'], ['ending', 'sudden'], ['startScore', [0]], ['startScore', [0, -1]], ['finalScore', [1, 100]], ['finalScore', '1-2'], ['winner', 2], ['winner', '1'], ['pens', [1]]]) {
  refused('result.' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (m.result[key] = value));
}
refused('a completed match with no ending', 'bad-result', (m) => (m.result.ending = null));
refused('an unfinished match with an ending', 'bad-result', (m) => Object.assign(m.result, { status: 'quit', winner: null }));
refused('an unfinished match with a winner', 'bad-result', (m) => Object.assign(m.result, { status: 'quit', ending: null }));
refused('regulation: the wrong winner', 'bad-result', (m) => (m.result.winner = 0));
refused('regulation: no winner', 'bad-result', (m) => (m.result.winner = null));
refused('regulation: level', 'bad-result', from(toDraw, (m) => (m.result.ending = 'regulation')));
refused('regulation: with extra periods', 'bad-result', from(toGolden, (m) => (m.result.ending = 'regulation')));
refused('regulation: with a shootout score', 'bad-result', (m) => (m.result.pens = [1, 0]));
refused('draw: under another ruleset', 'bad-result', from(toDraw, (m) => (m.setup.ruleset = 'golden')));
refused('draw: with a winner', 'bad-result', from(toDraw, (m) => (m.result.winner = 0)));
refused('draw: scores differ', 'bad-result', (m) => {
  m.setup.ruleset = 'draw';
  Object.assign(m.result, { ending: 'draw', winner: null });
});
refused('golden: under another ruleset', 'bad-result', from(toExtra, (m) => (m.result.ending = 'golden')));
refused('golden: without its period', 'bad-result', (m) => (m.result.ending = 'golden'));
refused('golden: won by two', 'bad-result', from(toGolden, (m) => (m.result.finalScore = [4, 2])));
refused('golden: the wrong winner', 'bad-result', from(toGolden, (m) => (m.result.winner = 1)));
refused('extra: under another ruleset', 'bad-result', from(toGolden, (m) => (m.result.ending = 'extra')));
refused('extra: without et2', 'bad-result', from(toExtra, (m) => {
  m.periods.pop();
  m.result.liveMs = 120000;
}));
refused('extra: level', 'bad-result', from(toExtra, (m) => Object.assign(m.result, { finalScore: [2, 2], winner: null })));
refused('pens: under another ruleset', 'bad-result', from(toPens, (m) => (m.setup.ruleset = 'golden')));
refused('pens: after extra without extra periods', 'bad-result', from(toPens, (m) => (m.setup.ruleset = 'extra')));
refused('pens: no shootout score', 'bad-result', from(toPens, (m) => (m.result.pens = null)));
refused('pens: a level shootout', 'bad-result', from(toPens, (m) => (m.result.pens = [1, 1])));
refused('pens: scores not level', 'bad-result', (m) => {
  m.setup.ruleset = 'pens';
  Object.assign(m.result, { ending: 'pens', winner: 0, pens: [1, 0] });
});
refused('pens: the wrong winner', 'bad-result', from(toPens, (m) => (m.result.winner = 1)));
refused('a kick without a shootout', 'bad-result', from(toPens, (m) => {
  toQuit(m);
  m.result.pens = null;
}));

// ---- coverage and scores ----

for (const [type, family] of Object.entries(C.FAMILY_OF)) {
  if (type === 'kick') continue;
  refused('a ' + type + ' when ' + family + ' are absent', 'bad-coverage', (m) => (m.coverage[family] = 'absent'));
}
refused('a kick when kicks are absent', 'bad-coverage', from(toPens, (m) => (m.coverage.kicks = 'absent')));
refused('complete goals short of the score', 'bad-score', (m) => drop(m, 'g3'));
refused('complete goals over the score', 'bad-score', (m) => (m.result.finalScore = [0, 2]));
refused('partial goals over the score', 'bad-score', from((m) => (m.coverage.goals = 'partial'), (m) => (m.result.finalScore = [0, 2])));
refused('a start score that is not counted', 'bad-score', (m) => (m.result.startScore = [1, 0]));
refused('a score that falls', 'bad-score', from((m) => (m.coverage.goals = 'absent'), (m) => {
  drop(m, 'g1', 'g2', 'g3');
  m.result.startScore = [2, 0];
}));
refused('a scoring shot without its goal', 'bad-score', from((m) => (m.result.finalScore = [1, 1]), (m) => drop(m, 'g3')));
refused('complete kicks short of pens', 'bad-score', from(toPens, (m) => drop(m, 'k1')));
refused('complete kicks over pens', 'bad-score', from(toPens, (m) => (event(m, 'k2').scored = true)));

// ---- events ----

refused('events that are not a list', 'bad-value', (m) => (m.events = {}));
refused('an event that is null', 'bad-value', (m) => m.events.push(null));
refused('too many events', 'too-large', (m) => (m.events = new Array(5001).fill(m.events[0])));
for (const key of ['id', 'seq', 'type', 'period', 't', 'side', 'slot']) refused('an event without ' + key, 'missing-field', (m) => delete event(m, 's1')[key]);
for (const id of ['s1', 'g1', 'f1', 'c1', 'd1', 'r1']) {
  for (const key of Object.keys(event(example, id)).filter((k) => !['id', 'seq', 'type', 'period', 't', 'side', 'slot'].includes(k))) {
    refused('a ' + event(example, id).type + ' without ' + key, 'missing-field', (m) => delete event(m, id)[key]);
  }
}
refused('a kick without scored', 'missing-field', from(toPens, (m) => delete event(m, 'k1').scored));
for (const [id, key, value] of [
  ['s1', 'id', 'a b'], ['s1', 'type', 'pass'], ['s1', 'type', 'constructor'], ['s1', 'side', 2], ['s1', 'side', '0'], ['s1', 'slot', 'mid'],
  ['s1', 'deflected', null], ['s1', 'move', 'a b'], ['s1', 'outcome', 'miss'], ['s1', 'origin', { x: 1.01, y: 0 }], ['s1', 'origin', { x: 0, y: -0.1 }],
  ['s1', 'keeper', { x: '1', y: 0 }], ['s1', 'keeper', []], ['s1', 'flags', null], ['s1', 'flags', { chip: 1, timed: false, volley: false, special: false }],
  ['g1', 'ownGoal', 0], ['f1', 'foeSlot', 'x'], ['f1', 'winnerSide', 2], ['c1', 'color', 'blue'], ['d1', 'reason', 'tired'],
]) {
  refused(id + '.' + key + ' ' + JSON.stringify(value), 'bad-value', (m) => (event(m, id)[key] = value));
}
refused('a point without y', 'missing-field', (m) => delete event(m, 's1').origin.y);
refused('flags without volley', 'missing-field', (m) => delete event(m, 's1').flags.volley);
refused('a number for scored', 'bad-value', from(toPens, (m) => (event(m, 'k1').scored = 1)));
refused('an id used twice', 'bad-reference', (m) => (event(m, 's2').id = 's1'));
refused('seq that stands still', 'bad-order', (m) => (event(m, 'g1').seq = 1));
refused('a fractional seq', 'bad-order', (m) => (event(m, 'g1').seq = 1.5));
refused('time going back', 'bad-order', (m) => (event(m, 'g1').t = 9000));
refused('a fractional time', 'bad-time', (m) => (event(m, 's1').t = 9400.5));
refused('a negative time', 'bad-time', (m) => (event(m, 's1').t = -1));
refused('a time past the end', 'bad-time', (m) => (event(m, 'g3').t = 90001));
refused('a period not played', 'bad-time', (m) => (event(m, 'g3').period = 'golden'));
refused('an unknown period', 'bad-time', (m) => (event(m, 'g3').period = 'half'));
refused('a time before its period', 'bad-time', from(toGolden, (m) => (event(m, 's6').period = 'golden')));
refused('an earlier period after a later one', 'bad-order', from(toGolden, (m) => m.events.push({ ...event(m, 's4'), id: 's8', seq: 30, t: 95000, period: 'golden' }, { ...event(m, 's4'), id: 's9', seq: 31, t: 95000 })));
refused('a shot in the shootout', 'bad-time', from(toPens, (m) => m.events.push({ ...event(m, 's4'), id: 's8', seq: 30, t: 90000, period: 'pens' })));
refused('a kick outside pens', 'bad-time', from(toPens, (m) => (event(m, 'k1').period = 'reg')));
refused('a kick before the end', 'bad-time', from(toPens, (m) => (event(m, 'k1').t = 89000)));

refused('a goal pointing nowhere', 'bad-reference', (m) => (event(m, 'g1').shotId = 'zz'));
refused('a goal pointing forward', 'bad-reference', (m) => (event(m, 'g1').shotId = 's2'));
refused('a goal pointing at a fight', 'bad-reference', (m) => (event(m, 'g3').shotId = 'f1'));
refused('a goal from the other side\'s shot', 'bad-reference', (m) => (event(m, 'g2').shotId = 's1'));
refused('a goal from a saved shot', 'bad-reference', (m) => (event(m, 's6').outcome = 'save'));
refused('two goals from one shot', 'bad-reference', (m) => (event(m, 'g3').shotId = 's3'));
refused('an own goal with a shot', 'bad-reference', (m) => (event(m, 'g1').ownGoal = true));
refused('a rebound of a goal event', 'bad-reference', (m) => (event(m, 's2').reboundOf = 'g1'));
refused('a rebound of itself', 'bad-reference', (m) => (event(m, 's2').reboundOf = 's2'));
refused('a card for no fight', 'bad-reference', (m) => (event(m, 'c1').fightId = 's1'));
refused('a departure for no fight', 'bad-reference', (m) => (event(m, 'd1').fightId = 'c1'));
refused('a return without a departure', 'bad-reference', (m) => (event(m, 'r1').departId = null));
refused('a return pointing at a card', 'bad-reference', (m) => (event(m, 'r1').departId = 'c1'));
refused('a return by another slot', 'bad-reference', (m) => (event(m, 'r1').slot = 'def'));
refused('a return by the other side', 'bad-reference', (m) => (event(m, 'r1').side = 1));
refused('a second return', 'bad-reference', (m) => m.events.push({ ...event(m, 'r1'), id: 'r2', seq: 20, t: 85000 }));
refused('leaving twice', 'bad-reference', (m) => m.events.splice(6, 0, { ...event(m, 'd1'), id: 'd2', seq: 6.5 }));
refused('leaving without being on', 'bad-reference', (m) => (m.setup.sides[0].activeSlots = ['gk', 'def', 'fwdA']));
refused('an unknown slot leaving', 'bad-reference', (m) => {
  drop(m, 'r1');
  event(m, 'd1').slot = null;
});

// ---- diagnostics ----

check('diagnostics have every field, and the match ID only when it has the right form', () => {
  const m = clone(example);
  m.build = 'x';
  const [d] = validateMatch(m);
  assert.deepStrictEqual(Object.keys(d), ['severity', 'code', 'file', 'index', 'matchId', 'path', 'message']);
  assert.strictEqual(d.matchId, example.matchId);
  m.matchId = 'Jane Doe';
  assert.ok(validateMatch(m).every((x) => x.matchId === null));
});
check('paths name the place', () => {
  const m = clone(example);
  event(m, 's2').origin.x = 9;
  assert.strictEqual(validateMatch(m)[0].path, 'events[2].origin.x');
});
check('a refused value is never repeated, and a key is cut to 40', () => {
  const secret = 'jane.doe@example.com';
  const m = clone(example);
  Object.assign(m, { matchId: secret, build: secret, source: secret, authority: secret });
  Object.assign(m.setup, { mode: secret, venue: secret });
  Object.assign(event(m, 's1'), { id: secret, type: secret, slot: secret });
  event(m, 'g1').shotId = secret;
  m.ipAddress = '203.0.113.9';
  m['k'.repeat(500)] = secret;
  const got = JSON.stringify(load(fileOf([m])).diagnostics);
  assert.ok(!got.includes(secret) && !got.includes('203.0.113.9'));
  assert.ok(got.includes('k'.repeat(40)) && !got.includes('k'.repeat(41)));
});
check('thousands of errors in one record are capped and counted', () => {
  const m = clone(example);
  for (let i = 0; i < 3000; i++) m['extra' + i] = i;
  const got = validateMatch(m);
  assert.strictEqual(got.length, 21);
  assert.strictEqual(got[20].message, 'And 2980 more errors in this record.');
  assert.ok(C.DIAGNOSTICS.includes(got[20].code));
});

// ---- files ----

const fileError = (what, code, t) =>
  check('file: ' + what, () => {
    const got = importFiles([{ name: 'a.json', text: t }]);
    assert.deepStrictEqual(got.counts, { files: 1, read: 0, accepted: 0, duplicates: 0, conflicts: 0, rejected: 0 });
    assert.strictEqual(got.diagnostics.length, 1);
    assert.deepStrictEqual([got.diagnostics[0].code, got.diagnostics[0].index, got.diagnostics[0].file], [code, null, 'a.json']);
  });
fileError('empty text', 'bad-json', '');
fileError('cut short', 'bad-json', '{"format":');
fileError('not a string', 'bad-json', 42);
fileError('very deep and unclosed', 'bad-json', '['.repeat(200000));
fileError('null', 'bad-format', 'null');
fileError('a list', 'bad-format', '[]');
fileError('another format', 'bad-format', '{"format":"x","schemaVersion":1,"matches":[]}');
fileError('another version', 'bad-version', fileOf([], { schemaVersion: 2 }));
fileError('a version in quotes', 'bad-version', fileOf([], { schemaVersion: '1' }));
fileError('no matches', 'bad-format', '{"format":"' + C.FORMAT + '","schemaVersion":1}');
fileError('matches that are not a list', 'bad-format', fileOf({}));
fileError('an extra key at the top', 'unexpected-field', fileOf([], { author: 'x' }));
fileError('too many matches', 'too-large', fileOf(new Array(5001).fill(0)));
fileError('too many characters', 'too-large', ' '.repeat(C.LIMITS.fileChars + 1));

check('a byte order mark is read past', () => assert.strictEqual(load('\ufeff' + text).counts.accepted, 1));
check('hostile values never throw and are refused', () => {
  const values = ['null', '1e999', '-1e999', '1e308', '"x"', '[]', '{}', 'true', '[null]', '{"__proto__":{}}', '[[[[[[]]]]]]', '{"length":1e9}', '{"constructor":{"prototype":1}}'];
  const paths = [];
  (function walk(v, at) {
    if (!v || typeof v !== 'object') return;
    for (const k of Object.keys(v)) {
      paths.push([...at, k]);
      walk(v[k], [...at, k]);
    }
  })(example, []);
  for (const start of [example, ((m) => (toPens(m), m))(clone(example))]) {
    for (const p of paths) {
      for (const value of values) {
        const m = clone(start);
        const holder = p.slice(0, -1).reduce((o, k) => o[k], m);
        holder[p[p.length - 1]] = '@@';
        const got = load(fileOf([m]).replace('"@@"', () => value));
        assert.strictEqual(got.counts.read, 1);
        assert.strictEqual(got.counts.accepted + got.counts.rejected, 1);
      }
    }
  }
});
check('importFiles survives odd arguments', () => {
  for (const v of [undefined, null, {}, 'x', [null], [{}], [1]]) assert.strictEqual(importFiles(v).counts.accepted, 0);
});

const other = () => ({ ...clone(example), matchId: 'syn-other' });
const changed = () => ({ ...clone(example), build: 'syn-changed' });
const reordered = () => Object.fromEntries(Object.entries(clone(example)).reverse());
const invalid = () => ({ ...clone(example), extra: 1 });

check('counts add up, and an invalid record is in neither duplicates nor conflicts', () => {
  const got = load(fileOf([example, reordered(), invalid(), other()]), 'nope', fileOf([example, invalid()]));
  assert.deepStrictEqual(got.counts, { files: 3, read: 6, accepted: 2, duplicates: 2, conflicts: 0, rejected: 2 });
  assert.deepStrictEqual(got.matches.map((m) => m.matchId), [example.matchId, 'syn-other'].sort());
  assert.strictEqual(got.diagnostics.filter((d) => d.severity === 'info' && d.code === 'duplicate').length, 2);
});
check('a conflict leaves out every record with that ID', () => {
  const got = load(fileOf([example, example, other()]), fileOf([changed()]));
  assert.deepStrictEqual(got.counts, { files: 2, read: 4, accepted: 1, duplicates: 0, conflicts: 3, rejected: 0 });
  assert.strictEqual(got.diagnostics.filter((d) => d.severity === 'error' && d.code === 'conflict').length, 3);
});
check('the order of the files changes neither the matches nor the counts', () => {
  const sets = [
    [fileOf([example, other()]), fileOf([reordered()])],
    [fileOf([example]), fileOf([changed(), other()]), fileOf([reordered()])],
  ];
  for (const set of sets) {
    const a = load(...set);
    const b = load(...set.slice().reverse());
    assert.strictEqual(JSON.stringify([a.matches, a.counts]), JSON.stringify([b.matches, b.counts]));
  }
});
check('inputs are not changed, and a second run gives the same bytes', () => {
  const files = [{ name: 'a', text: fileOf([example, reordered(), invalid()]) }];
  const before = JSON.stringify(files);
  assert.strictEqual(JSON.stringify(importFiles(files)), JSON.stringify(importFiles(files)));
  assert.strictEqual(JSON.stringify(files), before);
  const m = invalid();
  const was = JSON.stringify(m);
  validateMatch(m);
  assert.strictEqual(JSON.stringify(m), was);
});

console.log('input check: ' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
