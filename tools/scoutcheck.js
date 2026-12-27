'use strict';
// Headless check of the scouting rules (js/careerscout.js).
// 1. Packs and themes.  2. Who comes out, and how often.  3. A mission for every
// star.  4. The fixtures are legal told fixtures.  5. When a mission is met.
// Then every scouting match, CPU against a normal CPU on the player's side: how
// often it is won, and won with its condition. Every match has dice of its own that
// repeat, so the same game gives the same answer. 150 a star, so that a change that only
// shuffles them seldom looks like a broken mission.
//   node tools/scoutcheck.js [matches a star] [crew level]
const { fork } = require('child_process');
const os = require('os');
const vm = require('vm');
const game = require('./headless.js');
const { planner, cpu, play, quiet } = require('./careermatchcheck.js');
const { seeded } = require('./w3kit.js');

const CREW = { gk: ['loco', 'dibu'], out: ['tarzan', 'becks', 'bala', 'rainha'] };

// The plan the career would make of a scouting fixture, for a crew of Barcelona.
function planOf(w, id, tries, level, which) {
  const FS = w.FS;
  const P = planner(w);
  const L = FS.Legends;
  const G = FS.CareerGrowth;
  const f = FS.CareerScout.fixture(id, tries);
  const d = f.opponent;
  const plan = P.plan(1, { up: level, which });
  const you = plan.sides[0];
  you.gk = CREW.gk.find((k) => k !== id);
  you.out = CREW.out.filter((k) => k !== id).slice(0, 2);
  if (level > 1) {
    you.up = { captain: you.up.captain };
    for (const k of [you.gk].concat(you.out)) you.up[k] = P.picks(FS.STARS.find((s) => s.id === k), level, which);
  }
  const mine = [you.gk].concat(you.out);
  const out = d.out.filter((k) => !mine.includes(k)).slice(0, 2);
  const captain = L.clean(FS.CareerChapters.captain(null, d.captain));
  // As the career does it: a keeper of yours does not play against you.
  const gk = [d.gk, 'arana', 'loco', 'dibu'].find((k) => !mine.includes(k));
  const up = {};
  if (d.level > 1) {
    up.captain = P.picks(L.star(captain), d.level);
    for (const k of [gk].concat(out)) up[k] = P.picks(FS.STARS.find((s) => s.id === k), d.level);
  }
  const r = f.rules;
  return Object.assign(plan, {
    attempt: 'c' + id, fixture: f.id, kind: f.kind, title: f.title, venue: r.venue || 'rio', difficulty: r.difficulty || 'easy', duration: r.duration || 90,
    items: r.items ? r.items.slice() : null, ending: r.ending || 'pens', fight: r.fight || null, start: f.start || null,
    sides: [you, { name: captain.n.slice(0, 12), short: d.short, full: captain.n + '’s crew', kit: d.kit, captain, gk, out, up }],
  });
}

if (process.argv[2] === 'worker') {
  const [id, level, from, to] = [process.argv[3]].concat(process.argv.slice(4).map(Number));
  const w = game({ console: quiet });
  const M = vm.runInContext('Math', w);
  const star = Array.from(w.FS.STARS, (s) => s.id).indexOf(id);
  const C = w.FS.CareerMatch;
  const out = { won: 0, met: 0, played: 0, stuck: 0 };
  for (let i = from; i < to; i++) {
    M.random = Math.random = seeded(9000000 + star * 10000 + i);
    const m = play(cpu(w, C.start(planOf(w, id, 0, level, i % 6), { fight: 0, replay: false })));
    const r = C.result(m);
    if (!r) out.stuck++;
    else {
      out.played++;
      out.won += r.winner === 0 ? 1 : 0;
      out.met += w.FS.CareerScout.met(id, r.report, 0) ? 1 : 0;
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
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));

// Dice that repeat.
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const w = game({ console: quiet });
const FS = w.FS;
const Sc = FS.CareerScout;
const Ch = FS.CareerChapters;
const STARS = Array.from(FS.STARS, (s) => s.id);
const TIERS = ['common', 'rising', 'star', 'elite', 'legend'];
const TIER = { tarzan: 0, becks: 0, bala: 0, rainha: 0, loco: 1, dibu: 1, arana: 1, capitano: 1, juancho: 2, caroloca: 2, josedelu: 2, kyky: 2, chipi: 2, dinho: 3, zizou: 3, bicho: 3, magic: 3, migue: 3, oscar: 3, rei: 4, diez: 4, pulga: 4 };
// The album's tiers, when the album is not in this copy yet.
if (FS.Collection && FS.Collection.rarity) STARS.forEach((id) => ok(FS.Collection.rarity(id) === TIERS[TIER[id]], id + ' is ' + FS.Collection.rarity(id) + ' in the album'));
const arr = (a) => Array.from(a);
const ctx = (o) => Object.assign({ free: STARS.slice(), crew: ['loco', 'tarzan', 'becks'], beaten: ['dibu', 'bala'], theme: null, from: null, target: null }, o);

// ------------------------------------------------------- 1. packs and themes
const KINDS = ['scout', 'victory', 'training', 'rivalry', 'poach', 'boss', 'champion'];
same(Object.keys(Sc.PACKS), KINDS, 'the packs');
for (const k of KINDS) {
  const p = Sc.PACKS[k];
  ok(p.id === k && p.name && p.icon && p.text && p.n >= 2 && p.n <= 3 && typeof p.rival === 'boolean', 'pack ' + k);
}
const THEMES = Object.keys(Sc.THEMES);
ok(THEMES.length >= 5, 'themes: ' + THEMES.length);
for (const k of THEMES) {
  const t = Sc.THEMES[k];
  ok(t.id === k && t.name && t.icon && t.text && (!t.of || (t.of.length >= 4 && t.of.every((id) => STARS.includes(id)))), 'theme ' + k);
}
{
  const r = dice(11);
  const seenThemes = new Set();
  for (let i = 0; i < 4000; i++) {
    const free = STARS.filter(() => r() < (i % 10) / 10 + 0.05);
    if (!free.length) free.push(STARS[i % STARS.length]);
    const got = arr(Sc.themes(ctx({ free }), r));
    ok(got.length === 3 && new Set(got).size === 3 && got.every((k) => THEMES.includes(k)), 'themes ' + got);
    got.forEach((k) => seenThemes.add(k));
    const full = got.filter((k) => !Sc.THEMES[k].of || Sc.THEMES[k].of.some((id) => free.includes(id)));
    const possible = THEMES.filter((k) => !Sc.THEMES[k].of || arr(Sc.THEMES[k].of).some((id) => free.includes(id)));
    ok(full.length === Math.min(3, possible.length), 'an empty theme was drawn: ' + got + ' for ' + free);
    // Three themes lead to different people.
    if (free.length >= 12) {
      const of = got.map((k) => (Sc.THEMES[k].of ? free.filter((id) => Sc.THEMES[k].of.includes(id)).join() : free.join()));
      ok(new Set(of).size === 3, 'two themes hold the same people: ' + got);
    }
  }
  same(seenThemes.size, THEMES.length, 'themes ever drawn');
}
section(KINDS.length + ' packs, ' + THEMES.length + ' themes, three drawn with somebody in each');

// ------------------------------------------------------------- 2. who comes out
{
  const r = dice(5);
  const c = ctx();
  const keep = JSON.stringify(c);
  for (const kind of KINDS) {
    for (let i = 0; i < 1500; i++) {
      const free = STARS.filter(() => r() < (i % 8) / 8 + 0.03);
      const theme = i % 2 ? THEMES[i % THEMES.length] : null;
      const q = ctx({ free, theme, beaten: STARS.slice(i % 20, (i % 20) + 2), from: i % 9 === 0 ? ['rei', 'tarzan', 'dibu'] : null });
      const got = arr(Sc.offer(kind, q, r));
      let may = kind === 'training' ? arr(q.crew) : kind === 'poach' ? arr(q.beaten).filter((id) => free.includes(id)) : free;
      if (q.from) may = may.filter((id) => q.from.includes(id));
      ok(got.length <= Sc.PACKS[kind].n && new Set(got).size === got.length && got.every((id) => may.includes(id)), kind + ' offered ' + got + ' out of ' + may);
      ok(!!got.length === !!may.length, kind + ' is empty with somebody to give');
      const themed = theme && Sc.THEMES[theme].of ? may.filter((id) => Sc.THEMES[theme].of.includes(id)) : may;
      ok(got.length === Math.min(Sc.PACKS[kind].n, may.length), kind + ' has ' + got.length + ' cards out of ' + may.length);
      const least = kind === 'boss' ? 3 : kind === 'champion' ? 4 : 0;
      if (least && may.some((id) => TIER[id] >= least)) ok(got.some((id) => TIER[id] >= least), kind + ' broke its promise: ' + got);
      // The theme first: somebody from outside it only when it cannot fill the pack.
      const outside = got.filter((id) => !themed.includes(id)).length;
      ok(outside <= Math.max(0, got.length - themed.length) + (least ? 1 : 0), kind + ' left its theme: ' + got);
    }
  }
  same(JSON.stringify(c), keep, 'ctx was changed');
  same(Sc.offer('nothing', c, r).length, 0, 'an unknown pack');
  same(arr(Sc.offer('scout', c, dice(3))), arr(Sc.offer('scout', c, dice(3))), 'same dice, same offer');
  // How often each rarity shows up, against how many there are of it.
  const share = (kind) => {
    const n = [0, 0, 0, 0, 0];
    for (let i = 0; i < 6000; i++) for (const id of Sc.offer(kind, ctx(), r)) n[TIER[id]]++;
    return n.map((v, t) => v / 6000 / Object.values(TIER).filter((q) => q === t).length);
  };
  for (const kind of ['scout', 'rivalry', 'boss', 'champion']) {
    const p = share(kind);
    console.log('     ' + kind.padEnd(8) + ' chance one given star is in the pack: ' + p.map((v, t) => TIERS[t] + ' ' + (v * 100).toFixed(1) + '%').join(', '));
    if (kind === 'scout') ok(p.every((v, t) => !t || v < p[t - 1]), 'a rarer star is not rarer');
  }
}
section('offers: only who may be there, rarer stars less often, promises kept');

// ------------------------------------------------------------- 3. missions
{
  const texts = new Set();
  for (const id of STARS) {
    const m = Sc.mission(id);
    ok(m.id === id && m.title && m.title.length <= 22 && m.title !== 'WIN THEM OVER', id + ': title ' + m.title);
    ok(m.text && m.text.length <= 48 && m.text !== 'Win the match', id + ': text ' + m.text);
    texts.add(m.text);
  }
  same(texts.size, STARS.length, 'different missions');
}
section(STARS.length + ' missions, all different');

// ------------------------------------------------------------- 4. fixtures
{
  if (!Ch.KINDS.includes('side')) Ch.KINDS.push('side'); // until js/careerchapters.js has it
  const fixtures = [];
  for (const id of STARS) {
    for (const tries of [0, Sc.EASY]) {
      const f = Sc.fixture(id, tries);
      const d = f.opponent;
      ok(f.kind === 'side' && f.must === true && (d.gk === id || d.out[0] === id), id + ' is not in the other team');
      ok(f.rules.duration >= 30 && f.rules.duration <= 120 && f.talk.hello && f.talk.won && f.talk.lost, id + ': rules and talk');
      fixtures.push(f);
    }
    const a = Sc.fixture(id, 0);
    a.rules.duration = 5;
    a.opponent.kit.c1 = '#000000';
    ok(Sc.fixture(id, 0).rules.duration !== 5 && Sc.fixture(id, 0).opponent.kit.c1 !== '#000000', id + ': a fixture is shared');
  }
  for (let i = 0; i < fixtures.length; i += 9) {
    const ch = { id: 'test', order: 9, name: 'TEST', place: 'Here', venue: 'rio', unlock: null, done: { headline: 'DONE', line: 'Done.' }, fixtures: fixtures.slice(i, i + 9).map((f, j) => Object.assign({}, f, { id: 'f' + j })) };
    same(arr(Ch.problems(ch, true)), [], 'fixtures ' + fixtures.slice(i, i + 9).map((f) => f.id));
    ok(fixtures.slice(i, i + 9).every((f) => /^[a-z][a-z0-9]{0,15}$/.test(f.id)), 'fixture ids');
  }
  // Every one starts a real match, also when your crew holds their team-mates.
  for (const id of STARS) {
    const m = FS.CareerMatch.start(planOf(w, id, 0, 1));
    ok(m, id + ': the match does not start');
    ok(m && m.players.some((p) => p.team === 1 && p.look.id === id), id + ' is not on the pitch');
    FS.CareerMatch.end();
  }
}
section('44 fixtures pass the chapter checks and start a match');

// --------------------------------------------------------------- 5. met or not
{
  const report = (o) =>
    Object.assign({ won: true, score: [3, 0], pens: [4, 3], goals: [1, 2, 3].map((i) => ({ team: 0, key: i < 3 ? 'captain' : 'becks', assist: 'loco', own: false, clock: 10, special: true, score: [i, 0] })), team: [{ steals: 3, saves: 3, fights: 1, items: 2, green: 3 }, { fights: 0 }] }, o);
  const nothing = { won: true, score: [1, 1], pens: null, goals: [{ team: 1, key: 'x', assist: null, own: false, clock: 80, special: false, score: [0, 1] }], team: [{ steals: 0, saves: 0, fights: 0, items: 0, green: 0 }, { fights: 1 }] };
  for (const id of STARS) {
    nothing.goals[0].key = id;
    ok(Sc.met(id, report(), 0), id + ': a perfect match does not meet it');
    ok(!Sc.met(id, report({ won: false }), 0) && !Sc.met(id, report({ won: false }), 9), id + ': a defeat met it');
    ok(!Sc.met(id, null, 9), id + ': no report');
    ok(Sc.met(id, nothing, Sc.EASY), id + ': after ' + Sc.EASY + ' tries a win is not enough');
    // Dibu and Oscar ask for a win and nothing else: their rules are the hard part.
    ok(Sc.met(id, nothing, Sc.EASY - 1) === (id === 'dibu' || id === 'oscar'), id + ': met by a match where nothing happened');
  }
}
section('a mission needs a win and its condition; after ' + Sc.EASY + ' tries the win');

// --------------------------------------------------------- the matches, played
const N = Number(process.argv[2]) || 150;
const PART = 50; // matches in one process
const LEVEL = Number(process.argv[3]) || 3;
const t0 = Date.now();
const jobs = STARS.map((id) => ({ id, r: { won: 0, met: 0, played: 0, stuck: 0 } }));
const parts = [];
for (let from = 0; from < N; from += PART) for (const j of jobs) parts.push({ j, from, to: Math.min(N, from + PART) });
let next = 0;
const run = ({ j, from, to }) =>
  new Promise((done) => {
    let r = null;
    fork(__filename, ['worker', j.id, String(LEVEL), String(from), String(to)])
      .on('message', (m) => (r = m))
      .on('exit', () => {
        if (!r) j.r = null; // one that crashed counts for all of them
        else if (j.r) for (const k in r) j.r[k] += r[k];
        done();
      });
  });
const lane = async () => {
  while (next < parts.length) await run(parts[next++]);
};
Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 2) }, lane)).then(() => {
  console.log('     crew level ' + LEVEL + ', CPU at normal on your side: star, wins, wins with the mission');
  for (const j of jobs) {
    if (!j.r) {
      ok(false, j.id + ': the matches crashed');
      continue;
    }
    ok(!j.r.stuck, j.id + ': matches never finished');
    const pc = (v) => Math.round((v / j.r.played) * 100);
    console.log('     ' + j.id.padEnd(9) + String(pc(j.r.won)).padStart(3) + '%' + String(pc(j.r.met)).padStart(4) + '%  ' + Sc.mission(j.id).text);
    // Loose: matches wobble. A CPU does not aim for green, so Migueldinho's is judged by hand.
    ok(pc(j.r.won) >= 25, j.id + ': hardly ever won');
    ok(j.id === 'migue' || pc(j.r.met) >= 8, j.id + ': the mission is hardly ever met');
    ok(pc(j.r.met) <= 90, j.id + ': the mission is a gift');
  }
  section(N + ' matches a star in ' + Math.round((Date.now() - t0) / 1000) + 's');
  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
});
