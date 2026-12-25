'use strict';
// Headless check of js/chemmatch.js and js/chemfx.js: the duos in a career match.
// 1. No duos, no difference.  2. Bad duos are dropped.  3. Every duo fires, and
// not on a near-miss.  4. Waits, ends and tiers.  5. Nothing shared, no other mode.
// 6. Full matches, replays and drawing.  7. Under Buenos Aires's rules.
//   node tools/chemmatchcheck.js
const vm = require('vm');
const game = require('./headless.js');
const { planner, cpu, play, quiet } = require('./careermatchcheck.js');

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 60) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const near = (a, b) => Math.abs(a - b) < 1e-9;
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

const w = game({ console: quiet });
const FS = w.FS;
const C = FS.CareerMatch;
const T = FS.ChemMatch.TUNE;
const App = FS.App;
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
  vm.runInContext('Math.random = window.seed', w);
}
seed(1);

const RIVAL = FS.CareerChapters.rio.fixtures.findIndex((f) => f.opponent === 'rival') + 1;
const duo = (id, a, b, tier) => ({ id, a, b, tier: tier || 1 });
// Sides are loco/tarzan/chipi/captain against dibu/bala/oscar/captain.
const MINE = [duo('engines', 'captain', 'chipi', 3), duo('wall', 'loco', 'tarzan', 3), duo('friends', 'captain', 'tarzan', 1)];
const THEIRS = [duo('force', 'captain', 'bala', 2), duo('wall', 'dibu', 'oscar', 2)];
const SETS = [
  [MINE, THEIRS],
  [[duo('magic', 'captain', 'chipi', 3), duo('wall', 'loco', 'tarzan', 3)], [duo('engines', 'captain', 'oscar', 3), duo('wall', 'dibu', 'bala', 3)]],
  [[duo('force', 'captain', 'tarzan', 3), duo('friends', 'captain', 'chipi', 1)], [duo('force', 'bala', 'oscar', 1), duo('friends', 'captain', 'oscar', 1)]],
];
// Fixture n, with the rival and their crew as the other side every time.
function planOf(n, mine, theirs, o) {
  const plan = P.plan(n, o);
  const foe = P.plan(RIVAL, o).sides[1];
  plan.sides[1] = Object.assign({}, foe, { out: ['bala', 'oscar'] });
  if (mine !== undefined) plan.sides[0].duos = mine;
  if (theirs !== undefined) plan.sides[1].duos = theirs;
  return plan;
}

// ------------------------------------------------------ 1. no duos, no change
const snapshot = (m) =>
  JSON.stringify([m.score, m.stats, m.time, m.winner, m.meter, m.pens && m.pens.n, [m.ball, ...m.players].map((o) => [o.x, o.y, o.z, o.vx, o.vy]), m.players.map((p) => [p.yellow, p.state, p.stamina]), m.parts.length, m.texts.map((t) => t.txt), FS.Tally.report(m), vm.runInContext('Math.random()', w)]);
{
  const apply = FS.ChemMatch.apply;
  const EMPTY = [undefined, [], null, 'lots', [duo('wall', 'captain', 'chipi', 1), duo('engines', 'nobody', 'chipi', 2), 7]];
  for (let i = 0; i < 30; i++) {
    const run = (skip) => {
      if (skip) FS.ChemMatch.apply = () => {};
      seed(500 + i);
      const m = cpu(w, C.start(planOf(1 + (i % 5), EMPTY[i % 5], EMPTY[(i + 2) % 5]), PREFS));
      FS.ChemMatch.apply = apply;
      ok(!m.chem && FS.ChemMatch.report(m) === null, 'match ' + i + ' has a chem with no duos');
      play(m);
      const out = snapshot(m);
      ok(C.result(m).chem === null, 'match ' + i + ' reports duos it did not have');
      C.end();
      return out;
    };
    ok(run(false) === run(true), 'match ' + i + ' with no duos played out differently');
  }
}
section('no duos: thirty matches play out exactly as without the file');

// ------------------------------------------------------------ 2. bad duos
{
  const kept = (mine, theirs) => {
    const m = C.start(planOf(2, mine, theirs), PREFS);
    const out = m.chem ? m.chem.duos.map((d) => d.team + d.id) : [];
    C.end();
    return out;
  };
  const BAD = [
    null, 7, 'engines', {}, duo('rockets', 'captain', 'chipi'), duo('toString', 'captain', 'chipi'), duo('engines', 'captain', 'captain'),
    duo('engines', 'captain', 'bala'), duo('engines', 'captain', 'becks'), duo('engines', 'captain', 'loco'), duo('wall', 'captain', 'chipi'),
    duo('engines', 'captain', 'chipi', 4), duo('engines', 'captain', 'chipi', 1.5), { id: 'engines', a: 'captain', b: 'chipi' },
  ];
  BAD.forEach((q, i) => same(kept([q], [q && q.a === 'captain' && q.b === 'bala' ? null : null]), [], 'bad duo ' + i));
  same(kept([duo('engines', 'captain', 'chipi'), duo('magic', 'captain', 'tarzan'), duo('wall', 'loco', 'tarzan')]), ['0engines', '0wall'], 'nobody is in two');
  same(kept([duo('engines', 'captain', 'chipi'), duo('wall', 'loco', 'tarzan'), duo('force', 'captain', 'tarzan')]), ['0engines', '0wall'], 'two at most');
  same(kept([duo('friends', 'captain', 'chipi'), duo('friends', 'captain', 'tarzan'), duo('engines', 'captain', 'chipi')]), ['0friends', '0engines'], 'one friends, on top');
  same(kept([], [duo('engines', 'captain', 'oscar')]), ['1engines'], 'the rival’s alone');
}
section('bad duos are dropped without a word');

// ------------------------------------------------------------ 3. by hand
// A match in play where nothing moves unless it is told to.
function set(mine, theirs, o) {
  const plan = planOf(2, mine, theirs);
  const m = C.start(plan, PREFS);
  m.phase = 'play';
  m.clock = 80;
  if (!o || !o.live) {
    for (const k of ['stepPlayer', 'stepBall', 'collide', 'stepItems', 'assignChasers', 'trickle']) m[k] = () => {};
    m.halfTime = false;
  }
  return m;
}
const who = (m, id, t) => m.players.find((p) => p.team === (t || 0) && (id === 'captain' ? p.look.legend : p.look.id === id));
function wait(m, secs) {
  for (let i = 0; i < Math.round(secs * 100); i++) {
    m.clock = 80;
    m.update(0.01);
  }
}
const live = (m, id, t) => m.chem.duos.find((d) => d.id === id && d.team === (t || 0));
function pass(m, a, b, secs) {
  if (m.ball.owner !== a) m.give(a);
  m.pass(a, b);
  wait(m, secs === undefined ? 0.3 : secs);
  m.give(b);
}
// Out and straight back.
function oneTwo(m, a, b) {
  pass(m, a, b);
  pass(m, b, a);
}
const ENG = [duo('engines', 'captain', 'chipi')];
for (const t of [0, 1]) {
  const mate = t ? 'oscar' : 'chipi';
  const third = t ? 'bala' : 'tarzan';
  const mine = [duo('engines', 'captain', mate)];
  const at = () => set(t ? [] : mine, t ? mine : []);
  const fired = (m) => live(m, 'engines', t).fired;
  let m = at();
  const a = who(m, 'captain', t);
  const b = who(m, mate, t);
  oneTwo(m, a, b);
  ok(fired(m) === 1 && m.texts.some((q) => q.txt === 'ONE-TWO!'), t + ': a one-two');
  ok(FS.ChemMatch.report(m).log[0].id === 'engines' && FS.ChemMatch.report(m).log[0].team === t, t + ': the report');
  m = at();
  pass(m, who(m, 'captain', t), who(m, mate, t));
  ok(live(m, 'engines', t).hint > 0.9 && fired(m) === 0, t + ': the hint after the first pass');
  wait(m, 2);
  ok(live(m, 'engines', t).hint > 0.3 && live(m, 'engines', t).hint < 0.6, t + ': the hint runs out');
  const MISS = {
    'the other team in between': (m, a, b) => (pass(m, a, b), m.give(who(m, 'captain', 1 - t)), m.give(b), pass(m, b, a)),
    'too late': (m, a, b) => (pass(m, a, b), wait(m, T.engines.window + 0.2), pass(m, b, a)),
    'a third man': (m, a, b) => (pass(m, a, b), pass(m, b, who(m, third, t)), pass(m, who(m, third, t), a)),
    'another pair': (m, a) => (pass(m, a, who(m, third, t)), pass(m, who(m, third, t), a)),
    'a loose ball, not a pass': (m, a, b) => (pass(m, a, b), (m.ball.owner = null), m.give(a)),
    'a block by the other side': (m, a, b) => (pass(m, a, b), m.credit(who(m, 'captain', 1 - t), 'block'), pass(m, b, a)),
    'a knock': (m, a, b) => (pass(m, a, b), m.knock(a, 0.5, 0, 0, true), pass(m, b, a)),
    'the bin': (m, a, b) => (pass(m, a, b), m.bin(a, 1), (a.state = 'free'), pass(m, b, a)),
    'a kick-off': (m, a, b) => (pass(m, a, b), m.kickoff(0, false), (m.phase = 'play'), pass(m, b, a)),
    'half time': (m, a, b) => (pass(m, a, b), m.startBreak('ht'), (m.phase = 'play'), pass(m, b, a)),
    'a fight': (m, a, b) => (pass(m, a, b), m.startFight(who(m, third, t), who(m, 'captain', 1 - t)), (m.fight = null), (m.phase = 'play'), pass(m, b, a)),
    'the shootout': (m, a, b) => (m.startPens(), (m.phase = 'play'), oneTwo(m, a, b)),
    'during a fight': (m, a, b) => (m.startFight(who(m, third, t), who(m, 'captain', 1 - t)), m.give(a), m.give(b), (m.ball.passTo = a), (m.ball.passAt = m.time), m.give(a)),
    'a kick-off count-down': (m, a, b) => ((m.phase = 'kickoff'), (m.ball.passTo = null), m.give(a), (m.ball.passTo = b), (m.ball.passAt = m.time), m.give(b), (m.ball.passTo = a), m.give(a)),
  };
  for (const [name, f] of Object.entries(MISS)) {
    m = at();
    f(m, who(m, 'captain', t), who(m, mate, t));
    ok(fired(m) === 0, t + ': a one-two fired through ' + name);
  }
  C.end();
}
section('TWIN ENGINES, on both sides');

for (const t of [0, 1]) {
  const mate = t ? 'oscar' : 'chipi';
  const mine = [duo('magic', 'captain', mate, 2)];
  const at = () => set(t ? [] : mine, t ? mine : []);
  const fired = (m) => live(m, 'magic', t).fired;
  let m = at();
  let a = who(m, 'captain', t);
  let b = who(m, mate, t);
  m.meter[t] = 0.2;
  m.credit(a, 'skill');
  ok(live(m, 'magic', t).hint > 0.9, 'the hint after a first trick');
  wait(m, 1);
  m.credit(who(m, t ? 'bala' : 'tarzan', t), 'touch', a); // his crew keeps it
  m.credit(b, 'skill');
  ok(fired(m) === 1 && near(m.meter[t], 0.2 + T.magic.meter[1]) && m.texts.some((q) => q.txt === 'ABRACADABRA!'), t + ': two tricks: ' + m.meter[t]);
  const MISS = {
    'one man twice': (m, a) => (m.credit(a, 'skill'), m.credit(a, 'skill')),
    'the ball won in between': (m, a, b) => (m.credit(a, 'skill'), m.credit(who(m, 'captain', 1 - t), 'steal'), m.credit(b, 'skill')),
    'too late': (m, a, b) => (m.credit(a, 'skill'), wait(m, T.magic.window + 0.2), m.credit(b, 'skill')),
    'a knock': (m, a, b) => (m.credit(a, 'skill'), m.knock(a, 0.5, 0, 0, true), m.credit(b, 'skill')),
  };
  for (const [name, f] of Object.entries(MISS)) {
    m = at();
    f(m, who(m, 'captain', t), who(m, mate, t));
    ok(fired(m) === 0, t + ': magic fired through ' + name);
  }
  m = at();
  m.meter[t] = 0.95;
  m.credit(who(m, 'captain', t), 'skill');
  m.credit(who(m, mate, t), 'skill');
  ok(fired(m) === 1 && near(m.meter[t], 0.999), 'the last drop is left: ' + m.meter[t]);
  m = at();
  m.meter[t] = 1;
  m.credit(who(m, 'captain', t), 'skill');
  m.credit(who(m, mate, t), 'skill');
  ok(fired(m) === 0 && m.meter[t] === 1, 'a full meter is not touched');
  C.end();
}
section('THE MAGICIANS');

const stars = JSON.stringify(FS.STARS);
for (const t of [0, 1]) {
  const gkId = t ? 'dibu' : 'loco';
  const front = t ? 'bala' : 'tarzan';
  const mine = [duo('wall', gkId, front, 1)];
  const at = () => set(t ? [] : mine, t ? mine : []);
  const fired = (m) => live(m, 'wall', t).fired;
  let m = at();
  let gk = who(m, gkId, t);
  const base = gk.perk;
  m.ball.lastTeam = 1 - t;
  m.credit(who(m, front, t), 'block');
  ok(fired(m) === 1 && gk.perk !== base && near(gk.perk.react, (base.react || 1) * T.wall.react[0]) && near(gk.perk.dive, (base.dive || 1) * T.wall.dive[0]), t + ': a block readies the keeper');
  ok(gk.perk.read === base.read && JSON.stringify(FS.STARS) === stars, 'the star’s own perk was written to');
  wait(m, T.wall.last - 0.1);
  ok(gk.perk !== base, 'the wall ended early');
  wait(m, 0.2);
  ok(gk.perk === base && live(m, 'wall', t).on === 0, 'the wall did not end on time');
  // One shot faced, and it is over once that shot is.
  wait(m, T.wall.wait[0]);
  m.credit(who(m, front, t), 'steal');
  ok(fired(m) === 2, 'a steal readies him too');
  const away = t ? -1 : 1;
  const shooter = who(m, 'captain', 1 - t);
  const shot = () => Object.assign(m.ball, { owner: null, x: t ? 850 : 400, y: 284, z: 0, vx: -600 * away, vy: 0, vz: 0, shot: true, lastTeam: 1 - t, lastKicker: shooter, kickId: m.ball.kickId + 1 });
  shot();
  m.aiKeeper(gk, 0.01);
  wait(m, 0.1);
  ok(gk.perk !== base, 'the wall ended while the shot was on its way');
  m.ball.owner = gk;
  wait(m, 0.05);
  ok(gk.perk === base, 'the wall outlived its shot');
  wait(m, T.wall.wait[0]);
  m.credit(who(m, front, t), 'steal');
  m.kickoff(0, false);
  ok(gk.perk === base, 'the wall outlived a kick-off');
  for (const [name, f] of Object.entries({
    'the keeper’s own steal': (m) => m.credit(who(m, gkId, t), 'steal'),
    'a block of his own side’s ball': (m) => ((m.ball.lastTeam = t), m.credit(who(m, front, t), 'block')),
    'somebody else': (m) => m.credit(who(m, 'captain', t), 'steal'),
    'the other side': (m) => m.credit(who(m, 'captain', 1 - t), 'steal'),
    'the shootout': (m) => (m.startPens(), (m.phase = 'play'), m.credit(who(m, front, t), 'steal')),
    'a break': (m) => (m.startBreak('ht'), m.credit(who(m, front, t), 'steal')),
  })) {
    m = at();
    f(m);
    ok(fired(m) === 0 && who(m, gkId, t).perk === FS.STARS.find((s) => s.id === gkId).perk, t + ': the wall fired on ' + name);
  }
  C.end();
}
section('BRICK WALL, one shot or a few seconds, on the keeper’s own copy');

for (const t of [0, 1]) {
  const winner = t ? 'bala' : 'tarzan';
  const mate = t ? 'oscar' : 'chipi';
  const mine = [duo('force', winner, mate, 1)];
  const at = () => set(t ? [] : mine, t ? mine : []);
  const fired = (m) => live(m, 'force', t).fired;
  const fight = (m, a, b) => {
    m.startFight(a, b);
    m.fight.bar = 0.9;
    m.decideFight();
  };
  let m = at();
  const b = who(m, mate, t);
  b.stamina = 0.1;
  b.tired = true;
  fight(m, who(m, winner, t), who(m, 'captain', 1 - t));
  wait(m, 0.5);
  ok(fired(m) === 0 && b.stamina === 0.1, 'the second wind came during the fight');
  for (let i = 0; i < 400 && !fired(m); i++) wait(m, 0.01);
  ok(!m.fight && fired(m) === 1 && b.stamina === 1 && !b.tired && m.texts.some((q) => q.txt === 'SECOND WIND!'), t + ': a fight won');
  m = at();
  fight(m, who(m, 'captain', 1 - t), who(m, winner, t));
  wait(m, 3);
  ok(fired(m) === 0, t + ': a fight lost');
  m = at();
  m.bin(who(m, mate, t), 30);
  fight(m, who(m, winner, t), who(m, 'captain', 1 - t));
  wait(m, 3);
  ok(fired(m) === 0, t + ': a partner in the bin');
  m = at();
  fight(m, who(m, 'captain', t), who(m, 'captain', 1 - t));
  wait(m, 3);
  ok(fired(m) === 0, t + ': another man’s fight');
  C.end();
}
section('THE ENFORCERS, when play goes on');

for (const t of [0, 1]) {
  const mate = t ? 'oscar' : 'chipi';
  const mine = [duo('friends', 'captain', mate, 1)];
  const at = () => set(t ? [] : mine, t ? mine : []);
  const fired = (m) => live(m, 'friends', t).fired;
  const goal = (m, chain, side) => {
    for (const p of chain) {
      m.give(p);
      m.time += 0.4;
    }
    m.scoreGoal(1 - side);
  };
  let m = at();
  goal(m, [who(m, 'captain', t), who(m, mate, t)], t);
  ok(fired(m) === 1 && m.chem.photo && m.banner && m.banner.txt.includes('CHILDHOOD'), t + ': a goal between friends');
  m.kickoff(0, false);
  ok(!m.chem.photo, 'the picture outlived the kick-off');
  for (const [name, f] of Object.entries({
    // The other side had it first: a pass from the kick-off would be a real one.
    'a goal alone': (m) => goal(m, [who(m, 'captain', 1 - t), who(m, mate, t)], t),
    'somebody else’s assist': (m) => goal(m, [who(m, t ? 'bala' : 'tarzan', t), who(m, mate, t)], t),
    'an own goal': (m) => goal(m, [who(m, 'captain', t), who(m, mate, t)], 1 - t),
  })) {
    m = at();
    f(m);
    ok(fired(m) === 0 && !m.chem.photo, t + ': friends fired on ' + name);
  }
  // A banner that is up stays up.
  m = at();
  m.banner = { txt: 'BUSY', color: '#fff', t: 0, dur: 9 };
  goal(m, [who(m, 'captain', t), who(m, mate, t)], t);
  ok(m.banner.txt === 'BUSY' && fired(m) === 1, 'a banner was overwritten');
  C.end();
}
section('CHILDHOOD FRIENDS, for show');

// ------------------------------------------------- 4. waits, ends and tiers
for (const tier of [1, 2, 3]) {
  const m = set([duo('engines', 'captain', 'chipi', tier), duo('wall', 'loco', 'tarzan', tier)]);
  const a = who(m, 'captain');
  const b = who(m, 'chipi');
  const free = () => ((m.ball.owner = null), [a, b].map((p) => m.speedOf(p, 0)));
  const was = free();
  oneTwo(m, a, b);
  const now = free();
  ok(now.every((v, i) => near(v / was[i], T.engines.speed[tier - 1])), 'tier ' + tier + ' speed: ' + now.map((v, i) => v / was[i]));
  const d = live(m, 'engines');
  ok(d.wait === T.engines.wait[tier - 1] && d.max.wait === d.wait && d.on === T.engines.last && d.max.on === d.on, 'tier ' + tier + ' wait and time');
  wait(m, T.engines.last + 0.05);
  ok(free().every((v, i) => near(v, was[i])), 'the speed did not end');
  oneTwo(m, a, b);
  ok(d.fired === 1 && d.hint === 0, 'it fired again while waiting');
  wait(m, T.engines.wait[tier - 1]);
  oneTwo(m, a, b);
  ok(d.fired === 2, 'it did not come round');
  // Knocked down, he loses it and the other keeps it.
  m.knock(a, 0.5, 0, 0, true);
  a.state = 'free';
  const after = free();
  ok(near(after[0], was[0]) && near(after[1], was[1] * T.engines.speed[tier - 1]), 'a knock ends it for the one who is down');
  // Two speed-ups on one man count once. No side can field two, so one is forced on.
  m.chem.duos.push({ team: 0, id: 'force', tier, a: b, b: who(m, 'tarzan'), on: 3, lit: [b] });
  ok(near(free()[1] / was[1], Math.max(T.engines.speed[tier - 1], T.force.speed[tier - 1])), 'two speed-ups multiplied');
  // A break ends everything that was running.
  m.startBreak('ht');
  ok(m.chem.duos.every((q) => q.on === 0 && !q.lit.length), 'a break did not end it');
  C.end();
}
for (const tier of [1, 2, 3]) {
  const m = set([duo('magic', 'captain', 'chipi', tier), duo('wall', 'loco', 'tarzan', tier)]);
  m.credit(who(m, 'captain'), 'skill');
  m.credit(who(m, 'chipi'), 'skill');
  ok(near(m.meter[0], T.magic.meter[tier - 1]) && live(m, 'magic').wait === T.magic.wait[tier - 1], 'tier ' + tier + ' magic');
  const gk = who(m, 'loco');
  const base = gk.perk;
  m.credit(who(m, 'tarzan'), 'steal');
  ok(near(gk.perk.react, (base.react || 1) * T.wall.react[tier - 1]) && near(gk.perk.dive, (base.dive || 1) * T.wall.dive[tier - 1]) && live(m, 'wall').wait === T.wall.wait[tier - 1], 'tier ' + tier + ' wall');
  C.end();
}
{
  const m = set(ENG);
  const d = live(m, 'engines');
  for (let i = 0; i < 70; i++) {
    d.wait = 0;
    oneTwo(m, who(m, 'captain'), who(m, 'chipi'));
  }
  const r = FS.ChemMatch.report(m);
  ok(r.duos[0].fired === 70 && r.log.length === 60 && r.log.every((q) => q.clock >= 0 && q.key === 'captain|chipi'), 'the log is bounded: ' + r.log.length);
  same(plain(r), r, 'the report is plain JSON');
  C.end();
}
section('waits, ends, tiers and a bounded report');

// ------------------------------------------- 5. nothing shared, no other mode
const protos = Object.getOwnPropertyNames(FS.Match.prototype).map((k) => [k, FS.Match.prototype[k]]);
const shared = JSON.stringify([FS.STARS, FS.DIFF, FS.Chemistry.DUOS, T]);
const untouched = (what) => {
  ok(JSON.stringify([FS.STARS, FS.DIFF, FS.Chemistry.DUOS, T]) === shared, what + ': something shared changed');
  ok(protos.every(([k, v]) => FS.Match.prototype[k] === v) && Object.getOwnPropertyNames(FS.Match.prototype).length === protos.length, what + ': the prototype changed');
};

// ------------------------------------------------- 6. whole matches, drawn
const ctx = w.document.createElement('canvas').getContext('2d');
const fired = {};
let shot = 0;
for (let i = 0; i < 24; i++) {
  seed(3000 + i);
  const [mine, theirs] = SETS[i % SETS.length];
  const n = 1 + (i % 5);
  const tiers = (list) => list.map((q) => Object.assign({}, q, { tier: 1 + (i % 3) }));
  const m = cpu(w, C.start(planOf(n, tiers(mine), tiers(theirs), { up: i % 2 ? 10 : 1 }), { fight: 0, replay: true }));
  if (i % 4 === 0) FS.VIEW.flip = true;
  FS.Replay.reset(m);
  for (let s = 0; !m.done && s < 120 * 900; s++) {
    m.update(1 / 120);
    if (s % 2) continue;
    FS.Replay.tick(m, 1 / 60);
    if (s % 24) continue;
    if (FS.Replay.draw(ctx, m)) shot++;
    else {
      FS.Render.match(ctx, m, {});
      FS.ChemFx.draw(ctx, m);
    }
  }
  FS.VIEW.flip = false;
  ok(m.done && (m.winner === 0 || m.winner === 1), 'match ' + i + ' did not end');
  const r = C.result(m);
  ok(r && r.chem && r.chem.v === 1 && r.chem.log.length <= 60, 'match ' + i + ' has no chemistry in the result');
  if (r && r.chem) {
    same(plain(r.chem), r.chem, 'match ' + i + ' report is not plain');
    for (const d of r.chem.duos) fired[d.id] = (fired[d.id] || 0) + d.fired;
  }
  // Nobody is left faster or a better keeper than he was.
  ok(m.players.every((p) => p.role !== 'gk' || Object.getPrototypeOf(p.perk) !== p.look.perk) || m.chem.duos.some((d) => d.id === 'wall' && d.on > 0), 'match ' + i + ': a keeper kept his layer');
  C.end();
}
console.log('     fired in 24 matches: ' + JSON.stringify(fired) + ', ' + shot + ' replay frames');
ok(['engines', 'wall', 'force', 'friends'].every((k) => fired[k] > 0) && shot > 0, 'something never happened in a whole match');
ok(FS.ChemFx.draw(ctx, {}) === undefined && FS.ChemFx.draw(ctx, { chem: null }) === undefined, 'drawing with no chem');
untouched('after career matches');
section('whole matches with duos on both sides, drawn and replayed');

// Magic needs tricks, which the CPU seldom does, so they are done for it here.
{
  const m = set([duo('magic', 'captain', 'chipi')], [], { live: true });
  for (const [id, x] of [['captain', 500], ['chipi', 800]]) {
    const p = who(m, id);
    const foe = who(m, 'captain', 1);
    Object.assign(p, { x, y: 280, state: 'free', trick: 0, cdTrick: 0, dizzy: 0 });
    Object.assign(foe, { x: x + 30, y: 280, state: 'free', frozen: 0 });
    m.give(p);
    m.startTrick(p, 1, 0);
  }
  ok(live(m, 'magic').fired === 1, 'two real skill moves');
  C.end();
}
section('two real skill moves set the magicians off');

// The other modes.
{
  const at = (id) => FS.STARS.findIndex((s) => s.id === id);
  const two = [['loco', 'tarzan', 'chipi', 'becks'], ['dibu', 'bala', 'oscar', 'rainha']].map((q) => q.map(at));
  const none = (what) => ok(App.match && !App.match.chem && !App.match.career && FS.ChemMatch.report(App.match) === null, what + ' has chemistry');
  for (const [what, st, squads] of [['Kick Off', 0], ['Draft', 1, two]]) {
    const own = Object.assign({}, App.cfg);
    Object.assign(App.cfg, { mode: 0, stars: st });
    App.startMatch(undefined, squads);
    none(what);
    App.toTitle();
    Object.assign(App.cfg, own);
  }
  App.startPractice();
  none('Practice');
  App.toTitle();
  const boss = FS.Ladder.BOSSES[0].id;
  ok(FS.Ladder.fight(boss), 'the first boss will not fight');
  for (let i = 0; i < 3000 && App.state === 'draft'; i++) {
    const d = App.draft;
    if (App.draftView().mine.includes(FS.Draft.side(d)) && d.hold <= 0) FS.Draft.pick(d, FS.Draft.any(d));
    App.tick(1 / 30, i * 33);
  }
  ok(App.state === 'match' && App.match.boss === boss, 'no Ladder match: ' + App.state);
  none('a Ladder match');
  App.toTitle();
  const seats = new FS.Match({ venue: 'rio', teams: [0, 1], squads: two, seats: [{ team: 0, name: 'A', col: 0, own: -1, remote: true }, { team: 1, name: 'B', col: 1, own: -1, remote: true }] });
  ok(!seats.chem && !Object.prototype.hasOwnProperty.call(seats, 'speedOf') && !Object.prototype.hasOwnProperty.call(seats, 'credit'), 'a match with seats is wrapped');
  untouched('after the other modes');
}
section('nothing shared is written, and no other mode has any of it');

// -------------------------------------------------- 7. under chapter 2's rules
{
  const { load, cpu: drive, play: run } = require('./buenosaires-load.js');
  const { makePlan } = require('./buenosaires-balance.js');
  const b = load({ mem: {} });
  const BF = b.FS;
  const fx = require('./buenosaires-fixture.js')(BF);
  const chapter = BF.CareerChapters.bue;
  const bctx = b.document.createElement('canvas').getContext('2d');
  const events = fx.E.map((q) => q[0]);
  ok(!!chapter && events.length === 8, 'no chapter to dress with');
  events.forEach((e, i) => {
    const plan = makePlan(BF, fx, e, { ctx: fx.ctx(fx.HOMES[i % 4]), leg: e === 'cup' ? 'final' : undefined });
    plan.sides.forEach((side) => {
      const [x, y] = side.out;
      side.duos = i % 2
        ? [duo('engines', 'captain', x, 3), duo('wall', side.gk, y, 3), duo('friends', 'captain', y)]
        : [duo('force', 'captain', x, 3), duo('magic', y, x, 3), duo('wall', side.gk, y, 2)];
    });
    const m = BF.CareerMatch.start(plan, { fight: 0, replay: false });
    ok(m && m.chem && m.chem.duos.length >= 4, e + ': no duos');
    if (!m) return;
    chapter.dress(m, plan);
    drive(BF, m, 'normal');
    ok(run(m, (q, s) => s % 120 === 0 && BF.ChemFx.draw(bctx, q)), e + ' did not end');
    ok(BF.CareerMatch.result(m) && BF.ChemMatch.report(m), e + ' has no result');
    BF.CareerMatch.end();
  });
}
section('all of Buenos Aires plays to the end with duos under its rules');

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
