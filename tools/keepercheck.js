'use strict';
// Headless check of the keeper's throw: how often the other team steals it, that
// they are kept out of his space, and that a player can aim it.
//   node tools/keepercheck.js [matches per case]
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
const N = Number(process.argv[2]) || 60;
const STEP = 1 / 120;
const K = FS.Match.KEEPER;
const inp = FS.Input.p[0];
let bad = 0;
const check = (ok, what) => {
  if (ok) return;
  if (bad++ < 12) console.log('  FAIL ' + what);
};
const release = () => {
  inp.mx = inp.my = 0;
  inp.passP = false;
};

// ---- whole matches: who gets the ball after a throw
// human: team 0 belongs to a player who only ever leaves it to the keeper.
function matches(name, opts, limit) {
  let throws = 0;
  let stolen = 0;
  let conceded = 0;
  let goals = 0;
  let longest = 0; // the longest any opponent on his feet stayed in the space
  for (let i = 0; i < N; i++) {
    const m = new FS.Match(Object.assign({ venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 1) % 6], duration: 150 }, opts));
    let w = null;
    let held = 0;
    const stay = m.players.map(() => 0);
    const real = m.keeperThrow;
    m.keeperThrow = function (p, mx, my) {
      real.call(m, p, mx, my);
      if (opts.humans && p.team !== 0) return;
      throws++;
      w = { p, t: m.time, against: m.score[1 - p.team], got: false };
    };
    for (let s = 0; !m.done && s < 120 * 900; s++) {
      m.update(STEP);
      const o = m.ball.owner;
      held = o && o.role === 'gk' && m.phase === 'play' && !m.fight ? held + STEP : 0;
      check(held < K.wait + 0.1, name + ': a keeper kept the ball for ' + held.toFixed(1) + ' s');
      m.players.forEach((p, k) => {
        const near = held > 0 && p.team !== o.team && p.role !== 'gk' && p.state !== 'down' && p.state !== 'bin' && p.frozen <= 0 && Math.hypot(p.x - o.x, p.y - o.y) < K.zone - 12;
        stay[k] = near ? stay[k] + STEP : 0;
        longest = Math.max(longest, stay[k]);
      });
      if (!w) continue;
      if (!w.got && o && o !== w.p) {
        w.got = true;
        if (o.team !== w.p.team) stolen++;
      }
      if (m.score[1 - w.p.team] > w.against) {
        conceded++;
        w = null;
      } else if (m.time - w.t > 5) w = null;
    }
    // A golden goal can take for ever when the player never touches the ball.
    check(m.done || m.clock <= 0, name + ': a match never finished');
    goals += m.score[0] + m.score[1];
  }
  const pc = (a) => Math.round((100 * a) / throws);
  console.log(`${name.padEnd(16)} ${(throws / N).toFixed(1)} throws a match  stolen ${pc(stolen)}%  goal against within 5 s ${pc(conceded)}%  goals a match ${(goals / N).toFixed(1)}`);
  check(pc(stolen) < limit, `${name}: ${pc(stolen)}% of throws stolen, should be under ${limit}%`);
  check(longest < 1, name + ': an opponent stayed in the keeper\'s space for ' + longest.toFixed(1) + ' s');
}
matches('CPU v CPU', { attract: true }, 10);
for (const difficulty of ['beginner', 'easy', 'normal', 'hard']) matches('idle v ' + difficulty, { humans: [0, null], difficulty }, 20);

// ---- aiming it
function holding() {
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, null] });
  m.phase = 'play';
  m.players[0].x = 40;
  const mid = FS.PITCH.h / 2;
  m.players[0].y = mid;
  [[250, mid], [420, mid - 160], [420, mid + 160]].forEach((q, i) => {
    m.players[1 + i].x = q[0];
    m.players[1 + i].y = q[1];
  });
  for (let i = 5; i < 8; i++) m.players[i].x = FS.PITCH.w - 100;
  m.setCtrl(m.seats[0], m.players[1]);
  m.give(m.players[0]);
  m.items = [];
  m.itemT = 99;
  return m;
}
for (const i of [1, 2, 3]) {
  const m = holding();
  release();
  for (let s = 0; s < 0.4 / STEP; s++) m.update(STEP);
  const to = m.players[i];
  const d = Math.hypot(to.x - m.players[0].x, to.y - m.players[0].y);
  inp.mx = (to.x - m.players[0].x) / d;
  inp.my = (to.y - m.players[0].y) / d;
  inp.passP = true;
  m.update(STEP);
  release();
  check(m.ball.owner === null && m.ball.passTo === to, 'aiming at player ' + i + ' threw to ' + m.players.indexOf(m.ball.passTo));
  check(m.teams[0].ctrl === to, 'control did not go to the player thrown to');
  let s = 0;
  while (!m.ball.owner && s++ < 240) m.update(STEP);
  check(m.ball.owner === to, 'player ' + i + ' did not get an open throw');
}
{
  const m = holding();
  release();
  inp.passP = true;
  m.update(STEP);
  release();
  check(m.ball.owner === m.players[0], 'a left-over press threw the ball at once');
  check(m.teams[0].ctrl === m.players[1], 'pass switched player while the keeper had it');
  let t = STEP;
  while (m.ball.owner === m.players[0] && t < 5) {
    m.update(STEP);
    t += STEP;
  }
  check(Math.abs(t - K.wait) < 0.1, 'left alone he threw after ' + t.toFixed(2) + ' s');
}
{
  // Freezing the keeper still wins the ball: his space goes with it.
  const m = holding();
  for (let s = 0; s < 12; s++) m.update(STEP);
  m.players[0].frozen = 2.2;
  m.update(STEP);
  m.update(STEP);
  check(!m.guard, 'a frozen keeper kept his space');
}
// ---- own goals
{
  const fresh = () => {
    const m = new FS.Match({ venue: 'rio', teams: [0, 1], duration: 150, items: [] });
    for (let i = 0; i < 120 * 6 && m.phase !== 'play'; i++) m.update(STEP);
    return m;
  };
  // Dives, catches it on his line and lands: he must still have it.
  let kept = 0;
  let own = 0;
  for (let i = 0; i < 200; i++) {
    const m = fresh();
    const k = m.players.find((p) => p.team === i % 2 && p.role === 'gk');
    k.x = m.goal(k.team).x + (k.team ? -14 : 14);
    k.state = 'dive'; k.st = 0.3; k.vy = 200; k.vz = 170;
    m.give(k);
    for (let s = 0; s < 72 && m.phase === 'play'; s++) m.update(STEP); // landed, and too early to throw
    if (m.ball.owner === k) kept++;
    if (m.phase === 'goal') own++;
  }
  check(kept === 200 && !own, 'a keeper who caught it in a dive kept it ' + kept + ' of 200 times, own goals ' + own);
  // Tackled in front of his own goal and it rolls in: the tackler's goal.
  const m = fresh();
  const o = m.players.find((p) => p.team === 0 && p.role === 'def');
  const r = m.players.find((p) => p.team === 1 && p.role !== 'gk');
  o.x = 60; r.x = 80; o.y = r.y = m.goal(0).cy;
  m.give(o);
  r.state = 'slide'; r.st = 0.3; r.hit = false; r.vx = -400; r.vy = 0;
  m.slideCheck(r);
  check(!m.ball.owner, 'the test tackle missed');
  m.scoreGoal(0);
  check(!m.goalInfo.own && m.goalInfo.name === r.name, 'tackled in: own goal ' + m.goalInfo.own + ', scorer ' + m.goalInfo.name);
  // Kicked into his own net is still an own goal.
  const n = fresh();
  const d = n.players.find((p) => p.team === 0 && p.role === 'def');
  n.give(d);
  n.ball.owner = null;
  n.scoreGoal(0);
  check(n.goalInfo.own && n.goalInfo.name === d.name, 'a real own goal is no longer called one');
  console.log('own goals: a diving keeper kept the ball ' + kept + ' of 200 times');
}

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
