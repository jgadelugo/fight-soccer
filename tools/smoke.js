'use strict';
// Headless check: plays full CPU-vs-CPU matches with no browser and reports
// scores, fights and cards. Fails if the simulation throws or produces NaN.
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

const FS = window.FS;
const N = Number(process.argv[2]) || 6;
const STEP = 1 / 120;
const tot = { goals: 0, fights: 0, yellow: 0, red: 0, shots: 0, saves: 0, steals: 0, items: 0 };
let bad = 0;

for (let i = 0; i < N; i++) {
  const venue = FS.VENUE_ORDER[i % 3];
  const m = new FS.Match({ venue, teams: [i % 6, (i + 1) % 6], attract: true, duration: 150 });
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
if (bad) {
  console.error('FAILED');
  process.exit(1);
}
console.log('OK');
