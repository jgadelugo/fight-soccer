'use strict';
// A report, not a check: every switched move against the original it replaces.
// Two equal sides, the same seeds for both, and the move on each side in turn.
// Exit 0 whatever it says.
//   node tools/movebalance.js [matches a move] [only ids containing this] [difficulty] [full]
// only: ids, or parts of them, with commas between. full: his side's meter never runs
// down, so that a move used rarely still shows how often it comes off ("good").
const vm = require('vm');
const game = require('./headless.js');
const lib = require('./careermatchcheck.js');

const STEP = 1 / 120;
const N = Number(process.argv[2]) || 60;
const ONLY = process.argv[3] || '';
const LEVEL = process.argv[4] || 'normal';
const FULL = process.argv[5] === 'full';
const wanted = (id) => ONLY.split(',').some((part) => id.includes(part));
const SOON = 5; // seconds after a use that a goal counts as soon after it
const quiet = { log() {}, warn() {}, error: console.error };
const w = game({ console: quiet });
const FS = w.FS;
const Mv = FS.Moves;
const px = require('./powerfixture.js')(FS);
let seed = 1;
vm.runInContext('Math', w).random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const has = (q) => Mv.DEFS[q.id] || q.id === 'c.basic' || q.id === 'c.full';
const BUILT = FS.MoveList.STARS.concat('captain')
  .map((k) => FS.MoveList.of(k).filter((q, i, all) => (has(q) && wanted(q.id)) || (q.slot === 1 && all.some((o) => has(o) && wanted(o.id)))))
  .reduce((a, l) => a.concat(l), []);

// The side under test (t) has the move; against it, another side of the same level.
// A star can only be on the pitch once, so each move is measured against the same
// opponents on the same seeds as the original it replaces.
function planFor(move, t) {
  const star = move.star;
  const captain = star === 'captain';
  const s = captain ? null : FS.STARS.find((q) => q.id === star);
  const mine = { gk: 'dibu', out: ['bala', 'rainha'], level: 10, mv: {} };
  // Nobody can be on the pitch twice.
  const theirs = { gk: star === 'arana' ? 'loco' : 'arana', out: ['capitano', 'kyky', 'tarzan'].filter((k) => k !== star).slice(0, 2), level: 10, mv: {} };
  if (s && s.pos === 'gk') mine.gk = star;
  else if (s) mine.out = [star, star === 'bala' ? 'rei' : 'bala'];
  if (mine.gk === theirs.gk) mine.gk = 'loco';
  if (move.slot !== 1 || captain) mine.mv[star] = move.id;
  if (captain) theirs.mv[star] = 'c.basic';
  return px.plan({ sides: t ? [theirs, mine] : [mine, theirs], difficulty: LEVEL, duration: 90 });
}

function series(move) {
  const sum = { won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, chances: 0, uses: 0, turned: 0, soon: 0, saves: 0, stuck: 0, good: 0, tracked: 0 };
  for (let i = 0; i < N; i++) {
    seed = 1 + (((i >> 1) + 1) * 104729) % 2147483000; // pairs: same seed, sides swapped
    const t = i % 2;
    const m = lib.cpu(w, FS.CareerMatch.start(planFor(move, t), { fight: 0, replay: false }));
    const p = m.players.find((q) => q.team === t && (move.star === 'captain' ? q.look.legend : q.look.id === move.star));
    let used = -99;
    let watch = 0;
    let had = false;
    const credit = m.credit;
    m.credit = function (q, what, info) {
      if (q === p && what === 'special') {
        used = m.time;
        sum.uses++;
        watch = m.time + 2.5;
      }
      if (what === 'save' && q === p) sum.saves++;
      if (what === 'goal' && info && !info.own && info.team === t && m.time - used <= SOON) sum.soon++;
      return credit.call(this, q, what, info);
    };
    const keeper = m.keeperSignature;
    m.keeperSignature = function (q) {
      const was = q.cdSig;
      keeper.call(this, q);
      if (q === p && q.cdSig !== was) {
        used = m.time;
        sum.uses++;
        watch = m.time + 2.5;
      }
    };
    for (let k = 0; !m.done && k < 120 * 600; k++) {
      if (FULL) m.meter[t] = 1;
      m.update(STEP);
      if (m.phase !== 'play') {
        watch = 0;
        had = false;
        continue;
      }
      // An opportunity: each time it becomes possible to use it.
      const can = p.role === 'gk' && p.sig.when === 'auto' ? had : m.meter[t] >= 1 && p.state === 'free' && !(p.eff.star > 0) && m.canSignature(p);
      if (can && !had) sum.chances++;
      had = can;
      // A turnover: the other side has the ball soon after he used it.
      if (watch && m.ball.owner && m.ball.owner.team !== t) {
        if (m.time <= watch) sum.turned++;
        watch = 0;
      }
    }
    if (!m.done) sum.stuck++;
    const line = m.moveLines && m.moveLines[m.players.indexOf(p)];
    if (line) {
      sum.good += line.good;
      sum.tracked += line.uses;
    }
    const d = m.score[t] - m.score[1 - t];
    sum[d > 0 ? 'won' : d < 0 ? 'lost' : 'drawn']++;
    sum.gf += m.score[t];
    sum.ga += m.score[1 - t];
    FS.CareerMatch.end();
  }
  return sum;
}

console.log('Each move against the same opponents on the same seeds as the original it replaces.');
console.log(N + ' matches each, ' + LEVEL + ', level 10, 90 s, the side under test swapped every match.');
console.log('score = wins + half the draws; vs = that score minus the original\'s. Per match: goals for and against, chances, uses, turnovers within 2.5 s, goals within 5 s, saves.');
console.log('move              n  score   vs   W/D/L     goals      chances uses turned soon saves good');
const first = {};
for (const move of BUILT) {
  const s = series(move);
  const per = (x) => (x / N).toFixed(2);
  const score = (100 * (s.won + s.drawn / 2)) / N;
  if (move.slot === 1 || move.id === 'c.basic') first[move.star] = score;
  const star = FS.STARS.find((q) => q.id === move.star);
  const vs = Math.round(score - first[move.star]);
  console.log(
    move.id.padEnd(17) + String(N).padStart(3) + (Math.round(score) + '%').padStart(6) + (move.slot === 1 ? '    -' : ((vs > 0 ? '+' : '') + vs).padStart(5)) + '   ' +
    [s.won, s.drawn, s.lost].join('/').padEnd(10) + (per(s.gf) + '-' + per(s.ga)).padEnd(11) +
    (star && star.pos === 'gk' ? '   auto' : per(s.chances).padStart(7)) + per(s.uses).padStart(5) + per(s.turned).padStart(7) + per(s.soon).padStart(5) + per(s.saves).padStart(6) + (s.tracked ? Math.round((100 * s.good) / s.tracked) + '%' : '-').padStart(5) +
    (s.stuck ? '  STUCK ' + s.stuck : ''));
}
