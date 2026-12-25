'use strict';
// Headless check of passing: does a pass reach the team-mate it was meant for?
// Control jumps to him the moment the ball is kicked, so what the player's thumb
// is doing while it travels matters. Each habit below gets the same passes.
//   node tools/passcheck.js [passes] [--report]   (--report: numbers only, never fails)
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
require(js('game.js'));
require(js('ending.js'));

const FS = window.FS;
const STEP = 1 / 120;
const N = Number(process.argv[2]) || 1500;
const report = process.argv.includes('--report');
const W = FS.PITCH.w;
const H = FS.PITCH.h;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
// The same passes every run, and for every habit.
let seed = 1;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// What the thumb does after the kick: where the stick points, given the pass.
const HABITS = {
  'keeps holding the pass direction': (o) => [o.dx, o.dy],
  'lets go of the stick': () => [0, 0],
  'heads for the goal': () => [1, 0],
  'runs across the pass': (o) => [-o.dy, o.dx],
  'runs to meet the ball': (o, m, b) => {
    const d = Math.hypot(b.x - m.x, b.y - m.y) || 1;
    return [(b.x - m.x) / d, (b.y - m.y) / d];
  },
};
const place = (p, x, y, vx, vy) => Object.assign(p, { x, y, z: 0, vx: vx || 0, vy: vy || 0, vz: 0, state: 'free', noBallT: 0, dizzy: 0, frozen: 0, trick: 0, cdSlide: 0 });

// marked: a defender stands this far to the side of the receiver, null for nobody,
// or 'lane': on the line of the pass, halfway.
function passes(habit, venue, marked) {
  seed = 42;
  const r = { got: 0, lost: 0, missed: 0, jump: 0, time: 0 };
  const m = new FS.Match({ venue, teams: [0, 1], humans: [0, null], duration: 9999, items: [] });
  while (m.phase !== 'play') m.update(STEP);
  const inp = FS.Input.p[0];
  const us = m.players.filter((p) => p.team === 0 && p.role !== 'gk');
  const them = m.players.filter((p) => p.team === 1 && p.role !== 'gk');
  for (let i = 0; i < N; i++) {
    m.phase = 'play';
    const from = us[0];
    const to = us[1];
    const dist = FS.rand(140, 480);
    let a, x, y, tx, ty;
    do {
      a = FS.rand(FS.TAU);
      x = FS.rand(150, W - 150);
      y = FS.rand(50, H - 50);
      tx = x + Math.cos(a) * dist;
      ty = y + Math.sin(a) * dist;
    } while (tx < 150 || tx > W - 150 || ty < 40 || ty > H - 40);
    const va = FS.rand(FS.TAU); // he was already running somewhere
    const v = FS.rand(0, 210);
    place(from, x, y);
    place(to, tx, ty, Math.cos(va) * v, Math.sin(va) * v);
    us[2].state = 'bin';
    us[2].binT = 99;
    for (const o of them) {
      o.state = 'bin';
      o.binT = 99;
    }
    const side = i % 2 ? 1 : -1;
    if (marked === 'lane') place(them[0], (x + tx) / 2, (y + ty) / 2);
    else if (marked !== null) place(them[0], tx - Math.sin(a) * marked * side, ty + Math.cos(a) * marked * side);
    m.give(from);
    from.faceX = Math.cos(a);
    from.faceY = Math.sin(a);
    m.update(STEP);
    const o = { dx: Math.cos(a), dy: Math.sin(a) };
    m.pass(from, to);
    let t = 0;
    let bx = 0;
    let by = 0;
    let done = false;
    while (t < 2 && !done) {
      const s = HABITS[habit](o, to, m.ball);
      inp.mx = s[0];
      inp.my = s[1];
      bx = m.ball.x;
      by = m.ball.y;
      m.update(STEP);
      t += STEP;
      if (m.phase !== 'play' || m.fight) break;
      const q = m.ball.owner;
      if (q === to) {
        r.got++;
        r.time += t;
        m.update(STEP);
        r.jump = Math.max(r.jump, Math.hypot(m.ball.x - bx, m.ball.y - by));
        done = true;
      } else if (q) {
        r.lost++;
        done = true;
      }
    }
    if (!done) r.missed++;
    inp.mx = inp.my = 0;
    m.fight = null;
    m.score = [0, 0];
    m.ball.inNet = null;
  }
  return { got: (100 * r.got) / N, lost: (100 * r.lost) / N, time: r.time / (r.got || 1), jump: r.jump };
}

const all = {};
for (const [what, marked] of [['nobody near', null], ['a defender 60 away', 60], ['a defender in the way', 'lane']]) {
  console.log(what + ':');
  all[what] = {};
  for (const habit of Object.keys(HABITS)) {
    const r = (all[what][habit] = passes(habit, 'rio', marked));
    console.log('  ' + habit.padEnd(34) + `arrives ${r.got.toFixed(0)}%  taken by the other side ${r.lost.toFixed(0)}%  after ${r.time.toFixed(2)}s  biggest jump ${r.jump.toFixed(0)}`);
  }
}
if (!report) {
  const low = (what) => Math.min(...Object.values(all[what]).map((r) => r.got));
  const jump = Math.max(...['nobody near', 'a defender 60 away'].flatMap((k) => Object.values(all[k]).map((r) => r.jump)));
  console.log('so:');
  check(low('nobody near') > 95, 'an open pass arrives whatever the thumb is doing');
  check(low('a defender 60 away') > 85, 'and with a defender beside him');
  check(low('a defender in the way') < 60, 'but a defender in the way still cuts it out');
  check(jump < 20, 'the ball rolls to his feet, it does not jump there');
  for (const v of ['bue', 'par']) check(passes('keeps holding the pass direction', v, null).got > 95, 'on the other courts too: ' + FS.VENUES[v].name);
  console.log(bad ? 'FAILED: ' + bad : 'OK');
  process.exit(bad ? 1 : 0);
}
