'use strict';
// Headless check of the Legend powers (js/powers.js).
//   1. every act x effect x size x drawback plays without breaking a match
//   2. each effect does what L.describe says, and the protections hold
//   3. thrown things reach an online guest and a replay
//   4. balance: Legends with the same budget and different powers, CPU against
//      CPU in parallel processes for about 40 seconds
//   node tools/powercheck.js [seconds of balance, 0 to skip]
const path = require('path');
const { fork } = require('child_process');
const os = require('os');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game.js', 'stars.js', 'legends.js', 'powers.js', 'ending.js', 'net.js', 'replay.js']) require(js(f));
const FS = window.FS;
const L = FS.Legends;
const STEP = 1 / 120;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const ACTS = Object.keys(L.ACTS);
const FX = Object.keys(L.FX);
const COSTS = Object.keys(L.COSTS);

const power = (o) => L.cleanPower(Object.assign({ name: 'TEST', shout: 'HA!', icon: '🩴', color: '#ff7ad9' }, o));
const anyPower = () => power({ act: pick(ACTS), fx: pick(FX), size: 1 + Math.floor(Math.random() * 3), cost: pick(COSTS) });
const legend = (w, build, perk) => L.clean({ n: 'Test', pos: 'fwd', perk, power: w, stats: L.build(build, w) });

// Two squads with a Legend each and stars round them.
function squads() {
  const of = (pos) => FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos === pos).sort(() => Math.random() - 0.5);
  const g = of('gk');
  const d = of('def');
  const f = of('fwd');
  return [[g[0], d[0], FS.LEGEND, f[0]], [g[1], d[1], FS.LEGEND + 1, f[1]]];
}
function match(a, b, more) {
  L.enter(a, b);
  return new FS.Match(Object.assign({ venue: pick(FS.VENUE_ORDER), teams: [0, 1], attract: true, squads: squads(), duration: 150 }, more));
}
// Stars who never knock anyone over, so a long spell out is the powers' doing.
function calm() {
  const id = (n) => FS.STARS.findIndex((s) => s.id === n);
  const fwd = ['rei', 'diez', 'pulga', 'bicho', 'kyky', 'rainha', 'becks'].map(id).sort(() => Math.random() - 0.5);
  return [[0, FS.LEGEND, fwd[0], fwd[1]], [1, FS.LEGEND + 1, fwd[2], fwd[3]]];
}
const finite = (m) => Number.isFinite(m.ball.x + m.ball.y + m.ball.z + m.meter[0] + m.meter[1] + m.players.reduce((s, p) => s + p.x + p.y + p.z + p.vx + p.vy + p.stamina, 0) + m.throws.reduce((s, t) => s + t.x + t.y + t.vx + t.vy, 0));

// ------------------------------------------------------------ balance worker
function balance(seconds) {
  const out = { matches: 0, goals: 0, win: {}, use: {}, bad: [] };
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const w = [anyPower(), anyPower()];
    const build = pick(L.BUILDS);
    const perk = pick(Object.keys(L.PERKS));
    const m = match(legend(w[0], build, perk), legend(w[1], build, perk));
    const use = (p) => (out.use[p.sig.w.act] || (out.use[p.sig.w.act] = { used: 0, scored: 0 }));
    const sig = m.signature;
    m.signature = function (p, x, y) {
      const ok = sig.call(m, p, x, y);
      if (ok && p.sig.k === 'legend') use(p).used++;
      return ok;
    };
    const sg = m.scoreGoal;
    m.scoreGoal = function (side) {
      const k = m.ball.lastKicker;
      sg.call(m, side);
      if (m.goalInfo.star && k.sig.k === 'legend') use(k).scored++;
    };
    let steps = 0;
    while (!m.done && steps++ < 120 * 900) {
      m.update(STEP);
      if (steps % 120 === 0 && !finite(m)) {
        out.bad.push('NaN');
        break;
      }
    }
    if (!m.done) out.bad.push('a balance match never finished');
    out.matches++;
    out.goals += m.score[0] + m.score[1];
    for (const t of [0, 1]) {
      const d = m.score[t] - m.score[1 - t];
      for (const k of ['act', 'fx', 'size', 'cost']) {
        if (w[t][k] === w[1 - t][k]) continue;
        const key = k + ' ' + w[t][k];
        const r = out.win[key] || (out.win[key] = [0, 0]);
        r[0] += d > 0 ? 1 : d < 0 ? 0 : 0.5;
        r[1]++;
      }
    }
  }
  return out;
}

if (process.argv[2] === 'worker') {
  process.send(balance(Number(process.argv[3])), () => process.exit(0));
  return;
}

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  if (!yes) console.log('  FAIL  ' + what + (more === undefined ? '' : ': ' + JSON.stringify(more)));
  else console.log('  ok    ' + what);
}

// The balance matches play in other processes while the checks below run here.
const seconds = process.argv[2] === undefined ? 40 : Number(process.argv[2]);
const jobs = seconds ? Math.max(1, Math.min(16, os.cpus().length - 2)) : 0;
const workers = Array.from({ length: jobs }, () => fork(__filename, ['worker', String(seconds)]));

// ------------------------------------------------------------ 1. every mix
function everyMix() {
  const problems = new Set();
  const used = {};
  let n = 0;
  let longest = 0;
  for (const act of ACTS) for (const fx of FX) for (const size of [1, 2, 3]) for (const cost of COSTS) {
    const w = power({ act, fx, size, cost });
    const tag = [act, fx, size, cost].join(' ');
    const back = (p) => Object.assign(legend(p, pick(L.BUILDS), 'speed'), { pos: 'def' });
    const two = [back(w), back(anyPower())];
    L.enter(...two);
    const m = match(...two, { squads: calm(), duration: 40, items: [], ending: n % 7 === 0 ? 'pens' : 'draw', attract: n % 3 !== 0 });
    n++;
    const sig = m.signature;
    m.signature = function (p, x, y) {
      const r = sig.call(m, p, x, y);
      if (r && p.sig.k === 'legend') used[p.sig.w.act] = (used[p.sig.w.act] || 0) + 1;
      return r;
    };
    const out = m.players.map(() => 0);
    let steps = 0;
    try {
      while (!m.done && steps < 120 * 400) {
        m.update(STEP);
        steps++;
        // Plenty of goes at it.
        if (steps % 360 === 0 && !m.pens && m.phase === 'play') m.meter[0] = m.meter[1] = 1;
        if (!m.fight && m.phase === 'play') {
          m.players.forEach((p, i) => {
            out[i] = p.frozen > 0 || p.state === 'down' ? out[i] + STEP : 0;
            longest = Math.max(longest, out[i]);
          });
        }
        if (steps % 30 === 0 && !finite(m)) {
          problems.add('NaN with ' + tag);
          break;
        }
      }
    } catch (e) {
      problems.add(tag + ': ' + e.stack.split('\n').slice(0, 3).join(' '));
    }
    if (!m.done) problems.add('never finished with ' + tag);
    if (m.throws.length > 9) problems.add('things piling up with ' + tag);
  }
  ok(n + ' mixes play to the end with no errors or NaN', !problems.size, [...problems].slice(0, 6));
  ok('the CPU used every act', ACTS.every((a) => used[a] > 0), used);
  // A fight loser is down for 2.5 by itself.
  ok('powers leave nobody out of it for long (longest ' + longest.toFixed(1) + 's)', longest < 4.5);
  ok('no effect lasts more than 2.5s (dizzy still moves)', ['knock', 'freeze', 'fool', 'push'].every((f) => FS.Powers.LAST[f].every((t) => t <= 2.5)) && FS.Powers.LAST.dizzy.every((t) => t <= 3.5));
}

// ------------------------------------------------------------ 2. what they do
// A still pitch: the Legend in the middle with the ball, everyone else a dummy.
function stage(o, more) {
  const w = power(o);
  const m = match(legend(w, 'striker', 'speed'), legend(power({ act: 'blast' }), 'engine', 'speed'), Object.assign({ attract: false, duration: 600 }, more));
  m.phase = 'play';
  const p = m.players.find((q) => q.team === 0 && q.sig.k === 'legend');
  const foes = m.players.filter((q) => q.team === 1 && q.role !== 'gk');
  for (const q of m.players) q.dummy = true;
  const put = (q, x, y) => {
    q.x = x; q.y = y; q.vx = q.vy = 0; q.spot = null;
  };
  const mid = FS.PITCH.h / 2;
  for (const q of m.players) if (q.team === 0 && q !== p && q.role !== 'gk') put(q, 100, 40 + q.num * 8);
  put(p, 600, mid);
  put(foes[0], 700, mid);
  put(foes[1], 800, mid + 130);
  put(foes[2], 1500, mid - 200);
  m.give(p);
  m.meter = [1, 1];
  return { m, p, foes, put, mid, w, keeper: m.players.find((q) => q.team === 1 && q.role === 'gk') };
}
const run = (m, seconds) => {
  for (let i = 0; i < seconds / STEP; i++) m.update(STEP);
};
const got = (o, fx) => (fx === 'knock' ? o.state === 'down' : fx === 'freeze' ? o.frozen > 0 : fx === 'dizzy' ? o.dizzy > 0 : fx === 'fool' ? o.fooled > 0 : o.shoveT > 0);
const touched = (o) => ['knock', 'freeze', 'dizzy', 'fool', 'push'].some((f) => got(o, f));

function units() {
  for (const fx of FX) {
    const s = stage({ act: 'blast', fx, size: 1 });
    const x = s.foes[0].x;
    ok('blast ' + fx + ' can be used', s.m.signature(s.p, 0, 0));
    run(s.m, 0.1);
    const hit = got(s.foes[0], fx);
    run(s.m, 1);
    ok('blast ' + fx + ': near ones get it, far ones and the keeper do not', hit && !touched(s.foes[2]) && !touched(s.keeper));
    if (fx === 'push') ok('push really moves him, standing', s.foes[0].x > x + 100 && s.foes[0].state === 'free', s.foes[0].x - x);
  }
  {
    const s = stage({ act: 'blast', fx: 'freeze', size: 3 });
    s.foes[0].eff.giant = 5;
    s.foes[1].state = 'down';
    s.foes[1].st = 3;
    s.m.bin(s.foes[2], 30);
    s.m.signature(s.p, 0, 0);
    ok('giants, the fallen and the sin bin are left alone', !(s.foes[0].frozen > 0) && !(s.foes[1].frozen > 0) && !(s.foes[2].frozen > 0));
  }
  for (const size of [1, 3]) {
    const s = stage({ act: 'wave', fx: 'freeze', size });
    s.m.signature(s.p, 0, 0);
    ok('wave size ' + size + ' gets the whole team but the keeper', s.foes.every((o) => o.frozen > 0) && !(s.keeper.frozen > 0));
  }
  for (const fx of FX) {
    const s = stage({ act: 'throw', fx, size: 3 });
    s.m.signature(s.p, 0, 0);
    ok('throw ' + fx + ' size ' + s.w.size + ' throws ' + (s.w.size === 3 ? 'three' : 'one'), s.m.throws.length === (s.w.size === 3 ? 3 : 1), s.m.throws.length);
    const hit = new Set();
    for (let i = 0; i < 300; i++) {
      s.m.update(STEP);
      for (const o of s.foes) if (got(o, fx)) hit.add(o);
    }
    ok('and they find people', hit.size >= (s.w.size === 3 ? 2 : 1) && !s.m.throws.length, hit.size);
  }
  {
    const s = stage({ act: 'throw', fx: 'knock', size: 1 });
    s.foes[1].x = s.foes[2].x = 100;
    s.m.signature(s.p, 0, 0);
    s.foes[0].z = 90;
    for (let i = 0; i < 60; i++) {
      s.foes[0].z = 90;
      s.foes[0].vz = 0;
      s.m.update(STEP);
    }
    ok('a jump clears a thrown thing', s.foes[0].state !== 'down');
  }
  // The bubble shield takes one hit of any kind, and he keeps the ball.
  for (const act of ['blast', 'wave', 'throw', 'dash', 'grow', 'pull']) for (const fx of FX) {
    const s = stage({ act, fx, size: 1 });
    const o = s.foes[0];
    o.x = act === 'dash' || act === 'grow' ? 635 : 700;
    s.foes[1].x = s.foes[2].x = 1000;
    const his = act === 'dash' ? s.p : o; // DASH is used with the ball
    s.m.give(his);
    o.eff.shield = 9;
    s.m.signature(s.p, 0, 0);
    let popped = false;
    for (let i = 0; i < 90 && !popped; i++) {
      s.m.update(STEP);
      popped = !(o.eff.shield > 0);
    }
    if (!popped || touched(o) || s.m.ball.owner !== his) ok('a bubble shield takes ' + act + ' ' + fx, false, [popped, touched(o), s.m.ball.owner === his]);
  }
  ok('a bubble shield takes the first hit of every power', true);
  {
    // A bigger pitch (more people): a thrown thing still flies past the old edge.
    const s = stage({ act: 'throw', fx: 'knock', size: 1 }, { size: 1.2 });
    s.put(s.p, FS.PITCH.w - 150, s.mid);
    s.foes.forEach((o, i) => s.put(o, FS.PITCH.w - 20, i ? 60 + i * 20 : s.mid));
    s.m.signature(s.p, 0, 0);
    s.m.throws[0].x = 1300;
    s.m.update(STEP);
    ok('the powers know a bigger pitch', FS.PITCH.w === 1500 && s.m.throws.length === 1, [FS.PITCH.w, s.m.throws.length]);
    FS.setPitch(1);
  }
  for (const act of ['dash', 'grow']) {
    const s = stage({ act, fx: 'freeze', size: 1 });
    s.foes[0].x = 635;
    s.m.give(s.foes[0]);
    if (act === 'dash') s.m.give(s.p);
    ok(act + ' starts', s.m.signature(s.p, 0, 0) && s.p.eff.star > 0 && (act === 'grow') === s.p.eff.giant > 0);
    run(s.m, 0.1);
    ok(act + ': whoever he touches gets the effect, not a knock', s.foes[0].frozen > 0 && s.foes[0].state !== 'down' && !(s.foes[2].frozen > 0));
    ok(act + ': and the ball is his', s.m.ball.owner === s.p);
    ok(act + ': no second go while it runs', ((s.m.meter[0] = 1), !s.m.canSignature(s.p)));
    run(s.m, 8);
    ok(act + ' ends', !(s.p.eff.star > 0) && !(s.p.eff.giant > 0) && !s.p.powRun);
  }
  {
    const s = stage({ act: 'pull', fx: 'dizzy', size: 1 });
    ok('the magnet needs an opponent with the ball', !s.m.canSignature(s.p));
    s.m.give(s.foes[0]);
    ok('pull works on a near one', s.m.signature(s.p, 0, 0));
    ok('the ball is his and the other is dizzy', s.m.ball.owner === s.p && s.foes[0].dizzy > 0 && s.m.rings.length === 1);
    const far = stage({ act: 'pull', fx: 'dizzy', size: 1 });
    far.m.give(far.foes[2]);
    ok('not from too far', !far.m.canSignature(far.p));
  }
  for (const fx of FX) {
    const s = stage({ act: 'shot', fx, size: 1 });
    s.foes[1].x = 100;
    ok('shot ' + fx + ' winds up', s.m.signature(s.p, 0, 0) && s.p.trick === FS.Match.TRICK.SPECIAL);
    s.foes[0].y = s.mid + 20;
    s.foes[0].x = 760;
    let hit = false;
    for (let i = 0; i < 240; i++) {
      s.m.update(STEP);
      if (got(s.foes[0], fx)) hit = true;
    }
    ok('and gets the one by its path', hit);
  }
  {
    let n = 0;
    for (let i = 0; i < 40 && !n; i++) {
      const s = stage({ act: 'shot', fx: 'push', size: 2 });
      s.put(s.keeper, 100, 40);
      s.m.signature(s.p, 0, 0);
      for (let k = 0; k < 600 && s.m.phase === 'play'; k++) s.m.update(STEP);
      if (s.m.phase === 'goal' && s.m.goalInfo.star === 'TEST') n++;
    }
    ok('a goal from the super shot is a star goal', n === 1);
    const s = stage({ act: 'blast', fx: 'push', size: 1 });
    s.m.signature(s.p, 0, 0);
    s.m.scoreGoal(1);
    ok('so is one scored with a blast', s.m.goalInfo.star === 'TEST', s.m.goalInfo.star);
  }
  // Drawbacks.
  for (const cost of ['tired', 'slow', 'dizzy', 'card']) {
    const s = stage({ act: 'shot', fx: 'push', size: 1, cost });
    const dice = Math.random;
    if (cost === 'card') s.p.yellow = 1;
    s.m.signature(s.p, 0, 0);
    if (cost === 'card') Math.random = () => 0.1; // the ref saw it
    let paid = false;
    for (let i = 0; i < 90; i++) {
      s.m.update(STEP);
      if (cost === 'tired' ? s.p.windedT > 0 : cost === 'slow' ? s.p.slowT > 0 : cost === 'dizzy' ? s.p.dizzy > 0 : s.p.state === 'bin') paid = true;
    }
    Math.random = dice;
    ok('a super shot costs him: ' + cost, paid && (cost !== 'card' || s.p.state === 'bin'), s.p.state);
  }
  const cost = (c, o) => {
    const s = stage(Object.assign({ act: 'blast', fx: 'push', size: 1, cost: c }, o));
    s.m.signature(s.p, 0, 0);
    run(s.m, 0.2);
    return s;
  };
  ok('out of breath', cost('tired').p.tired);
  ok('slow after', cost('slow').p.slowT > 2);
  ok('dizzy after', cost('dizzy').p.dizzy > 1);
  {
    let cards = 0;
    for (let i = 0; i < 200; i++) cards += cost('card').p.yellow;
    ok('a yellow some of the time', cards > 20 && cards < 120, cards);
    const s = stage({ act: 'shot', fx: 'push', size: 1, cost: 'miss' });
    s.m.signature(s.p, 0, 0);
    s.put(s.keeper, s.keeper.x, s.mid);
    let dizzy = false;
    for (let i = 0; i < 600; i++) {
      s.m.update(STEP);
      if (s.m.shotBy && i > 100) s.m.ball.kickId++; // somebody gets in the way
      if (s.p.dizzy > 0) dizzy = true;
    }
    ok('dizzy if he misses', dizzy);
    const d = stage({ act: 'dash', fx: 'push', size: 1, cost: 'dizzy' });
    d.m.signature(d.p, 0, 0);
    run(d.m, 0.5);
    const before = d.p.dizzy > 0;
    run(d.m, 2);
    ok('a dash is paid for when it ends', !before && d.p.dizzy > 0);
  }
  // Protections and clean-up.
  {
    const s = stage({ act: 'wave', fx: 'fool', size: 2 });
    s.m.pens = { team: 0 };
    ok('no powers in a shootout', !s.m.canSignature(s.p));
    for (const [what, clean] of [['a kick-off', (m) => m.kickoff(1, false)], ['half time', (m) => m.startBreak('ht')]]) {
      const t = stage({ act: 'throw', fx: 'fool', size: 3 });
      const g = stage({ act: 'grow', fx: 'fool', size: 3, cost: 'tired' });
      t.m.signature(t.p, 0, 0);
      g.m.signature(g.p, 0, 0);
      g.foes[0].fooled = 2;
      g.foes[0].hexFool = true;
      clean(t.m);
      clean(g.m);
      ok(what + ' cleans up', !t.m.throws.length && !g.p.powRun && !(g.p.eff.giant > 0) && !(g.p.eff.star > 0) && !(g.foes[0].fooled > 0) && !(g.p.windedT > 0));
    }
    const pr = stage({ act: 'blast', fx: 'push', size: 1 }, { practice: { power: 1 }, attract: false });
    for (let i = 0; i < 3; i++) {
      pr.m.signature(pr.p, 0, 0);
      pr.m.give(pr.p);
      run(pr.m, 0.5);
      pr.p.state = 'free';
    }
    ok('practice keeps the meter full', pr.m.meter[0] === 1);
    ok('the built-in stars are not Legends', FS.STARS.every((s) => s.sig.k !== 'legend'));
  }
  const words = [];
  for (const act of ACTS) for (const fx of FX) for (const size of [1, 2, 3]) words.push(L.describe(power({ act, fx, size, cost: 'none' })));
  ok('every sentence reads properly', words.every((t) => /^[A-Z].*\.$/.test(t) && !/undefined|them for|makes dizzy/.test(t)), words.filter((t) => /undefined/.test(t)));
}

// ------------------------------------------------------------ 3. online
function online() {
  const a = legend(power({ act: 'throw', fx: 'knock', size: 3 }), 'engine', 'speed');
  const b = legend(power({ act: 'wave', fx: 'freeze', size: 2 }), 'engine', 'speed');
  L.enter(a, b);
  const q = squads();
  const opts = { venue: 'rio', teams: [0, 1], squads: q, duration: 600, attract: true };
  const host = new FS.Match(opts);
  const guest = new FS.Match(opts);
  FS.Net.watch(host);
  host.phase = 'play';
  const wire = () => {
    const s = JSON.parse(JSON.stringify(FS.Net.encode(host, false)));
    FS.Net.apply(guest, s);
    return s;
  };
  ok('nothing about powers when there is nothing to say', !('th' in wire()) && !('sh' in wire()));
  const p = host.players.find((o) => o.team === 0 && o.sig.k === 'legend');
  host.give(p);
  host.meter = [1, 1];
  host.signature(p, 0, 0);
  const s = wire();
  ok('the guest sees the thrown things', guest.throws.length === 3 && guest.throws[0].icon === '🩴' && Math.abs(guest.throws[0].x - host.throws[0].x) < 0.2, s.th);
  const x = guest.throws[0].x;
  FS.Net.mirror(guest, 0.02);
  ok('and they keep flying between snapshots', guest.throws[0].x !== x);
  host.ring('wave', 1, 2, 0, 0, 500, '#ffffff');
  wire();
  ok('and the rings', guest.rings.some((r) => r.k === 'wave' && r.r === 500));
  host.shotBy = p;
  wire();
  ok('and whose shot it is', guest.shotBy && guest.shotBy.sig.w.icon === '🩴');
  host.replays = true;
  FS.Replay.reset(host);
  for (let i = 0; i < 4; i++) FS.Replay.tick(host, 0.02);
  const then = host.throws.length;
  host.throws = [];
  const v = FS.Replay.view(host, FS.Replay.frames[1].tape);
  ok('a replay shows them as they were', then > 0 && v.throws.length === then && v.shotBy === v.players[host.players.indexOf(p)]);
}

everyMix();
units();
online();

// ------------------------------------------------------------ 4. balance
const done = () => {
  console.log(bad ? 'FAILED' : 'OK');
  process.exit(bad ? 1 : 0);
};
if (!seconds) done();
else {
  const all = [];
  let left = jobs;
  const finish = () => {
    if (--left) return;
    const sum = (f) => all.reduce((s, o) => s + f(o), 0);
    const n = sum((o) => o.matches);
    console.log(n + ' matches, ' + (sum((o) => o.goals) / n).toFixed(1) + ' goals each');
    ok('every worker came back, no broken matches', all.length === jobs && !all.some((o) => o.bad.length), all.flatMap((o) => o.bad).slice(0, 4));
    const keys = [...new Set(all.flatMap((o) => Object.keys(o.win)))].sort();
    const wrong = [];
    for (const k of keys) {
      const won = sum((o) => (o.win[k] ? o.win[k][0] : 0));
      const games = sum((o) => (o.win[k] ? o.win[k][1] : 0));
      const rate = (won / games) * 100;
      const u = k.startsWith('act ') && k.slice(4);
      const used = u && sum((o) => (o.use[u] ? o.use[u].used : 0));
      const scored = u && sum((o) => (o.use[u] ? o.use[u].scored : 0));
      console.log('  ' + k.padEnd(12) + 'wins ' + rate.toFixed(1) + '%  of ' + games + (u ? '   used ' + used + ', a goal ' + Math.round((scored / used) * 100) + '% of the time' : ''));
      // Acts and effects must be in the band; too few matches say nothing.
      if (games >= 800 && /^(act|fx) /.test(k) && (rate < 35 || rate > 65)) wrong.push(k + ' ' + rate.toFixed(1) + '%');
      if (u && used >= 500 && scored / used > 0.65) wrong.push(k + ' scores ' + Math.round((scored / used) * 100) + '% of the time');
    }
    ok('every act and effect wins 35-65% and none scores nearly every time', !wrong.length, wrong);
    done();
  };
  for (const w of workers) {
    w.on('message', (o) => all.push(o));
    w.on('exit', finish);
  }
}
