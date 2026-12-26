'use strict';
// Headless check of the switched moves in a match (js/moves.js, js/moves/*). For
// every move that is built: it arms, goes off when it may, is refused when it may
// not, its counter works, it is over after a whistle, and the computer uses it.
// Seeded, so a failure repeats.
//   node tools/movematchcheck.js [matches a move, for the computer's use of it] [2/8: only the second eighth]
const vm = require('vm');
const game = require('./headless.js');
const lib = require('./careermatchcheck.js');

const STEP = 1 / 120;
const MATCHES = Number(process.argv[2]) || 8;
const quiet = { log() {}, warn() {}, error: console.error };
const w = game({ console: quiet });
const FS = w.FS;
const Mv = FS.Moves;
const px = require('./powerfixture.js')(FS);
let seed = 1;
const reseed = (n) => (seed = 1 + ((n * 7919) % 2147483000));
vm.runInContext('Math', w).random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

let bad = 0;
let done = 0;
const check = (ok, what) => {
  done++;
  if (ok) return;
  bad++;
  console.log('  FAIL ' + what);
};

const BUILT = FS.MoveList.STARS.concat('captain')
  .reduce((a, k) => a.concat(FS.MoveList.of(k)), [])
  .map((q) => q.id)
  .filter((id) => Mv.DEFS[id] || id === 'c.basic' || id === 'c.full')
  .filter((id, i) => !process.argv[3] || i % Number(process.argv[3].split('/')[1]) === Number(process.argv[3].split('/')[0]) - 1);

// A plan with this move on your side (t 0), and whoever it belongs to in it.
function planFor(id, o) {
  o = o || {};
  const star = FS.MoveList.get(id).star;
  const s = star === 'captain' ? null : FS.STARS.find((q) => q.id === star);
  const mine = { gk: 'dibu', out: ['bala', 'rainha'], level: 10, mv: {} };
  // Nobody can be on the pitch twice.
  const theirs = { gk: star === 'arana' ? 'loco' : 'arana', out: ['capitano', 'kyky', 'tarzan'].filter((k) => k !== star).slice(0, 2), level: 10, mv: {} };
  if (s && s.pos === 'gk') mine.gk = star;
  else if (s) mine.out = [star, star === 'bala' ? 'rei' : 'bala'];
  if (mine.gk === theirs.gk) mine.gk = 'loco';
  mine.mv[star === 'captain' ? 'captain' : star] = id;
  const sides = o.swap ? [theirs, mine] : [mine, theirs];
  if (o.swap) [sides[0], sides[1]] = [theirs, mine];
  return px.plan({ sides, difficulty: o.difficulty || 'normal', duration: o.duration || 90 });
}
const whoHas = (m, id, t) => m.players.find((p) => p.team === (t || 0) && p.sig.mv === id);

// A match stopped in open play: nobody thinks, everybody is out of the way, and the
// one with the move is at (x, y). Attacking to the right, goal at x = 1250.
function stage(id, x, y) {
  reseed(id.length * 31 + id.charCodeAt(id.length - 1));
  const m = lib.cpu(w, FS.CareerMatch.start(planFor(id), { fight: 0, replay: false }));
  for (let i = 0; m.phase !== 'play' && i < 2000; i++) m.update(STEP);
  m.aiOutfield = () => {};
  m.itemT = 1e9;
  m.items.length = 0;
  const p = whoHas(m, id);
  const others = m.players.filter((o) => o !== p && o.role !== 'gk');
  others.forEach((o, i) => place(o, o.team === 0 ? 100 + i * 45 : 1150 - i * 45, 540));
  if (p.role !== 'gk') place(p, x, y);
  m.ball.owner = null;
  Object.assign(m.ball, { x: 625, y: 40, z: 0, vx: 0, vy: 0, vz: 0 });
  m.meter = [1, 0];
  const mates = m.players.filter((o) => o.team === 0 && o !== p && o.role !== 'gk');
  const foes = m.players.filter((o) => o.team === 1 && o.role !== 'gk');
  return { m, p, mates, foes, keeper: m.players.find((o) => o.team === 0 && o.role === 'gk'), theirs: m.players.find((o) => o.team === 1 && o.role === 'gk') };
}
function place(p, x, y) {
  Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'free', st: 0, noBallT: 0, dizzy: 0, frozen: 0, trick: 0, hexT: 0, cdSlide: 0 });
}
// One of them still has his head: he goes where told.
const send = (m, who, where) => {
  m.aiOutfield = (p) => {
    p.ix = p.iy = 0;
    if (p !== who) return;
    const to = where();
    m.moveTo(p, to.x, to.y, true);
  };
};
// secs of play as the players feel it: a special slows everything for a moment.
const run = (m, secs, until) => {
  for (let t = 0; t < secs - STEP / 2; ) {
    t += m.slow > 0 ? STEP * 0.35 : STEP;
    m.update(STEP);
    if (until && until()) return true;
  }
  return false;
};
const give = (m, p) => {
  p.noBallT = 0;
  m.give(p);
  m.ball.x = p.x + p.dir * 16;
  m.ball.y = p.y;
};
const effect = (m, k) => (m.mvs || []).find((e) => e.k === k);
const clean = (m) =>
  (!m.mvs || !m.mvs.length) && !m.mvBall && m.players.every((p) => !p.mvPose && !p.mvDo && !p.mvK && !p.mvNap);
// Refused: nothing is spent and nothing changes hands.
function refused(s, why) {
  const before = s.m.meter[s.p.team];
  const owner = s.m.ball.owner;
  const reason = Mv.ready(s.m, s.p);
  check(!s.m.signature(s.p, 0, 0) && s.m.meter[s.p.team] === before && s.m.ball.owner === owner && reason !== '', why + ' (' + reason + ')');
}
// Over at any whistle: fired, then each way a match can stop.
function whistles(id, setup) {
  for (const [name, stop] of [['kick-off', (m) => m.kickoff(1, false)], ['goal', (m) => m.scoreGoal(0)], ['half time', (m) => m.startBreak('ht')], ['full time', (m) => m.endMatch()]]) {
    const s = setup();
    s.m.signature(s.p, 0, 0);
    run(s.m, 0.2);
    stop(s.m);
    run(s.m, 0.05);
    check(clean(s.m) && s.p.trick !== 5, id + ' is over after ' + name);
    FS.CareerMatch.end();
  }
  const s = setup();
  s.m.signature(s.p, 0, 0);
  run(s.m, 0.2);
  s.m.bin(s.p, 10);
  run(s.m, 0.05);
  check(!(s.m.mvs || []).some((e) => s.m.players[e.pi] === s.p) && !s.p.mvDo, id + ' is over when he goes to the sin bin');
  FS.CareerMatch.end();
}
const fire = (s, mx, my, what) => check(s.m.signature(s.p, mx || 0, my || 0) && s.m.meter[0] < 1, what + ' does not go off: ' + Mv.ready(s.m, s.p));

// ------------------------------------------------------------ one at a time
const CASES = {};

function curled(id) {
  const setup = () => {
    const s = stage(id, 640, 320);
    place(s.mates[0], 920, 200);
    place(s.foes[0], 780, 260); // square in the way of a straight ball
    give(s.m, s.p);
    return s;
  };
  let s = setup();
  fire(s, 0.8, -0.35, id);
  check(effect(s.m, 'wind') && s.m.ball.owner === s.p, id + ': a wind-up with the line drawn first');
  let got = run(s.m, 3, () => s.m.ball.owner && s.m.ball.owner !== s.p);
  check(got && s.m.ball.owner === s.mates[0], id + ': the curl goes round the man in the way');
  s = setup();
  fire(s, 0.8, -0.35, id);
  run(s.m, 0.6);
  const e = effect(s.m, 'waiting');
  check(e && s.mates[0].mvK > 0 && s.mates[0].mvK < 1, id + ': the receiver has to wait for it');
  if (e) place(s.foes[1], e.x, e.y + (s.m.ball.y > e.y ? 28 : -28)); // where the curl comes in
  got = run(s.m, 3, () => s.m.ball.owner);
  check(got && s.m.ball.owner.team === 1, id + ': standing at the far end takes it');
  s = setup();
  fire(s, 0.8, -0.35, id);
  run(s.m, 0.1);
  place(s.foes[1], s.p.x + 50, s.p.y);
  s.m.startSlide(s.foes[1], -1, 0);
  run(s.m, 1);
  check(s.p.state !== 'free' || s.m.ball.owner !== s.p, id + ': a tackle in the wind-up stops it');
  check(!effect(s.m, 'waiting'), id + ': and no pass leaves him');
  s = setup();
  s.m.ball.owner = null;
  refused(s, id + ' without the ball');
  s = setup();
  s.m.meter[0] = 0.9;
  refused(s, id + ' without a full meter');
  whistles(id, setup);
}
CASES['becks.corner'] = () => curled('becks.corner');
CASES['c.cross'] = () => curled('c.cross');

CASES['becks.backspin'] = () => {
  const id = 'becks.backspin';
  const setup = () => {
    const s = stage(id, 620, 284);
    place(s.mates[0], 840, 330);
    place(s.theirs, 1224, 284);
    give(s.m, s.p);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  const e = effect(s.m, 'drop');
  check(e && e.x > 900, id + ': the landing circle is marked');
  let high = 0;
  const got = run(s.m, 3, () => ((high = Math.max(high, s.m.ball.z)), s.m.ball.owner));
  check(got && s.m.ball.owner !== s.p && high > 110, id + ': over everybody (' + Math.round(high) + ') and down for the runner or the keeper');
  s = setup();
  s.m.aiKeeper = () => {};
  fire(s, 0, 0, id);
  run(s.m, 0.45);
  const q = effect(s.m, 'drop');
  if (q) place(s.foes[0], q.x, q.y);
  send(s.m, s.foes[0], () => (s.m.ball.z > 60 && q ? q : s.m.ball));
  s.mates[0].mvDo = null;
  s.m.mvs = s.m.mvs.filter((v) => v.k !== 'run' && v.k !== 'rush');
  run(s.m, 3, () => s.m.ball.owner);
  check(s.m.ball.owner && s.m.ball.owner.team === 1, id + ': a defender on the circle gets it');
  s = setup();
  s.m.ball.owner = null;
  refused(s, id + ' without the ball');
  whistles(id, setup);
};

CASES['becks.satellite'] = () => {
  const id = 'becks.satellite';
  const setup = () => {
    const s = stage(id, 860, 200);
    give(s.m, s.p);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.8);
  check(s.m.ball.owner === s.p && effect(s.m, 'wind') && s.p.mvPose === 'wind', id + ': a long countdown');
  run(s.m, 0.35);
  check(s.m.ball.curve && s.m.isSpecial(), id + ': then a curling special shot');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  place(s.foes[0], s.p.x + 55, s.p.y);
  const kick = s.m.ball.kickId;
  s.m.startSlide(s.foes[0], -1, 0);
  run(s.m, 1.5);
  check(!(s.m.ball.kickId > kick && s.m.ball.lastKicker === s.p && s.m.ball.shot), id + ': tackled in the countdown, there is no shot');
  s = setup();
  place(s.p, 300, 284);
  give(s.m, s.p);
  refused(s, id + ' from too far');
  whistles(id, setup);
};

// A keeper: an ordinary shot at him from their forward.
function shotAt(s, o) {
  o = o || {};
  const k = s.keeper;
  place(k, 40, 284);
  k.cdSig = 0;
  k.ai.shotId = -1;
  s.m.meter = [1, 0];
  const b = s.m.ball;
  Object.assign(b, { owner: null, x: 320, y: o.y || 296, z: o.z || 20, vx: -(o.v || 640), vy: 0, vz: o.vz === undefined ? 90 : o.vz, shot: true, passTo: null, lastTeam: 1, lastKicker: s.foes[0], curve: null });
  b.kickId++;
  if (o.special) b.special = b.kickId;
}
const armed = (s) => s.keeper.cdSig > s.m.time;
function keeperCommon(id, setup) {
  let s = setup();
  shotAt(s, { special: true });
  run(s.m, 0.6);
  check(!armed(s), id + ': not against a special shot');
  FS.CareerMatch.end();
  s = setup();
  shotAt(s);
  run(s.m, 0.6);
  check(armed(s) && /Ready in/.test(Mv.ready(s.m, s.keeper)), id + ': once, then a cooldown on the screen');
  check(!s.m.signature(s.keeper, 0, 0), id + ': never from the skill button');
  check(s.m.meter[0] >= 1, id + ': no star meter spent');
  FS.CareerMatch.end();
  for (const [name, stop] of [['kick-off', (m) => m.kickoff(1, false)], ['goal', (m) => m.scoreGoal(1)], ['full time', (m) => m.endMatch()]]) {
    const t = setup();
    shotAt(t);
    run(t.m, 0.5);
    stop(t.m);
    run(t.m, 0.05);
    check(clean(t.m), id + ' is over after ' + name);
    FS.CareerMatch.end();
  }
}
CASES['loco.nap'] = () => {
  const id = 'loco.nap';
  const setup = () => stage(id, 0, 0);
  let s = setup();
  shotAt(s);
  const got = run(s.m, 1.5, () => s.m.ball.owner === s.keeper);
  check(got && s.keeper.mvNap > 2 && s.keeper.mvPose === 'nap', id + ': smothered dead, and he lies on it');
  run(s.m, 1.8);
  check(s.m.ball.owner === s.keeper, id + ': still on it after nearly two seconds');
  run(s.m, 1.5);
  check(s.m.ball.owner !== s.keeper && !s.keeper.mvPose, id + ': then he gets up and throws');
  s = setup();
  shotAt(s, { z: 90, vz: 260, v: 900 });
  run(s.m, 1);
  check(!(s.keeper.mvNap > 0), id + ': a high ball goes over the cat');
  keeperCommon(id, setup);
};
function banked(id, check2) {
  const setup = () => stage(id, 0, 0);
  const go = () => {
    const s = setup();
    place(s.mates[0], 700, 300);
    place(s.mates[1], 420, 380);
    shotAt(s);
    run(s.m, 1.2, () => !!effect(s.m, 'drop'));
    return s;
  };
  let s = go();
  const e = effect(s.m, 'drop');
  check(e && s.m.ball.vx > 0, id + ': cleared upfield to a marked spot');
  check2(s, e);
  s = go();
  const q = effect(s.m, 'drop');
  s.m.mvs = s.m.mvs.filter((v) => v.k !== 'run');
  for (const o of s.mates.concat(s.p)) if (o.role !== 'gk') (place(o, 100, 540), (o.mvDo = null));
  if (q) place(s.foes[1], q.x, q.y);
  send(s.m, s.foes[1], () => (s.m.ball.z > 60 && q ? q : s.m.ball));
  run(s.m, 4, () => s.m.ball.owner);
  check(s.m.ball.owner && s.m.ball.owner.team === 1, id + ': the other side can get under it');
  keeperCommon(id, setup);
}
CASES['loco.pinball'] = () =>
  banked('loco.pinball', (s, e) => {
    check(e && (e.wy < 6 || e.wy > FS.PITCH.h - 6), 'loco.pinball: it goes by the side of the cage');
    let wall = false;
    run(s.m, 1.2, () => ((wall = wall || s.m.ball.y < 20 || s.m.ball.y > FS.PITCH.h - 20), false));
    check(wall, 'loco.pinball: and really bounces off it');
    check(e && Math.hypot(s.m.ball.x - e.x, s.m.ball.y - e.y) < 130, 'loco.pinball: comes down by the circle');
    s.m.mvs = s.m.mvs || [];
    place(s.mates[0], s.m.ball.x, s.m.ball.y);
    run(s.m, 0.6);
    const line = FS.MoveTrack.report(s.m).find((q) => q.id === 'loco.pinball');
    check(line.uses === 1 && line.saves === 1, 'loco.pinball: a use and a save on his line ' + JSON.stringify(line));
  });
CASES['loco.circus'] = () =>
  banked('loco.circus', (s) => {
    let high = 0;
    check(s.keeper.mvPose === 'wheel', 'loco.circus: with a cartwheel');
    run(s.m, 1.5, () => ((high = Math.max(high, s.m.ball.z)), false));
    check(high > 280, 'loco.circus: into the clouds (' + Math.round(high) + ')');
  });

CASES['oscar.drawbridge'] = () => {
  const id = 'oscar.drawbridge';
  const setup = () => {
    const s = stage(id, 420, 284);
    place(s.foes[0], 640, 284);
    give(s.m, s.foes[0]);
    return s;
  };
  const kickAt = (s, y, z) => {
    s.m.ball.owner = null;
    s.foes[0].noBallT = 2;
    Object.assign(s.m.ball, { x: 560, y, z, vx: -700, vy: 0, vz: z ? 160 : 0, shot: true, lastTeam: 1, passTo: null });
    s.m.ball.kickId++;
    run(s.m, 0.4);
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  check(s.p.mvPose === 'spread' && effect(s.m, 'bridge'), id + ': arms out, planks down');
  kickAt(s, 284, 0);
  check(s.m.ball.vx > 0 && s.m.ball.x > 454, id + ': a low ball comes back off it');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  kickAt(s, 284, 100);
  check(s.m.ball.x < 420, id + ': a chip goes over');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  kickAt(s, 284 + 130, 0);
  check(s.m.ball.x < 420, id + ': and past the end of it');
  s = setup();
  fire(s, 0, 0, id);
  const x = s.p.x;
  s.p.ix = 1;
  run(s.m, 1);
  check(Math.abs(s.p.x - x) < 6, id + ': his feet stay planted');
  run(s.m, 3);
  check(clean(s.m), id + ': up again after a few seconds');
  s = setup();
  s.m.ball.owner = null;
  refused(s, id + ' with nobody carrying it at him');
  whistles(id, setup);
};

function charges(id) {
  const setup = () => {
    const s = stage(id, 420, 284);
    place(s.foes[0], 600, 284);
    give(s.m, s.foes[0]);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.3);
  check(Math.abs(s.p.x - 420) < 4 && s.p.mvPose === 'head' && effect(s.m, 'charge'), id + ': head down first, going nowhere');
  run(s.m, 1);
  check(s.foes[0].state === 'down' || s.m.ball.owner === s.p, id + ': flattens him and takes it');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.1);
  place(s.foes[0], 600, 390);
  give(s.m, s.foes[0]);
  run(s.m, 1.15);
  check(s.foes[0].state !== 'down' && s.m.ball.owner === s.foes[0], id + ': stepping out of the lane beats it');
  check(s.p.x > 640 && s.p.mvPose === 'skid' && Mv.locked(s.p), id + ': and he skids on past, helpless');
  s.m.meter[0] = 1;
  refused(s, id + ' while still skidding');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.1);
  s.m.knock(s.p, 1, 0, 0);
  run(s.m, 0.1);
  check(!effect(s.m, 'charge') && !s.p.mvDo, id + ': knocked over in the wind-up, it is off');
  s = setup();
  give(s.m, s.mates[0]);
  refused(s, id + ' while his own side has it');
  whistles(id, setup);
}
CASES['oscar.freight'] = () => charges('oscar.freight');
CASES['c.charge'] = () => charges('c.charge');

CASES['oscar.inferno'] = () => {
  const id = 'oscar.inferno';
  const setup = () => {
    const s = stage(id, 420, 284);
    place(s.foes[0], 700, 284);
    give(s.m, s.foes[0]);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  send(s.m, s.p, () => ({ x: 100, y: 284 }));
  run(s.m, 1.4);
  const e = effect(s.m, 'inferno');
  check(s.p.eff.giant > 0 && e && e.lava.length > 2 && e.lava.length <= 12, id + ': huge, leaving burning steps');
  // One man on the lava, one over it.
  s = setup();
  fire(s, 0, 0, id);
  send(s.m, s.p, () => ({ x: 100, y: 284 }));
  run(s.m, 0.8);
  const f = effect(s.m, 'inferno');
  const old = f.lava.find((q) => Math.hypot(q.x - s.p.x, q.y - s.p.y) > 60);
  if (old) {
    place(s.foes[1], old.x, old.y);
    s.foes[1].z = 30;
    s.foes[1].vz = 200;
    run(s.m, 0.1);
    check(s.foes[1].state !== 'down', id + ': a jump clears it');
    place(s.foes[1], old.x, old.y);
    run(s.m, 0.05);
    check(s.foes[1].state === 'down', id + ': standing in it does not');
    place(s.foes[1], old.x, old.y);
    run(s.m, 0.1);
    check(s.foes[1].state !== 'down', id + ': once a man, never twice');
  } else check(false, id + ': no old footstep to stand on');
  run(s.m, 3.2);
  check(s.p.eff.giant <= 0 && s.p.dizzy > 1.5 && s.p.dizzy <= 2.5 && s.m.ball.owner !== s.p, id + ': then small, dizzy and without the ball');
  s = setup();
  s.m.meter[0] = 0.5;
  refused(s, id + ' without a full meter');
  whistles(id, setup);
};

function own(id) {
  const setup = () => {
    const s = stage(id, 620, 284);
    place(s.foes[0], 700, 284);
    give(s.m, s.foes[0]);
    return s;
  };
  let s = setup();
  const sig = s.p.sig;
  check(sig.k === 'legend' && (id === 'c.full' ? sig.w.size >= 2 && sig.w.cost === 'tired' : sig.w.size === 1 && sig.w.cost === 'none'), id + ': the power at the right size ' + sig.w.size + ' ' + sig.w.cost);
  fire(s, 0, 0, id);
  run(s.m, 0.3);
  check(s.foes[0].shoveT > 0 || s.foes[0].hexT > 0, id + ': the power hits the man by him');
  s = setup();
  place(s.foes[0], 1100, 284);
  give(s.m, s.foes[0]);
  fire(s, 0, 0, id);
  run(s.m, 0.3);
  check(!(s.foes[0].hexT > 0), id + ': out of its reach is safe');
  s = setup();
  s.m.meter[0] = 0.5;
  refused(s, id + ' without a full meter');
  whistles(id, setup);
}
CASES['c.basic'] = () => own('c.basic');
CASES['c.full'] = () => own('c.full');

CASES['c.lane'] = () => {
  const id = 'c.lane';
  const setup = () => {
    const s = stage(id, 520, 300);
    place(s.foes[0], 700, 284);
    place(s.foes[1], 380, 200);
    place(s.foes[2], 700, 100);
    give(s.m, s.foes[0]);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.45);
  check(s.p.mvPose === 'guard' && effect(s.m, 'guard'), id + ': on the lane, drawn');
  s.m.pass(s.foes[0], s.foes[1]);
  run(s.m, 1.5, () => s.m.ball.owner);
  check(s.m.ball.owner === s.p, id + ': cuts out the pass through it');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.45);
  s.m.pass(s.foes[0], s.foes[2]);
  run(s.m, 1.5, () => s.m.ball.owner);
  check(s.m.ball.owner === s.foes[2], id + ': the other man is free');
  s = setup();
  place(s.p, 1100, 500);
  refused(s, id + ' nowhere near a lane');
  whistles(id, setup);
};

CASES['c.bank'] = () => {
  const id = 'c.bank';
  const setup = () => {
    const s = stage(id, 900, 170);
    give(s.m, s.p);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.55);
  const e = effect(s.m, 'flight');
  check(e && e.wy < 10, id + ': the wall spot is marked');
  let wall = false;
  run(s.m, 0.5, () => ((wall = wall || s.m.ball.y < 20), false));
  check(wall, id + ': and it goes off the wall');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.3);
  const q = effect(s.m, 'wind').plan;
  place(s.foes[0], (q.x0 + q.wx) / 2, (q.y0 + q.wy) / 2);
  run(s.m, 0.9);
  check(s.m.score[0] === 0 && s.m.ball.lastKicker === s.p && !s.m.ball.shot, id + ': a body on the line stops it');
  s = setup();
  place(s.p, 400, 170);
  give(s.m, s.p);
  refused(s, id + ' from too far');
  whistles(id, setup);
};

CASES['c.leap'] = () => {
  const id = 'c.leap';
  const setup = () => {
    const s = stage(id, 500, 284);
    place(s.foes[0], 660, 284);
    give(s.m, s.foes[0]);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  check(effect(s.m, 'leap') && effect(s.m, 'leap').x > 600, id + ': the circle is marked');
  let high = 0;
  run(s.m, 0.9, () => ((high = Math.max(high, s.p.z)), false));
  check(high > 40 && s.m.ball.owner === s.p, id + ': comes down on him and takes it (' + Math.round(high) + ')');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.1);
  place(s.foes[0], 660, 390);
  give(s.m, s.foes[0]);
  run(s.m, 0.75);
  check(s.m.ball.owner === s.foes[0] && s.p.mvPose === 'crouch' && Mv.locked(s.p), id + ': walk out of the circle and he lands in a crouch, behind the play');
  s = setup();
  s.m.meter[0] = 0;
  refused(s, id + ' with no meter');
  whistles(id, setup);
};

CASES['c.turn'] = () => {
  const id = 'c.turn';
  const setup = () => {
    const s = stage(id, 640, 284);
    place(s.foes[0], 680, 290);
    give(s.m, s.p);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.6);
  check(s.p.x > s.foes[0].x && s.m.ball.owner === s.p, id + ': past his man with the ball');
  s = setup();
  place(s.foes[1], 595, 300);
  fire(s, 0, -1, id);
  run(s.m, 0.6);
  check(s.m.ball.owner !== s.p, id + ': a second man behind takes it');
  s = setup();
  place(s.foes[0], 900, 290);
  refused(s, id + ' with nobody close');
  whistles(id, setup);
};

CASES['c.dink'] = () => {
  const id = 'c.dink';
  const setup = () => {
    const s = stage(id, 920, 284);
    give(s.m, s.p);
    return s;
  };
  let s = setup();
  place(s.theirs, 1150, 284);
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  check(s.m.ball.owner === s.p && s.p.mvPose === 'beat', id + ': a beat before anything');
  run(s.m, 0.15);
  check(s.m.ball.lob === s.m.ball.kickId && s.m.isSpecial(), id + ': then a chip');
  s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.1);
  place(s.foes[0], s.p.x + 55, s.p.y);
  const kick = s.m.ball.kickId;
  s.m.startSlide(s.foes[0], -1, 0);
  run(s.m, 0.9);
  check(s.m.ball.lob <= kick, id + ': tackled in the beat, no chip');
  s = setup();
  place(s.p, 500, 284);
  give(s.m, s.p);
  refused(s, id + ' from too far');
  whistles(id, setup);
};

CASES['c.spring'] = () => {
  const id = 'c.spring';
  const setup = () => {
    const s = stage(id, 800, 250);
    place(s.mates[0], 560, 300);
    give(s.m, s.mates[0]);
    return s;
  };
  let s = setup();
  fire(s, 0, 0, id);
  run(s.m, 0.5);
  check(effect(s.m, 'spring') && !s.p.mvK, id + ': coiled, not yet running');
  s.m.pass(s.mates[0], s.p);
  run(s.m, 1.5, () => s.m.ball.owner === s.p);
  run(s.m, 0.05);
  check(s.m.ball.owner === s.p && s.p.mvK > 1.4, id + ': off he goes with the pass');
  run(s.m, 1.6);
  check(!s.p.mvK, id + ': and only for a moment');
  s = setup();
  fire(s, 0, 0, id);
  place(s.foes[0], 830, 250);
  run(s.m, 1.2);
  check(!effect(s.m, 'spring'), id + ': marked close, it never goes off');
  s = setup();
  s.m.meter[0] = 0;
  refused(s, id + ' with no meter');
  whistles(id, setup);
};

// ------------------------------------------------------------ run them
require('./movecases-b.js')({ CASES, FS, Mv, STEP, stage, place, send, run, give, effect, clean, refused, whistles, fire, check, planFor, whoHas, shotAt, armed, keeperCommon });
require('./movecases-tricksters.js')({ CASES, FS, Mv, STEP, stage, place, send, run, give, effect, clean, refused, whistles, fire, check, planFor, whoHas, curled, shotAt, armed, keeperCommon, banked, charges });
// Things that ended badly once: the owner goes to the bin, a block, a whistle.
function leftovers() {
  const mate = (m, p) => m.players.find((o) => o.team === 0 && o !== p && o.role !== 'gk');
  const until = (m, f) => {
    for (let i = 0; i < 400 && !f(); i++) m.update(STEP);
    return f();
  };
  let s = stage('caroloca.rush', 300, 300);
  let q = mate(s.m, s.p);
  place(q, 600, 300);
  give(s.m, s.p);
  fire(s, 1, 0, 'caroloca.rush');
  check(until(s.m, () => q.mvK > 1), 'the taxi ride starts');
  s.m.bin(s.p, 20);
  check(!q.mvK, 'the ride ends when she is sent to the bin');

  s = stage('becks.corner', 300, 300);
  q = mate(s.m, s.p);
  place(q, 700, 200);
  give(s.m, s.p);
  fire(s, 1, -0.25, 'becks.corner');
  const e = until(s.m, () => effect(s.m, 'waiting'));
  run(s.m, 0.05);
  s.m.bin(s.p, 20);
  check(e && !s.m.players[e.to].mvK && !s.m.players[e.to].mvDo, 'the receiver of a curl is free when the passer goes to the bin');

  for (const [id, k, hit] of [['bicho.meteor', 'meteor', 'hit'], ['bala.fuse', 'fuse', 'gone']]) {
    s = stage(id, 850, 284);
    give(s.m, s.p);
    fire(s, 0, 0, id);
    const x = until(s.m, () => effect(s.m, k));
    Object.assign(s.m.ball, { shot: false, vx: -200, vy: 0 }); // what a block leaves
    run(s.m, 1);
    check(x && !x[hit] && !s.m.ball.shot, id + ': blocked is blocked');
  }

  s = stage('oscar.inferno', 500, 284);
  fire(s, 0, 0, 'oscar.inferno');
  check(until(s.m, () => effect(s.m, 'inferno')), 'the lava starts');
  Mv.reset(s.m);
  check(!s.p.eff.star && !s.p.eff.giant, 'and at a restart he is his own size again');
  FS.CareerMatch.end();
}
if (!process.argv[3] || process.argv[3].startsWith('1/')) leftovers();
for (const id of BUILT) {
  const was = bad;
  const star = JSON.stringify(FS.STARS);
  if (!CASES[id]) check(false, id + ' is built and has no check');
  else CASES[id]();
  FS.CareerMatch.end();
  check(JSON.stringify(FS.STARS) === star, id + ' left FS.STARS alone');

  // The computer, in whole matches, on either side and in turn at every level.
  let uses = 0;
  let good = 0;
  let goals = 0;
  let assists = 0;
  for (let i = 0; i < MATCHES; i++) {
    reseed(100 + i + id.length * 13 + id.charCodeAt(2));
    const t = i % 2;
    const m = lib.play(lib.cpu(w, FS.CareerMatch.start(planFor(id, { swap: t === 1, difficulty: ['normal', 'hard'][(i >> 1) % 2] }), { fight: 0, replay: false })));
    check(m.done, id + ': match ' + i + ' finishes');
    for (const q of FS.MoveTrack.report(m)) {
      if (q.id !== id || q.team !== t) continue;
      uses += q.uses;
      good += q.good;
      goals += q.goals;
      assists += q.assists;
    }
    check(clean(m), id + ': nothing left at full time of match ' + i);
    FS.CareerMatch.end();
  }
  check(uses > 0, id + ': the computer never used it in ' + MATCHES + ' matches');
  console.log((bad === was ? 'ok   ' : 'FAIL ') + id.padEnd(17) + ' computer: ' + uses + ' uses, ' + good + ' good, ' + goals + ' goals, ' + assists + ' assists in ' + MATCHES + ' matches');
}
console.log(bad ? 'FAILED (' + bad + ' problems of ' + done + ' checks)' : BUILT.length + ' moves, ' + done + ' checks passed');
process.exit(bad ? 1 : 0);
