'use strict';
// Wave 5: matches in the family room as the server records them (tools/wave5/online.md). The room on
// its own, with pretend phones and skipped time. No browser, no socket, a few seconds.
//   node tools/wave5/online/check.js
const assert = require('assert');
const { Room } = require('../../../server/room');
const { parse } = require('../../../server/msg');
const { FS, BUILD } = require('../../../server/sim');
const input = require('../input/input.js');

const CODE = '3141592653';
const real = Math.random;
let n = 0;
let bad = 0;
function ok(what, fn) {
  try {
    fn();
    n++;
    console.log('  ok  ' + what);
  } catch (e) {
    bad++;
    console.log('  NO  ' + what + '\n      ' + String(e.stack || e).split('\n').slice(0, 8).join('\n      '));
  } finally {
    Math.random = real;
  }
}
// The same dice every time.
function dice(seed) {
  let a = seed >>> 0;
  let draws = 0;
  Math.random = () => {
    draws++;
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => draws;
}

const logs = [];
const room = (o) => new Room(Object.assign({ code: CODE, log: (s) => logs.push(s), match: { duration: 40 } }, o));
let ip = 0;
// share: true, false, or left out for a phone that never says a word about it.
function phone(r, name, share, by, key) {
  const c = {
    addr: '203.0.113.' + ++ip, home: false, out: [], code: null, name,
    send(t) { this.out.push(JSON.parse(t)); },
    backlog: () => 0,
    close(code) { this.code = code; },
    say(m) { r.message(this, JSON.stringify(m)); },
    all(t) { return this.out.filter((m) => m.t === t); },
    last(t) { return this.all(t).pop(); },
    // A draw ends it: these players never take a penalty.
    go() {
      this.say({ t: 'set', k: 'end', v: 3 });
      this.say({ t: 'go' });
    },
    rec(on, kind) { this.say({ t: 'rec', on, by: kind || 'unknown' }); },
  };
  r.open(c);
  c.say({ t: 'join', v: FS.ROOM_V, code: CODE, name, key: key || '' });
  c.key = c.last('hi').key;
  if (share !== undefined) c.rec(share, by);
  return c;
}
// Runs at the ball and shoots, from what the last snapshot shows.
function press(c, i) {
  const s = c.last('s');
  const st = c.last('start');
  if (!s || !st || st.you < 0 || s.c[st.you] < 0) return c.say({ t: 'k' });
  const p = s.p[s.c[st.you]];
  const has = s.b[7] === s.c[st.you];
  const dx = has ? (st.seats[st.you].team ? -1 : 1) : s.b[0] - p[0];
  const dy = has ? 0 : s.b[1] - p[1];
  const d = Math.hypot(dx, dy) || 1;
  const wind = has && i % 16 < 6;
  c.say({ t: 'i', d: [dx / d, dy / d, 16 | (wind ? 1 : 0), (has && i % 16 === 0 ? 1 : 0) | (!has && d < 60 && i % 10 === 0 ? 4 : 0), null, -1] });
}
const steps = (r, list, secs, stop) => {
  for (let i = 0; i < secs * 20 && !(stop && stop()); i++) {
    for (const c of list) press(c, i);
    r.step(0.05);
    for (const c of list) c.out = c.out.filter((m, k) => m.t !== 's' || k > c.out.length - 4);
  }
};
const whole = (r, list) => steps(r, list, 900, () => r.st === 'result');
const valid = (m) => assert.deepEqual(input.validateMatch(m), []);

ok('four people who all share: one whole match, the same for each of them, and valid', () => {
  dice(1);
  const r = room();
  const all = ['ANA', 'BEN', 'CAM', 'DAN'].map((q) => phone(r, q, true));
  const watcher = phone(r, 'EVA', true);
  watcher.say({ t: 'team', team: -1 });
  all[0].go();
  all.forEach((c, i) => c.rec(true, ['touch', 'touch', 'touch', 'pad'][i]));
  whole(r, all);
  assert.equal(r.st, 'result');
  const got = all.map((c) => c.all('rec'));
  assert.ok(got.every((q) => q.length === 1), 'not one each: ' + got.map((q) => q.length));
  assert.equal(watcher.all('rec').length, 0, 'somebody who only watched has it');
  const m = got[0][0].m;
  for (const q of got) assert.deepEqual(q[0].m, m);
  valid(m);
  assert.deepEqual([m.source, m.authority, m.setup.mode, m.build, m.result.status], ['human-playtest', 'server', 'room', BUILD, 'completed']);
  assert.match(BUILD, /^v\d+$/);
  assert.match(m.matchId, /^m-[0-9a-f]{32}$/);
  assert.deepEqual(m.setup.sides.map((s) => s.humans), [2, 2]);
  assert.deepEqual(m.setup.sides.map((s) => s.control).sort(), ['mixed', 'touch']);
  assert.equal(m.setup.difficulty, null);
  const s = all[0].last('s');
  assert.deepEqual(m.result.finalScore, s.sc);
  assert.deepEqual([0, 1].map((t) => m.events.filter((e) => e.type === 'shot' && e.side === t).length), s.st.map((q) => q[0]), 'the shots on the board');
  assert.deepEqual(Object.values(m.coverage), Array(6).fill('complete'));
  const text = JSON.stringify(m);
  for (const w of ['ANA', 'BEN', 'CAM', 'DAN', 'EVA', CODE, '203.0.113'].concat(all.map((c) => c.key))) assert.ok(!text.includes(w), w);
  console.log('      ' + m.result.finalScore.join('-') + ', ' + m.events.length + ' events, ' + text.length + ' bytes');

  // A rematch is a match of its own.
  all[0].go();
  whole(r, all);
  const next = all[1].all('rec')[1].m;
  valid(next);
  assert.notEqual(next.matchId, m.matchId);
  assert.deepEqual(next.setup.sides.map((q) => q.control), ['unknown', 'unknown'], 'what they used in the match before');
});

ok('against the computer: its side says so, and how hard it was', () => {
  dice(2);
  const r = room();
  const a = phone(r, 'ANA', true);
  a.go();
  a.rec(true, 'keyboard');
  whole(r, [a]);
  const m = a.last('rec').m;
  valid(m);
  assert.deepEqual(m.setup.sides.map((s) => [s.control, s.humans]), [['keyboard', 1], ['cpu', 0]]);
  assert.equal(m.setup.difficulty, 'normal');
});

for (const [what, two] of [['has said no', false], ['has a game that says nothing', undefined]]) {
  ok('one of them ' + what + ': nothing is recorded, for nobody', () => {
    dice(3);
    const r = room();
    const all = [phone(r, 'ANA', true), phone(r, 'BEN', two)];
    all[0].go();
    assert.equal(r.tape, null);
    all[1].rec(true); // too late for this one
    whole(r, all);
    assert.ok(all.every((c) => !c.all('rec').length));
    all[0].go();
    whole(r, all);
    assert.ok(all.every((c) => c.all('rec').length === 1), 'the next one is');
  });
}

ok('a watcher who does not share is in no record, so he does not stand in the way', () => {
  dice(4);
  const r = room();
  const a = phone(r, 'ANA', true);
  const w = phone(r, 'WIM', false);
  w.say({ t: 'team', team: -1 });
  a.go();
  steps(r, [a], 5);
  w.rec(false);
  assert.ok(r.tape);
});

ok('somebody says no in the middle: the match is forgotten and plays on', () => {
  dice(5);
  const r = room();
  const all = [phone(r, 'ANA', true), phone(r, 'BEN', true)];
  all[0].go();
  steps(r, all, 10);
  assert.ok(r.tape);
  all[1].rec(false);
  assert.equal(r.tape, null);
  all[1].rec(true); // and again yes: from the next match on
  whole(r, all);
  assert.equal(r.st, 'result');
  assert.ok(all.every((c) => !c.all('rec').length));
});

ok('the captain ends it: a quit. Somebody who went home has no copy, and one whose line fell has it when he is back', () => {
  dice(6);
  const r = room();
  const all = ['ANA', 'BEN', 'CAM'].map((q) => phone(r, q, true));
  all[0].go();
  steps(r, all, 12);
  all[2].say({ t: 'bye' });
  r.closed(all[1]);
  steps(r, [all[0]], 4);
  const back = phone(r, 'BEN', undefined, '', all[1].key); // has not said anything yet: his word stands
  steps(r, [all[0], back], 2);
  all[0].say({ t: 'lobby' });
  assert.equal(r.st, 'lobby');
  const m = all[0].last('rec').m;
  valid(m);
  assert.deepEqual([m.result.status, m.result.ending, m.result.winner], ['quit', null, null]);
  assert.deepEqual(back.last('rec').m, m);
  assert.equal(all[1].all('rec').length + all[2].all('rec').length, 0);
});

ok('the same match, to the last number, with the recorder and without', () => {
  const play = (share) => {
    const draws = dice(7);
    const r = room();
    const all = [phone(r, 'ANA', share), phone(r, 'BEN', share)];
    all[0].say({ t: 'set', k: 'stars', v: 0 });
    all[0].go();
    whole(r, all);
    assert.equal(all[0].all('rec').length, share ? 1 : 0);
    const s = all[0].last('s');
    delete s.n; // counts every snapshot of this program
    return JSON.stringify([draws(), s, r.sim.m.time, r.sim.m.ball.kickId]);
  };
  assert.equal(play(true), play(false));
});

ok('a recorder that breaks stops nobody: starting, listening, or handing out', () => {
  const L = FS.PlayLog;
  const was = [L.watch, L.point];
  const boom = () => {
    throw new Error('broken on purpose');
  };
  try {
    for (const how of ['watch', 'point', 'record']) {
      dice(8);
      [L.watch, L.point] = was;
      if (how === 'watch') L.watch = boom;
      if (how === 'point') L.point = boom;
      if (how === 'record') L.watch = (...q) => Object.assign(Object.create(was[0](...q)), { record: boom });
      const r = room();
      const all = [phone(r, 'ANA', true), phone(r, 'BEN', true)];
      all[0].go();
      whole(r, all);
      assert.equal(r.st, 'result', how);
      const got = all[0].last('rec');
      if (how === 'point') {
        valid(got.m);
        assert.equal(got.m.coverage.shots, 'partial');
      } else assert.equal(got, undefined);
    }
    assert.equal(logs.filter((s) => s.startsWith('no match statistics')).length, 2);
    assert.ok(logs.every((s) => s.startsWith('no match statistics')), logs[0]);
  } finally {
    [L.watch, L.point] = was;
  }
});

ok('a phone may say yes or no and what it plays with, and nothing else', () => {
  const say = (o) => parse(JSON.stringify(Object.assign({ t: 'rec' }, o)));
  assert.deepEqual(say({ on: true, by: 'touch', name: 'x' }), { t: 'rec', on: true, by: 'touch' });
  for (const o of [{}, { on: true }, { on: 1, by: 'touch' }, { on: true, by: 'cpu' }, { on: true, by: 'my thumb' }, { on: true, by: null }, { on: true, by: ['touch'] }]) assert.equal(say(o), null, JSON.stringify(o));
});

console.log(bad ? 'online check: ' + bad + ' FAILED, ' + n + ' fine' : 'online check: all ' + n + ' fine');
process.exitCode = bad ? 1 : 0;
