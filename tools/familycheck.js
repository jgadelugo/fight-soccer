'use strict';
// Headless check of the five family stars: NIGHTMARE, ENERGY RUSH, ONE-TIMER,
// HOCUS POCUS and TRIPLE CHIPI. Also what an online screen gets to see of them.
//   node tools/familycheck.js
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game', 'stars', 'ending', 'draft', 'net', 'replay']) require(js(f + '.js'));

const FS = window.FS;
const STEP = 1 / 120;
const PW = FS.PITCH.w;
const MID = FS.PITCH.h / 2;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const id = (k) => FS.STARS.findIndex((s) => s.id === k);
// Team 0 has two family stars (a defender and a forward) and a team-mate.
function match(def, fwd, o) {
  const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 240, squads: [[id('arana'), id(def), id(fwd), id('kyky')], [id('loco'), id('bala'), id('rei'), id('diez')]], items: [] }, o));
  let n = 0;
  while (m.phase !== 'play' && n++ < 2000) m.update(STEP);
  const P = m.players;
  const of = (t, k) => P.find((p) => p.team === t && p.look.id === k);
  return { m, d: of(0, def), f: of(0, fwd), k: P.find((p) => p.team === 1 && p.role === 'gk'), foe: of(1, 'rei'), foe2: of(1, 'diez'), mate: of(0, 'kyky') };
}
const run = (m, secs, each) => {
  for (let i = 0; i < secs * 120; i++) {
    if (each && each(i) === false) return;
    m.update(STEP);
  }
};
const place = (p, x, y) => Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'free', noBallT: 0, dizzy: 0, frozen: 0, scared: 0, trick: 0 });
// Everyone else out of the way and standing still.
const clear = (m, keep) => m.players.forEach((p, i) => {
  if (keep.includes(p)) return;
  place(p, p.role === 'gk' ? (p.team ? PW - 26 : 26) : 60 + i * 20, p.role === 'gk' ? MID : 30);
  p.dummy = p.role !== 'gk';
});

console.log('the cards:');
const five = ['juancho', 'caroloca', 'josedelu', 'magic', 'chipi'].map((k) => FS.STARS[id(k)]);
check(five.every((s) => s && s.sig && s.price === FS.STARS[id('oscar')].price && s.price === FS.STARS[id('migue')].price), 'all five cost the same as Oscar Alba and Migueldinho ($' + five[0].price + ')');
{
  const { m, d } = match('juancho', 'chipi');
  m.meter[0] = 0.9;
  check(!m.canSignature(d), 'nothing without a full star meter');
}

console.log('NIGHTMARE (Juancho):');
{
  const { m, d, k } = match('juancho', 'chipi');
  clear(m, [k]); // or somebody scores while he is scared, and the clock stops
  m.meter[0] = 1;
  m.give(k);
  check(m.signature(d, 0, 0) && k.scared === 2.5, 'the other keeper is scared for 2.5 seconds');
  check(m.ball.owner !== k, 'and drops the ball if they had it');
  const x = k.x;
  let still = true;
  let t = 0;
  run(m, 2.4, () => { if (k.scared > 0) { t += STEP; if (Math.abs(k.x - x) > 1) still = false; } });
  check(still && t > 2.3, 'they do not move at all');
  run(m, 0.3);
  check(k.scared <= 0, 'and then they are back to normal');
}
function shots(n, scare) {
  let g = 0;
  for (let i = 0; i < n; i++) {
    const { m, d, f, k } = match('juancho', 'chipi');
    clear(m, [f, d]);
    place(d, 300, 100);
    d.dummy = f.dummy = true;
    place(k, PW - 26, MID);
    place(f, PW - 330, MID + (i % 2 ? 60 : -60));
    m.give(f);
    m.meter[0] = 1;
    if (scare) m.signature(d, 0, 0);
    const s = m.score[0];
    m.shoot(f, 0.6, i % 3 ? 0.55 : -0.55, 0, false);
    run(m, 1.5);
    g += m.score[0] - s;
  }
  return g / n;
}
{
  const a = shots(150, false);
  const b = shots(150, true);
  check(b > a + 0.2 && b > 0.8, 'an ordinary shot goes in ' + Math.round(a * 100) + '% of the time, ' + Math.round(b * 100) + '% against a scared keeper');
}

console.log('ENERGY RUSH (Caroloca):');
{
  const go = (on) => {
    const { m, d, foe } = match('caroloca', 'chipi');
    clear(m, [d, foe]);
    place(d, 200, 200);
    place(foe, 900, 400);
    m.ball.owner = null;
    place(m.ball, 600, 500);
    m.players.forEach((p) => (p.dummy = false));
    m.meter[0] = 1;
    if (on) m.signature(d, 1, 0);
    const sp = [m.speedOf(d, 0), m.speedOf(foe, 0)];
    return { sp, rate: [m.warpRate(d), m.warpRate(foe)], m, d, foe };
  };
  const off = go(false);
  const on = go(true);
  check(on.sp[0] > off.sp[0] * 1.3, 'she runs a third faster');
  check(on.rate[0] === 1 && on.rate[1] === FS.Match.WARP && off.rate[1] === 1, 'time runs at 35% for everybody else');
  // The clock of a dizzy opponent shows how fast time runs for them.
  on.foe.dizzy = 1;
  on.d.dizzy = 1;
  on.m.slow = 0; // the short slow motion every special starts with
  run(on.m, 0.5);
  check(Math.abs(on.foe.dizzy - 1 + 0.5 * 0.35) < 0.02 && on.d.dizzy < 0.52, 'really: half a second for her is ' + (1 - on.foe.dizzy).toFixed(2) + ' s for them');
  on.d.dizzy = 0;
  on.m.give(on.d);
  on.m.shoot(on.d, 0.6, 0, 0, false);
  check(on.d.eff.star === 0 && on.m.warpRate(on.foe) === 1, 'time starts again when she shoots');
  const q = go(true);
  q.m.slow = 0;
  run(q.m, 3.1);
  check(q.d.eff.star <= 0, 'or after 3 seconds');
}

console.log('ONE-TIMER (Josedelu):');
{
  let goals = 0;
  let torn = 0;
  let sat = 0;
  let back = 0;
  const N = 500;
  for (let i = 0; i < N; i++) {
    const { m, f, k } = match('oscar', 'josedelu');
    clear(m, [f]);
    place(k, PW - 26, MID);
    place(f, PW - 320, MID + (i % 2 ? 80 : -80));
    m.give(f);
    m.meter[0] = 1;
    f.dummy = true;
    if (!m.signature(f, 0, 0)) throw new Error('not fired');
    let hurt = false;
    let g = 0;
    run(m, 2.5, () => {
      if (f.hurt > 0) hurt = true;
      if (m.score[0]) g = 1;
    });
    goals += g;
    if (hurt) {
      torn++;
      if (m.phase === 'goal') run(m, 8, () => m.phase === 'goal' || m.phase === 'replay');
      if (f.state === 'bin' && f.injured && f.binMax === 15) sat++;
      run(m, 24, () => f.state === 'bin');
      if (f.state !== 'bin') back++;
    }
  }
  check(goals / N > 0.6 && goals / N < 0.8, 'the ball at his feet: goes in ' + Math.round((goals / N) * 100) + '% of the time');
  // From a pass, with a rival on him, and from far out.
  const rate = (from, own, mark) => {
    let g = 0;
    for (let i = 0; i < 400; i++) {
      const { m, f, k } = match('oscar', 'josedelu');
      const o = m.players.find((p) => p.team === 1 && p.role !== 'gk');
      clear(m, [f]);
      place(k, PW - 26, MID);
      place(f, PW - from, MID + (i % 2 ? 80 : -80));
      if (mark) place(o, f.x - 30, f.y);
      m.give(f);
      m.oneTime(f, own);
      const s = m.ball.sure === m.ball.kickId;
      g += s;
    }
    return g / 400;
  };
  const [pass, own, mark, far] = [rate(280, false), rate(280, true), rate(280, false, true), rate(800, false)];
  check(pass > own + 0.03 && pass > mark + 0.12 && far < 0.4 && mark > 0.5, 'a sure goal from a pass ' + [pass, own, mark, far].map((v) => Math.round(v * 100) + '%').join(', at his feet ').replace(', at his feet ', ' (at his feet ').replace(', at his feet ', ', marked ').replace(', at his feet ', ', far out ') + ')');
  check(torn / N > 0.1 && torn / N < 0.2, 'tears the ACL ' + Math.round((torn / N) * 100) + '% of the time');
  check(sat === torn && back === torn, 'then sits out 15 seconds, and comes back every time (' + torn + ')');
}
{
  let hit = 0;
  for (let i = 0; i < 60; i++) {
    const { m, f, mate } = match('oscar', 'josedelu');
    clear(m, [f, mate]);
    place(f, PW - 330, MID - 90);
    place(mate, PW - 560, MID + 90);
    m.give(mate);
    m.meter[0] = 1;
    m.signature(f, 0, 0);
    let ok = false;
    run(m, 3, () => { if (m.ball.lastKicker === f && m.ball.shot) { ok = true; return false; } });
    if (ok) hit++;
  }
  check(hit > 50, 'called for by a team-mate with the ball: it arrives and is hit first time (' + hit + ' of 60)');
}
{
  const { m, f, d, mate } = match('oscar', 'josedelu');
  m.bin(d, 30);
  m.bin(mate, 30);
  m.injure(f);
  check(f.state !== 'bin' && m.players.filter((p) => p.team === 0 && p.state === 'bin').length === 2, 'never a third one off the pitch');
}

console.log('HOCUS POCUS (Magic Juan):');
// Plays the two taps. good: [aim right, power right].
function magic(good, how) {
  const inp = FS.Input.p[0];
  const { m, f, k } = match('oscar', 'magic', { humans: [0, null] });
  clear(m, [f]);
  place(k, PW - 26, MID);
  place(f, PW - (how && how.far ? 800 : 350), MID + 70);
  f.dummy = false;
  m.teams[0].ctrl = f;
  if (m.seats) m.seats[0].ctrl = f;
  m.give(f);
  m.meter[0] = 1;
  if (!m.signature(f, 0, 0) || !m.magic) throw new Error('did not start');
  const clock = m.clock;
  const seen = [];
  run(m, 15, () => {
    const q = m.magic;
    inp.shootP = false;
    if (!q) return false;
    if (seen[seen.length - 1] !== q.phase) seen.push(q.phase);
    if ((q.phase !== 'aim' && q.phase !== 'power') || q.hold > 0 || q.rt < 0.3) return;
    const i = q.phase === 'aim' ? 0 : 1;
    if (how && how.never) return;
    const off = i ? Math.abs(FS.magicBar(q, q.rt) - (q.lo + q.hi) / 2) / ((q.hi - q.lo) / 2) : Math.abs(FS.magicAim(q, q.rt) - q.tu) / q.tol;
    if (good[i] ? off < 0.4 : off > 1.6) inp.shootP = true;
  });
  inp.shootP = false;
  const still = m.clock === clock;
  const s = m.score[0];
  run(m, 1.6);
  return { goal: m.score[0] - s, seen, still, m };
}
{
  const rate = (good, how, n) => {
    let g = 0;
    for (let i = 0; i < n; i++) g += magic(good, how).goal;
    return g / n;
  };
  const one = magic([1, 1]);
  check(one.seen.join() === 'intro,aim,power,outro' && one.still, 'the match and its clock wait: ' + one.seen.join(', '));
  check(rate([1, 1], null, 80) === 1 && rate([1, 1], { far: true }, 80) === 1, 'both right: always a goal, near or far');
  const a = rate([1, 0], null, 100);
  const b = rate([0, 1], null, 100);
  check(a < 0.9 && b < 0.9 && a + b > 0.1, 'one right: an ordinary good shot (' + Math.round(a * 100) + '% and ' + Math.round(b * 100) + '%)');
  check(rate([0, 0], null, 40) === 0, 'none right: over the bar');
  const none = magic([1, 1], { never: true });
  check(!none.m.magic && none.goal === 0, 'never tapped: it ends by itself');
}
{
  const { m, f } = match('oscar', 'magic');
  m.give(f);
  m.meter[0] = 1;
  m.signature(f, 0, 0);
  run(m, 15, () => !!m.magic);
  check(!m.magic && m.ball.lastKicker === f, 'the computer plays it too');
}

console.log('TRIPLE CHIPI:');
{
  const { m, f, foe } = match('oscar', 'chipi');
  clear(m, [f, foe]);
  place(f, 500, MID);
  m.give(f);
  m.meter[0] = 1;
  m.signature(f, 1, 0);
  run(m, 0.5, () => { place(foe, 1000, 60); });
  const c = m.clones();
  check(c.length === 2 && m.fakeBalls().length === 2, 'two copies, each with a ball');
  place(foe, c[0].x, c[0].y);
  foe.hit = false;
  check(m.popClone(foe) && m.clones().length === 1 && foe.dizzy > 0 && m.ball.owner === f, 'tackling a copy pops it, and she keeps the ball');
  place(foe, c[1].x, c[1].y);
  check(m.popClone(foe) && m.clones().length === 0, 'the other one too');
}
{
  const { m, f } = match('oscar', 'chipi');
  clear(m, [f]);
  place(f, PW - 420, MID);
  m.give(f);
  m.meter[0] = 1;
  m.signature(f, 1, 0);
  run(m, 0.5);
  m.shoot(f, 0.6, 0.5, 0, false);
  check(m.trip && m.trip.shot && m.fakeBalls().length === 2, 'three shots at once');
  const one = m.score[0];
  run(m, 2);
  check(m.score[0] - one <= 1 && !m.trip, 'only the real one counts, and the copies are gone');
}

{
  // Anywhere on the pitch, and a little outside it, where a bump can leave her.
  const { m, f } = match('oscar', 'chipi');
  let wrong = 0;
  for (let y = -30; y <= FS.PITCH.h + 30; y += 0.5) {
    f.y = y;
    m.startTriple(f);
    f.eff.star = 1;
    const c = m.clones();
    if (c.length !== 2 || !c.every((v) => Number.isFinite(v.x + v.y))) wrong++;
  }
  check(!wrong, 'it works right on the lines too' + (wrong ? ' (' + wrong + ' places do not)' : ''));
}

console.log('on the other screen:');
{
  const { m, d, f, k } = match('juancho', 'chipi');
  m.give(f);
  m.meter = [1, 0];
  m.signature(f, 1, 0);
  m.meter = [1, 0];
  m.signature(d, 0, 0);
  run(m, 0.2);
  const s = JSON.parse(JSON.stringify(FS.Net.encode(m)));
  check(Array.isArray(s.tr) && s.p.some((a) => a[26] > 0), 'the copies and the scared keeper are in the picture');
  const q = match('juancho', 'chipi').m;
  q.net = { side: 1, seat: -1 };
  FS.Net.apply(q, s);
  const a = m.clones();
  const b = q.clones();
  check(a.length === b.length && q.players[m.players.indexOf(k)].scared > 0 && q.trip.p === q.players[m.players.indexOf(f)], 'and arrive there');
}
{
  const { m, f } = match('oscar', 'magic');
  m.give(f);
  m.meter[0] = 1;
  m.signature(f, 0, 0);
  run(m, 1.6);
  const s = JSON.parse(JSON.stringify(FS.Net.encode(m)));
  const q = match('oscar', 'magic').m;
  q.net = { side: 1, seat: -1 };
  FS.Net.apply(q, s);
  check(q.magic && q.magic.phase === 'aim' && q.magic.tu === m.magic.tu && !q.magic.mine, 'so does his view of the goal');
}

{
  // The kicker is on a phone: taps only count from that phone, for this very tap.
  const { m, f, d } = match('oscar', 'magic', { seats: [{ team: 0, col: 0, name: 'A', remote: true }, { team: 1, col: 1, name: 'B', remote: true }], room: true, humans: [0, 1] });
  clear(m, [f]);
  place(f, PW - 350, MID);
  if (m.seats[0].ctrl !== f) m.setCtrl(m.seats[0], f);
  m.give(f);
  m.meter[0] = 1;
  m.signature(f, 0, 0);
  const at = (what) => {
    const q = m.magic;
    for (let t = 0.3; t < 4; t += 0.005) if (what === 'aim' ? Math.abs(FS.magicAim(q, t) - q.tu) < q.tol / 3 : Math.abs(FS.magicBar(q, t) - 0.8) < 0.02) return t;
  };
  run(m, 5, () => m.magic.phase !== 'aim');
  const q = m.magic;
  m.netTap(1, q.id, at('aim'), null);
  m.netTap(0, q.id + 1, at('aim'), null);
  check(q.seat === 0 && q.ag === -1, 'nobody else can tap for them');
  m.netTap(0, q.id, at('aim'), null);
  check(q.ag === 1, 'their own tap counts, from their own clock');
  run(m, 5, () => m.magic.phase !== 'power');
  m.netTap(0, m.magic.id, 99, null);
  check(m.magic.pg === 0, 'a made-up time does not');
  void d;
}
{
  // The phone drops out in the middle: the computer finishes the trick.
  const { m, f } = match('oscar', 'magic', { seats: [{ team: 0, col: 0, name: 'A', remote: true }, { team: 1, col: 1, name: 'B', remote: true }], room: true, humans: [0, 1] });
  clear(m, [f]);
  if (m.seats[0].ctrl !== f) m.setCtrl(m.seats[0], f);
  m.give(f);
  m.meter[0] = 1;
  m.signature(f, 0, 0);
  run(m, 1.5);
  m.setAway(0, true);
  run(m, 12, () => !!m.magic);
  check(!m.magic, 'a phone that drops out in the middle does not stop the match');
}

console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
