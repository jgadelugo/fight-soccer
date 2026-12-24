'use strict';
// Checks how the family room feels on a slow line, without a network: a phone
// that is a set time away from the server, playing with a scripted thumb.
// Usage: node tools/lagcheck.js
const { FS, Sim, freshCfg } = require('../server/sim');
const Net = FS.Net;
const STEP = 1 / 120;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const seeded = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ahead: is the phone's own player drawn at once (the family room) or as he arrives?
function play(rtt, ahead, seed, secs) {
  const rnd = seeded(seed);
  Math.random = seeded(seed + 1000);
  const seats = [{ team: 0, name: 'A', col: 0 }];
  const sim = new Sim(Object.assign(freshCfg(), { items: 0, replay: 0, len: 1 }), seats, null, { halfTime: false });
  const g = new FS.Match({ venue: 'rio', teams: [0, 1], seats: seats.map((s) => Object.assign({ remote: true }, s)) });
  g.net = { side: 0, seat: 0 };
  g.room = ahead;
  Net.rtt = rtt;
  const up = [];
  const down = [];
  let t = 0;
  const late = () => rtt / 2 + rnd() * 0.012;
  Net.conn = { open: true, send: (m) => m.t === 'i' && up.push([Math.max(t + late(), up.length ? up[up.length - 1][0] : 0), m.d]) };
  const inp = FS.Input.p[0];
  Object.assign(inp, FS.Input.blank());
  const own = () => g.seats[0].ctrl;
  const r = { reply: [], off: [], jump: 0, rest: [], bad: 0, steady: 0 };
  let next = 0;
  let still = 0; // seconds since the thumb was lifted
  let from = null;
  let was = null;
  let calm = 0; // seconds of plain running
  let sat = { x: 0, y: 0 }; // where the server had him when he last moved
  while (t < secs) {
    // the thumb: a new direction now and then, sometimes none
    if (t >= next) {
      const stop = rnd() < 0.4;
      next = t + (stop ? 1.6 : 0.5) + rnd() * 1.2; // long enough to come to rest on the slowest line
      const a = rnd() * 6.283;
      const idle = still > 1.5;
      inp.mx = stop ? 0 : Math.cos(a);
      inp.my = stop ? 0 : Math.sin(a);
      inp.sprint = rnd() < 0.4;
      if (!stop && idle && own() && calm > 1) from = { t, x: own().x, y: own().y, p: own() };
      else from = null;
    }
    still = inp.mx || inp.my ? 0 : still + STEP * 2;
    // the server, and the line both ways
    while (up.length && up[0][0] <= t) sim.input(0, up.shift()[1]);
    if (sim.advance(1 / 60, false)) down.push([Math.max(t + late(), down.length ? down[down.length - 1][0] : 0), sim.snapshot(false)]);
    while (down.length && down[0][0] <= t) Net.apply(g, JSON.parse(down.shift()[1]));
    Net.mirror(g, STEP);
    Net.mirror(g, STEP);
    Net.sendInput(inp, 1 / 60);
    t += 1 / 60;
    const p = own();
    const s = sim.m.seats[0].ctrl;
    if (!p || !g.synced || !s) continue;
    if (![p.x, p.y, g.ball.x, g.ball.y].every(Number.isFinite)) r.bad++;
    const same = was && was.p === p && g.players.indexOf(p) === sim.m.players.indexOf(s);
    const plain = same && g.phase === 'play' && sim.m.phase === 'play' && p.state === 'free' && s.state === 'free' && !g.fight && !sim.m.fight && !p.trick;
    calm = plain ? calm + 1 / 60 : 0;
    if (from && (from.p !== p || !plain)) from = null;
    if (from && Math.hypot(p.x - from.x, p.y - from.y) > 3) {
      r.reply.push(t - from.t);
      from = null;
    }
    if (calm > 1) {
      r.off.push(Math.hypot(p.x - s.x, p.y - s.y));
      r.jump = Math.max(r.jump, Math.hypot(p.x - was.x, p.y - was.y));
      // At rest on the server too: nobody bumps into him, no throw to run onto.
      if (still > 1.2 && t - sat.t > 0.8) r.rest.push(Math.hypot(p.x - s.x, p.y - s.y));
    }
    was = { p, x: p.x, y: p.y };
    if (Math.hypot(s.x - sat.x, s.y - sat.y) > 0.01 || sat.t === undefined) sat = { x: s.x, y: s.y, t };
  }
  return r;
}

const mid = (a, q) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)] : NaN);
const real = Math.random;
console.log('your own player, thumb to screen:');
for (const rtt of [0.04, 0.15, 0.3]) {
  const all = [false, true].map((ahead) => {
    const o = { reply: [], off: [], rest: [], jump: 0, bad: 0 };
    // About one start in twelve is slow, so it takes many to judge the slowest tenth.
    for (let s = 0; s < (ahead ? 40 : 10); s++) {
      const r = play(rtt, ahead, s * 17 + 3, 60);
      for (const k of ['reply', 'off', 'rest']) o[k].push(...r[k]);
      o.jump = Math.max(o.jump, r.jump);
      o.bad += r.bad;
    }
    return o;
  });
  const [old, now] = all;
  const ms = (v) => Math.round(v * 1000) + ' ms';
  console.log('  line of ' + ms(rtt) + ':  he moves after ' + ms(mid(old.reply, 0.5)) + ' as he arrives, ' + ms(mid(now.reply, 0.5)) + ' at once (' + now.reply.length + ' starts);  off the server by ' +
    mid(old.off, 0.5).toFixed(0) + ' / ' + mid(now.off, 0.5).toFixed(0) + ' (worst twentieth ' + mid(old.off, 0.95).toFixed(0) + ' / ' + mid(now.off, 0.95).toFixed(0) + ');  biggest step in a frame ' + old.jump.toFixed(1) + ' / ' + now.jump.toFixed(1));
  check(now.reply.length > 5 && mid(now.reply, 0.9) < 0.1, 'he is on his way within 100 ms, whatever the line');
  check(now.jump < 16, 'he never jumps');
  check(now.rest.length > 5 && mid(now.rest, 0.99) < 2, 'standing still, he is where the server has him (' + mid(now.rest, 0.99).toFixed(2) + ', ' + now.rest.length + ' looks)');
  check(!now.bad, 'every number is a number');
}
// Passes to your own player while your thumb pushes somewhere else.
function passes(rtt, seed) {
  const rnd = seeded(seed);
  Math.random = seeded(seed + 1000);
  const seats = [{ team: 0, name: 'A', col: 0 }];
  const sim = new Sim(Object.assign(freshCfg(), { items: 0, replay: 0, len: 1, diff: 3 }), seats, null, { halfTime: false });
  const g = new FS.Match({ venue: 'rio', teams: [0, 1], seats: seats.map((s) => Object.assign({ remote: true }, s)) });
  g.net = { side: 0, seat: 0 };
  g.room = true;
  Net.rtt = rtt;
  const up = [];
  const down = [];
  let t = 0;
  const late = () => rtt / 2 + rnd() * 0.012;
  Net.conn = { open: true, send: (m) => m.t === 'i' && up.push([Math.max(t + late(), up.length ? up[up.length - 1][0] : 0), m.d]) };
  const inp = FS.Input.p[0];
  Object.assign(inp, FS.Input.blank());
  const r = { off: [], jump: 0, n: 0 };
  const trail = []; // where the server had him, to compare with what a phone can know by now
  let next = 3;
  let was = null;
  while (t < 60) {
    const m = sim.m;
    const s = m.seats[0].ctrl;
    const mate = m.players.find((q) => q.team === 0 && q.role !== 'gk' && q !== s && q.state === 'free');
    if (t >= next && m.phase === 'play' && !m.fight && s && s.state === 'free' && mate && Math.hypot(mate.x - s.x, mate.y - s.y) > 120) {
      m.give(mate);
      m.seats[0].ctrl = s;
      m.pass(mate, s, null);
      next = t + 3;
      r.n++;
      // the thumb pushes away from the ball
      const d = Math.hypot(s.x - mate.x, s.y - mate.y);
      inp.mx = (s.x - mate.x) / d;
      inp.my = (s.y - mate.y) / d;
    }
    while (up.length && up[0][0] <= t) sim.input(0, up.shift()[1]);
    if (sim.advance(1 / 60, false)) down.push([Math.max(t + late(), down.length ? down[down.length - 1][0] : 0), sim.snapshot(false)]);
    while (down.length && down[0][0] <= t) Net.apply(g, JSON.parse(down.shift()[1]));
    Net.mirror(g, STEP);
    Net.mirror(g, STEP);
    Net.sendInput(inp, 1 / 60);
    t += 1 / 60;
    trail.push({ t, p: s, x: s ? s.x : 0, y: s ? s.y : 0, on: !!s && m.passFor(s) && s.state === 'free' && m.phase === 'play' });
    const then = trail.find((q) => q.t >= t - rtt / 2 - 0.05);
    while (trail[0].t < t - 1) trail.shift();
    const p = g.seats[0].ctrl;
    if (p && then && then.on && g.players.indexOf(p) === m.players.indexOf(then.p)) {
      r.off.push(Math.hypot(p.x - then.x, p.y - then.y));
      if (was && was.p === p) r.jump = Math.max(r.jump, Math.hypot(p.x - was.x, p.y - was.y));
    }
    was = p ? { p, x: p.x, y: p.y } : null;
  }
  return r;
}
console.log('a pass comes to him while your thumb pushes the other way:');
for (const rtt of [0.04, 0.15, 0.3]) {
  const off = [];
  let jump = 0;
  let n = 0;
  for (let s = 0; s < 8; s++) {
    const r = passes(rtt, s * 13 + 5);
    off.push(...r.off);
    jump = Math.max(jump, r.jump);
    n += r.n;
  }
  console.log('  line of ' + Math.round(rtt * 1000) + ' ms:  ' + n + ' passes, off the server by ' + mid(off, 0.5).toFixed(0) + ' (worst twentieth ' + mid(off, 0.95).toFixed(0) + '), biggest step in a frame ' + jump.toFixed(1));
  check(n > 20 && off.length > 200 && mid(off, 0.95) < 30, 'he goes to meet it on your screen too');
  check(jump < 16, 'he never jumps');
}
Math.random = real;
console.log(bad ? 'FAILED (' + bad + ')' : 'OK');
process.exit(bad ? 1 : 0);
