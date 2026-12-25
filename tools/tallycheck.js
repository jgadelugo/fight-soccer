'use strict';
// Headless check of js/tally.js: who did what in a career match.
// 1. Only career matches are watched.  2. A watched match plays out exactly like
// the same one unwatched.  3. The report adds up to what the match counted.
// 4. Assists, own goals, late winners, cards and the rest, set up by hand.
//   node tools/tallycheck.js
const game = require('./headless.js');
const shape = require('./careershape.js');
const { planner, cpu, play, quiet } = require('./careermatchcheck.js');

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 60) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const plain = (v) => JSON.parse(JSON.stringify(v));

const w = game({ console: quiet });
const FS = w.FS;
const C = FS.CareerMatch;
const P = planner(w);
const PREFS = { fight: 0, replay: false };
// The game's own Math, made to repeat itself.
function seed(n) {
  let a = n >>> 0;
  w.seed = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  require('vm').runInContext('Math.random = window.seed', w);
}

// ------------------------------------------------------------ 1. who is watched
{
  const App = FS.App;
  App.startMatch();
  const m = App.match;
  ok(!m.tally && !Object.prototype.hasOwnProperty.call(m, 'credit') && FS.Tally.report(m) === null, 'an ordinary match is watched');
  App.toTitle();
  const c = C.start(P.plan(1), PREFS);
  ok(c.tally && Object.prototype.hasOwnProperty.call(c, 'credit'), 'a career match is not watched');
  ok(FS.Tally.report(null) === null, 'a report out of nothing');
  C.end();
}
section('only career matches are watched');

// ------------------------------------------------- 2 and 3. whole matches
const snapshot = (m) =>
  JSON.stringify([m.score, m.stats, m.time, m.winner, m.meter, m.pens && m.pens.n, [m.ball, ...m.players].map((o) => [o.x, o.y, o.z, o.vx, o.vy]), m.players.map((p) => [p.yellow, p.state])]);
const totals = { matches: 0, goals: 0, assists: 0, saves: 0, cards: 0, fights: 0, pens: 0 };
for (let i = 0; i < 40; i++) {
  const n = 1 + (i % 5);
  const up = i % 2 ? 10 : 1;
  const run = (watched) => {
    seed(1000 + i);
    const m = cpu(w, C.start(P.plan(n, { up, which: i % 3 }), PREFS));
    if (!watched) {
      delete m.credit;
      delete m.tally;
    }
    return play(m);
  };
  const a = run(true);
  const r = plain(FS.Tally.report(a) || null);
  const before = snapshot(a);
  C.end();
  const b = run(false);
  ok(snapshot(b) === before, 'match ' + i + ' played out differently when watched');
  C.end();
  if (!r) {
    ok(false, 'match ' + i + ' has no report');
    continue;
  }
  totals.matches++;
  const wrong = shape.report(r);
  ok(!wrong.length, 'match ' + i + ' report: ' + wrong.slice(0, 4).join('; '));
  for (const t of [0, 1]) {
    const sum = r.team[t];
    for (const [mine, theirs] of [['shots', 'shots'], ['saves', 'saves'], ['steals', 'steals'], ['fights', 'fights'], ['yellow', 'yellow'], ['red', 'red'], ['skills', 'skills']]) {
      same(sum[mine], a.stats[t][theirs], 'match ' + i + ' side ' + t + ' ' + mine);
    }
    ok(sum.goals + r.team[1 - t].own === r.score[t], 'match ' + i + ' side ' + t + ' goals do not add up');
  }
  ok(r.goals.length === r.score[0] + r.score[1], 'match ' + i + ' goal list');
  ok(r.cards.length >= r.team[0].red + r.team[1].red, 'match ' + i + ' cards');
  ok(r.goals.every((g) => g.clock >= 0 && g.clock <= a.duration * 1.5 && g.assist !== g.key), 'match ' + i + ' goal clock or assist');
  ok(r.players.filter((q) => q.key === 'captain').length === 2 && r.players.every((q, k) => q.team === (k < 4 ? 0 : 1) && q.place === k % 4), 'match ' + i + ' players');
  totals.goals += r.goals.length;
  totals.assists += r.goals.filter((g) => g.assist).length;
  totals.saves += r.team[0].saves + r.team[1].saves;
  totals.cards += r.cards.length;
  totals.fights += r.fights.length;
  totals.pens += r.pens ? 1 : 0;
}
ok(totals.goals && totals.assists && totals.saves && totals.cards && totals.fights && totals.pens, 'something never happened: ' + JSON.stringify(totals));
console.log('     ' + JSON.stringify(totals));
section('watched and unwatched matches are the same, and the reports add up');

// ------------------------------------------------------------ 4. by hand
// A match in play: places 0 to 3 are yours, 4 to 7 theirs.
function set(start) {
  const plan = P.plan(1);
  if (start) plan.start = { score: start };
  const m = C.start(plan, PREFS);
  m.phase = 'play';
  m.clock = 80;
  return m;
}
const get = (m, p) => m.players[p];
// The ball goes from one to the next, then in. side: whose goal it is (0 or 1).
function goal(m, chain, side) {
  m.phase = 'play';
  for (const i of chain) {
    m.give(get(m, i));
    m.time += 0.5;
  }
  m.scoreGoal(1 - side);
}
const report = (m) => {
  if (m.phase !== 'fulltime') m.endMatch();
  return plain(FS.Tally.report(m));
};
const line = (r, i) => r.players[i];

let m = set();
goal(m, [1, 2], 0);
let r = report(m);
ok(r.goals[0].assist === line(r, 1).key && line(r, 1).assists === 1 && line(r, 2).goals === 1, 'a pass and a goal: ' + JSON.stringify(r.goals));
m = set();
goal(m, [1, 5, 2], 0);
ok(report(m).goals[0].assist === null, 'an assist with the other team in between');
m = set();
m.give(get(m, 1));
m.give(get(m, 2));
m.time += 9;
m.scoreGoal(1);
ok(report(m).goals[0].assist === null, 'an assist nine seconds old');
m = set();
goal(m, [2, 1], 1);
r = report(m);
ok(r.goals[0].own && r.goals[0].team === 1 && line(r, 1).own === 1 && line(r, 1).goals === 0 && r.goals[0].assist === null, 'an own goal: ' + JSON.stringify(r.goals));
m = set();
// A sweet shot that goes in is a green goal.
m.give(get(m, 2));
m.shoot(get(m, 2), 0.8, 0, 0, false);
m.scoreGoal(1);
r = report(m);
ok(line(r, 2).shots === 1 && line(r, 2).green === 1 && line(r, 2).greenGoals === 1 && r.goals[0].green, 'a green goal: ' + JSON.stringify(line(r, 2)));
section('assists, own goals and green goals');

// Behind, level, ahead at the death.
m = set();
goal(m, [6], 1);
goal(m, [2], 0);
m.clock = 6;
goal(m, [1, 2], 0);
r = report(m);
ok(r.won && r.comeback && r.late && r.trailed === 1 && r.led === 1 && !r.clean && line(r, 2).winner === 1, 'a late comeback: ' + JSON.stringify([r.comeback, r.late, r.trailed, r.led]));
same(r.goals.map((g) => g.score), [[0, 1], [1, 1], [2, 1]], 'the score after each goal');
same(r.potm, { team: 0, key: line(r, 2).key }, 'player of the match');
m = set();
goal(m, [2], 0);
m.clock = 3;
goal(m, [2], 0);
r = report(m);
ok(!r.late && r.clean && !r.comeback, 'a second goal at the death decides nothing');
// Starting behind counts, and so does a winner in extra time.
m = set([0, 2]);
goal(m, [2], 0);
goal(m, [2], 0);
m.period = 1;
m.clock = 10;
goal(m, [2], 0);
r = report(m);
ok(r.trailed === 2 && r.comeback && r.late && r.goals[2].clock > m.duration && line(r, 2).goals === 3, 'from 0-2 to 3-2 in extra time: ' + JSON.stringify([r.trailed, r.late, r.goals.map((g) => g.clock)]));
m = set();
m.golden = true;
m.clock = 0;
goal(m, [2], 0);
ok(report(m).late, 'a golden goal is late');
section('trailed, led, comebacks and late winners');

// The shootout is left out of everybody's numbers.
m = set();
goal(m, [2], 0);
goal(m, [6], 1);
m.startPens();
m.phase = 'play';
m.scoreGoal(m.pens.team === 0 ? 1 : 0);
for (const i of [0, 1, 2, 4]) {
  m.credit(get(m, i), 'save');
  m.credit(get(m, i), 'shot', {});
}
m.pens.n = [3, 2];
r = report(m);
ok(r.goals.length === 2 && r.team[0].saves === 0 && r.team[0].shots === 0 && r.team[0].goals === 1, 'the shootout was counted: ' + JSON.stringify(r.team[0]));
same([r.score, r.pens, r.won, r.late], [[1, 1], [3, 2], true, false], 'the result after penalties');
section('the shootout is kept out');

// Cards: a fight, a seen hand, and a second yellow.
m = set();
const fight = (a, b) => {
  m.fight = null;
  for (const i of [a, b]) get(m, i).state = 'free';
  m.startFight(get(m, a), get(m, b));
  m.fight.bar = 0.9;
  m.decideFight();
};
fight(1, 5);
fight(1, 6);
r = report(m);
ok(r.fights.length === 2 && line(r, 1).fights === 2 && line(r, 5).lost === 1 && r.fights[0].foe === line(r, 5).key, 'fights: ' + JSON.stringify(r.fights));
same([line(r, 1).yellow, line(r, 1).red, r.cards.map((c) => c.red)], [2, 1, [false, true]], 'a second yellow is a red');
m = set();
m.sawHand(get(m, 2));
r = report(m);
same([line(r, 2).yellow, r.cards.length, r.cards[0].key], [1, 1, line(r, 2).key], 'the ref saw that hand');
section('fights and cards');

C.end();
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
