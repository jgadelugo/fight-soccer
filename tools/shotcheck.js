'use strict';
// Headless check of the shooting rules: one shooter against one keeper, many
// shots per case. Prints how often each kind of shot scores and fails if a rule
// is broken (an overcharged shot scoring, a corner shot being a sure goal...).
//   node tools/shotcheck.js [shots per case]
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
const N = Number(process.argv[2]) || 400;
const STEP = 1 / 120;
const SHOT = FS.Match.SHOT;
let bad = 0;
const check = (ok, what) => {
  if (ok) return;
  bad++;
  console.log('  FAIL ' + what);
};

// Player 1 holds the ball `dist` from goal, charges to `power` with the thumb at
// `aim`, and lets go. Everyone but the shooter and the keeper is out of the way.
function shots(dist, y, power, aim, difficulty) {
  let goals = 0;
  let saves = 0;
  for (let i = 0; i < N; i++) {
    const m = new FS.Match({ venue: 'rio', humans: [0, null], difficulty });
    m.phase = 'play';
    m.itemT = 1e9;
    for (const p of m.players) {
      if (p.role === 'gk' && p.team === 1) continue;
      p.state = 'bin';
      p.binT = 1e9;
    }
    const p = m.players[3];
    p.state = 'free';
    p.x = FS.PITCH.w - dist;
    p.y = y;
    m.give(p);
    const inp = FS.Input.p[0];
    Object.assign(inp, { mx: 0, my: 0, aim, shoot: false, shootP: false });
    for (let k = 0; k < 120; k++) m.update(STEP); // the keeper takes up his position
    inp.shoot = inp.shootP = true;
    for (let t = 0; t < power * SHOT.time; t += STEP) {
      m.update(STEP);
      inp.shootP = false;
    }
    inp.shoot = false;
    for (let k = 0; k < 220 && m.phase === 'play' && !m.stats[1].saves; k++) m.update(STEP);
    if (m.phase === 'goal') goals++;
    else if (m.stats[1].saves) saves++;
  }
  return { goals: goals / N, saves: saves / N };
}

const pc = (v) => String(Math.round(v * 100)).padStart(3) + '%';
const mid = (SHOT.lo + SHOT.hi) / 2;
const KINDS = [
  ['chip, centre', 0.15, 0],
  ['chip, side', 0.15, 0.6],
  ['weak, corner', 0.45, 1],
  ['sweet, centre', mid, 0],
  ['sweet, half way', mid, 0.5],
  ['sweet, corner', mid, 1],
  ['overcharged', 0.96, 0.7],
];
for (const diff of ['beginner', 'easy', 'normal', 'hard']) {
  console.log(diff + ' keeper        goals/saves from 150      250      350      450');
  for (const [name, power, aim] of KINDS) {
    const r = [150, 250, 350, 450].map((d) => shots(d, 230, power, aim, diff));
    console.log('  ' + name.padEnd(18) + r.map((q) => pc(q.goals) + '/' + pc(q.saves)).join('  '));
    if (name === 'overcharged') check(r.every((q) => q.goals === 0), 'an overcharged shot went in');
    if (name === 'sweet, corner' && diff !== 'beginner') check(r.every((q) => q.goals < 0.95), 'a corner shot is a sure goal');
    if (name.startsWith('chip')) check(r[1].goals > 0.15 && r[1].goals < 0.7 && r[3].goals < 0.2, 'chips should beat a keeper who is out, and not one at home');
  }
}
console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
process.exit(bad ? 1 : 0);
