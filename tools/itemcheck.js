'use strict';
// Headless check of the bubble shield, the beach ball, the banana trail and
// Kenta, and of which power-ups drop unless somebody chooses.
//   node tools/itemcheck.js
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const quiet = new Proxy({}, { get: () => () => {} });

const js = (f) => path.join(__dirname, '..', 'js', f);
for (const f of ['core.js', 'data.js']) require(js(f));
window.FS.Audio = quiet;
for (const f of ['game.js', 'ending.js', 'stars.js']) require(js(f));

const FS = window.FS;
const STEP = 1 / 120;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
// A match where nobody moves by himself: only what the test sets up happens.
function make() {
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [null, null], practice: { opp: 3 }, items: [] });
  for (const p of m.players) p.dummy = true;
  m.phase = 'play';
  m.fight = null;
  const [a, z] = [0, 1].map((t) => m.players.filter((p) => p.team === t && p.role !== 'gk'));
  // everybody out of the way, in the corners
  m.players.forEach((p, i) => Object.assign(p, { x: p.team ? 1000 : 60, y: 40 + i * 12, vx: 0, vy: 0 }));
  Object.assign(m.ball, { x: 60, y: 480, z: 0, vx: 0, vy: 0, vz: 0, owner: null });
  return { m, a: a[0], z: z[0] };
}
const make0 = () => new FS.Match({ venue: 'rio', teams: [0, 1], attract: true });
const at = (p, x, y) => Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, state: 'free' });
const run = (m, secs, f) => {
  for (let i = 0; i < secs * 120; i++) {
    m.update(STEP);
    if (f) f(i);
  }
};

console.log('which ones drop:');
{
  const on = FS.ITEM_KEYS.filter((k, i) => FS.ITEMS_ON & (1 << i));
  check(on.join() === 'fuego,turbo,gol,shield,playa,banana,kenta', 'unless somebody chooses: ' + on.join(', '));
  check(FS.ITEM_KEYS.slice(0, 7).join() === 'fuego,turbo,giant,hielo,gallina,gol,fist', 'the old ones keep their places, so saved choices still fit');
  check(FS.ITEM_KEYS.indexOf('chocochita') === 11 && !make0().itemKeys.includes('chocochita'), 'Chocochita is off, and stays away from a match that was told nothing');
}

console.log('the bubble shield:');
for (const shield of [true, false]) {
  const what = shield ? 'with it: ' : 'without: ';
  {
    const { m, a, z } = make();
    at(a, 500, 260);
    at(z, 520, 260);
    m.give(a);
    if (shield) m.applyItem('shield', a);
    Object.assign(z, { state: 'slide', st: 0.4, hit: false });
    m.slideCheck(z);
    check((m.ball.owner === a && a.state !== 'down') === shield, what + 'a slide tackle ' + (shield ? 'pops the bubble and he keeps the ball' : 'takes the ball'));
    if (shield) {
      z.hit = false;
      m.slideCheck(z);
      check(m.ball.owner === a, 'a second one straight after it still misses');
      run(m, 0.6);
      at(a, 500, 260);
      at(z, 520, 260);
      m.give(a);
      Object.assign(z, { state: 'slide', st: 0.4, hit: false });
      m.slideCheck(z);
      check(m.ball.owner !== a && a.state === 'down', 'and half a second later he is open to one: it takes a single hit');
    }
  }
  {
    const { m, a, z } = make();
    at(a, 500, 260);
    at(z, 530, 260);
    if (shield) m.applyItem('shield', a);
    Object.assign(z, { state: 'punch', st: 0.15, hit: false, dir: -1 });
    // the punch counts from 0.09 to 0.24 s after it starts
    for (let i = 0; i < 40 && !z.hit; i++) {
      z.st -= STEP;
      m.punchCheck(z);
    }
    check(z.hit && !m.fight === shield, what + 'a punch ' + (shield ? 'pops the bubble, no fight' : 'starts a fight'));
  }
  {
    const { m, a, z } = make();
    at(z, 600, 260);
    z.dummy = false; // a stand-in lets the ball through
    m.canStrike = () => false; // or he may volley the fireball first, which is fair but not what is asked here
    if (shield) m.applyItem('shield', z);
    Object.assign(m.ball, { x: 520, y: 260, z: 20, vx: 1100, vy: 0, vz: 0, shot: true, fire: true, lastTeam: 0, lastKicker: a, owner: null });
    let down = false;
    run(m, 0.3, () => (down = down || z.state === 'down'));
    check(down === !shield && !m.ball.fire, what + 'a fireball ' + (shield ? 'pops the bubble and goes out' : 'sends him flying and goes out'));
  }
}
{
  const { m, a } = make();
  m.applyItem('shield', a);
  run(m, 15.2);
  check(a.eff.shield <= 0, 'nobody hits him: it is gone after 15 seconds');
  m.applyItem('shield', a);
  check(m.knock(a, 2, 0, 0, true) === true && a.state === 'down', 'a lost fight puts him down, bubble or not');
}

console.log('the beach ball:');
{
  // The same shot with both balls: how long it takes, and how high it bounces.
  const shot = (beach) => {
    const { m, a } = make();
    if (beach) m.applyItem('playa', a);
    Object.assign(m.ball, { x: 400, y: 260, z: 200, vx: 0, vy: 0, vz: 0, owner: null });
    let land = 0;
    let up = 0;
    run(m, 3, (i) => {
      if (!land && m.ball.z <= 1) land = i / 120;
      else if (land && i / 120 < land + 1.2) up = Math.max(up, m.ball.z);
    });
    const { m: q, a: b } = make();
    at(b, 500, 260);
    q.give(b);
    if (beach) q.applyItem('playa', b);
    q.shoot(b, 0.6, 0, 0);
    return { land, up, sp: Math.hypot(q.ball.vx, q.ball.vy) };
  };
  const n = shot(false);
  const b = shot(true);
  check(b.land > n.land * 1.3, 'it falls slowly: ' + b.land.toFixed(2) + ' s from head height, an ordinary ball ' + n.land.toFixed(2) + ' s');
  check(b.up > n.up, 'it bounces higher: ' + b.up.toFixed(0) + ' against ' + n.up.toFixed(0));
  check(b.sp < n.sp * 0.9, 'a shot is slower: ' + b.sp.toFixed(0) + ' against ' + n.sp.toFixed(0));
  const { m, a } = make();
  m.applyItem('playa', a);
  run(m, 8.2);
  check(m.ball.beach <= 0, 'after 8 seconds it is an ordinary ball again');
  at(a, FS.PITCH.w - 250, 260); // close enough for a fireball
  m.give(a);
  m.applyItem('playa', a);
  m.applyItem('fuego', a);
  m.shoot(a, 0.8, 0, 0);
  check(m.ball.beach <= 0 && m.ball.fire, 'a fireball bursts it');
}
{
  // Passes must still arrive.
  let ok = 0;
  const N = 60;
  for (let i = 0; i < N; i++) {
    const { m, a } = make();
    const o = m.players.find((p) => p.team === 0 && p !== a && p.role !== 'gk');
    at(a, 350, 180 + (i % 5) * 40);
    at(o, 480 + (i % 6) * 60, 160 + (i % 7) * 35);
    m.give(a);
    m.applyItem('playa', a);
    m.pass(a, o);
    o.dummy = false;
    run(m, 2.5, () => {
      if (m.ball.owner === o) o.got = true;
    });
    ok += o.got ? 1 : 0;
  }
  check(ok >= N * 0.9, 'passes still arrive: ' + ok + ' of ' + N);
}

console.log('the banana trail:');
{
  const { m, a, z } = make();
  at(a, 300, 260);
  m.applyItem('banana', a);
  let most = 0;
  run(m, 6.2, () => {
    a.x += 0.6;
    most = Math.max(most, m.peels.length);
  });
  check(most === 3 && a.eff.banana <= 0, 'he drops three peels in six seconds (' + most + ')');
  check(m.peels.every((q, i, l) => !i || Math.abs(q.x - l[i - 1].x) > 60), 'spread out along the way he ran');
  const q = m.peels[m.peels.length - 1];
  at(a, q.x, q.y);
  run(m, 0.1);
  check(a.state !== 'down' && m.peels.includes(q), 'his own team walks over them');
  const gk = m.players.find((p) => p.team === 1 && p.role === 'gk');
  at(gk, q.x, q.y);
  m.stepPeels(STEP);
  check(gk.state !== 'down', 'a keeper never slips');
  at(gk, 1000, 40);
  at(z, q.x, q.y);
  z.z = 40;
  m.stepPeels(STEP);
  check(z.state !== 'down', 'jumping over one is safe');
  z.z = 0;
  m.give(z);
  m.stepPeels(STEP);
  check(z.state === 'down' && m.ball.owner !== z && !m.peels.includes(q), 'an opponent slips, loses the ball, and the peel is gone');
  let t = 0;
  run(m, 2, () => (t += z.state === 'down' ? STEP : 0));
  check(t > 0.4 && t < 1.2, 'he is up again after ' + t.toFixed(1) + ' s');
  run(m, 8);
  check(m.peels.length === 0, 'peels go away by themselves');
}

console.log('Chocochita:');
{
  const nap = () => {
    const q = make();
    at(q.a, 300, 260);
    at(q.z, 700, 300);
    q.m.napCat(500, 260);
    run(q.m, 1);
    return q;
  };
  const cat = (m) => m.items.find((i) => i.type === 'chocochita');
  {
    const { m, a, z } = nap();
    check(cat(m) && cat(m).z === 0 && !cat(m).up, 'she is asleep on the ground');
    m.give(a);
    at(a, 500, 260);
    let far = 0;
    let x = m.ball.x;
    run(m, 0.5, () => {
      far = Math.max(far, Math.abs(m.ball.x - x));
      x = m.ball.x;
    });
    check(m.ball.owner === z && a.dizzy > 0 && a.state !== 'down', 'he runs into her with the ball: a hairball, and the other team has it');
    check(far < 30, 'the ball travels there, it does not jump (' + far.toFixed(0) + ' at most in a step)');
    check(cat(m).up > 0, 'she is awake');
    m.give(a);
    run(m, 0.5);
    check(m.ball.owner === a, 'and does it only once');
    run(m, 1);
    check(!cat(m), 'then she is gone');
  }
  {
    const { m, a, z } = nap();
    const o = m.players.find((p) => p.team === 0 && p !== a && p.role !== 'gk');
    at(o, 200, 100);
    m.give(o);
    at(a, 500, 260);
    run(m, 0.5);
    check(m.ball.owner === z, 'without the ball: his team-mate loses it all the same');
  }
  {
    const { m, a, z } = nap();
    at(z, 500, 260);
    run(m, 0.5);
    check(m.ball.owner && m.ball.owner.team === 0, 'nobody has the ball: it goes to the other team, whichever that is');
    const q = nap();
    q.m.give(q.z);
    at(q.a, 500, 260);
    run(q.m, 0.5);
    check(q.m.ball.owner === q.z && cat(q.m).up > 0, 'they have it already: they keep it');
  }
  {
    const { m, a } = nap();
    m.give(a);
    at(a, 500, 260);
    a.z = 40;
    m.stepCat(cat(m), STEP);
    check(!cat(m).up && m.ball.owner === a, 'jumping over her is safe');
    a.z = 0;
    const gk = m.players.find((p) => p.team === 0 && p.role === 'gk');
    at(a, 300, 260);
    at(gk, 500, 260);
    m.stepCat(cat(m), STEP);
    check(!cat(m).up, 'keepers do not wake her');
    at(gk, 60, 40);
    at(a, 500, 260);
    Object.assign(m.ball, { owner: null, shot: true, lastTeam: 0, x: 900, y: 260 });
    m.stepCat(cat(m), STEP);
    check(!cat(m).up, 'nor does anybody while his team has a shot on its way');
    m.ball.shot = false;
    m.kickoff(0, false);
    check(!cat(m), 'she is off the pitch for a kick-off');
  }
  {
    const { m, a } = nap();
    m.applyItem('chocochita', a);
    m.applyItem('chocochita', a);
    check(m.items.length === 1 && Math.abs(m.items[0].x - a.x) === 120, 'handed out in practice she lies down in front of him, and there is only one of her');
    let near = 1e9;
    for (let i = 0; i < 40; i++) {
      const q = make().m;
      q.itemKeys = ['chocochita'];
      q.itemT = 0;
      q.stepItems(STEP);
      q.itemT = 0;
      q.stepItems(STEP);
      if (q.items.length !== 1) near = -1;
      else near = Math.min(near, ...q.players.map((p) => Math.hypot(p.x - q.items[0].x, p.y - q.items[0].y)));
    }
    check(near > 120, 'by herself she lies down away from everybody (' + near.toFixed(0) + ' at least)');
  }
  {
    // Whole matches between computers: they walk around her, mostly, and nothing breaks.
    let naps = 0;
    let woken = 0;
    let lost = 0;
    let bad = 0;
    for (let i = 0; i < 6; i++) {
      const m = new FS.Match({ venue: 'rio', teams: [0, 1], duration: 150, items: ['chocochita'], ending: 'draw' });
      const nap0 = m.napCat;
      m.napCat = function (...q) {
        const ok = nap0.apply(this, q);
        if (ok) naps++;
        return ok;
      };
      const wake = m.wakeCat;
      m.wakeCat = function (it, p) {
        const mine = !!m.ball.owner && m.ball.owner.team === p.team;
        const ok = wake.call(this, it, p);
        if (ok) {
          woken++;
          if (mine) lost++;
          if (!m.ball.owner ? m.ball.lastTeam === p.team : m.ball.owner.team === p.team) bad++;
        }
        return ok;
      };
      for (let k = 0; k < 120 * 400 && !m.done; k++) m.update(STEP);
      if (!m.done || !Number.isFinite(m.ball.x)) bad++;
    }
    check(naps > 30 && !bad, 'six whole matches: ' + naps + ' naps, woken ' + woken + ' times, ' + lost + ' of them cost a team the ball');
    check(woken < naps * 0.5, 'computer players mostly let her sleep');
  }
}

console.log('Kenta:');
{
  const dog = () => {
    const q = make();
    at(q.a, 300, 260);
    at(q.z, 700, 260);
    return q;
  };
  {
    const { m, a, z } = dog();
    m.give(z);
    m.applyItem('kenta', a);
    let took = 0;
    let back = 0;
    run(m, 6, (i) => {
      if (!took && m.carried(0)) took = i / 120;
      if (took && !back && m.ball.owner === a) back = i / 120;
    });
    check(took > 0.5 && back > took, 'he takes it off an opponent 400 away after ' + took.toFixed(1) + ' s and brings it back after ' + back.toFixed(1) + ' s');
    check(z.state !== 'down', 'and hurts nobody');
    check(m.ball.owner === a && !m.dog, 'then he is off the pitch, and the ball stays');
  }
  {
    const { m, a, z } = dog();
    Object.assign(m.ball, { x: 640, y: 120 });
    m.applyItem('kenta', a);
    run(m, 1.6);
    check(m.carried(0), 'a loose ball he picks up');
    at(z, m.dog.x, m.dog.y);
    check(!m.canStrike(z), 'nobody can volley it out of his mouth');
    m.applyItem('kenta', z);
    check(m.carried(1) && !m.carried(0), 'an opponent who calls him then has him, ball and all');
    z.x = 900;
    run(m, 3);
    check(m.ball.owner === z, 'and gets it');
  }
  {
    const { m, a, z } = dog();
    const k = m.players.find((p) => p.team === 1 && p.role === 'gk');
    at(k, FS.PITCH.w - 40, 260);
    m.applyItem('kenta', a);
    let near = 1e9;
    let had = false;
    run(m, 6, () => {
      m.give(k);
      if (m.dog) near = Math.min(near, Math.hypot(m.dog.x - k.x, m.dog.y - k.y));
      had = had || m.carried();
    });
    check(!had && near > FS.Match.KEEPER.zone, 'the keeper with the ball he leaves alone, and stays ' + near.toFixed(0) + ' away');
    const o = m.players.find((p) => p.team === 0 && p !== a && p.role !== 'gk');
    at(o, 420, 300);
    m.dog = null;
    m.give(o);
    m.applyItem('kenta', a);
    run(m, 5);
    check(m.ball.owner === o, 'he does not take it off his own team');
    m.give(z);
    Object.assign(z, { x: m.dog.x + 5, y: m.dog.y });
    m.ball.x = z.x;
    m.ball.y = z.y;
    z.trick = FS.Match.TRICK.ROULETTE;
    check(!m.dogTakes(m.dog) && m.dog.wait > 0, 'a skill move beats him for a moment');
    z.trick = 0;
    m.dog.t = 0;
    run(m, 1);
    check(m.carried(0), 'but only for a moment');
  }
  {
    const { m, a } = dog();
    m.applyItem('kenta', a);
    m.applyItem('playa', a);
    Object.assign(m.ball, { x: 420, y: 260 });
    run(m, 1);
    check(m.ball.beach <= 0, 'his teeth burst the beach ball');
  }
  {
    // Everybody on the floor: he cannot give it to anyone.
    const { m, a } = dog();
    m.applyItem('kenta', a);
    Object.assign(m.ball, { x: 420, y: 260 });
    let held = 0;
    run(m, 14, () => {
      for (const p of m.players) if (p.team === 0 && p.role !== 'gk') Object.assign(p, { state: 'down', st: 1 });
      if (m.carried()) held += STEP;
    });
    check(held < 7.3 && !m.dog && !m.ball.owner, 'he never keeps it longer than ' + held.toFixed(1) + ' s');
  }
  {
    const { m, a, z } = dog();
    m.applyItem('kenta', a);
    Object.assign(m.ball, { x: 420, y: 260 });
    run(m, 0.6);
    check(m.carried(0), 'he has it when the whistle goes');
    m.kickoff(1, false);
    check(!m.dog && m.ball.owner && m.ball.owner.team === 1, 'a kick-off sends him home');
    void z;
  }
}

console.log('real matches, only the four new ones:');
{
  const n = { taken: 0, pop: 0, slip: 0, good: 0, dogs: 0 };
  let broke = 0;
  const N = 8;
  for (let i = 0; i < N; i++) {
    const m = new FS.Match({ venue: Object.keys(FS.VENUES)[i % 4], teams: [0, 1], attract: true, duration: 150, items: ['shield', 'playa', 'banana', 'kenta'] });
    const say = m.say.bind(m);
    m.say = (s, ...r) => {
      if (s === 'POP!') n.pop++;
      if (s === 'SLIP!') n.slip++;
      if (s === 'GOOD DOG!') n.good++;
      say(s, ...r);
    };
    const apply = m.applyItem.bind(m);
    m.applyItem = (k, p) => {
      n.taken++;
      if (k === 'kenta') n.dogs++;
      apply(k, p);
    };
    let left = 120 * 900;
    while (!m.done && left-- > 0) {
      m.update(STEP);
      if (![m.ball.x, m.ball.y, m.ball.z].every(Number.isFinite) || m.players.some((p) => !Number.isFinite(p.x + p.y + p.z))) {
        broke++;
        break;
      }
    }
    if (left <= 0) broke++;
  }
  check(!broke, N + ' matches end, no broken numbers');
  check(n.good > 0, 'Kenta brings a ball back ' + n.good + ' of the ' + n.dogs + ' times he is called');
  check(n.taken > N && n.pop > 0 && n.slip > 0, 'a match has ' + (n.taken / N).toFixed(1) + ' power-ups, ' + (n.pop / N).toFixed(1) + ' pops and ' + (n.slip / N).toFixed(1) + ' slips');
}

console.log(bad ? '\nFAILED: ' + bad : '\nOK');
process.exit(bad ? 1 : 0);
