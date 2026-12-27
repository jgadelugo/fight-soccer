'use strict';
// Venezuela's match rules and watcher: units with placed players, then seeded matches.
//   node tools/venezuela-rulescheck.js [part]
// Parts: patio rayo cabina viento foto pase towns salto facts words neutral distinct leak survive rookie.
const vm = require('vm');
const { load, match, cpu, play, ok, same, plain, section, done } = require('./venezuela-load.js');

const seed = (w, n) => vm.runInContext('{let s=' + ((n * 7919 + 17) % 2147483647 || 1) + ';Math.random=()=>(s=(s*48271)%2147483647)/2147483647;}', w);
const w = load({ mem: {} });
const FS = w.FS;
const T = FS.VenezuelaRules.TUNING;
const DT = 1 / 60;

// A match in play where nobody moves unless the check moves him. The ball still flies.
function still(e, o) {
  o = o || {};
  seed(w, o.seed || 3);
  const plan = w.fx.plan(e, o);
  const m = FS.CareerMatch.start(plan, { fight: 0 });
  if (o.watch !== false) FS.VenezuelaTrack.watch(m, plan);
  FS.VenezuelaRules.apply(m, plan);
  m.stepPlayer = function (p, dt) {
    p.noBallT -= dt;
    // Their man on the ball still decides; nobody walks.
    if (p.team === 1 && p.role !== 'gk' && this.ball.owner === p && this.phase === 'play') this.aiCarrier(p, dt, this.diff);
  };
  m.collide = m.stepItems = function () {};
  for (let i = 0; i < 600 && m.phase !== 'play'; i++) m.update(DT);
  const P = FS.PITCH;
  const you = m.players.filter((p) => p.team === 0 && p.role !== 'gk');
  const them = m.players.filter((p) => p.team === 1 && p.role !== 'gk');
  const keepers = [m.players[0], m.players[4]];
  // Everybody somewhere out of the way, the keepers on their lines.
  const park = () => {
    for (const p of m.players) Object.assign(p, { x: p.team ? P.w - 60 : 60, y: 30, z: 0, vx: 0, vy: 0, state: 'free', noBallT: 0 });
    keepers[0].y = keepers[1].y = P.h / 2;
  };
  const at = (p, x, y) => Object.assign(p, { x, y, vx: 0, vy: 0, noBallT: 0, state: 'free' });
  const hold = (p) => {
    m.ball.z = 0;
    m.ball.lastKicker = m.ball.lastKicker || p;
    m.give(p);
  };
  const step = (secs, each) => {
    for (let t = 0; t < secs - 1e-9; t += DT) {
      m.update(DT);
      if (each && each() === true) return true;
    }
    return false;
  };
  park();
  return { m, P, you, them, keepers, park, at, hold, step, her: them.find((p) => p.look.legend) };
}
const facts = (m) => FS.VenezuelaTrack.facts(m);

// ------------------------------------------------------------------ the double press
// Carrier in the middle, two on him, one marking: who is free is clear.
function pressed(e, o) {
  const s = still(e, o);
  const { m, P, you, them, at, hold } = s;
  const c = you[0];
  const marked = you[1];
  const free = you[2];
  const lay = () => {
    at(c, P.w * 0.4, P.h / 2);
    at(marked, P.w * 0.55, P.h * 0.15);
    at(free, P.w * 0.55, P.h * 0.85);
    at(them[0], c.x + 60, c.y);
    at(them[1], c.x + 20, c.y - 90);
    at(them[2], marked.x + 40, marked.y);
  };
  lay();
  hold(c);
  return Object.assign(s, { c, marked, free, lay });
}

function patio() {
  const s = pressed('patio');
  const { m, c, marked, free, them, step, at } = s;
  ok(m.ven.kind === 'patio' && !m.ven.press && !m.ven.arrow, 'quiet at the start');
  const on = step(3, () => !!m.ven.press);
  ok(on && m.ven.press.phase === 'on' && m.ven.press.marks === 0, 'a press starts while you have it');
  ok(new Set(m.ven.press.on).size === 2 && m.ven.press.on.every((p) => p.team === 1), 'two of theirs chase');
  ok(m.ven.press.r === T.press.r, 'the trap has a size');
  step(0.1);
  ok(m.ven.arrow && m.ven.arrow.p === free, 'the arrow is on the free one');
  step(0.3);
  ok(m.ven.call && m.ven.call.txt === '¡PÁSALA!' && m.ven.call.sub === 'Pass to the free one', 'the shout');
  ok(m.ven.goal && m.ven.goal.id === 'assist', 'the arrow brings the assist star');
  // Nobody free: no arrow.
  at(them[2], free.x + 30, free.y);
  at(them[0], marked.x + 30, marked.y);
  step(0.05);
  ok(!m.ven.arrow, 'no arrow with nobody free');

  // Out of the press to the free one, in the air and on the grass.
  const run = (dist, gap) => {
    const q = pressed('patio');
    q.step(3, () => !!q.m.ven.press);
    q.m.pass(q.c, q.free);
    // Where he takes it, exactly: that far from where it was passed, and his marker that far off.
    q.at(q.free, q.c.x, q.c.y + dist);
    q.at(q.them[2], q.free.x + (gap === undefined ? 400 : gap), q.free.y);
    q.at(q.them[0], q.c.x + 60, q.c.y - 60);
    q.at(q.them[1], q.c.x - 60, q.c.y - 60);
    q.m.give(q.free);
    return q;
  };
  ok(facts(run(T.press.r + 1).m).escapes === 1, 'received just outside the trap: an escape');
  ok(facts(run(T.press.r - 1).m).escapes === 0, 'received just inside the trap: not one');
  ok(facts(run(250, T.mark + 1).m).escapes === 1, 'an opponent just too far to mark him');
  ok(facts(run(250, T.mark - 1).m).escapes === 0, 'marked: not an escape');

  // A real flight, then what a beaten press looks like.
  const q = pressed('patio');
  q.step(3, () => !!q.m.ven.press);
  const two = q.m.ven.press.on.slice();
  const before = two.map((p) => q.m.speedOf(p, 0));
  q.m.pass(q.c, q.free);
  q.step(1.5, () => q.m.ball.owner === q.free);
  ok(q.m.ball.owner === q.free && facts(q.m).escapes === 1, 'a pass that arrives');
  q.step(0.05);
  ok(q.m.ven.press && q.m.ven.press.phase === 'gap' && !q.m.ven.arrow, 'the gap');
  ok(two.every((p, i) => q.m.speedOf(p, 0) < before[i]), 'the beaten two are slow');
  ok(q.free.venOver === undefined, 'yours are not touched');
  ok(q.step(2.5, () => !!q.m.ven.call && q.m.ven.call.kind === 'good'), 'a good shout follows');
  q.step(4);
  ok(!q.m.ven.press || q.m.ven.press.phase !== 'gap', 'the gap ends');

  // Twice, and the arrow goes quiet.
  const r = pressed('patio');
  let arrows = 0;
  for (let i = 0; i < 4; i++) {
    r.park();
    r.lay();
    r.hold(r.c);
    r.step(12, () => !!r.m.ven.press && r.m.ven.press.phase === 'on');
    r.step(0.1);
    if (r.m.ven.arrow) arrows++;
    r.m.pass(r.c, r.free);
    r.step(1.5, () => r.m.ball.owner === r.free);
    r.step(3.5);
  }
  ok(facts(r.m).escapes >= 3 && arrows === T.press.patio.teach, 'two arrows, then you know it: ' + arrows + ' arrows, ' + facts(r.m).escapes + ' escapes');

  // Lost to them: it stops.
  const x = pressed('patio');
  x.step(3, () => !!x.m.ven.press);
  x.hold(x.them[0]);
  x.step(0.05);
  ok(!x.m.ven.press && !x.m.ven.arrow, 'a turnover ends the press');
  ok(!x.m.ven.press && facts(x.m).escapes === 0, 'and counts nothing');
  // A keeper's hold.
  const y = pressed('patio');
  y.step(3, () => !!y.m.ven.press);
  y.hold(y.keepers[0]);
  y.step(0.05);
  ok(!y.m.ven.press && !y.m.ven.arrow && !y.m.ven.goal, "a keeper's hold wipes it");
  // Nobody to chase with: no press.
  const z = pressed('patio');
  z.m.bin(z.them[0], 30);
  z.m.bin(z.them[1], 30);
  z.hold(z.c);
  ok(!z.step(4, () => !!z.m.ven.press), 'one of theirs left: no double press');
  section('patio: the press, the arrow, the escape and its edges');
}

function rayo() {
  const s = pressed('derbi', { tactic: 'rayo' });
  const { m, step } = s;
  ok(step(4, () => !!m.ven.press), 'the marks light');
  ok(m.ven.press.phase === 'count' && m.ven.press.marks === 3, 'three of them');
  const seen = [];
  let t = 0;
  step(T.press.rayo.mark * 3 + 0.2, () => {
    t += DT;
    const p = m.ven.press;
    if (p && (!seen.length || seen[seen.length - 1][0] !== p.marks)) seen.push([p.marks, t]);
  });
  same(seen.map((q) => q[0]), [3, 2, 1, 0], 'they run down');
  ok(Math.abs(seen[2][1] - seen[1][1] - T.press.rayo.mark) < 0.05, 'about 0.7 s each: ' + (seen[2][1] - seen[1][1]).toFixed(2));
  ok(m.ven.press.phase === 'on' && facts(m).tactic_runs === 1 && facts(m).tactic_beaten === 0, 'then the press');
  ok(m.ven.goal && m.ven.goal.id === 'beat', 'the beat star is up');

  // Passed while the marks are still lit: it counts.
  const q = pressed('derbi', { tactic: 'rayo' });
  q.step(4, () => !!q.m.ven.press);
  q.step(0.2);
  ok(q.m.ven.arrow && q.m.ven.arrow.p === q.free, 'an arrow while they count');
  q.m.pass(q.c, q.free);
  q.step(1.5, () => q.m.ball.owner === q.free);
  q.step(0.05);
  ok(facts(q.m).tactic_beaten === 1 && facts(q.m).escapes === 1 && q.m.ven.press.phase === 'gap', 'passed before it lands: beaten');
  ok(!q.m.ven.got.beat, 'once is not the star');
  // The star takes T.NEEDS.beat of them.
  const n = pressed('derbi', { tactic: 'rayo' });
  n.step(4, () => !!n.m.ven.press);
  n.step(0.2);
  n.m.venSeen.tactic_beaten = w.FS.VenezuelaTrack.NEEDS.beat - 1;
  n.m.pass(n.c, n.free);
  n.step(1.5, () => n.m.ball.owner === n.free);
  n.step(0.05);
  ok(n.m.ven.got.beat, 'the last one needed is the star');

  // Hold it through the whole press: nothing beaten.
  const r = pressed('derbi', { tactic: 'rayo' });
  r.step(4, () => !!r.m.ven.press);
  r.step(T.press.rayo.mark * 3 + T.press.rayo.on + 0.2);
  ok(!r.m.ven.press && facts(r.m).tactic_beaten === 0, 'sat on it: not beaten');
  ok(!r.step(T.press.rayo.rest - 0.5, () => !!r.m.ven.press), 'and a rest before the next');

  // Carried through and scored.
  const g = pressed('derbi', { tactic: 'rayo' });
  g.step(4, () => !!g.m.ven.press && g.m.ven.press.phase === 'on');
  g.them.forEach((p) => g.at(p, g.P.w * 0.2, 30));
  g.at(g.keepers[1], g.P.w - 20, 20);
  g.at(g.c, g.P.w * 0.8, g.P.h / 2);
  g.m.shoot(g.c, 0.75, 0, 0, false);
  g.step(3, () => g.m.score[0] === 1);
  ok(g.m.score[0] === 1 && facts(g.m).tactic_beaten === 1 && facts(g.m).goals[0].tactic, 'a goal through the press beats it');
  section('rayo: three marks, a hard press, beaten by passing early');
}

// ------------------------------------------------------------------ the shut middle
function wing() {
  const s = still('derbi', { tactic: 'cabina' });
  const { P, you, them, at, hold } = s;
  const c = you[0];
  at(c, P.w * 0.45, P.h / 2);
  at(you[1], P.w * 0.6, P.h * 0.4);
  at(you[2], P.w * 0.6, P.h * 0.6);
  them.forEach((p, i) => at(p, P.w * 0.75, P.h * (0.4 + i * 0.1)));
  hold(c);
  s.step(6, () => !!s.m.ven.lane);
  return Object.assign(s, { c, mate: you[1] });
}

function cabina() {
  const s = wing();
  const { m, P, c, mate, step, at } = s;
  const lane = m.ven.lane;
  ok(lane && lane.stage === 'wide' && (lane.side === 'far' || lane.side === 'near'), 'a side lights');
  ok(lane.side === 'far' ? lane.y0 === 0 : lane.y1 === P.h, 'out by the touchline');
  ok(facts(m).tactic_runs === 1 && m.ven.goal.id === 'beat', 'counted as a try');
  step(0.3);
  ok(m.ven.call && m.ven.call.txt === '¡POR LA BANDA!', 'the shout');
  // Inside, without having gone out: nothing.
  at(mate, P.w * 0.7, P.h / 2);
  m.pass(c, mate);
  step(1.5, () => m.ball.owner === mate);
  ok(facts(m).tactic_beaten === 0, 'a pass down the middle beats nothing');

  // Carry it out, bring it back.
  const q = wing();
  const out = (q.m.ven.lane.y0 + q.m.ven.lane.y1) / 2;
  q.at(q.c, q.P.w * 0.7, out);
  q.step(0.05);
  ok(q.m.ven.lane.stage === 'cross', 'out there: now back inside');
  q.them.forEach((p) => q.at(p, q.P.w * 0.2, 30));
  q.at(q.mate, q.P.w * 0.75, q.P.h / 2);
  q.m.pass(q.c, q.mate);
  q.step(1.5, () => q.m.ball.owner === q.mate);
  ok(q.m.ball.owner === q.mate && facts(q.m).tactic_beaten === 1, 'a pass inside from the lane beats it');
  // The goal that follows went through it.
  q.at(q.keepers[1], q.P.w - 20, 20);
  q.m.shoot(q.mate, 0.75, 0, 0, false);
  q.step(3, () => q.m.score[0] === 1);
  ok(facts(q.m).goals[0].tactic && facts(q.m).tactic_beaten === 1, 'and the goal is marked, counted once');

  // A goal struck from the lit lane counts too.
  const g = wing();
  g.at(g.c, g.P.w * 0.85, (g.m.ven.lane.y0 + g.m.ven.lane.y1) / 2);
  g.step(0.05);
  g.them.forEach((p) => g.at(p, g.P.w * 0.2, g.P.h / 2));
  g.at(g.keepers[1], g.P.w - 20, g.P.h - 20);
  g.m.shoot(g.c, 0.75, 0, 0, false);
  g.step(3, () => g.m.score[0] === 1);
  ok(g.m.score[0] === 1 && facts(g.m).tactic_beaten === 1, 'a goal from the lane');

  // Left alone, it goes out.
  const r = wing();
  ok(r.step(T.cabina.wide + 0.2, () => !r.m.ven.lane), 'the lane goes out');
  ok(facts(r.m).tactic_beaten === 0, 'nothing for waiting');
  // Lost: off at once.
  const x = wing();
  x.hold(x.them[0]);
  x.step(0.05);
  ok(!x.m.ven.lane, 'their ball: no lane');
  section('cabina: the lit side, out and back in');
}

// ------------------------------------------------------------------ the wind
// You out on the far wing (or the near one), one of yours over on the other side.
function breeze(e, near) {
  const s = still(e || 'derbi', { tactic: 'viento' });
  const { m, P, you, them, at, hold, step } = s;
  const y = (v) => (near ? P.h - v : v);
  at(you[0], P.w * 0.55, y(70));
  at(you[1], P.w * 0.25, P.h / 2); // out of the way of the pass
  at(you[2], P.w * 0.62, y(P.h - 60));
  them.forEach((p, i) => at(p, P.w * 0.8, P.h * (0.3 + 0.2 * i)));
  hold(you[0]);
  step(6, () => !!m.ven.wind);
  return Object.assign(s, { c: you[0], mate: you[2] });
}
function viento() {
  const W = T.viento;
  for (const near of [false, true]) {
    const s = breeze('derbi', near);
    const w = s.m.ven.wind;
    ok(w && w.phase === 'tell' && w.side === (near ? 'near' : 'far'), 'the kites lean over your wing, ' + (near ? 'near' : 'far'));
    ok(near ? w.y1 === s.P.h && w.o0 === 0 : w.y0 === 0 && w.o1 === s.P.h, 'the wing they take, and the side they leave');
    ok(w.y1 <= w.o0 || w.o1 <= w.y0, 'the two never overlap');
  }
  const s = breeze();
  const { m, P, c, mate, step } = s;
  ok(facts(m).tactic_runs === 1 && m.ven.goal.id === 'beat', 'counted as a try');
  step(0.3);
  ok(m.ven.call && m.ven.call.txt === '¡OJO AL VIENTO!', 'the shout');
  let told = 0.3;
  step(3, () => {
    told += DT;
    return m.ven.wind.phase === 'crowd';
  });
  ok(Math.abs(told - W.tell) < 0.15, 'told ' + told.toFixed(2) + ' s before anybody runs');
  // Over to the other side, by a pass that arrives.
  m.pass(c, mate);
  step(2, () => m.ball.owner === mate);
  step(0.05);
  ok(m.ball.owner === mate && facts(m).tactic_beaten === 1 && m.ven.wind.phase === 'open', 'the switch beats it');
  ok(s.them.every((p) => m.speedOf(p, 0) < 250 * W.slow + 200) && s.them.every((p) => p.venOver === undefined || p.venOver), 'they are still turning');
  // The goal that follows went round them, and used both wings.
  s.at(s.keepers[1], P.w - 20, 20);
  s.at(mate, P.w * 0.85, P.h / 2);
  m.shoot(mate, 0.75, 0, 0, false);
  step(3, () => m.score[0] === 1);
  const g = facts(m).goals[0];
  ok(g && g.tactic && g.switch && facts(m).tactic_beaten === 1, 'and the goal is marked, counted once');

  // Early is not a trick question: over there before they set off, it still counts as they do.
  const q = breeze();
  q.at(q.c, q.P.w * 0.6, q.P.h * 0.9);
  q.step(W.tell + 0.2);
  ok(facts(q.m).tactic_beaten === 1, 'already across when they run: beaten too');
  // Still on that wing, or only in the middle: nothing.
  const r = breeze();
  ok(r.step(W.tell + W.crowd + 0.3, () => !r.m.ven.wind) && facts(r.m).tactic_beaten === 0, 'nothing for staying, and it blows over');
  const h = breeze();
  h.at(h.c, h.P.w * 0.6, h.P.h * (W.away - 0.03));
  h.step(W.tell + 0.5);
  ok(facts(h.m).tactic_beaten === 0, 'nearly across is not across');
  const back = breeze();
  back.at(back.c, back.P.w * (W.x0 - 0.03), back.P.h * 0.9);
  back.step(W.tell + 0.5);
  ok(facts(back.m).tactic_beaten === 0, 'nor is back by your own goal');
  // Lost: off at once.
  const x = breeze();
  x.hold(x.them[0]);
  x.step(0.05);
  ok(!x.m.ven.wind, 'their ball: no wind');

  // The beach's own stars.
  const b = breeze('viento');
  ok(b.m.ven.kind === 'viento' && b.m.ven.wind && b.m.ven.goal.id === 'switch', 'the beach: its own wind, and the switch star');
  const goal = (ys, chip, between) => {
    const k = still('viento');
    ys.forEach((y, i) => {
      k.at(k.you[i], k.P.w * 0.6, y);
      k.hold(k.you[i]);
      if (between && i === 0) between(k);
    });
    const p = k.you[ys.length - 1];
    k.at(k.keepers[1], k.P.w - 20, 20);
    k.at(p, k.P.w * 0.85, k.P.h / 2);
    k.m.shoot(p, chip ? 0.1 : 0.75, 0, 0, false);
    k.step(4, () => k.m.score[0] === 1);
    return Object.assign({ m: k.m }, facts(k.m).goals[0]);
  };
  const wide = FS.PITCH.h * FS.VenezuelaTrack.WING;
  const both = goal([wide - 3, FS.PITCH.h - wide + 3]);
  ok(both.switch && both.m.ven.got.switch, 'one wing, then the other, then in');
  ok(!goal([wide + 3, FS.PITCH.h - wide + 3]).switch, 'not quite out on one of them: not');
  ok(!goal([wide - 3, FS.PITCH.h - wide + 3], false, (k) => k.hold(k.them[0])).switch, 'they had it in between: not');
  const lob = goal([wide + 3], true);
  ok(lob.chip === !!lob.m.ven.got.chip, 'a chip is what the game calls a chip: ' + lob.chip);
  section('viento: the kites, the wing they crowd, the side they leave, and its stars');
}

// ------------------------------------------------------------------ the waterfall
// A shout waits for the one before it: heard, in the end.
const heard = (s, txt) => s.step(T.call.gap + 0.3, () => !!s.m.ven.call && s.m.ven.call.txt === txt);

// He has the ball where the light is good, and nobody is near.
function posing(o) {
  const s = still('foto', o);
  const { m, P, her: him, at, hold } = s;
  at(him, P.w * 0.32, P.h * 0.4);
  hold(him);
  s.him = him;
  s.up = s.step(8, () => {
    s.waited = (s.waited || 0) + DT;
    return !!m.ven.photo && m.ven.photo.phase === 'pose';
  });
  return s;
}
function foto() {
  const C = T.foto;
  const s = posing();
  const { m, him, step } = s;
  ok(s.up && s.waited > C.first - 0.1 && s.waited < C.first + 0.6, 'the first photo after ' + (s.waited || 0).toFixed(1) + ' s');
  const v = m.ven.photo;
  ok(v.p === him && v.of === C.slow && v.x1 === m.goal(0).x && v.half === C.half && Math.abs(v.y1 - m.goal(0).cy) > 20, 'the frame runs from him to the side he picked, and the first pose is slow');
  ok(m.ven.call && m.ven.call.txt === '¡UNA FOTO!' && m.ven.call.kind === 'warn', 'the shout');
  ok(m.ven.goal && m.ven.goal.id === 'block', 'and the star that goes with it');
  const x = him.x;
  let t = 0;
  step(4, () => {
    t += DT;
    return m.ven.photo.phase !== 'pose';
  });
  ok(Math.abs(t - C.slow) < 0.1 && him.x === x, 'he holds it for ' + t.toFixed(2) + ' s, without a step');
  ok(m.isSpecial() && m.ven.photo.phase === 'flash' && facts(m).photo.taken === 1 && facts(m).photo.rushed === 0, 'then it is his special');
  ok(m.mvSoft === m.ball.kickId, 'and a body can stop it');
  ok(facts(m).tactic_runs === 1 && facts(m).tactic_beaten === 0, 'counted once');
  ok(m.aiSignature(him, DT) === false, 'he has no other special to spend');

  // Into the picture.
  const b = posing();
  const l = b.m.ven.photo;
  b.m.venSeen.photo.saved = w.FS.VenezuelaTrack.NEEDS.block - 1; // two spoilt already
  b.step(C.slow - 0.3);
  b.at(b.you[0], l.x0 + (l.x1 - l.x0) * 0.4, l.y0 + (l.y1 - l.y0) * 0.4);
  b.step(1.2, () => b.m.ven.got.block);
  ok(b.m.ven.got.block && facts(b.m).photo.blocked === 1 && facts(b.m).tactic_beaten === 1 && b.m.score[1] === 0, 'a body in the lane blocks it: the star');
  b.step(0.05);
  ok(b.m.ven.photo.phase === 'look' && b.m.ven.photo.show && heard(b, '¡FOTOBOMBA!'), 'and they all go to look');
  ok(!b.m.ven.goal || b.m.ven.goal.id !== 'block', 'the star chip is not asked for again');

  // The ball taken off him while he poses: no photo, but no star either.
  const r = posing();
  r.step(0.5);
  r.hold(r.you[0]);
  r.step(0.05);
  ok(heard(r, '¡SALIÓ MOVIDA!') && facts(r.m).photo.taken === 0 && facts(r.m).tactic_beaten === 1 && !r.m.ven.got.block, 'taken off him: it came out blurred');

  // Crowded, he hurries.
  const h = posing();
  h.step(0.5);
  h.at(h.you[0], h.him.x + 30, h.him.y + 25);
  h.step(0.1);
  ok(facts(h.m).photo.taken === 1 && facts(h.m).photo.rushed === 1, 'somebody at his elbow: he hurries it');

  // The keeper has a chance, and so has he.
  let saved = 0;
  let goals = 0;
  for (let i = 0; i < 30; i++) {
    const q = posing({ seed: 100 + i * 977 });
    q.m.keeperSignature = () => {};
    q.m.players[0].eff.star = 0;
    delete q.m.stepPlayer;
    q.you.forEach((p) => (p.state = 'bin')); // nobody else to help
    q.you.forEach((p) => (p.binT = 60));
    q.step(4, () => facts(q.m).photo.saved + facts(q.m).photo.goals > 0);
    saved += facts(q.m).photo.saved;
    goals += facts(q.m).photo.goals;
  }
  ok(saved > 0 && goals > 0 && saved + goals <= 30, 'never automatic, never unsavable: of 30, saved ' + saved + ', in ' + goals);

  // Not from anywhere, nor with somebody on him.
  const not = (lay, why) => {
    const q = still('foto');
    lay(q);
    q.hold(q.her);
    q.m.aiCarrier = ((real) => function (p, dt) {
      const at = [p.x, p.y];
      real.call(this, p, dt);
      [p.x, p.y] = at;
    })(q.m.aiCarrier);
    ok(!q.step(7, () => !!q.m.ven.photo && q.m.ven.photo.phase === 'pose'), why);
  };
  not((q) => q.at(q.her, q.P.w * 0.7, q.P.h / 2), 'not from his own half');
  not((q) => {
    q.at(q.her, q.P.w * 0.32, q.P.h / 2);
    q.at(q.you[0], q.her.x - 40, q.her.y);
  }, 'not with somebody that close');

  // The last fifteen seconds.
  const e = still('foto');
  const goal = (q) => {
    q.at(q.keepers[1], q.P.w - 20, 20);
    q.at(q.you[0], q.P.w * 0.8, q.P.h / 2);
    q.hold(q.you[0]);
    q.m.shoot(q.you[0], 0.75, 0, 0, false);
    const n = q.m.score[0];
    q.step(3, () => q.m.score[0] > n);
  };
  e.m.clock = 40; // the break first
  e.step(0.1);
  e.step(8, () => e.m.phase === 'play');
  e.park();
  e.m.clock = 20;
  goal(e);
  ok(e.m.score[0] === 1 && !facts(e.m).goals[0].late && !e.m.ven.got.late, 'at 19 seconds it is not late');
  e.step(6, () => e.m.phase === 'play');
  e.park();
  e.m.clock = 15.2;
  ok(heard(e, '¡LA ÚLTIMA FOTO!') && e.m.ven.goal.id === 'late', 'the last fifteen are called');
  goal(e);
  ok(e.m.score[0] === 2 && facts(e.m).goals[1].late && e.m.ven.got.late, 'and a goal in them is the star');
  ok(e.m.ven.photo === null, 'a goal clears the picture');
  section('foto: the pose, the frame, the four ways out of it, and the last fifteen seconds');
}

// Your captain with the ball in the middle, two mates free.
function followed(o) {
  const s = still('pase', o);
  const { m, P, you, them, at, hold } = s;
  const c = you.find((p) => p.look.legend);
  const [a, b] = you.filter((p) => p !== c);
  Object.assign(s, { c, a, b });
  s.lay = () => {
    at(c, P.w * 0.45, P.h / 2);
    at(a, P.w * 0.62, P.h * 0.2);
    at(b, P.w * 0.55, P.h * 0.85);
    at(them[0], P.w * 0.55, P.h * 0.45);
    at(them[1], P.w * 0.58, P.h * 0.6);
    at(them[2], b.x + 25, b.y);
  };
  s.lay();
  hold(c);
  s.lured = () => s.step(5, () => m.ven.mark && m.ven.mark.phase === 'lure');
  return s;
}
function pase() {
  const C = T.pase;
  const s = followed();
  const { m, c, a, b, step } = s;
  step(0.1);
  ok(m.ven.mark && m.ven.mark.p === c && !m.ven.mark.scored && m.ven.mark.phase === 'watch' && m.ven.mark.by.length === 1, 'before anybody scores one of them watches your captain');
  ok(s.lured() && m.ven.mark.by.length === 2 && new Set(m.ven.mark.by).size === 2 && m.ven.mark.by.every((p) => p.team === 1 && p.role !== 'gk'), 'give your captain the ball and two come');
  ok(heard(s, '¡DOS ENCIMA!') && /captain/.test(m.ven.call.sub), 'the shout says who they want');
  ok(m.ven.arrow && m.ven.arrow.p === a, 'the arrow is on the mate nobody marks');
  ok(facts(m).tactic_runs === 1 && facts(m).tactic_beaten === 0, 'counted once');
  m.pass(c, a);
  ok(step(2, () => m.ven.mark.phase === 'open') && m.ball.owner === a, 'the pass out of it');
  ok(facts(m).tactic_beaten === 1 && !m.ven.arrow && m.ven.mark.p === c, 'and they are still going after the other one');
  let t = 0;
  step(T.call.gap + 0.3, () => {
    t += DT;
    return m.ven.call && m.ven.call.txt === '¡ENTRADA!';
  });
  ok(m.ven.call && m.ven.call.txt === '¡ENTRADA!', 'said so');
  step(6, () => {
    t += DT;
    return m.ven.mark.phase !== 'open';
  });
  ok(Math.abs(t - C.follow) < 0.12, 'for ' + t.toFixed(1) + ' s');

  // Keep it too long and they give up. Lose it and nothing was beaten.
  const k = followed();
  k.m.stealFrom = () => {};
  k.lured();
  t = 0;
  k.step(8, () => {
    t += DT;
    return k.m.ven.mark.phase !== 'lure';
  });
  ok(Math.abs(t - C.lure) < 0.12 && facts(k.m).tactic_beaten === 0, 'held on to it: over after ' + t.toFixed(1) + ' s');
  const n = followed();
  n.lured();
  n.hold(n.them[0]);
  n.step(0.1);
  ok(n.m.ven.mark.phase === 'watch' && facts(n.m).tactic_beaten === 0, 'lost it: over');
  const d = followed();
  d.at(d.c, d.P.w * C.x0 - 40, d.P.h / 2);
  ok(!d.lured(), 'not on your own doorstep');
  const w1 = followed();
  w1.hold(w1.a);
  ok(!w1.lured(), 'anybody else may have it in peace');

  // Whoever scores is the next one.
  const g = followed();
  const score = (p, from) => {
    g.step(8, () => g.m.phase === 'play');
    g.park();
    g.at(g.keepers[1], g.P.w - 20, 20);
    if (from) {
      g.at(from, g.P.w * 0.5, g.P.h / 2);
      g.hold(from);
    }
    g.at(p, g.P.w * 0.8, g.P.h / 2);
    g.hold(p);
    g.m.shoot(p, 0.75, 0, 0, false);
    const was = g.m.score[0];
    g.step(3, () => g.m.score[0] > was);
    const all = facts(g.m).goals;
    return all[all.length - 1];
  };
  const one = score(g.a);
  ok(one && !one.relay, 'the first goal has no last scorer behind it');
  g.step(8, () => g.m.phase === 'play');
  g.step(0.2);
  ok(g.m.ven.mark.p === g.a && g.m.ven.mark.scored, 'they follow the one who scored');
  const two = score(g.b, g.c);
  ok(two && two.assist && !two.relay && !g.m.ven.got.relay, 'set up by somebody else: no star');
  const three = score(g.c, g.b);
  ok(three && three.relay && g.m.ven.got.relay, 'set up by the last scorer: the star');
  g.step(8, () => g.m.phase === 'play');
  g.step(0.2);
  ok(g.m.ven.mark.p === g.c, 'and now it is the new one');
  g.m.scoreGoal(0);
  g.step(8, () => g.m.phase === 'play');
  g.step(0.2);
  ok(g.m.ven.mark.p === g.c, 'their goal changes nothing');

  // A save.
  const q = followed();
  ok(facts(q.m).saves === 0 && !q.m.ven.got.save, 'no save yet');
  q.m.credit(q.keepers[1], 'save');
  ok(facts(q.m).saves === 0 && !q.m.ven.got.save, 'theirs is not yours');
  const need = w.FS.VenezuelaTrack.NEEDS.save;
  for (let i = 1; i < need; i++) q.m.credit(q.keepers[0], 'save');
  ok(facts(q.m).saves === need - 1 && !q.m.ven.got.save, 'one save short');
  q.m.credit(q.keepers[0], 'save');
  ok(facts(q.m).saves === need && q.m.ven.got.save, 'your keeper’s ' + need + ' are the star');
  section('pase: who is followed, the two who come, the way out, the scorer’s turn, the save');
}

function falls(o) {
  const s = still('salto', o);
  const { P, them, you, at, hold, her } = s;
  const others = them.filter((p) => p !== her);
  const [a, b] = others;
  at(a, P.w * 0.6, P.h * 0.2);
  at(b, P.w * 0.45, P.h * 0.8);
  at(her, P.w * 0.28, P.h / 2);
  you.forEach((p, i) => at(p, P.w * 0.15, P.h * (0.1 + 0.4 * i)));
  hold(a);
  return Object.assign(s, { a, b });
}
// Three of them have touched it and she has it.
function full(o) {
  const s = falls(o);
  s.step(5, () => s.m.ball.owner === s.her);
  return s;
}

function salto() {
  const s = falls();
  const { m, a, step, her } = s;
  step(0.05);
  ok(m.ven.seq && m.ven.seq.n === 1 && !m.ven.seq.shot && !m.ven.seq.gap, 'one step');
  ok(m.ven.seq.next && m.ven.seq.next.team === 1 && m.ven.seq.next !== a, 'the next one is shown');
  const next = m.ven.seq.next;
  const r1 = m.ven.seq.ring;
  step(0.3);
  ok(m.ven.seq.ring < r1 && r1 > 0.9, 'the ring runs down');
  let t = 0.35;
  step(2, () => {
    t += DT;
    return m.ball.owner !== a;
  });
  ok(m.ball.passTo === next, 'to the one who was shown');
  ok(Math.abs(t - T.salto.pace) < 0.12, 'on time: ' + t.toFixed(2) + ' s');
  step(2, () => m.ven.seq.n === 2);
  ok(m.ven.seq.n === 2 && m.ven.goal.id === 'cut', 'two steps: the cut star');
  step(3, () => m.ven.seq.n === 3);
  ok(m.ven.seq.n === 3 && facts(m).seq.runs === 1 && facts(m).seq.full === 1, 'three');
  ok(step(3, () => !!m.ven.seq.shot), 'she winds up');
  ok(m.ball.owner === her && m.ven.seq.shot.p === her && m.ven.seq.shot.x1 === 0, 'she, at your goal, with the lane showing');
  let wind = 0;
  step(3, () => {
    wind += DT;
    return !m.ven.seq || !m.ven.seq.shot;
  });
  ok(Math.abs(wind - T.salto.wind) < 0.1, 'the wind-up: ' + wind.toFixed(2) + ' s');
  let top = 0;
  const sp = Math.hypot(m.ball.vx, m.ball.vy);
  step(0.4, () => {
    top = Math.max(top, m.ball.z);
  });
  ok(facts(m).seq.shots === 1 && top < 45 && sp > 700, 'a fast low shot: top ' + top.toFixed(0) + ', ' + sp.toFixed(0));
  ok(facts(m).seq.cut === 0, 'not cut');

  // One, two, Valeria: she is the third touch when she did not start it.
  const third = falls();
  third.step(2, () => third.m.ven.seq.n === 2);
  ok(third.m.ball.owner !== third.her && third.m.ven.seq.next === third.her, 'the second pass goes to the other one, the third to her');

  // Nobody in the way. Saved by the keeper, or in: both are possible.
  let saved = 0;
  let goals = 0;
  for (let i = 0; i < 30; i++) {
    const q = full({ seed: 100 + i * 977 });
    q.you.forEach((p, k) => q.at(p, q.P.w * 0.9, 20 + k * 30));
    q.m.keeperSignature = () => {}; // no special of his to help
    q.m.players[0].eff.star = 0;
    q.step(3, () => !!q.m.ven.seq && !!q.m.ven.seq.shot);
    delete q.m.stepPlayer; // the keeper is himself again
    q.step(3, () => facts(q.m).seq.saved + q.m.score[1] > 0);
    saved += facts(q.m).seq.saved;
    goals += facts(q.m).seq.goals;
  }
  ok(saved > 0 && goals > 0 && saved + goals <= 30, 'never automatic, never unsavable: of 30 from there, saved ' + saved + ', in ' + goals);

  // A body in the lane stops it.
  const k = full();
  k.step(3, () => !!k.m.ven.seq.shot);
  const lane = k.m.ven.seq.shot;
  const body = k.you[0];
  k.at(body, lane.x0 + (lane.x1 - lane.x0) * 0.3, lane.y0 + (lane.y1 - lane.y0) * 0.3);
  k.step(T.salto.wind + 0.6);
  ok(k.m.score[1] === 0 && Math.abs(k.m.ball.x - lane.x1) > 100, 'blocked on the way');

  // Tackled while she winds up: cut, the star, and their side is open.
  const c = full();
  c.step(3, () => !!c.m.ven.seq.shot);
  const p = c.you[0];
  c.at(p, c.her.x - 20, c.her.y);
  Object.assign(p, { state: 'slide', st: 0.3, hit: false, vx: 300 });
  c.m.slideCheck(p);
  c.step(0.05);
  ok(facts(c.m).seq.cut === 1 && facts(c.m).seq.shots === 0 && c.m.ven.got.cut, 'a tackle cuts it');
  ok(c.m.ven.seq && c.m.ven.seq.n === 0 && c.m.ven.seq.gap, 'empty, and a gap');
  const gap = c.m.ven.seq.gap;
  ok(gap.y1 - gap.y0 < c.P.h * 0.5 && gap.x1 > gap.x0, 'one side of it');
  ok(c.step(2.6, () => !!c.m.ven.call && c.m.ven.call.txt === '¡CONTRA!'), 'the shout');
  c.step(T.salto.gap);
  ok(!c.m.ven.seq, 'the gap closes');

  // Cut means full: two steps is only a gap, one step not even that.
  const two = falls();
  two.step(3, () => two.m.ven.seq && two.m.ven.seq.n === 2);
  two.hold(two.you[0]);
  two.step(0.05);
  ok(facts(two.m).seq.cut === 0 && two.m.ven.seq.gap, 'two steps taken off them: no cut, a gap');
  const one = falls();
  one.step(0.05);
  one.hold(one.you[0]);
  one.step(0.05);
  ok(facts(one.m).seq.cut === 0 && !one.m.ven.seq, 'one step: nothing');
  // After the shot has left it is too late.
  const late = full();
  late.step(3, () => !!late.m.ven.seq.shot);
  late.step(3, () => facts(late.m).seq.shots === 1);
  late.hold(late.you[0]);
  ok(facts(late.m).seq.cut === 0, 'won after the shot left: no cut');
  // Full, and your keeper has it before she shoots.
  const gk = full();
  gk.m.ball.owner = null;
  gk.hold(gk.keepers[0]);
  ok(facts(gk.m).seq.cut === 1, 'your keeper claims it: cut');

  // The same man twice is one step; a block is not winning it.
  const d = falls();
  d.step(0.05);
  d.m.ball.owner = null;
  d.hold(d.a);
  d.m.credit(d.you[0], 'block');
  d.step(0.05);
  ok(d.m.ven.seq.n === 1, 'one man, one step, and a deflection leaves it');

  // Clean resets.
  const resets = [['their keeper', (q) => q.hold(q.keepers[1])], ['a goal', (q) => q.m.kickoff(0)], ['half time', (q) => q.m.startBreak('ht')], ['a fight', (q) => q.m.startFight(q.you[0], q.a)]];
  for (const [name, go] of resets) {
    const q = falls();
    q.step(3, () => q.m.ven.seq && q.m.ven.seq.n === 2);
    go(q);
    q.step(0.05);
    ok(!q.m.ven.seq || q.m.ven.seq.n === 0 || (name === 'a goal' && q.m.ven.seq.n <= 1), name + ' empties the steps');
    ok(facts(q.m).seq.cut === 0, name + ' is no cut');
  }

  // Coached: slower on every step.
  const coach = falls({ coach: true });
  let ct = 0;
  coach.step(3, () => {
    ct += DT;
    return coach.m.ball.owner !== coach.a;
  });
  ok(Math.abs(ct - T.salto.coachPace) < 0.12 && T.salto.coachPace > T.salto.pace, 'coached: a longer ring, ' + ct.toFixed(2) + ' s');
  const slow = full({ coach: true });
  slow.step(3, () => !!slow.m.ven.seq.shot);
  let cw = 0;
  slow.step(3, () => {
    cw += DT;
    return !slow.m.ven.seq || !slow.m.ven.seq.shot;
  });
  ok(Math.abs(cw - T.salto.coachWind) < 0.1, 'and a longer wind-up, ' + cw.toFixed(2) + ' s');
  section('salto: three steps, the lane, the cut, the gap, the resets, coached');
}

// ------------------------------------------------------------------ facts
function factsPart() {
  const shoot = (q, p) => {
    q.at(q.keepers[1], q.P.w - 20, 20);
    q.at(p, q.P.w * 0.8, q.P.h / 2);
    q.hold(p);
    q.m.shoot(p, 0.75, 0, 0, false);
    q.step(3, () => q.m.score[0] > 0);
    return facts(q.m).goals[0];
  };
  const chain = (between) => {
    const q = still('salto');
    q.hold(q.you[0]);
    q.hold(q.you[1]);
    if (between) between(q);
    // Whatever it was, back to play.
    q.step(4, () => q.m.phase === 'play');
    q.park();
    return shoot(q, q.you[2]);
  };
  const a = chain();
  ok(a.team === 0 && a.trio && a.assist && !a.own && !a.tactic, 'all three, then in: a trio and an assist');
  ok(!chain((q) => q.hold(q.them[0])).trio, 'their touch resets it');
  ok(!chain((q) => q.m.credit(q.them[0], 'steal')).trio, 'so does their tackle');
  ok(chain((q) => q.hold(q.keepers[0])).trio, 'your keeper is your side');
  ok(!chain((q) => q.m.kickoff(1)).trio, 'a kick-off resets it');
  const q = still('salto');
  q.hold(q.you[0]);
  const two = shoot(q, q.you[1]);
  ok(!two.trio, 'two of you is not three');
  const line = q.m.tally.goals[0];
  same(two.assist, line.assist || '', 'the assist is the tally\'s');
  same(Object.keys(facts(q.m)), ['v', 'attempt', 'score', 'pens', 'winner', 'conceded', 'kind', 'tactic', 'coach', 'goals', 'escapes', 'tactic_runs', 'tactic_beaten', 'kept', 'saves', 'photo', 'seq'], 'the shape of Facts');
  same(Object.keys(two).sort(), ['assist', 'by', 'chip', 'clock', 'cross', 'def', 'green', 'late', 'own', 'quick', 'relay', 'special', 'switch', 'tactic', 'team', 'trio'], 'the shape of a goal');
  same(facts(q.m).seq, { runs: 0, full: 0, cut: 0, shots: 0, saved: 0, goals: 0 }, 'the shape of seq');
  ok(two.green && !two.chip && two.clock > 0, 'how it was struck');
  const x = facts(q.m);
  x.goals[0].by = 'nobody';
  x.seq.cut = 9;
  ok(facts(q.m).goals[0].by !== 'nobody' && facts(q.m).seq.cut === 0, 'fresh every time');
  seed(w, 1);
  const bare = FS.CareerMatch.start(w.fx.plan('patio'), { fight: 0 });
  ok(FS.VenezuelaTrack.facts(bare) === null, 'null when not watched');
  // The shootout never counts.
  const p = still('salto');
  p.m.pens = { team: 0, p: p.you[0], n: [0, 0], m: [[], []] };
  p.m.scoreGoal(1);
  ok(facts(p.m).goals.length === 0, 'a penalty is not a goal here');
  section('facts: trio, assists, the shapes, the shootout');
}

// ------------------------------------------------------------------ whole matches
const CASES = [['patio'], ['cabina'], ['rayo'], ['viento'], ['foto'], ['pase'], ['derbi', 'rayo'], ['derbi', 'cabina'], ['derbi', 'viento'], ['salto'], ['salto', null, true]];
function start(c, n, o) {
  o = o || {};
  seed(w, n);
  const plan = w.fx.plan(c[0], { tactic: c[1], coach: c[2], ctx: w.fx.ctx(w.fx.HOMES[n % 4]) });
  if (o.plan) o.plan(plan);
  const m = FS.CareerMatch.start(plan, { fight: o.fight || 0 });
  if (!m) return null;
  if (o.watch !== false) FS.VenezuelaTrack.watch(m, plan);
  if (o.rules !== false) FS.VenezuelaRules.apply(m, plan);
  return m;
}
const picture = (m) => m.players.map((p) => Math.round(p.x) + ',' + Math.round(p.y)).join(' ') + ' ' + Math.round(m.ball.x) + ',' + Math.round(m.ball.y) + ' ' + m.score.join('-');
function tape(m) {
  const out = [];
  play(m, (q, i) => {
    if (i % 240 === 0) out.push(picture(q));
  });
  out.push(picture(m));
  return out;
}

// Every shout one at a time, apart, short; every sub line plain.
function words() {
  const all = new Map();
  for (const c of CASES) {
    for (let n = 1; n <= 4; n++) {
      const m = cpu(FS, start(c, n));
      let clock = 0;
      let last = null;
      let at = -9;
      let bad = 0;
      play(m, () => {
        if (m.phase === 'play' || m.phase === 'goal') if (!m.fight && !m.magic) clock += m.slow > 0 ? 0.35 / 120 : 1 / 120;
        const q = m.ven.call;
        if (q && q !== last) {
          if (clock - at < T.call.gap - 0.05) bad++;
          at = clock;
          all.set(q.txt, q.sub);
          ok(['tip', 'warn', 'good'].includes(q.kind) && q.of > 0, 'a call has a kind and a length');
        }
        last = q;
        const g = m.ven.goal;
        if (g) ok(m.ven.stars.some((s) => s.id === g.id) && !m.ven.got[g.id], 'the objective is one of the three, not yet got');
      });
      ok(!bad, c[0] + ' ' + n + ': calls at least ' + T.call.gap + ' s apart');
    }
  }
  ok(all.size >= 8, 'the shouts were all heard: ' + all.size);
  for (const [txt, sub] of all) ok(txt.length <= 20 && sub.length <= 40, 'short: ' + txt + ' / ' + sub);
  section('words: ' + Array.from(all.keys()).join(' '));
}

function neutral() {
  for (const c of CASES) {
    for (let n = 1; n <= 3; n++) {
      const a = tape(cpu(FS, start(c, n)));
      const b = tape(cpu(FS, start(c, n, { watch: false })));
      same(a, b, c[0] + ' ' + (c[1] || '') + ' seed ' + n + ': watched or not, the same match');
    }
  }
  section('the watcher changes nothing');
}

// The rooftop and the river in whole matches: what they say happens, happens.
function shown() {
  let from = 0;
  let near = 0;
  let n = 0;
  let still = 0;
  let poses = 0;
  let taken = 0;
  for (let k = 1; k <= 12; k++) {
    let m = cpu(FS, start(['pase'], k));
    play(m, (q, i) => {
      const v = m.ven.mark;
      const o = m.ball.owner;
      if (i % 6 || !v || v.phase !== 'open' || v.t < 0.8 || m.phase !== 'play' || m.fight || !o || o.team !== 0 || o === v.p) return;
      for (const p of v.by) {
        if (p.state !== 'free') continue;
        near += Math.hypot(p.x - v.p.x, p.y - v.p.y);
        from += Math.hypot(p.x - o.x, p.y - o.y);
        n++;
      }
    });
    FS.CareerMatch.end();
    m = cpu(FS, start(['foto'], k));
    let was = '';
    play(m, () => {
      const v = m.ven.photo;
      if (v && v.phase === 'pose' && was !== 'pose') poses++;
      if (v && v.phase === 'pose' && m.phase === 'play' && !m.fight && v.t > 0.3) still = Math.max(still, Math.hypot(v.p.vx, v.p.vy));
      was = v ? v.phase : '';
    });
    taken += facts(m).photo.taken;
    FS.CareerMatch.end();
  }
  near /= n;
  from /= n;
  ok(n > 40 && near < from * 0.6, 'pase: they stay by the player, ' + near.toFixed(0) + ', and not by the ball, ' + from.toFixed(0));
  ok(poses >= 18 && taken >= 12 && taken <= poses, 'foto: he poses ' + poses + ' times in twelve matches and shoots ' + taken);
  ok(still < 25, 'and stands still for it: ' + still.toFixed(0));
  section('foto and pase in whole matches: followers ' + near.toFixed(0) + ' from the player, ' + from.toFixed(0) + ' from the ball; ' + poses + ' poses, ' + taken + ' photos');
}

// The three derby tactics, told apart from the numbers.
function distinct() {
  // While you have it in their half of things. second: the second defender to the
  // ball. off: how far from the middle their two without a man on the ball stand.
  // lean: how far to one side all three of them are, together.
  const measure = (tactic, when) => {
    let second = 0;
    let off = 0;
    let lean = 0;
    let n = 0;
    for (let k = 1; k <= 12; k++) {
      const m = cpu(FS, start(['derbi', tactic], k));
      let held = 0; // you have had it a moment: their shape has had time to form
      play(m, (q, i) => {
        const o = m.ball.owner;
        held = m.ball.lastTeam === 0 && m.phase === 'play' ? held + 1 / 120 : 0;
        if (i % 6 || held < 1.2 || m.phase !== 'play' || m.fight || !o || o.team !== 0 || o.role === 'gk' || o.x < FS.PITCH.w * 0.35 || !when(m)) return;
        const them = m.players.filter((p) => p.team === 1 && p.role !== 'gk' && p.state !== 'bin');
        if (them.length < 3) return;
        them.sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y));
        second += Math.hypot(them[1].x - o.x, them[1].y - o.y);
        off += (Math.abs(them[1].y - FS.PITCH.h / 2) + Math.abs(them[2].y - FS.PITCH.h / 2)) / 2;
        lean += Math.abs((them[0].y + them[1].y + them[2].y) / 3 - FS.PITCH.h / 2);
        n++;
      });
      FS.CareerMatch.end();
    }
    return { second: second / n, off: off / n, lean: lean / n, n };
  };
  const press = measure('rayo', (m) => !!m.ven.press && m.ven.press.phase === 'on' && m.ven.press.t > 0.6);
  const block = measure('cabina', (m) => !m.ven.lane || m.ven.lane.stage === 'wide');
  const other = measure('rayo', (m) => !m.ven.press);
  ok(press.second < block.second * 0.8, 'rayo: the second man is right there, ' + press.second.toFixed(0) + ' against ' + block.second.toFixed(0));
  ok(block.off < other.off * 0.9, 'cabina: they hold the middle, ' + block.off.toFixed(0) + ' against ' + other.off.toFixed(0));
  const gust = measure('viento', (m) => !!m.ven.wind && m.ven.wind.phase === 'crowd' && m.ven.wind.t > 0.4);
  ok(gust.lean > Math.max(press.lean, block.lean) * 1.25, 'viento: all three on one wing, ' + gust.lean.toFixed(0) + ' against ' + press.lean.toFixed(0) + ' and ' + block.lean.toFixed(0));
  section('all three lean ' + gust.lean.toFixed(0) + ' to one side in viento, ' + press.lean.toFixed(0) + ' in rayo, ' + block.lean.toFixed(0) + ' in cabina (' + gust.n + ' looks)');
  shown();
  section('the other two differ: the second man is ' + press.second.toFixed(0) + ' away in a rayo press, ' + block.second.toFixed(0) + ' against cabina; off the middle ' + block.off.toFixed(0) + ' in cabina, ' + other.off.toFixed(0) + ' otherwise');
}

// After our matches an ordinary one plays as in a fresh page.
function leak() {
  const ordinary = (v) => {
    seed(v, 11);
    const m = new v.FS.Match({ teams: [0, 1], humans: [null, null], duration: 40 });
    return tape(m).concat(Object.keys(m).filter((k) => /^ven/.test(k)), m.players.filter((p) => Object.keys(p).some((k) => /^ven/.test(k))).length);
  };
  const fresh = ordinary(load({ mem: {} }));
  const used = load({ mem: {} });
  const shared = () => JSON.stringify(plain({ venues: used.FS.VENUES, stars: used.FS.STARS, teams: used.FS.TEAMS, diff: used.FS.DIFF, items: used.FS.ITEMS, proto: Object.keys(used.FS.Match.prototype), tuning: used.FS.VenezuelaRules.TUNING }));
  const before = shared();
  for (const c of CASES) {
    seed(used, 5);
    const plan = used.fx.plan(c[0], { tactic: c[1], coach: c[2] });
    const m = match(used.FS, plan);
    play(cpu(used.FS, m));
    used.FS.CareerMatch.end();
  }
  same(shared(), before, 'no shared table touched');
  same(ordinary(used), fresh, 'the ordinary match afterwards');
  section('nothing leaks');
}

// Fights, sin bins, cards, chickens, items, specials, pens, any step: no error, no NaN.
function survive() {
  const sound = (m) => m.players.every((p) => Number.isFinite(p.x + p.y + p.vx + p.vy)) && Number.isFinite(m.ball.x + m.ball.y + m.ball.z + m.ball.vx + m.ball.vy);
  const seenAll = { fights: 0, pens: 0, reds: 0, specials: 0, skills: 0 };
  let n = 0;
  let broke = 0;
  for (const c of CASES) {
    for (let k = 1; k <= 10; k++) {
      n++;
      let m = null;
      try {
        m = start(c, 200 + k, {
          fight: k % 2,
          plan: (p) => {
            p.duration = 70;
            if (k % 5 === 0) p.start = { bin: [[1, 1, 30], [0, 2, 20]], yellow: [[1, 2], [0, 1], [1, 3]], meter: [1, 1], score: [1, 1] };
          },
        });
        const dt = [1 / 30, 1 / 45, 1 / 60, 1 / 90, 1 / 120][k % 5];
        m.teams[0].human = null;
        cpu(FS, m, ['easy', 'normal', 'hard'][k % 3]);
        for (let i = 0; i < 700 / dt && !m.done; i++) {
          if (i % Math.round(4 / dt) === 0) {
            m.meter = [1, 1]; // specials and powers, both sides
            if (k % 3 === 0) m.ball.chicken = 3;
            if (k % 4 === 0) m.applyItem(FS.ITEM_KEYS[i % FS.ITEM_KEYS.length], m.players[1 + (i % 3)]);
          }
          if (k % 4 === 1 && i && i % Math.round(9 / dt) === 0 && m.phase === 'play' && !m.fight) m.startFight(m.players[1 + (i % 3)], m.players[5 + (i % 3)]);
          if (k === 7 && i && i % Math.round(21 / dt) === 0 && !m.pens) m.bin(m.players[5 + (i % 3)], 25);
          m.update(dt);
          if (i % 50 === 0 && !sound(m)) {
            broke++;
            ok(false, c[0] + ' seed ' + k + ': NaN');
            break;
          }
        }
        ok(m.done, c[0] + ' ' + (c[1] || '') + ' ' + k + ' finishes');
        const f = facts(m);
        ok(f && f.seq.cut <= f.seq.full && f.seq.shots <= f.seq.full && f.seq.saved + f.seq.goals <= f.seq.shots && f.seq.full <= f.seq.runs, c[0] + ' ' + k + ': the counts add up ' + JSON.stringify(f && f.seq));
        ok(c[0] === 'patio' || c[0] === 'salto' ? true : f.tactic_beaten <= f.tactic_runs && f.kept <= f.tactic_beaten, c[0] + ' ' + k + ': never beaten more than tried, nor kept more than beaten');
        ok(f.goals.filter((g) => g.team === 0).length <= f.score[0] && JSON.stringify(f) === JSON.stringify(JSON.parse(JSON.stringify(f))), 'plain facts');
        seenAll.fights += m.fightCount;
        seenAll.pens += m.pens ? 1 : 0;
        seenAll.reds += m.stats[0].red + m.stats[1].red;
        const t = FS.Tally.report(m).team;
        seenAll.specials += t[0].specials + t[1].specials;
        seenAll.skills += t[0].skills + t[1].skills;
      } catch (e) {
        broke++;
        ok(false, c[0] + ' ' + (c[1] || '') + ' seed ' + k + ': ' + e.stack);
      }
      FS.CareerMatch.end();
    }
  }
  ok(seenAll.fights > 10 && seenAll.pens > 0 && seenAll.specials > 0, 'the rough things happened: ' + JSON.stringify(seenAll));
  section('survives ' + n + ' rough matches at 30 to 120 steps: ' + JSON.stringify(seenAll) + ', ' + broke + ' broken');

  // A person's player is never moved by the rules.
  for (const c of CASES) {
    const m = start(c, 31);
    let own = 0;
    let moved = 0;
    const meet = m.meetPass;
    m.meetPass = function (...a) {
      own++;
      const out = meet.apply(this, a);
      own--;
      return out;
    };
    const moveTo = m.moveTo;
    m.moveTo = function (p, ...a) {
      if (!own && this.phase === 'play' && this.seatOf(p)) moved++;
      return moveTo.call(this, p, ...a);
    };
    const inp = m.seats[0].inp;
    for (let i = 0; i < 90 * 60 && !m.done; i++) {
      inp.mx = Math.sin(i / 90);
      inp.my = Math.cos(i / 130);
      inp.passP = i % 140 === 0;
      inp.shootP = i % 400 === 0;
      inp.shoot = i % 400 < 30;
      m.update(1 / 60);
    }
    ok(!moved, c[0] + ' ' + (c[1] || '') + ": a person's player is left alone");
    FS.CareerMatch.end();
  }
  section('a human is never steered');
}

function rookie() {
  for (const c of CASES) {
    const m = start(c, 41, {
      plan: (p) => {
        p.ruleset = 'rookie';
        p.duration = 60;
        for (const side of p.sides) {
          side.captain = FS.Legends.clean(Object.assign({}, side.captain, { rk: 1 }));
          side.lv = { captain: 2, [side.gk]: 1, [side.out[0]]: 1, [side.out[1]]: 1 };
          delete side.duos;
        }
      },
    });
    ok(!!m, c[0] + ': a Rookie plan is taken');
    if (!m) continue;
    play(cpu(FS, m));
    ok(m.done && facts(m) !== null, c[0] + ' ' + (c[1] || '') + ': plays out');
    FS.CareerMatch.end();
  }
  section('Rookie plans, no duo, no power needed');
}

// ------------------------------------------------------------------ the two towns, and their stars
function towns() {
  // The towns play what the derby borrows.
  const s = pressed('rayo');
  ok(s.m.ven.kind === 'rayo' && s.m.ven.tactic === null && s.step(4, () => !!s.m.ven.press) && s.m.ven.press.phase === 'count', 'the lake: three marks of its own');
  ok(s.m.ven.goal && s.m.ven.goal.id === 'keep', 'the keep star comes up with them');

  // Out of it, and still yours when they are back in place.
  const out = () => {
    const q = pressed('rayo');
    q.step(4, () => !!q.m.ven.press);
    q.step(0.2);
    q.m.pass(q.c, q.free);
    q.step(1.5, () => q.m.ball.owner === q.free);
    q.step(0.02);
    return q;
  };
  const k = out();
  ok(facts(k.m).escapes === 1 && facts(k.m).kept === 0 && !k.m.ven.got.keep, 'passed out of it: not kept yet');
  ok(k.m.ven.goal && k.m.ven.goal.id === 'quick', 'now the quick star is up');
  k.step(T.press.rayo.gap + 0.1);
  ok(facts(k.m).kept === 1 && !k.m.ven.got.keep, 'still yours when it is over: one kept');
  for (let i = 2; i <= FS.VenezuelaTrack.KEEPS; i++) {
    k.park();
    k.lay();
    k.hold(k.c);
    k.step(T.press.rayo.rest + 3, () => !!k.m.ven.press && k.m.ven.press.phase === 'count');
    k.step(0.2);
    ok(k.m.ven.goal && k.m.ven.goal.id === 'keep' && k.m.ven.goal.text.endsWith(i - 1 + ' of ' + FS.VenezuelaTrack.KEEPS), 'the count is on the chip: ' + (k.m.ven.goal && k.m.ven.goal.text));
    k.m.pass(k.c, k.free);
    k.step(1.5, () => k.m.ball.owner === k.free);
    k.step(T.press.rayo.gap + 0.2);
    ok(facts(k.m).kept === i, i + ' kept');
  }
  ok(k.m.ven.got.keep, 'three of them: the star');
  const l = out();
  l.hold(l.them[2]);
  l.step(0.1);
  l.hold(l.free);
  l.step(T.press.rayo.gap + 0.5);
  ok(facts(l.m).escapes === 1 && facts(l.m).kept === 0, 'lost in the gap: not kept');

  // The five seconds. The ball is put just in front of an open goal, at that moment.
  const score = (q, p) => {
    q.at(q.keepers[1], q.P.w - 20, 20);
    q.them.forEach((o) => q.at(o, q.P.w * 0.2, 30));
    q.at(p, q.P.w - 60, q.P.h / 2);
    q.hold(p);
    q.m.scoreGoal(1);
    return facts(q.m).goals[0];
  };
  const after = (secs, turn) => {
    const q = out();
    q.step(secs);
    if (turn) {
      q.hold(q.them[2]);
      q.step(0.05);
    }
    return score(q, q.free);
  };
  ok(after(0.5).quick && after(T.press.quick - 0.2).quick, 'inside five seconds of it: quick');
  ok(!after(T.press.quick + 0.2).quick, 'after them: not');
  ok(!after(1, true).quick, 'they had it in between: not');
  const none = pressed('rayo');
  ok(!score(none, none.c).quick, 'with no press beaten: not');
  const hot = out();
  hot.step(0.3);
  score(hot, hot.free);
  ok(facts(hot.m).kept === 1 && hot.m.ven.got.quick, 'scored before they are back: kept it too');

  // Mérida: the lane, the pass across, the one at the back.
  const w1 = still('cabina');
  w1.at(w1.you[0], w1.P.w * 0.45, w1.P.h / 2);
  w1.hold(w1.you[0]);
  ok(w1.step(6, () => !!w1.m.ven.lane) && w1.m.ven.goal && w1.m.ven.goal.id === 'cross', 'the mountain: a lit side, and the cross star');
  // from passes to the scorer, that far over; between: whatever happens before the goal
  const cross = (from, over, between) => {
    const q = still('cabina');
    const a = q.you[from];
    const b = q.you[from === 2 ? 1 : 2];
    q.at(a, q.P.w * 0.6, 60);
    q.at(b, q.P.w * 0.7, 60 + over);
    q.hold(a);
    q.m.pass(a, b);
    q.at(b, b.x, 60 + over);
    q.hold(b);
    if (between) between(q, a, b);
    return Object.assign(score(q, b), { m: q.m });
  };
  const ACROSS = FS.VenezuelaTrack.ACROSS;
  ok(w1.P.h * 0.5 - w1.P.h * T.cabina.edge / 2 >= ACROSS, 'from the lit side to the middle is far enough');
  const c1 = cross(2, ACROSS + 2);
  ok(c1.cross && c1.assist && !c1.def && c1.m.ven.got.cross && !c1.m.ven.got.def, 'across the pitch, and in');
  ok(!cross(2, ACROSS - 2).cross, 'not far enough');
  ok(!cross(2, 260, (q, a, b) => q.hold(q.them[0]) || q.hold(b)).cross, 'they touched it in between');
  ok(!cross(2, 260, (q, a, b) => q.hold(q.you[1] === b ? q.you[0] : q.you[1]) || q.hold(b)).cross, 'the last pass is the one that counts');
  const back = cross(0, 60);
  ok(back.def && !back.cross && back.m.ven.got.def, 'the one at the back sets it up, however short the pass');
  ok(w1.you[0].role === 'def' && w1.m.players.filter((p) => p.team === 0 && p.role === 'def').length === 1, 'every side has somebody at the back');
  // On the volley, without bringing it down.
  const v = still('cabina');
  v.at(v.you[2], v.P.w * 0.6, 60);
  v.at(v.you[1], v.P.w * 0.8, 300);
  v.hold(v.you[2]);
  v.m.pass(v.you[2], v.you[1]);
  v.m.ball.x = v.P.w * 0.8;
  v.m.ball.y = 300;
  v.at(v.keepers[1], v.P.w - 20, 20);
  v.m.shoot(v.you[1], 0.75, 0, 0, true);
  v.step(3, () => v.m.score[0] === 1);
  ok(v.m.score[0] === 1 && facts(v.m).goals[0].cross, 'struck first time: a cross all the same');
  section('towns: kept, quick, across, set up from the back, and their edges');
}

const PARTS = { patio, rayo, cabina, viento, foto, pase, towns, salto, facts: factsPart, words, neutral, distinct, leak, survive, rookie };
const only = process.argv[2];
if (only && !PARTS[only]) throw new Error('no such part: ' + only);
for (const [name, part] of Object.entries(PARTS)) if (!only || only === name) part();
done('venezuela rules: all good');
