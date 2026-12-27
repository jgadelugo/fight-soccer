'use strict';
// Wave 4A regression checks for the switched moves. Seeded, under a minute.
//   node tools/w4powercheck.js
// FS_ROOT=folder runs it against another checkout.
const vm = require('vm');
const K = require('./w3kit.js');

let bad = 0;
let done = 0;
function ok(what, yes, more) {
  done++;
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (more === undefined ? '' : ': ' + JSON.stringify(more)));
}

const g = K.open({ seed: 1, console: { log() {}, warn() {}, info() {}, error: console.error } });
const { FS } = g;
const Mv = FS.Moves;
const px = require('./powerfixture.js')(FS);

const OUT = ['capitano', 'kyky', 'tarzan', 'bala'];
function plan(id) {
  const q = FS.MoveList.get(id);
  const star = q.star === 'captain' ? null : FS.STARS.find((s) => s.id === q.star);
  const mine = { gk: 'dibu', out: ['oscar', 'becks'], level: 10, mv: {} };
  if (star && star.pos === 'gk') mine.gk = star.id;
  else if (star) mine.out = [star.id, star.id === 'oscar' ? 'becks' : 'oscar'];
  if (q.slot !== 1 || q.star === 'captain') mine.mv[q.star] = id;
  const theirs = { gk: mine.gk === 'arana' ? 'loco' : 'arana', out: OUT.filter((k) => !mine.out.includes(k)).slice(0, 2), level: 10 };
  return px.plan({ sides: [mine, theirs], difficulty: 'normal', boss: true });
}

// A match in open play where nobody thinks: everybody stands far away until a case puts
// them somewhere. p: the one with the move, at (x, y). id: a first move or a switched one.
function stage(id, seed, x, y) {
  g.dice(seed || 17);
  const m = K.drive(FS, FS.CareerMatch.start(plan(id), { fight: 0, replay: false }), 'normal');
  for (let i = 0; m.phase !== 'play' && i < 2000; i++) m.update(1 / 120);
  m.aiOutfield = () => {};
  m.itemT = 1e9;
  m.items.length = 0;
  const star = FS.MoveList.get(id).star;
  const p = m.players.find((o) => o.team === 0 && (star === 'captain' ? o.look.legend : o.look.id === star));
  const others = m.players.filter((o) => o !== p && o.role !== 'gk');
  others.forEach((o, i) => place(o, o.team === 0 ? 120 + i * 40 : 130 + i * 40, 540));
  if (p.role !== 'gk') place(p, x || 700, y || 284);
  m.ball.owner = null;
  Object.assign(m.ball, { x: 625, y: 40, z: 0, vx: 0, vy: 0, vz: 0 });
  m.meter = [1, 0];
  return { m, p, foe: others.find((o) => o.team === 1), mate: others.find((o) => o.team === 0) };
}
function place(p, x, y) {
  Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'free', st: 0, noBallT: 0, dizzy: 0, frozen: 0, trick: 0, cdSlide: 0 });
}
const give = (m, p) => {
  p.noBallT = 0;
  m.give(p);
  m.ball.x = p.x + p.dir * 16;
  m.ball.y = p.y;
};
const run = (m, secs, until) => {
  for (let i = 0; i < secs * 120; i++) {
    m.update(1 / 120);
    if (until && until()) return true;
  }
  return false;
};
const line = (s) => s.m.moveLines[s.m.players.indexOf(s.p)];
const came = (s) => ['good', 'goals', 'assists', 'saves', 'wins'].some((k) => line(s)[k] > 0); // what js/careermoves.js asks of a foil

// ---------------------------------------------------------------- the first moves can shine
console.log('a first move that came off is noted, so its card can turn to foil');
{
  const wall = stage('capitano.wall');
  place(wall.foe, 860, 284);
  give(wall.m, wall.foe);
  wall.foe.perk = Object.assign({}, wall.foe.perk, { tough: 0 });
  wall.m.signature(wall.p, 0, 0);
  run(wall.m, 1.5, () => wall.m.ball.owner === wall.p);
  ok('THE WALL that wins the ball', wall.m.ball.owner === wall.p && came(wall), line(wall));
  FS.CareerMatch.end();

  const roar = stage('tarzan.roar');
  place(roar.foe, 820, 284);
  give(roar.m, roar.foe);
  roar.m.signature(roar.p, 0, 0);
  ok('JUNGLE ROAR that knocks somebody down', roar.foe.state === 'down' && came(roar), line(roar));
  FS.CareerMatch.end();

  let butt = false;
  for (let seed = 1; seed <= 6 && !butt; seed++) {
    const s = stage('zizou.headbutt', seed);
    place(s.foe, 740, 284);
    give(s.m, s.foe);
    if (s.m.signature(s.p, 0, 0)) run(s.m, 6, () => !s.m.fight);
    butt = came(s);
    FS.CareerMatch.end();
  }
  ok('HEADBUTT that wins the fight', butt);

  const spook = stage('juancho.spook', 3);
  give(spook.m, spook.mate);
  spook.m.signature(spook.p, 0, 0);
  run(spook.m, 0.5);
  spook.m.ball.lastKicker = spook.mate;
  spook.m.ball.lastTeam = 0;
  spook.m.scoreGoal(1); // into their net
  ok('NIGHTMARE with a goal while the keeper is frozen', came(spook), line(spook));
  FS.CareerMatch.end();

  let tricks = 0;
  let kept = 0;
  let noted = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = stage('magic.magic', seed, 950, 284);
    give(s.m, s.p);
    s.m.signature(s.p, 0, 0);
    const before = s.m.score[0];
    run(s.m, 12, () => s.m.score[0] > before || (!s.m.magic && s.m.ball.owner));
    if (s.m.score[0] > before) {
      tricks++;
      if (line(s).goals > 0) noted++;
    } else kept++;
    FS.CareerMatch.end();
  }
  ok('HOCUS POCUS goals are the trick\'s own, ' + tricks + ' goals in 12 tries', tricks > 0 && noted === tricks, noted + ' of ' + tricks);
}

// ---------------------------------------------------------------- VANISHING BALL
console.log('the computer goes to get the ball it hid');
{
  const s = stage('magic.vanish', 17, 500, 284);
  s.m.aiOutfield = Object.getPrototypeOf(s.m).aiOutfield;
  give(s.m, s.p);
  Mv.use(s.m, s.p, 0, 0);
  const e = s.m.mvs.find((o) => o.k === 'vanish');
  const spot = { x: e.x, y: e.y };
  run(s.m, 0.55);
  const off = Math.hypot(s.p.x - spot.x, s.p.y - spot.y);
  ok('he is on his way to the spot when it comes out', off < 155, Math.round(off));
  FS.CareerMatch.end();
}

// ---------------------------------------------------------------- the keeper (682d511)
console.log('a keeper leaves a switched special alone for a moment');
{
  const bad2 = [];
  let n = 0;
  for (const star of FS.MoveList.STARS.concat('captain')) {
    for (const q of FS.MoveList.of(star)) {
      const d = Mv.DEFS[q.id];
      const s = FS.STARS.find((o) => o.id === star);
      if (!d || (s && s.pos === 'gk')) continue;
      n++;
      const t = stage(q.id, 17, 1150, 284);
      give(t.m, t.p);
      const keeper = t.m.players.find((o) => o.team === 1 && o.role === 'gk');
      place(keeper, t.p.x + 20, t.p.y);
      t.p.mvAt = undefined;
      // Sure to grab it, if it were allowed.
      const grab = () => t.m.smother(keeper, t.p, { grab: 1e6 }, 1);
      // Only what every switched move does on going off: its own effect is left out.
      const own = { wind: d.wind, aim: d.aim, fire: d.fire };
      Object.assign(d, { wind: 0, aim: null, fire() {} });
      Mv.use(t.m, t.p, 0, 0);
      Object.assign(d, own);
      if (t.p.mvAt !== t.m.time) bad2.push(q.id + ' no time noted');
      else if (t.m.ball.owner === t.p) {
        place(keeper, t.p.x + 20, t.p.y);
        t.p.eff.star = t.p.eff.giant = 0;
        t.p.trick = 0;
        if (grab()) bad2.push(q.id);
      }
      FS.CareerMatch.end();
    }
  }
  ok('every switched outfield move, ' + n + ' of them', !bad2.length, bad2);
}

console.log(done - bad + ' of ' + done + ' passed');
process.exit(bad ? 1 : 0);
