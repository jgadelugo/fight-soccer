'use strict';
// Headless check: plays full CPU-vs-CPU matches with no browser and reports
// scores, fights and cards. Then plays fights on their own, with a pretend
// player, to show who wins. Fails if the simulation throws or produces NaN, or
// if a fight sticks, runs long or is one-sided.
//   node tools/smoke.js [matches]
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const quiet = new Proxy({}, { get: () => () => {} });

const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = quiet;
require(js('game.js'));
require(js('ending.js'));

const FS = window.FS;
const N = Number(process.argv[2]) || 6;
const STEP = 1 / 120;
const tot = { goals: 0, fights: 0, yellow: 0, red: 0, shots: 0, saves: 0, steals: 0, items: 0 };
let bad = 0;

for (let i = 0; i < N; i++) {
  const venue = FS.VENUE_ORDER[i % 3];
  const m = new FS.Match({ venue, teams: [i % 6, (i + 1) % 6], attract: true, duration: 150, fightStyle: i % 2 ? 'moves' : 'timing' });
  const apply = m.applyItem.bind(m);
  m.applyItem = (t, p) => {
    tot.items++;
    apply(t, p);
  };
  let steps = 0;
  while (!m.done && steps < 120 * 900) {
    m.update(STEP);
    steps++;
    if (steps % 60 === 0) {
      const nums = [m.ball.x, m.ball.y, m.ball.z, m.ball.vx, m.ball.vy, m.ball.vz];
      for (const p of m.players) nums.push(p.x, p.y, p.z, p.vx, p.vy);
      if (nums.some((n) => !Number.isFinite(n))) {
        console.error('NaN in match', i, 'at step', steps);
        bad++;
        break;
      }
    }
  }
  if (!m.done) {
    console.error('match', i, 'never finished');
    bad++;
  }
  const s = m.stats;
  tot.goals += m.score[0] + m.score[1];
  tot.fights += m.fightCount;
  for (const k of ['yellow', 'red', 'shots', 'saves', 'steals']) tot[k] += s[0][k] + s[1][k];
  console.log(
    `${venue}  ${m.teams[0].def.short} ${m.score[0]}-${m.score[1]} ${m.teams[1].def.short}` +
      `  shots ${s[0].shots}/${s[1].shots}  saves ${s[0].saves}/${s[1].saves}  fights ${m.fightCount}  reds ${s[0].red + s[1].red}` +
      `  ${(steps * STEP).toFixed(0)}s${m.golden ? '  (golden goal)' : ''}`
  );
}
const avg = (k) => (tot[k] / N).toFixed(1);
console.log(`\nper match: goals ${avg('goals')}  shots ${avg('shots')}  saves ${avg('saves')}  steals ${avg('steals')}  fights ${avg('fights')}  yellows ${avg('yellow')}  reds ${avg('red')}  items ${avg('items')}`);

// ---- fights on their own
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(FS.TAU * Math.random());
const MOVES = [['punchP'], ['passP'], ['shootP']];
FS.Input.learnTap = () => {}; // the pretend player has no device delay to learn
FS.Input.tapFix = () => 0;
// sd: how far off the pretend player's taps are, in seconds; null: hammers the button.
function fights(n, opts, sd, punches) {
  const r = { win: 0, puncher: 0, play: 0, longest: 0, taps: 0, miss: 0, gold: 0, rounds: 0, ko: 0 };
  const inp = FS.Input.p[0];
  for (let i = 0; i < n; i++) {
    const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1] }, opts));
    const me = m.players[1 + (i % 3)];
    const them = m.players[5 + (i % 3)];
    m.startFight(punches ? me : them, punches ? them : me);
    const f = m.fight;
    const mine = punches ? 0 : 1;
    let t = 0;
    let round = -1;
    let at = 0;
    let seen = null;
    while (m.fight && t < 20) {
      inp.shootP = inp.passP = inp.punchP = inp.jumpP = false;
      if (sd !== undefined && f.phase === 'duel' && !f.res) {
        if (f.round !== round) {
          round = f.round;
          at = f.mid + gauss() * (sd || 0);
        }
        if (sd === null ? Math.random() < 9 * STEP : f.rt >= at) inp[FS.pick(MOVES)[0]] = true;
      }
      if (f.phase === 'duel') r.play += STEP;
      m.update(STEP);
      t += STEP;
      if (f.res && f.res !== seen) {
        seen = f.res;
        r.rounds++;
        if (f.res.ko) r.ko++;
        r.taps++;
        if (!f.sides[mine].grade) r.miss++;
        if (f.sides[mine].grade === 2) r.gold++;
      }
    }
    inp.shootP = inp.passP = inp.punchP = inp.jumpP = false;
    if (m.fight) {
      console.error('a fight never ended');
      bad++;
      break;
    }
    r.longest = Math.max(r.longest, t);
    if (f.winner === me) r.win++;
    if (f.winner === f.a) r.puncher++;
  }
  const pc = (a, b) => Math.round((100 * a) / b);
  return { win: pc(r.win, n), puncher: pc(r.puncher, n), play: r.play / n, longest: r.longest, rounds: r.rounds / n, miss: pc(r.miss, r.taps), gold: pc(r.gold, r.taps), ko: pc(r.ko, n) };
}
const need = (ok, why) => {
  if (ok) return;
  console.error('  FAIL ' + why);
  bad++;
};
const F = 3000;
for (const style of ['timing', 'moves']) {
  const e = fights(F, { attract: true, fightStyle: style }, undefined, true);
  console.log(`\n${style}: even CPUs: puncher wins ${e.puncher}%  exchanges ${e.rounds.toFixed(1)}  playable ${e.play.toFixed(1)}s  longest scene ${e.longest.toFixed(1)}s  misses ${e.miss}%  gold ${e.gold}%  knockouts ${e.ko}%`);
  need(e.puncher > 40 && e.puncher < 65, style + ': the puncher should win about half, not ' + e.puncher + '%');
  need(e.longest < 8, style + ': a fight ran ' + e.longest.toFixed(1) + 's');
  const wins = {};
  for (const difficulty of ['beginner', 'easy', 'normal', 'hard']) {
    const run = (sd, p) => fights(F, { humans: [0, null], difficulty, fightStyle: style }, sd, p).win;
    wins[difficulty] = run(0.05, true);
    const mash = run(null, true);
    console.log(`  ${difficulty.padEnd(8)} decent player wins ${wins[difficulty]}% (${run(0.05, false)}% when punched)   hammering the button wins ${mash}%`);
    need(mash < 45, style + ' ' + difficulty + ': hammering the button wins ' + mash + '%');
  }
  need(wins.beginner > wins.easy && wins.easy > wins.normal && wins.normal > wins.hard, style + ': difficulty levels are out of order');
}
if (bad) {
  console.error('FAILED');
  process.exit(1);
}
console.log('OK');
