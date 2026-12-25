'use strict';
// Headless check of Road to Legend's match adapter (js/careermatch.js).
// 1. All five plans line up as written.  2. Level boosts, against a fresh rating.
// 3. Bad plans.  4. Nothing shared changes: other modes play as before.
// 5. Full CPU matches to a winner, penalties too.
// Then, for information only, how often a normal CPU on the player's side wins
// each fixture. Each fixture has a process of its own.
//   node tools/careermatchcheck.js [matches a fixture]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { fork } = require('child_process');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1));
const CODE = SCRIPTS.map((f) => new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const WORKER = process.argv[2] === 'worker';
const N = Number(process.argv[WORKER ? 4 : 2]) || 60;

let bad = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const near = (a, b) => Math.abs(a - b) < 1e-9;
let seen = 0;
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};

// ------------------------------------------------------- a game with no screen
function blank() {
  const made = {};
  return new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'width' || k === 'height') return k in made ? made[k] : 10;
      if (!(k in made)) made[k] = blank();
      return made[k];
    },
    set(t, k, v) {
      made[k] = v;
      return true;
    },
    apply: () => blank(),
  });
}
function device() {
  const mem = {};
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [] });
  const w = {
    console,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    requestAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    performance: { now: () => 0 },
    navigator: {},
    location: { search: '', protocol: 'file:', origin: '', pathname: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa,
    atob,
  };
  w.window = w;
  vm.createContext(w);
  // The stars as written, before rate() has been at them: it is caught when
  // js/stars.js hands rateStar over, just before it rates them all.
  let hooked = false;
  for (const c of CODE) {
    c.runInContext(w);
    if (!hooked && w.FS) {
      hooked = true;
      let rate;
      Object.defineProperty(w.FS, 'rateStar', {
        enumerable: true,
        configurable: true,
        get: () => rate,
        set: (f) => {
          rate = f;
          w.unrated = JSON.parse(JSON.stringify(w.FS.STARS));
        },
      });
    }
  }
  return w;
}
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

const game = device();
const FS = game.FS;
const L = FS.Legends;
const C = FS.CareerMatch;
const App = FS.App;
const fx = require('./careerfixture.js')(FS);
// A plan as the save would hand it over: made of this game's own objects.
const planOf = (n) => fx.plan(n);
const PREFS = { fight: 0, replay: false };

// Both sides to the CPU. The player's side plays at normal, as in laddercheck.js.
function cpu(m) {
  for (const s of m.seats) s.ctrl = null;
  m.seats.length = 0;
  m.teams[0].human = null;
  const theirs = m.diff;
  const normal = FS.DIFF.normal;
  for (const name of ['speedOf', 'aiOutfield', 'aiKeeper', 'aiPen']) {
    const real = m[name];
    m[name] = function (p, ...rest) {
      m.diff = p.team === 0 ? normal : theirs;
      const out = real.call(this, p, ...rest);
      m.diff = theirs;
      return out;
    };
  }
  const round = m.duelRound;
  m.duelRound = function (n) {
    round.call(this, n);
    const f = this.fight;
    [f.a, f.d].forEach((p, i) => {
      if (p.team !== 0) return;
      const g = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * FS.TAU);
      f.sides[i].plan = FS.clamp(f.mid + g * normal.aim, 0.04, f.sweep);
    });
  };
  return m;
}
function play(m, watch) {
  for (let s = 0; !m.done && s < 120 * 900; s++) {
    m.update(1 / 120);
    if (watch && s % 60 === 0) watch(m);
  }
  return m;
}
const finite = (m) => [m.ball, ...m.players].every((o) => Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z) && Number.isFinite(o.vx) && Number.isFinite(o.vy));

// --------------------------------------------- the win rates, in other processes
if (WORKER) {
  const n = Number(process.argv[3]);
  let won = 0;
  let us = 0;
  let them = 0;
  let pens = 0;
  let stuck = 0;
  for (let i = 0; i < N; i++) {
    const m = play(cpu(C.start(planOf(n), PREFS)));
    const r = C.result(m);
    if (!r) stuck++;
    else {
      won += r.winner === 0 ? 1 : 0;
      us += r.score[0];
      them += r.score[1];
      pens += r.pens ? 1 : 0;
    }
    C.end();
  }
  process.send({ pc: Math.round((won / N) * 100), us: us / N, them: them / N, pens, stuck }, () => process.exit(0));
  return;
}

// ------------------------------------------------------------ 1. the line-ups
const SQUAD = (m, t) => m.players.filter((p) => p.team === t);
for (let n = 1; n <= 5; n++) {
  const plan = planOf(n);
  const before = plain(plan);
  const m = C.start(plan, PREFS);
  ok(m, 'plan ' + n + ' does not start');
  if (!m) continue;
  same(plain(plan), before, 'plan ' + n + ' was changed');
  ok(m.career === plan.attempt && m.boss === '' && m.net === undefined && FS.Input.solo === true, 'plan ' + n + ' marks');
  ok(m.stars && m.venueKey === 'rio' && m.diffKey === plan.difficulty && m.duration === 90 && m.ending === 'pens', 'plan ' + n + ' rules');
  ok(m.teams[0].human === 0 && m.teams[1].human === null && m.seats.length === 1, 'plan ' + n + ' seats');
  same(plain(m.itemKeys), plain(plan.items || FS.ITEM_KEYS.filter((k, i) => FS.ITEMS_ON & (1 << i))), 'plan ' + n + ' power-ups');
  plan.sides.forEach((side, t) => {
    const def = m.teams[t].def;
    same([def.name, def.short, def.full, def.c1, def.c2, def.shorts, def.socks, def.gk, def.stripes], [side.name.toUpperCase(), side.short, side.full, side.kit.c1, side.kit.c2, side.kit.shorts, side.kit.socks, side.kit.gk, false], 'plan ' + n + ' side ' + t + ' name and kit');
    ok(def.name.length <= 12, 'plan ' + n + ': the scoreboard name is too long: ' + def.name);
    const four = SQUAD(m, t);
    const slot = side.captain.pos === 'def' ? 1 : 2;
    ok(four[slot].look.legend && four[slot].name === side.captain.n, 'plan ' + n + ' side ' + t + ' captain is not in slot ' + slot);
    ok(four[slot].sig.k === 'legend' && four[slot].sig.name === side.captain.power.name && four[slot].sig.w.act === side.captain.power.act, 'plan ' + n + ' side ' + t + ' captain has not got his power');
    ok(four.filter((p) => p.look.legend).length === 1 && four[0].role === 'gk' && four[0].look.id === side.gk, 'plan ' + n + ' side ' + t + ' keeper and one Legend');
    same(four.filter((p) => !p.look.legend).map((p) => p.look.id).sort(), [side.gk].concat(side.out).sort(), 'plan ' + n + ' side ' + t + ' stars');
    same(plain(def.players.map((s) => s.n)), four.map((p) => p.name), 'plan ' + n + ' side ' + t + ' cards');
    const defs = four.filter((p) => p.role !== 'gk' && !p.look.legend);
    ok(!(defs[0].look.pos === 'fwd' && defs[1].look.pos === 'def'), 'plan ' + n + ' side ' + t + ' defender is in front');
  });
  C.end();
  ok(FS.legendStars.every((s) => !s), 'plan ' + n + ': the captains did not go home');
}
{
  const m = C.start(planOf(4), PREFS);
  ok(m.players.filter((p) => p.look.id === 'oscar').length === 1 && m.players.find((p) => p.look.id === 'oscar').team === 1, 'plan 4: Oscar Alba is not the rival’s');
  ok(m.players.filter((p) => p.look.id === 'chipi').length === 1 && m.players.find((p) => p.look.id === 'chipi').team === 0, 'plan 4: Chipi is not yours');
  C.end();
}
section('five plans line up, captains and kits');

// Power-ups: only what a fixture allows ever drops.
for (const [n, want] of [[3, ['turbo']], [5, ['fuego', 'turbo']]]) {
  const got = new Set();
  for (let i = 0; i < 6; i++) {
    play(cpu(C.start(planOf(n), PREFS)), (m) => m.items.forEach((it) => got.add(it.type)));
    C.end();
  }
  ok(got.size > 0 && [...got].every((k) => want.includes(k)), 'plan ' + n + ' dropped ' + [...got]);
}
section('power-up limits in fixtures 3 and 5');

// ------------------------------------------------------------- 2. the boosts
// What a star's pass number would be had he been written with the higher rating.
function fresh(id, plus) {
  const s = plain(game.unrated.find((q) => q.id === id));
  const k = s.pos === 'gk' ? 'thr' : 'pas';
  s.stats[k] = Math.min(99, s.stats[k] + plus);
  // The copy must be this game's own object.
  const c = vm.runInContext('(j) => JSON.parse(j)', game)(JSON.stringify(s));
  FS.rateStar(c);
  return c;
}
function freshCaptain(l, plus) {
  const c = L.star(l);
  const s = { pos: c.pos, stats: Object.assign({}, c.stats, { pas: Math.min(99, c.stats.pas + plus) }), perk: Object.assign({}, L.PERKS[l.perk].p) };
  FS.rateStar(s);
  return s;
}
ok(game.unrated && game.unrated.length === FS.STARS.length && game.unrated.every((s) => s.perk.pass === undefined || s.id === 'becks'), 'the unrated stars were not caught');
const boosted = (up) => {
  const plan = planOf(2);
  plan.sides[0].boost = up;
  return C.start(plan, PREFS);
};
const player = (m, id, t) => m.players.find((p) => p.team === (t || 0) && (id === 'captain' ? p.look.legend : p.look.id === id));
const table = [];
for (const plus of [0, 2, 4]) {
  const ids = ['captain', 'loco', 'tarzan', 'chipi'];
  const m = boosted({ captain: plus, loco: plus, tarzan: plus, chipi: plus });
  for (const id of ids) {
    const p = player(m, id);
    const want = id === 'captain' ? freshCaptain(planOf(2).sides[0].captain, plus) : fresh(id, plus);
    ok(near(p.perk.pass, want.perk.pass), id + ' +' + plus + ' pass ' + p.perk.pass + ' / ' + want.perk.pass);
    const k = id === 'loco' ? 'thr' : 'pas';
    ok(p.look.stats[k] === want.stats[k], id + ' +' + plus + ' card rating');
    if (id !== 'captain') ok(p.look.ovr === want.ovr, id + ' +' + plus + ' overall');
    if (id === 'loco' || id === 'tarzan') table.push(id + ' +' + plus + ' ' + p.perk.pass.toFixed(4));
    ok(m.teams[0].def.players[SQUAD(m, 0).indexOf(p)] === p.look, id + ' card on the team sheet');
  }
  // Nobody else moved.
  const spider = player(m, 'arana', 1);
  ok(spider.perk === FS.STARS.find((s) => s.id === 'arana').perk, 'an unboosted player got a copy');
  C.end();
}
console.log('     pass: ' + table.join(', '));
{
  // Becks has a passing perk of his own, and 97 + 4 stops at 99.
  const plan = planOf(1);
  plan.sides[0].boost = { becks: 4 };
  const m = C.start(plan, PREFS);
  const p = player(m, 'becks');
  ok(p.look.stats.pas === 99 && near(p.perk.pass, fresh('becks', 4).perk.pass), 'Becks is not capped at 99');
  C.end();
}
// In the engine: how fast a pass and a keeper's throw leave.
function speeds(plus) {
  const m = boosted({ captain: plus, loco: plus, tarzan: plus });
  return ['tarzan', 'loco', 'captain'].map((id) => {
    const p = player(m, id);
    const to = player(m, 'chipi');
    Object.assign(p, { x: 200, y: 200, vx: 0, vy: 0 });
    Object.assign(to, { x: 500, y: 200, vx: 0, vy: 0 });
    Object.assign(m.ball, { x: 200, y: 200, z: 0, owner: p, beach: 0 });
    if (id === 'loco') m.keeperThrow(p, 1, 0);
    else m.pass(p, to);
    return Math.hypot(m.ball.vx, m.ball.vy);
  });
}
{
  const was = speeds(0);
  const now = speeds(4);
  C.end();
  ['pass (Tarzán)', 'throw (El Loco)', 'captain’s pass'].forEach((what, i) => {
    ok(now[i] > was[i] * 1.02, what + ' is not faster: ' + was[i] + ' / ' + now[i]);
    console.log('     ' + what + ' at +0 ' + was[i].toFixed(1) + ', at +4 ' + now[i].toFixed(1));
  });
}
section('boosts match a fresh rating and speed up the ball');

// ------------------------------------------------------------- 3. bad plans
const broke = (f) => {
  const p = planOf(1);
  for (const s of p.sides) s.kit = Object.assign({}, s.kit); // the fixture shares them
  f(p);
  return p;
};
const BAD = [
  null, undefined, 7, 'c1', [], {},
  broke((p) => (p.sides = null)),
  broke((p) => p.sides.pop()),
  broke((p) => (p.sides[1] = null)),
  broke((p) => (p.attempt = '')),
  broke((p) => (p.venue = 'moon')),
  broke((p) => (p.venue = 'constructor')),
  broke((p) => (p.difficulty = 'brutal')),
  broke((p) => (p.ending = 'draw')),
  broke((p) => (p.duration = NaN)),
  broke((p) => (p.items = ['turbo', 'nuke'])),
  broke((p) => (p.items = 'turbo')),
  broke((p) => delete p.items),
  broke((p) => (p.sides[0].gk = 'nobody')),
  broke((p) => (p.sides[0].gk = 'becks')),
  broke((p) => (p.sides[0].out = ['loco', 'becks'])),
  broke((p) => (p.sides[0].out = ['tarzan'])),
  broke((p) => (p.sides[0].out = ['tarzan', 'tarzan'])),
  broke((p) => (p.sides[1].out = ['bala', 'becks'])),
  broke((p) => (p.sides[1].gk = 'loco')),
  broke((p) => (p.sides[0].captain = null)),
  broke((p) => (p.sides[0].captain = {})),
  broke((p) => (p.sides[1].captain.stats.spd = 500)),
  broke((p) => (p.sides[0].kit = null)),
  broke((p) => delete p.sides[0].kit.gk),
  broke((p) => (p.sides[0].name = 5)),
  broke((p) =>
    Object.defineProperty(p, 'venue', {
      get: () => {
        throw new Error('rubbish (expected)');
      },
    })
  ),
];
const quiet = console.error;
console.error = () => {};
FS.Input.solo = false;
BAD.forEach((p, i) => {
  L.enter(L.fresh(), L.fresh());
  let m;
  try {
    m = C.start(p, PREFS);
  } catch (e) {
    ok(false, 'bad plan ' + i + ' threw ' + e.message);
  }
  ok(m === null, 'bad plan ' + i + ' was accepted');
  ok(FS.legendStars.every((s) => !s), 'bad plan ' + i + ' left a Legend in');
});
console.error = quiet;
ok(FS.Input.solo === false, 'a bad plan changed the controls');
ok(C.start(planOf(1)) && C.start(planOf(1), { fight: 99 }), 'no prefs, or rubbish prefs');
ok(C.result(null) === null && C.result({}) === null && C.result(C.start(planOf(1), PREFS)) === null, 'a result out of nothing');
C.end();
// Every ready captain is legal as he stands.
for (const l of Array.from(FS.Rivals).concat(FS.Ladder.BOSSES.map((b) => b.legend), [L.fresh()])) {
  const p = planOf(1);
  p.sides[0].captain = L.clean(l);
  ok(C.start(p, PREFS), l.n + ' cannot captain');
  C.end();
}
section(BAD.length + ' bad plans refused, every ready captain accepted');

// -------------------------------------------- 4. nothing shared is changed
L.store.list = [L.clean(FS.Rivals[0])];
const snapshot = () => JSON.stringify([FS.STARS, FS.TEAMS, Array.from(FS.Rivals), FS.Ladder.BOSSES, App.cfg, L.store]);
const code = L.toCode(L.store.list[0]);
const shared = snapshot();
const sent = [];
for (const k of Object.keys(FS.Net)) {
  const real = FS.Net[k];
  if (typeof real === 'function') FS.Net[k] = (...a) => (sent.push(k), real.apply(FS.Net, a));
}
for (let n = 1; n <= 5; n++) {
  const plan = planOf(n);
  plan.sides[0].captain = L.clean(L.store.list[0]);
  plan.sides[0].boost = { captain: 4, loco: 4, tarzan: 4, chipi: 4, becks: 4 };
  plan.sides[1].boost = { captain: 4, dibu: 4, bala: 4 };
  play(cpu(C.start(plan, PREFS)));
  ok(snapshot() === shared, 'plan ' + n + ' changed something shared');
  C.end();
  C.end();
}
ok(!sent.length, 'js/net.js was used: ' + sent);
ok(snapshot() === shared && L.toCode(L.store.list[0]) === code, 'something shared changed, or the share code');
ok(FS.legendStars.every((s) => !s), 'a Legend was left in');

// The other modes, straight afterwards.
function other(what, stars, squads) {
  const own = Object.assign({}, App.cfg);
  Object.assign(App.cfg, { mode: 0, stars });
  if (stars === 3) L.enter(FS.Rivals[0], FS.Rivals[1]);
  App.startMatch(undefined, squads);
  const m = App.match;
  ok(App.state === 'match' && !m.career && m.stars === !!squads, what + ' did not start');
  for (const t of [0, 1]) {
    const def = m.teams[t].def;
    const home = FS.TEAMS[App.cfg['t' + (t + 1)]];
    same([def.name, def.short, def.full, def.c1, def.c2, def.shorts, def.socks, def.gk], [home.name, home.short, home.full, home.c1, home.c2, home.shorts, home.socks, home.gk], what + ' kit ' + t);
  }
  m.players.forEach((p, i) => {
    const t = p.team;
    const want = squads ? FS.starAt(squads[t][i % 4]) : FS.TEAMS[App.cfg['t' + (t + 1)]].players[i % 4];
    ok(p.look === want && p.name === want.n && (!squads || p.perk === want.perk), what + ': player ' + i + ' is not himself');
  });
  App.toTitle();
  Object.assign(App.cfg, own);
}
const at = (id) => FS.STARS.findIndex((s) => s.id === id);
const two = [['loco', 'tarzan', 'chipi', 'becks'], ['dibu', 'bala', 'oscar', 'rainha']].map((q) => q.map(at));
other('a crew match', 0);
other('a star draft', 1, two);
other('a cash draft', 2, two);
other('a Legends draft', 3, two.map((q, t) => [q[0], FS.LEGEND + t, q[2], q[3]]));
ok(snapshot() === shared, 'the other modes changed something shared');
section('stars, teams, settings and saves are as they were; nothing sent');

// -------------------------------------------------------- 5. played to the end
let played = 0;
for (let n = 1; n <= 5; n++) {
  for (let i = 0; i < 4; i++) {
    const m = cpu(C.start(planOf(n), PREFS));
    let sound = true;
    play(m, (q) => (sound = sound && finite(q)));
    const r = C.result(m);
    ok(m.done && r, 'plan ' + n + ' did not finish');
    ok(sound && finite(m) && m.score.every(Number.isFinite), 'plan ' + n + ' has a NaN');
    if (r) {
      const sc = r.pens || r.score;
      ok(r.attempt === 'c' + n && (r.winner === 0 || r.winner === 1) && sc[r.winner] > sc[1 - r.winner], 'plan ' + n + ' result ' + JSON.stringify(plain(r)));
      ok(!r.pens === (r.score[0] !== r.score[1]), 'plan ' + n + ' penalties without a tie');
    }
    played++;
    C.end();
  }
}
{
  // Tied when the clock runs out: a shootout, and its numbers come back.
  const m = cpu(C.start(planOf(2), PREFS));
  m.halfTime = false;
  for (let s = 0; s < 1200 && m.phase !== 'play'; s++) m.update(1 / 120);
  m.score = [1, 1];
  m.clock = 0.001;
  m.ball.shot = false;
  m.update(1 / 120);
  ok(m.phase === 'break' && m.brk === 'pens', 'a tie did not go to penalties: ' + m.phase + ' ' + m.brk);
  for (let s = 0; s < 120 * 600 && m.phase !== 'fulltime'; s++) m.update(1 / 120);
  ok(C.result(m) === null, 'a result at the full-time banner, before done');
  play(m);
  const r = C.result(m);
  ok(r && r.pens && r.pens[r.winner] > r.pens[1 - r.winner] && r.score[0] === 1 && r.score[1] === 1, 'shootout result ' + JSON.stringify(plain(r)));
  if (r) {
    r.pens[0] = 99;
    r.score[0] = 99;
    ok(m.pens.n[0] !== 99 && m.score[0] === 1, 'the result shares the match’s numbers');
  }
  C.end();
}
{
  // Left at the full-time banner: App.quitMatch marks it done, and it counts.
  const m = C.start(planOf(1), PREFS);
  m.score = [2, 0];
  m.endMatch();
  ok(C.result(m) === null, 'a result before done');
  m.done = true;
  same(plain(C.result(m)), { attempt: 'c1', score: [2, 0], pens: null, winner: 0 }, 'left at the banner');
  C.end();
}
section(played + ' CPU matches and a shootout end with a winner');

// ----------------------------------------------- how hard the fixtures are
const t0 = Date.now();
Promise.all(
  [1, 2, 3, 4, 5].map(
    (n) =>
      new Promise((done) => {
        let r = null;
        fork(__filename, ['worker', String(n), String(N)])
          .on('message', (m) => (r = m))
          .on('exit', () => done(r));
      })
  )
).then((all) => {
  all.forEach((r, i) => {
    const plan = planOf(i + 1);
    if (!r) return ok(false, 'fixture ' + (i + 1) + ': the matches crashed');
    ok(!r.stuck, 'fixture ' + (i + 1) + ': ' + r.stuck + ' matches never finished');
    console.log('     fixture ' + (i + 1) + ' ' + plan.sides[1].name.padEnd(13) + plan.difficulty.padEnd(7) + 'a normal CPU wins ' + String(r.pc).padStart(3) + '%  (goals ' + r.us.toFixed(1) + ' - ' + r.them.toFixed(1) + ', ' + r.pens + ' on penalties)');
  });
  section(N + ' matches a fixture in ' + Math.round((Date.now() - t0) / 1000) + 's');
  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
});
