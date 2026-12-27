'use strict';
// Headless check of the balance bench itself (tools/w4kit.js): the same seed gives the same
// match, listening changes nothing, the facts agree with the game's own numbers, and the
// intervals are right.
//   node tools/w4kitcheck.js
const B = require('./w4kit.js');
const K = require('./w3kit.js');

let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const near = (a, b, e) => Math.abs(a - b) < (e || 0.002);

const g = B.open();
const plan = (o) => g.px.plan(Object.assign({ sides: [{ gk: 'loco', out: ['oscar', 'becks'], level: 7, mv: { becks: 'becks.corner' } }, { gk: 'dibu', out: ['bala', 'rainha'], level: 7 }] }, o));
const seeds = B.seeds('tune', 4);
const first = seeds.map((seed) => B.match(g, { seed, plan: plan() }));
const again = seeds.map((seed) => B.match(g, { seed, plan: plan() }));
check(JSON.stringify(first) === JSON.stringify(again), 'the same seeds give the same matches, fact by fact');
check(new Set(first.map((r) => JSON.stringify(r.score) + r.secs + r.shots.length)).size > 1, 'other seeds give other matches');

// The same match with nobody listening.
const bare = seeds.map((seed) => {
  g.dice(seed);
  const m = g.FS.CareerMatch.start(plan(), { fight: 0, replay: false });
  K.drive(g.FS, m, 'normal');
  while (!m.done) m.update(1 / 120);
  const out = { score: m.score.slice(), secs: Math.round(m.time), stats: m.stats.map((s) => [s.shots, s.saves, s.steals]) };
  g.FS.CareerMatch.end();
  return out;
});
check(bare.every((b, i) => b.score.join() === first[i].score.join() && b.secs === first[i].secs), 'listening does not change a match');
check(bare.every((b, i) => b.stats.every((s, t) => s[0] === first[i].team[t].shots && s[1] === first[i].team[t].saves)), 'shots and saves are the numbers the game shows');
check(first.every((r) => r.shots.every((s) => ['goal', 'saved', 'blocked', 'off'].includes(s.how))), 'every shot has an ending');
check(first.every((r) => [0, 1].every((t) => r.shots.filter((s) => s.team === t && s.how === 'goal').length <= r.team[t].goals && r.team[t].passed <= r.team[t].passes && r.team[t].slidesWon <= r.team[t].slides)), 'no more goals from shots than goals, no more passes complete than played');
check(first.every((r) => !r.stuck && !r.nan && r.moves && r.moves.length === 8), 'finished, with a line for each of the eight');

const wil = B.rate(50, 100);
check(near(wil.lo, 0.4038) && near(wil.hi, 0.5962), 'Wilson: 50 of 100 is 40 to 60%');
const none = B.rate(0, 20);
check(none.lo === 0 && near(none.hi, 0.1611), 'Wilson: none of 20 may still be 16%');
const avg = B.mean([1, 2, 3, 4, 5]);
check(avg.v === 3 && near(avg.hi - 3, 1.3859), 'a mean and its interval');
const d = B.diff([2, 3, 4], [1, 2, 3]);
check(d.v === 1 && d.lo === 1 && B.sure(d) && !B.sure(B.diff([1, 0], [0, 1])), 'a difference seed by seed');
check(!B.seeds('tune', 9999).includes(B.seeds('hold', 1)[0]), 'tuning seeds and confirming seeds never meet');

console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
process.exitCode = bad ? 1 : 0;
