'use strict';
// Headless check of Road to Legend's match adapter (js/careermatch.js).
// 1. Rio's five plans line up as written.  2. Training reaches the pitch.
// 3. A fixture's start and fight style.  4. Bad plans.  5. Nothing shared
// changes: other modes play as before.  6. Full CPU matches to a winner.
// Then how often a normal CPU on the player's side wins, untrained and trained.
//   node tools/careermatchcheck.js [matches a fixture and level]
const { fork } = require('child_process');
const os = require('os');
const game = require('./headless.js');

const quiet = { log() {}, warn() {}, error: console.error };

// Plans as the career engine would make them, out of Rio's chapter and the
// origins. tools/tallycheck.js uses this too.
function planner(w) {
  const FS = w.FS;
  const L = FS.Legends;
  const G = FS.CareerGrowth;
  const Ch = FS.CareerChapters;
  const O = FS.Career.ORIGINS;
  const street = (name) => L.clean(Array.from(FS.Rivals).find((r) => r.n === name));
  const star = (id) => FS.STARS.find((s) => s.id === id);
  // Somebody trained up to a level, a bit of everything, starting at `which`.
  function picks(who, level, which) {
    let p = G.fresh();
    p.xp = G.XP[level - 1];
    let c;
    for (let i = 0; (c = G.choice(p, who)); i++) {
      const open = c.options.filter((o) => !o.off);
      p = G.pick(p, who, open[(i + (which || 0)) % open.length].id); // spread about, as a person would
    }
    return p.picks;
  }
  function side(name, short, full, kit, captain, gk, out, level, which) {
    const s = { name, short, full, kit: Object.assign({}, kit), captain, gk, out: out.slice() };
    if (level > 1) {
      s.up = { captain: picks(L.star(captain), level, which) };
      for (const id of [gk].concat(out)) s.up[id] = picks(star(id), level, which);
    }
    return s;
  }
  // n: fixture 1 to 5. o: { up: your crew's level, difficulty, which }
  function plan(n, o) {
    o = o || {};
    const f = Ch.rio.fixtures[n - 1];
    const r = f.rules || {};
    const me = O.barcelona;
    const them = O.madrid;
    const mine = ['loco', 'tarzan', n > 1 ? 'chipi' : 'becks'];
    const you = side(me.name, me.short, me.crew, me.kit, street('DJ Mareo'), mine[0], mine.slice(1), o.up || 1, o.which);
    const rival = ['dibu', 'bala', n > 1 ? 'oscar' : 'rainha'];
    let other;
    if (f.opponent === 'rival') other = side(them.name, them.short, them.crew, them.kit, street('Tía Chancla'), rival[0], rival.slice(1), 1);
    else {
      const q = f.opponent;
      const cap = L.clean(Ch.captain(Ch.rio, q.captain));
      const taken = mine.concat(rival);
      other = side(cap.n.slice(0, 12), q.short, cap.n + '’s crew', q.kit, cap, q.gk, q.out.filter((id) => !taken.includes(id)).slice(0, 2), q.level || 1);
    }
    return {
      v: 2, attempt: 'c' + n, chapter: 'rio', fixture: f.id, n, kind: f.kind, title: f.title, replay: false,
      venue: r.venue || Ch.rio.venue, difficulty: o.difficulty || r.difficulty || 'easy', duration: r.duration || 90,
      items: r.items ? r.items.slice() : null, ending: r.ending || 'pens', fight: r.fight || null, start: f.start || null,
      sides: [you, other],
    };
  }
  return { plan, picks };
}

// Both sides to the CPU. The player's side plays at normal, as in laddercheck.js.
function cpu(w, m) {
  const FS = w.FS;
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
      // The game's own dice, so that a seeded match repeats itself.
      const g = Math.sqrt(-2 * Math.log(1 - FS.rand(1))) * Math.cos(FS.rand(FS.TAU));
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

if (require.main !== module) {
  module.exports = { planner, cpu, play, quiet };
  return;
}

// --------------------------------------------- the win rates, in other processes
const PREFS = { fight: 0, replay: false };
if (process.argv[2] === 'worker') {
  const [n, up, difficulty, matches] = [Number(process.argv[3]), Number(process.argv[4]), process.argv[5], Number(process.argv[6])];
  const w = game({ console: quiet });
  const P = planner(w);
  const C = w.FS.CareerMatch;
  const out = { won: 0, us: 0, them: 0, stuck: 0, played: 0 };
  for (let i = 0; i < matches; i++) {
    // Trained crews take different things each time.
    const m = play(cpu(w, C.start(P.plan(n, { up, difficulty: difficulty || undefined, which: i % 6 }), PREFS)));
    const r = C.result(m);
    if (!r) out.stuck++;
    else {
      out.played++;
      out.won += r.winner === 0 ? 1 : 0;
      out.us += r.score[0];
      out.them += r.score[1];
    }
    C.end();
  }
  process.send(out, () => process.exit(0));
  return;
}

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const near = (a, b) => Math.abs(a - b) < 1e-9;
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};

const w = game({ console: quiet });
const FS = w.FS;
const L = FS.Legends;
const G = FS.CareerGrowth;
const C = FS.CareerMatch;
const App = FS.App;
const P = planner(w);
const planOf = (n, o) => P.plan(n, o);
const SQUAD = (m, t) => m.players.filter((p) => p.team === t);
const player = (m, id, t) => m.players.find((p) => p.team === (t || 0) && (id === 'captain' ? p.look.legend : p.look.id === id));

// ------------------------------------------------------------ 1. the line-ups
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
    same([def.name, def.short, def.full, def.c1, def.c2, def.shorts, def.socks, def.gk, def.stripes], [side.name.slice(0, 12).toUpperCase(), side.short, side.full, side.kit.c1, side.kit.c2, side.kit.shorts, side.kit.socks, side.kit.gk, false], 'plan ' + n + ' side ' + t + ' name and kit');
    const four = SQUAD(m, t);
    const slot = side.captain.pos === 'def' ? 1 : 2;
    ok(four[slot].look.legend && four[slot].name === side.captain.n, 'plan ' + n + ' side ' + t + ' captain is not in slot ' + slot);
    ok(four[slot].sig.k === 'legend' && four[slot].sig.w.act === side.captain.power.act, 'plan ' + n + ' side ' + t + ' captain has not got his power');
    ok(four.filter((p) => p.look.legend).length === 1 && four[0].role === 'gk' && four[0].look.id === side.gk, 'plan ' + n + ' side ' + t + ' keeper and one Legend');
    same(four.filter((p) => !p.look.legend).map((p) => p.look.id).sort(), [side.gk].concat(side.out).sort(), 'plan ' + n + ' side ' + t + ' stars');
    same(plain(def.players.map((s) => s.n)), four.map((p) => p.name), 'plan ' + n + ' side ' + t + ' cards');
    const defs = four.filter((p) => p.role !== 'gk' && !p.look.legend);
    ok(!(defs[0].look.pos === 'fwd' && defs[1].look.pos === 'def'), 'plan ' + n + ' side ' + t + ' defender is in front');
  });
  C.end();
  ok(FS.legendStars.every((s) => !s), 'plan ' + n + ': the captains did not go home');
}
section('five plans line up, captains and kits');

for (const [n, want] of [[3, ['turbo']], [5, ['fuego', 'turbo']]]) {
  const got = new Set();
  for (let i = 0; i < 4; i++) {
    play(cpu(w, C.start(planOf(n), PREFS)), (m) => m.items.forEach((it) => got.add(it.type)));
    C.end();
  }
  ok(got.size > 0 && [...got].every((k) => want.includes(k)), 'plan ' + n + ' dropped ' + [...got]);
}
section('power-up limits in fixtures 3 and 5');

// ------------------------------------------------- 2. training on the pitch
{
  const plan = planOf(2, { up: 10 });
  const keep = plain(plan);
  const m = C.start(plan, PREFS);
  same(plain(plan), keep, 'a trained plan was changed');
  for (const t of [0, 1]) {
    for (const p of SQUAD(m, t)) {
      const key = p.look.legend ? 'captain' : p.look.id;
      const base = p.look.legend ? L.star(plan.sides[t].captain) : FS.STARS.find((s) => s.id === key);
      const picks = plan.sides[t].up && plan.sides[t].up[key];
      if (!picks) {
        ok(p.look.legend || (p.look === base && p.perk === base.perk && p.sig === base.sig), 'an untrained ' + key + ' got a copy');
        continue;
      }
      const g = G.grow(base, picks);
      same(plain([p.look.stats, p.perk, p.sig, p.look.ovr]), plain([g.stats, g.perk, g.sig, g.ovr]), key + ' on the pitch is not what grow says');
      ok(p.look !== base && p.perk !== base.perk && p.sig !== base.sig && p.look.traits.length === 3 && p.look.evo.length === 1 && p.look.mastery, key + ' is not trained');
      ok(m.teams[t].def.players[SQUAD(m, t).indexOf(p)] === p.look, key + ' card on the team sheet');
    }
  }
  C.end();
}
{
  // In the engine: how fast a pass and a keeper's throw leave.
  const speeds = (up) => {
    const plan = planOf(2);
    if (up) plan.sides[0].up = { captain: [{ l: 2, id: 'pas' }], tarzan: [{ l: 2, id: 'pas' }], loco: [{ l: 2, id: 'thr' }] };
    const m = C.start(plan, PREFS);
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
  };
  const was = speeds(false);
  const now = speeds(true);
  C.end();
  ['pass', 'throw', 'captain’s pass'].forEach((what, i) => ok(now[i] > was[i] * 1.015, what + ' is not faster: ' + was[i] + ' / ' + now[i]));
}
{
  // Becks starts at 97: level 2 gives the last two points, and nothing promises more.
  const plan = planOf(1);
  plan.sides[0].up = { becks: [{ l: 2, id: 'pas' }, { l: 4, id: 'pas' }] };
  const m = C.start(plan, PREFS);
  ok(player(m, 'becks').look.stats.pas === 99, 'Becks is not capped at 99');
  C.end();
}
section('training reaches the pitch, on copies for one match');

// ------------------------------------------------- 3. how a fixture begins
{
  const plan = planOf(2);
  plan.start = { score: [0, 1], meter: [0.5, 0], bin: [[0, 3, 20], [1, 1, 10], [0, 2, 5]], yellow: [[1, 2]] };
  const keep = plain(plan);
  const m = C.start(plan, PREFS);
  same(plain(plan), keep, 'the start was changed');
  same([plain(m.score), plain(m.meter)], [[0, 1], [0.5, 0]], 'score and meters');
  same(m.players.map((p) => p.state === 'bin'), [false, false, true, true, false, true, false, false], 'who sits out');
  ok(m.players[3].binT === 20 && m.players[5].binT === 10 && m.players[6].yellow === 1 && m.players[0].yellow === 0, 'time in the bin and cards');
  ok(m.ball.owner && m.ball.owner.state !== 'bin' && m.phase === 'kickoff', 'a player on the pitch kicks off');
  ok(m.score !== plan.start.score && m.meter !== plan.start.meter, 'the match shares the plan’s lists');
  play(cpu(w, m));
  const r = C.result(m);
  ok(r && r.report && r.report.trailed >= 1, 'a head start against counts as trailing');
  C.end();
  for (const fight of ['timing', 'moves']) {
    for (let i = 0; i < 4; i++) {
      const p = planOf(1);
      p.fight = fight;
      const q = C.start(p, { fight: i });
      ok(q.fightStyle === fight && q.wideZones === FS.UI.FIGHTS[i].wide, 'the fixture’s fight style with the player’s zones');
      C.end();
    }
  }
}
section('start score, meters, sin bin, cards and fight style');

// ------------------------------------------------------------- 4. bad plans
const broke = (f) => {
  const p = planOf(1);
  f(p);
  return p;
};
const BAD = [
  null, undefined, 7, 'c1', [], {},
  broke((p) => (p.v = 1)),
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
  broke((p) => (p.fight = 'slap')),
  broke((p) => (p.start = 7)),
  broke((p) => (p.start = { score: [1] })),
  broke((p) => (p.start = { score: [-1, 0] })),
  broke((p) => (p.start = { meter: [2, 0] })),
  broke((p) => (p.start = { bin: [[0, 0, 5]] })),
  broke((p) => (p.start = { bin: [[0, 1, 5], [0, 2, 5], [0, 3, 5]] })),
  broke((p) => (p.start = { bin: [[2, 1, 5]] })),
  broke((p) => (p.start = { yellow: [[0, 4]] })),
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
const loud = quiet.error;
quiet.error = () => {};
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
quiet.error = loud;
ok(FS.Input.solo === false, 'a bad plan changed the controls');
{
  // Rubbish training is ignored, not fatal.
  const p = planOf(1);
  p.sides[0].up = { captain: 'lots', loco: [null, 7, { l: 2, id: 'nope' }], nobody: [{ l: 2, id: 'spd' }] };
  p.sides[1].up = null;
  ok(C.start(p, PREFS), 'rubbish training stopped the match');
  C.end();
}
ok(C.start(planOf(1)) && C.start(planOf(1), { fight: 99 }), 'no prefs, or rubbish prefs');
ok(C.result(null) === null && C.result({}) === null && C.result(C.start(planOf(1), PREFS)) === null, 'a result out of nothing');
C.end();
for (const l of Array.from(FS.Rivals).concat(FS.Ladder.BOSSES.map((b) => b.legend), [L.fresh()])) {
  const p = planOf(1, { up: 10 });
  p.sides[0].captain = L.clean(l);
  ok(C.start(p, PREFS), l.n + ' cannot captain');
  C.end();
}
section(BAD.length + ' bad plans refused, every ready captain accepted');

// -------------------------------------------- 5. nothing shared is changed
L.store.list = [L.clean(FS.Rivals[0])];
const snapshot = () => JSON.stringify([FS.STARS, FS.TEAMS, Array.from(FS.Rivals), FS.Ladder.BOSSES, App.cfg, L.store, FS.CareerChapters.rio]);
const code = L.toCode(L.store.list[0]);
const shared = snapshot();
const sent = [];
for (const k of Object.keys(FS.Net)) {
  const real = FS.Net[k];
  if (typeof real === 'function') FS.Net[k] = (...a) => (sent.push(k), real.apply(FS.Net, a));
}
for (let n = 1; n <= 5; n++) {
  const plan = planOf(n, { up: 10 });
  plan.sides[1].up = plan.sides[0].up;
  play(cpu(w, C.start(plan, PREFS)));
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
  ok(App.state === 'match' && !m.career && !m.tally && m.stars === !!squads, what + ' did not start, or is watched');
  for (const t of [0, 1]) {
    const def = m.teams[t].def;
    const home = FS.TEAMS[App.cfg['t' + (t + 1)]];
    same([def.name, def.short, def.full, def.c1, def.c2, def.shorts, def.socks, def.gk], [home.name, home.short, home.full, home.c1, home.c2, home.shorts, home.socks, home.gk], what + ' kit ' + t);
  }
  m.players.forEach((p, i) => {
    const t = p.team;
    const want = squads ? FS.starAt(squads[t][i % 4]) : FS.TEAMS[App.cfg['t' + (t + 1)]].players[i % 4];
    ok(p.look === want && p.name === want.n && (!squads || (p.perk === want.perk && p.sig === want.sig)), what + ': player ' + i + ' is not himself');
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

// -------------------------------------------------------- 6. played to the end
const finite = (m) => [m.ball, ...m.players].every((o) => Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z) && Number.isFinite(o.vx) && Number.isFinite(o.vy));
let played = 0;
for (let n = 1; n <= 5; n++) {
  for (let i = 0; i < 2; i++) {
    const m = cpu(w, C.start(planOf(n, { up: i ? 10 : 1, which: n }), PREFS));
    let sound = true;
    play(m, (q) => (sound = sound && finite(q)));
    const r = C.result(m);
    ok(m.done && r, 'plan ' + n + ' did not finish');
    ok(sound && finite(m) && m.score.every(Number.isFinite), 'plan ' + n + ' has a NaN');
    if (r) {
      const sc = r.pens || r.score;
      ok(r.attempt === 'c' + n && (r.winner === 0 || r.winner === 1) && sc[r.winner] > sc[1 - r.winner], 'plan ' + n + ' result ' + JSON.stringify(plain(r)));
      ok(r.report && r.report.v === 1 && r.report.won === (r.winner === 0), 'plan ' + n + ' report');
      played++;
    }
    C.end();
  }
}
{
  // Tied when the clock runs out: a shootout, and its numbers come back.
  const m = cpu(w, C.start(planOf(2), PREFS));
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
    r.report.score[1] = 99;
    ok(m.pens.n[0] !== 99 && m.score[0] === 1 && m.score[1] === 1, 'the result shares the match’s numbers');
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
  const r = C.result(m);
  same([r.attempt, plain(r.score), r.pens, r.winner], ['c1', [2, 0], null, 0], 'left at the banner');
  C.end();
}
section(played + ' CPU matches and a shootout end with a winner');

// ------------------------------------------------- how much training counts
const N = Number(process.argv[2]) || 100;
const LEVELS = [1, 5, 10];
const t0 = Date.now();
const jobs = [];
for (const up of LEVELS) for (let n = 1; n <= 5; n++) jobs.push({ n, up });
let next = 0;
const run = (j) =>
  new Promise((done) => {
    let r = null;
    fork(__filename, ['worker', String(j.n), String(j.up), 'normal', String(N)])
      .on('message', (m) => (r = m))
      .on('exit', () => done(Object.assign(j, { r })));
  });
const lane = async () => {
  while (next < jobs.length) await run(jobs[next++]);
};
Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 2) }, lane)).then(() => {
  const rate = {};
  for (const up of LEVELS) {
    const all = jobs.filter((j) => j.up === up);
    if (all.some((j) => !j.r)) return ok(false, 'level ' + up + ': the matches crashed');
    ok(all.every((j) => !j.r.stuck), 'level ' + up + ': matches never finished');
    const sum = (k) => all.reduce((a, j) => a + j.r[k], 0);
    rate[up] = (sum('won') / sum('played')) * 100;
    console.log('     crew level ' + String(up).padStart(2) + ' against normal CPU sides: wins ' + rate[up].toFixed(0) + '%  (goals ' + (sum('us') / sum('played')).toFixed(2) + ' - ' + (sum('them') / sum('played')).toFixed(2) + ';  by fixture ' + all.map((j) => Math.round((j.r.won / j.r.played) * 100)).join(' ') + ')');
  }
  // Loose bounds: a few hundred matches still wobble by several points.
  ok(rate[10] - rate[1] > 8, 'training is not felt: ' + rate[1].toFixed(0) + '% to ' + rate[10].toFixed(0) + '%');
  ok(rate[10] < 88, 'a trained crew nearly always wins: ' + rate[10].toFixed(0) + '%');
  section(N * 5 + ' matches a level in ' + Math.round((Date.now() - t0) / 1000) + 's');
  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
});
