'use strict';
// Headless check of the two stars whose specials have rules of their own:
// Oscar Alba (OSCARZILLA) and Migueldinho (TRUENO 21, Lucky 21).
//   node tools/specialcheck.js
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
require(js('game.js'));
require(js('stars.js'));
require(js('legends.js'));
require(js('ending.js'));
require(js('draft.js'));
require(js('net.js'));

const FS = window.FS;
const STEP = 1 / 120;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const id = (k) => FS.STARS.findIndex((s) => s.id === k);
const PW = FS.PITCH.w;
const MID = FS.PITCH.h / 2;

// A star match already under way. Team 0 has both of them; nobody is human unless asked.
function match(humans) {
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: humans || [null, null], duration: 240, squads: [[id('arana'), id('oscar'), id('migue'), id('kyky')], [id('loco'), id('bala'), id('rei'), id('diez')]], items: [] });
  let n = 0;
  while (m.phase !== 'play' && n++ < 2000) m.update(STEP);
  const by = (name) => m.players.find((p) => p.name === name);
  return { m, osc: by('Oscar Alba'), mig: by('Migueldinho'), keeper: by('El Loco'), def: by('Hombre Bala'), fwd: by('O Rei'), other: by('El Diez') };
}
const run = (m, secs, each) => {
  for (let i = 0; i < secs * 120; i++) {
    if (each && each(i) === false) return;
    m.update(STEP);
  }
};
const place = (p, x, y) => Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'free', noBallT: 0, dizzy: 0, frozen: 0, trick: 0 });

console.log('the cards:');
{
  const o = FS.STARS[id('oscar')];
  const g = FS.STARS[id('migue')];
  check(o && o.pos === 'def' && o.num === 3 && o.hair === 'mane', 'Oscar Alba: defender, number 3, the big hair');
  check(g && g.pos === 'fwd' && g.num === 21, 'Migueldinho: forward, number 21');
  check(o && g && o.price === g.price, 'they cost the same ($' + o.price + ')');
  check(new Set(FS.STARS.map((s) => s.id)).size === FS.STARS.length, 'no two stars share an id');
  const order = FS.STARS.map((s) => ['gk', 'def', 'fwd'].indexOf(s.pos));
  check(order.every((v, i) => !i || v >= order[i - 1]), 'keepers, then defenders, then forwards');
}

{
  const D = FS.Draft;
  const d = D.fresh(true);
  d.hold = 0;
  const dear = FS.STARS.filter((s, i) => !D.can(d, i)).map((s) => s.n);
  check(!dear.length, 'the first pick of a cash draft can be anyone' + (dear.length ? ', but not ' + dear.join(', ') : ''));
  const g = FS.STARS.filter((s) => s.pos === 'gk').map((s) => s.price);
  check(g.every((v) => v === g[0]), 'the three keepers cost the same ($' + g[0] + ')');
}

console.log('OSCARZILLA:');
{
  let { m, osc, fwd } = match();
  m.meter[0] = 0.5;
  place(osc, 400, 250);
  check(!m.canSignature(osc), 'not without a full star meter');
  m.meter[0] = 1;
  check(m.canSignature(osc), 'with one, any time: no ball and nobody near needed');
  place(fwd, 520, 250);
  fwd.dummy = true; // he stands still, so the chase always ends the same way
  m.give(fwd);
  check(m.signature(osc, 0, 0) && osc.eff.star > 4.9 && osc.eff.giant > 4.9 && m.meter[0] === 0, 'he grows for 5 seconds and it empties the meter');
  // Left to himself, he goes and gets the ball.
  let took = -1;
  run(m, 3, (i) => {
    if (m.ball.owner === osc) {
      took = i / 120;
      return false;
    }
  });
  check(took >= 0, 'by himself he runs down the man with the ball and takes it (' + took.toFixed(2) + ' s)');
  check(fwd.state === 'down', 'and that man is on the floor');

  // Everyone he touches goes over, ball or no ball. Keepers are left alone.
  const t = match();
  m = t.m;
  osc = t.osc;
  m.meter[0] = 1;
  place(osc, 400, 250);
  place(t.other, 430, 260);
  place(t.keeper, 400, 285);
  m.signature(osc, 0, 0);
  run(m, 0.1);
  check(t.other.state === 'down' && t.keeper.state !== 'down', 'a bystander goes flying, a keeper does not');

  // Five seconds of his own play: a fight or a kick-off stops the clock for
  // everyone, and time in the sin bin does not count, as for any power-up.
  let played = 0;
  run(m, 40, () => {
    if (osc.eff.star <= 0 && osc.eff.giant <= 0) return false;
    if (!m.fight && m.phase !== 'kickoff' && osc.state !== 'bin') played += STEP;
  });
  check(played > 4.5 && played < 5.5, 'it wears off after 5 seconds on the pitch (' + played.toFixed(1) + ' s here)');

  // The price of it.
  {
    const q = match();
    q.m.meter[0] = 1;
    place(q.osc, 400, 250);
    for (const p of q.m.players) if (p !== q.osc) p.dummy = true;
    q.m.give(q.osc);
    q.m.signature(q.osc, 0, 0);
    q.osc.dummy = true;
    q.osc.eff.star = q.osc.eff.giant = 0.02;
    run(q.m, 0.1);
    check(q.osc.dizzy > 1.5 && q.osc.eff.giant <= 0 && q.m.ball.owner !== q.osc, 'then he is small again, dizzy, and has dropped the ball');
    const r = match();
    r.m.meter[0] = 1;
    place(r.osc, 900, 250);
    r.m.give(r.osc);
    r.m.signature(r.osc, 0, 0);
    r.m.shoot(r.osc, 0.8, 0.9, 0, false);
    check(!r.m.isSpecial(), 'his shot is an ordinary one, so the keeper is not surprised');
  }

  // The CPU saves it for when they come at him.
  const c = match();
  c.m.meter[0] = 1;
  place(c.osc, 300, 250);
  place(c.fwd, 900, 250);
  c.m.give(c.fwd);
  let far = 0;
  for (let i = 0; i < 2000; i++) if (c.m.aiSignature(c.osc, 1)) far++;
  check(far === 0, 'the CPU does not waste it when the ball is far away');
  place(c.fwd, 420, 250);
  c.m.give(c.fwd);
  let used = false;
  for (let i = 0; i < 200 && !used; i++) used = c.m.aiSignature(c.osc, 1);
  check(used, 'and uses it when they bring the ball near him');
}

console.log('Oscar never tires:');
{
  const drain = (name) => {
    const t = match();
    const p = t.m.players.find((q) => q.name === name);
    p.stamina = 1;
    p.tired = false;
    let n = 0;
    while (!p.tired && n < 120 * 30) {
      p.sprint = true;
      p.ix = 1;
      t.m.speedOf(p, STEP);
      n++;
    }
    return n / 120;
  };
  const a = drain('Kyky');
  const b = drain('Oscar Alba');
  check(b > a * 2.5, 'he sprints ' + b.toFixed(1) + ' s before tiring, Kyky ' + a.toFixed(1) + ' s');
}

console.log('TRUENO 21:');
{
  const rnd = Math.random;
  // One shot from the middle, with a defender standing in its way and the dice fixed.
  const shot = (dice, setup) => {
    const t = match();
    const { m, mig, keeper, def } = t;
    m.players.forEach((p) => p.team === 1 && p.role !== 'gk' && place(p, 250, 420));
    place(mig, PW - 380, MID);
    m.give(mig);
    m.meter[0] = 1;
    if (setup) setup(t);
    const ok = m.signature(mig, 0, 0);
    let big = 0;
    let zapped = false;
    let carried = false;
    const say = m.say;
    m.say = function (txt, ...a) {
      if (/KEEPER WITH IT/.test(txt)) carried = true;
      say.call(m, txt, ...a);
    };
    if (dice >= 0) Math.random = () => dice;
    let i = 0;
    for (; i < 120 * 4 && m.phase === 'play'; i++) {
      m.update(STEP);
      if (m.ball.mega > 0) {
        big = Math.max(big, FS.megaSize(m.ball.mega));
        // Stand the keeper right in front of it, so he always gets a hand to it.
        if (dice >= 0 && m.ball.x > PW - 200) Object.assign(keeper, { y: m.ball.y, state: keeper.state === 'down' ? 'down' : 'free' });
      }
      if (def.state === 'down') zapped = true;
    }
    Math.random = rnd;
    return { t, ok, big, zapped, carried, goal: m.phase === 'goal', star: m.goalInfo && m.goalInfo.star, megaInNet: m.ball.mega };
  };
  let r = shot(0.2, (t) => place(t.def, PW - 200, MID + 4));
  check(r.ok, 'with the ball and a full meter he can use it');
  check(r.big > 2.8, 'the ball grows to ' + r.big.toFixed(1) + ' times its size');
  check(r.zapped, 'a defender in its path is knocked over');
  check(r.carried && r.goal && r.star === 'TRUENO 21', 'the keeper gets a hand to it and is carried into the net: a star goal');
  check(r.megaInNet > 0, 'it stays huge in the net');
  // Kick-off puts everything back.
  const m = r.t.m;
  run(m, 14, () => m.phase !== 'kickoff' && m.phase !== 'play');
  check(m.ball.mega === 0, 'and is a normal ball again at kick-off (' + m.phase + ')');

  r = shot(0.8);
  check(!r.carried, 'the other half of the time he keeps it out');
  r = shot(0.2, (t) => (t.keeper.eff.star = 3));
  check(!r.carried, 'a keeper in the middle of his own special is never carried');

  // Plain numbers: how often it scores against a keeper left to himself.
  let goals = 0;
  const N = 300;
  for (let i = 0; i < N; i++) if (shot(-1).goal) goals++;
  Math.random = rnd;
  console.log('          against a keeper playing normally it scores ' + Math.round((goals / N) * 100) + '% from 380 away');
}

console.log('Lucky 21:');
{
  const fires = (name, power) => {
    const t = match();
    const p = t.m.players.find((q) => q.name === name);
    let fire = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      t.m.phase = 'play';
      place(p, PW - 400, MID);
      t.m.give(p);
      t.m.shoot(p, power, 0, 0, false);
      if (t.m.ball.fire) fire++;
    }
    return fire / N;
  };
  const a = fires('Migueldinho', 0.8);
  check(Math.abs(a - 0.21) < 0.03, Math.round(a * 100) + '% of his shots let go in the green catch fire');
  check(fires('Kyky', 0.8) === 0, "nobody else's do");
  check(fires('Migueldinho', 0.5) === 0 && fires('Migueldinho', 0.97) === 0, 'not a shot short of the green or in the red');
  check(fires('Migueldinho', 0.05) === 0, 'and never a chip');
}

console.log('cash draft:');
{
  // Our side wants both of them; the other side is mean and takes the cheapest every time.
  const D = FS.Draft;
  const d = D.fresh(true);
  const want = [id('oscar'), id('migue')];
  let stuck = false;
  while (!D.over(d) && !stuck) {
    d.hold = 0;
    const can = FS.STARS.map((s, i) => i).filter((i) => D.can(d, i)).sort((a, b) => FS.STARS[a].price - FS.STARS[b].price);
    const w = D.side(d) === 0 ? want.find((i) => can.includes(i)) : undefined;
    if (can.length) D.pick(d, w !== undefined ? w : can[0]);
    else stuck = true;
  }
  check(!stuck && want.every((i) => d.squads[0].includes(i)), 'one team can buy both and still fill its squad ($' + D.money(d, 0) + ' left)');
}

console.log('online:');
{
  const a = match().m;
  const b = match().m;
  a.net = b.net = { side: 0 };
  a.ball.mega = 0.25;
  a.ball.owner = null;
  FS.Net.apply(b, JSON.parse(JSON.stringify(FS.Net.encode(a, false))));
  check(Math.abs(b.ball.mega - 0.25) < 0.01, "the ball's size reaches the other screen");
  a.ball.mega = 0;
  FS.Net.apply(b, JSON.parse(JSON.stringify(FS.Net.encode(a, false))));
  check(b.ball.mega === 0, 'and so does its end');
}

console.log(bad ? 'FAILED: ' + bad : 'OK');
process.exit(bad ? 1 : 0);
