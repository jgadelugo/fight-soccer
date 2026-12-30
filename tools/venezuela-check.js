'use strict';
// Venezuela's rules, routes and words. docs/legends/venezuela-interface.md
//   node tools/venezuela-check.js            everything, the parts side by side
//   node tools/venezuela-check.js words|state|career
// The career part makes real careers (a Rookie one takes 20 s), so every home and
// kind of career is a job of its own. node tools/venezuela-check.js career 3: one job.
const path = require('path');
const { spawn } = require('child_process');
const os = require('os');

const [part, job] = [process.argv[2], Number(process.argv[3])];
// Four whole trips, then fifteen homes in two kinds of career. The slow ones first.
const JOBS = 4 + 15 * 2;
const AT_ONCE = Math.max(4, Math.floor(os.cpus().length / 2));

// ---------------------------------------------------------------- side by side
function run(args) {
  return new Promise((res) => {
    let out = '';
    const p = spawn(process.execPath, [__filename].concat(args), { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => res({ args, out, code }));
  });
}
const careers = () => Array.from({ length: JOBS }, (_, i) => ['career', String(i)]);
// So many at a time, in the order given.
async function pool(all) {
  const out = [];
  let next = 0;
  const one = async () => {
    while (next < all.length) {
      const i = next++;
      out[i] = await run(all[i]);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, one));
  return out;
}
if (!part || (part === 'career' && process.argv[3] === undefined)) {
  const t = Date.now();
  pool(part ? careers() : [['words'], ['state']].concat(careers())).then((all) => {
    for (const q of all) {
      if (q.code || q.args[0] !== 'career') process.stdout.write('\n== ' + q.args.join(' ') + (q.code ? ' (FAILED)' : '') + '\n' + q.out);
    }
    const good = all.filter((q) => q.args[0] === 'career' && !q.code).length;
    console.log('\ncareer jobs passed: ' + good + ' of ' + JOBS);
    const failed = all.filter((q) => q.code).length;
    console.log('\n' + (failed ? failed + ' part(s) failed' : 'all parts passed') + ' in ' + ((Date.now() - t) / 1000).toFixed(0) + ' s');
    process.exitCode = failed ? 1 : 0;
  });
  return;
}

const { load, match, ok, same, section, done } = require(path.join(__dirname, 'venezuela-load.js'));
const w = load({});
const FS = w.FS;
const fx = w.fx;
const full = FS.Venezuela;
const HOMES = fx.HOMES.concat('mine');
const copy = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------- playing without a pitch
let seq = 0;
const ALL = () => ({
  goals: [fx.goal({ by: 'captain', assist: 'chipi', trio: true, switch: true, chip: true, cross: true, def: true, quick: true, relay: true, late: true }), fx.goal({ by: 'chipi', assist: 'captain' })],
  saves: 4, photo: fx.photo({ taken: 3, saved: 1, blocked: 2 }),
  tactic_beaten: 3, kept: 3, conceded: 0, seq: fx.seq({ full: 1, cut: 1, runs: 1 }),
});
// how: 'won' | 'lost' | 'pens' | 'penslost' | 'big' | 'all' (won with every star)
function ended(p, how) {
  const score = { won: [2, 1], lost: [1, 3], pens: [1, 1], penslost: [2, 2], big: [5, 0], all: [2, 0] }[how];
  const pens = how === 'pens' ? [4, 3] : how === 'penslost' ? [2, 3] : null;
  const winner = (pens || score)[0] > (pens || score)[1] ? 0 : 1;
  const r = { attempt: p.attempt, score, pens, winner };
  const goals = [];
  for (let i = 0; i < score[0]; i++) goals.push(fx.goal({ by: i % 2 ? 'captain' : p.sides[0].out[0], assist: '' }));
  for (let i = 0; i < score[1]; i++) goals.push(fx.goal({ team: 1, by: 'captain' }));
  const facts = fx.facts(Object.assign({ goals, conceded: score[1], kind: p.e, tactic: p.rules.ven.tactic, coach: p.rules.ven.coach }, r, how === 'all' ? ALL() : null));
  return { r, facts };
}
// Plays one match of a chapter on made-up results. { state, outcome, grants, plan }
function play(ch, state, ctx, e, how) {
  const p = ch.plan(state, ctx, 'a' + ++seq, e ? { e } : undefined);
  if (!p) return null;
  const { r, facts } = ended(p, how || 'won');
  const got = ch.finish(state, ctx, p, r, facts);
  return got && Object.assign({ plan: p }, got);
}
// The trip up to a sample of the fixture's: 'new' 'post' 'half' 'foto' 'derbi' 'pase' 'retry' 'salto' 'cleared'
function at(name, ctx, o) {
  o = o || {};
  let s = full.fresh();
  if (name === 'new') return s;
  s = play(full, s, ctx, 'patio', o.patio || 'won').state;
  if (name === 'post') return s;
  const [one, two] = o.route || fx.without(o.skip || 'viento');
  s = play(full, s, ctx, one, o.town || 'won').state;
  if (name === 'half') return s;
  s = play(full, s, ctx, two, o.town || 'won').state;
  for (const e of ['foto', 'derbi', 'pase']) {
    if (name === e) return s;
    s = play(full, s, ctx, e, o[e] || 'won').state;
  }
  if (name === 'salto') return s;
  if (name === 'retry') return play(full, s, ctx, 'salto', 'lost').state;
  return play(full, s, ctx, 'salto', o.salto || 'won').state;
}
const STEPS = ['new', 'post', 'half', 'foto', 'derbi', 'pase', 'retry', 'salto', 'cleared'];
// The sample from which each match is the one to play.
const BEFORE = { patio: 'new', cabina: 'post', rayo: 'post', viento: 'post', foto: 'foto', derbi: 'derbi', pase: 'pase', salto: 'salto' };

// ---------------------------------------------------------------- words
const BAD = /undefined|\bnull\b|\[object|NaN/;
function texts(v, at, out) {
  if (typeof v === 'string') out.push([at, v]);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) texts(v[k], at + '.' + k, out);
  return out;
}
const LIMIT = [
  [/\.(scene|lines|talk)\.\d+\.text$/, 90], [/\.letter\.text$/, 90], [/\.memory$/, 90], [/\.help$/, 90], [/\.stickers\.\d+\.text$/, 90],
  [/\.tactic\.(line|warn|weak)$/, 60], [/\.rival\.line$/, 90], [/\.blurb$/, 90], [/\.twist$/, 44], [/\.title$/, 22], [/\.stars\.\d+\.text$/, 48],
];
const WHO = ['kid', 'valeria', 'chela', 'merida', 'lago', 'yaque', 'selfie', 'ribera', 'rival', 'you'];
let strings = 0;
function words(v, label, bad) {
  for (const [p, s] of texts(v, '', [])) {
    strings++;
    if (BAD.test(s)) bad.push(label + p + ': ' + s);
    const rule = LIMIT.find((q) => q[0].test(p));
    if (rule && s.length > rule[1]) bad.push(label + p + ' (' + s.length + '): ' + s);
    if (/\.who$/.test(p) && !WHO.includes(s)) bad.push(label + p + ': ' + s);
    if (/\.(scene|lines|talk)\.\d+\.text$/.test(p) && !s) bad.push(label + p + ': empty');
    if (/\.(scene|lines)\.(\d+)\./.test(p) && Number(/\.(?:scene|lines)\.(\d+)\./.exec(p)[1]) > 3) bad.push(label + p + ': a fifth line');
  }
}

function checkWords() {
  section('words, every home, every stage of the trip');
  for (const home of HOMES) {
    const bad = [];
    for (const name of STEPS) {
      const ctx = fx.ctx(home, { top: name === 'retry' });
      for (const skip of fx.TOWNS) words(full.view(at(name, ctx, { skip }), ctx), name, bad);
    }
    const ctx = fx.ctx(home);
    for (const e of fx.IDS) {
      const before = BEFORE[e];
      for (const how of ['won', 'lost', 'pens', 'penslost', 'big', 'all']) {
        const got = play(full, at(before, ctx), ctx, e, how);
        words(got.outcome, e + ' ' + how, bad);
        // and again, as a replay; for viento, as the town left for last
        const again = play(full, at('cleared', ctx), ctx, e, how);
        words(again.outcome, 'replay ' + e + ' ' + how, bad);
        words(full.view(again.state, ctx), 'after ' + e + ' ' + how, bad);
      }
    }
    ok(!bad.length, home + ': ' + bad.slice(0, 4).join(' | '));
  }

  section('every ready-made captain as the rival');
  const names = HOMES.filter((h) => h !== 'mine').map((h) => FS.Career.ready(FS.Career.PAIRS[h][0]).n);
  same(Array.from(new Set(names)).sort(), FS.VenezuelaCast.VOICES.slice().sort(), 'a voice for each of the fourteen');
  const bags = [];
  for (const n of FS.VenezuelaCast.VOICES) {
    const bad = [];
    const ctx = fx.ctx('barcelona');
    ctx.rival.captain = Object.assign({}, ctx.rival.captain, { n });
    ctx.rivalOrigin = Object.assign({}, ctx.rivalOrigin, { name: 'MMMMMMMMMMMM' });
    for (const won of [true, false]) {
      ctx.meetings = [{ chapter: 'par', n: 5, won, score: [12, 11], pens: [11, 12] }];
      if (won) ctx.meetings[0].pens = [12, 11];
      for (const name of ['foto', 'derbi', 'pase', 'salto', 'cleared']) words(full.view(at(name, ctx), ctx), name, bad);
      for (const how of ['won', 'lost']) words(play(full, at('derbi', ctx), ctx, 'derbi', how).outcome, how, bad);
    }
    ok(!bad.length, n + ': ' + bad.slice(0, 3).join(' | '));
    bags.push(full.view(at('derbi', ctx), ctx).rival.line);
  }
  ok(new Set(bags).size === bags.length && bags.every((s) => /sticker|square/i.test(s)), 'each says something of their own about the missing sticker');

  section('lines follow what happened');
  const said = (o) => o.lines.map((q) => q.text).join(' ');
  const vz = fx.ctx('venezuela');
  ok(/Paris and still owe me a ball/.test(full.view(full.fresh(), vz).events[0].scene[0].text), 'homecoming for a Venezuelan crew');
  const col = fx.ctx('colombia');
  ok(/Maru Turpial/.test(full.view(full.fresh(), col).events[0].scene.map((q) => q.text).join(' ')), 'Colombia meets a Venezuelan everybody knows');
  const b = fx.ctx('barcelona');
  const patio = play(full, full.fresh(), b, 'patio', 'won').outcome;
  ok(/Tía Chancla is on the COVER/.test(said(patio)), 'the rival is on the cover');
  ok(/penalties/i.test(said(play(full, full.fresh(), b, 'patio', 'pens').outcome)), 'penalties are told');
  const solo = fx.facts({ attempt: 'z', score: [3, 1], winner: 0, goals: [] });
  const p = full.plan(at('salto', b), b, 'z');
  const blank = full.finish(at('salto', b), b, p, { attempt: 'z', score: [3, 1], pens: null, winner: 0 }, solo);
  ok(blank.state.photo.scorer === '' && !/winner|scored/i.test(blank.outcome.memory), 'no scorer known: no hero invented');
  ok(full.view(blank.state, b).champion.photo.scorer === null, 'and the photo leaves it blank');
  const pens = play(full, at('salto', b), b, 'salto', 'pens');
  ok(pens.state.photo.scorer === '' && /4-3 on penalties/.test(pens.outcome.memory), 'penalties: the shootout score, no scorer');
  const named = play(full, at('salto', b), b, 'salto', 'won');
  const who = named.state.photo.scorer;
  ok(who === 'captain', 'the decisive goal of a 2-1 is the second of yours: ' + who);
  ok(named.outcome.memory.includes(b.you.captain.n + ' got the winner'), named.outcome.memory);
  const beat = play(full, at('derbi', b), b, 'derbi', 'all').outcome;
  ok(beat.sticker.state === 'got' && beat.tactic.beaten === 3 && /upside down/.test(said(beat)), 'the tactic beaten is said');
  // The card, the words and the album say the same about the sticker on your rival's bag.
  for (const [how, n, turned] of [['lost', 0, false], ['lost', 1, false], ['lost', 2, false], ['lost', 3, true], ['won', 0, true], ['won', 1, true]]) {
    const at0 = at('derbi', b);
    const q = full.plan(at0, b, 'turn');
    const x = ended(q, how);
    const { state: s, outcome: o } = full.finish(at0, b, q, x.r, Object.assign(x.facts, { tactic_beaten: n, conceded: 1 }));
    const bag = full.view(s, b).stickers.find((k) => k.state === 'flipped' || k.state === 'taken');
    const what = how + ', beaten ' + n;
    ok((bag.state === 'flipped') === turned, what + ': the album has it ' + bag.state);
    ok(o.tactic.turned === turned, what + ': the card says the same');
    ok(/upside down/.test(said(o)) === turned && /upright/.test(said(o)) === !turned, what + ': so does Barajita');
    ok(!/trick once/.test(said(o)), what + ': nobody says that once is enough');
  }
  const boss = FS.Ladder.BOSSES.find((q) => q.id === 'angel');
  ok(JSON.stringify(FS.VenezuelaCast.legend('selfie').look) === JSON.stringify(boss.legend.look) && FS.VenezuelaCast.legend('selfie').n === boss.legend.n, 'Saint Selfie is the one from the ladder');
  for (const [e, who] of [['foto', 'selfie'], ['pase', 'ribera']]) {
    const v = full.view(at(e, b), b).events.find((q) => q.e === e);
    ok(v.scene.some((q) => q.who === who), e + ': its own captain talks before it');
    const [won, lost] = ['won', 'lost'].map((how) => said(play(full, at(e, b), b, e, how).outcome));
    ok(won !== lost && won && lost, e + ': a win and a defeat are not told alike');
  }
  console.log('  ' + strings + ' strings read');
}

// ---------------------------------------------------------------- state
function checkState() {
  const ctx = fx.ctx('barcelona');

  section('the chapter is sound');
  const IDS = ['patio', 'cabina', 'rayo', 'viento', 'foto', 'derbi', 'pase', 'salto'];
  same(FS.CareerChapters.problems(full), [], 'no problems');
  same(full.EVENTS.map((q) => q.e), IDS, 'events in order');
  same(fx.IDS, IDS, 'and in the samples');
  ok(full.EVENTS.every((q) => !('who' in q) && q.foe && q.stars.length === 3 && q.title), 'foe, not who, and three stars');
  ok(new Set([].concat(...full.EVENTS.map((q) => q.stars.slice(1).map((t) => t.id)))).size === 16, 'sixteen different things to do besides winning');
  same(full.stars(full.fresh()), { got: 0, max: 24 }, 'stars');
  ok(full.read(copy(full.fresh())) && !full.cleared(full.fresh()) && !full.collected(full.fresh()), 'a fresh state reads');
  ok(FS.CareerChapters.get('ven') === full, 'this page knows it');
  // Where it stands on the road, in both kinds of career, and its courts.
  const road = (rules) => Array.from(FS.CareerChapters.list(rules)).map((q) => FS.CareerChapters.info(q).id);
  same([road('classic'), road('rookie')], [['rio', 'bue', 'par', 'ven', 'col', 'mex'], ['rio', 'bue', 'par', 'tour', 'ven', 'col', 'mex']], 'after Paris, and the Tour, and before Colombia');
  for (const e of full.EVENTS) {
    const v = FS.VENUES[e.venue || e.court];
    ok(v && v.key && ['rio', 'bue', 'par'].includes(v.song), e.e + ' has a court with a song');
    FS.Audio.music(v && v.key);
    ok(FS.Audio.song, e.e + ' is not silent');
  }
  same(Array.from(FS.VENUE_ORDER), ['rio', 'bue', 'par'], 'no menu and no online game offers its courts');

  section('all six routes');
  const HOST = { cabina: ['merida', 'mer'], rayo: ['lago', 'mar'], viento: ['yaque', 'yaq'], foto: ['selfie', 'azo'], pase: ['ribera', 'can'] };
  const ROUTES = [];
  for (const a of fx.TOWNS) for (const b of fx.TOWNS) if (a !== b) ROUTES.push([a, b, fx.TOWNS.find((e) => e !== a && e !== b)]);
  same(ROUTES.length, 6, 'six');
  for (const [first, second, theirs] of ROUTES) {
    const tag = first + ' then ' + second + ': ';
    const states = (s) => full.view(s, ctx).events.map((q) => q.state);
    const want = (o) => IDS.map((e) => o[e] || 'locked');
    const posts = (s) => full.view(s, ctx).posts.map((q) => q.state).join(' ');
    const cards = (o) => fx.TOWNS.map((e) => o[e] || 'open').join(' ');
    const shut = (s, ...es) => es.every((e) => full.plan(s, ctx, 'x', { e }) === null);
    let s = full.fresh();
    ok(shut(s, 'foto', 'derbi', 'pase', 'salto', first), tag + 'nothing before the patio');
    let got = play(full, s, ctx, undefined, 'lost'); // losing moves on
    s = got.state;
    same([got.outcome.e, got.outcome.next, got.outcome.moved, got.outcome.meeting], ['patio', 'post', true, false], tag + 'patio lost');
    same(full.view(s, ctx).stage, 'post', tag + 'a postcard next');
    ok(!full.plan(s, ctx, 'x') && shut(s, 'foto', 'derbi', 'pase', 'salto'), tag + 'no way home without the towns');
    same(states(s), want({ patio: 'done', cabina: 'open', rayo: 'open', viento: 'open' }), tag + 'three towns open');
    // Setting off for one and turning back leaves all of them open.
    const was = JSON.stringify(s);
    ok(full.plan(s, ctx, 'out', { e: theirs }) && JSON.stringify(s) === was && posts(s) === 'open open open', tag + 'setting off commits nothing');
    for (const [i, e] of [first, second].entries()) {
      const t = full.plan(s, ctx, 't' + i, { e });
      same([t.e, t.foe, t.venue, t.rules.ven.kind, t.rules.ven.tactic, t.n], [e, HOST[e][0], HOST[e][1], e, null, IDS.indexOf(e) + 1], tag + 'the town’s own match');
      ok(match(FS, t) !== null, tag + 'which starts');
      const late = full.plan(s, ctx, 'late', { e: theirs }); // planned in another tab, before the choice was made
      const before = copy(s);
      got = play(full, s, ctx, e, 'lost'); // losing it moves on too
      s = got.state;
      same([got.outcome.next, got.outcome.moved, got.outcome.meeting, got.outcome.sticker.state], [i ? 'map' : 'post', true, false, 'got'], tag + 'town lost, moves on');
      const x = ended(t, 'won');
      ok(full.finish(before, ctx, t, x.r, x.facts) && full.finish(s, ctx, t, x.r, x.facts) === null, tag + 'the same town twice is once');
      if (!i) {
        same([full.view(s, ctx).stage, full.view(s, ctx).at, posts(s)], ['post', 2, cards({ [first]: 'picked' })], tag + 'one trip left');
        same(states(s), want({ patio: 'done', [first]: 'done', [second]: 'open', [theirs]: 'open' }), tag + 'two towns open');
        ok(!full.plan(s, ctx, 'x') && shut(s, 'foto', 'derbi'), tag + 'one town is not enough');
        // Playing the first again does not use up the second trip.
        const again = play(full, s, ctx, first, 'won');
        same([again.state.route, again.outcome.replay, again.outcome.next], [[first], true, 'map'], tag + 'a replay is not a trip');
      } else {
        const l = ended(late, 'won');
        ok(shut(s, theirs) && full.finish(s, ctx, late, l.r, l.facts) === null, tag + 'the choice is final');
      }
    }
    ok(full.act(s, ctx, { a: 'pick', e: theirs }) === null, tag + 'and no button changes it');
    same([s.route, posts(s)], [[first, second], cards({ [first]: 'picked', [second]: 'picked', [theirs]: 'taken' })], tag + 'posts');
    const where = () => full.view(s, ctx).stickers.find((q) => q.id === theirs).state;
    same(where(), 'taken', tag + 'their sticker is on the rival’s bag');

    // Home: the rooftop, and what the rival took.
    same(states(s), want({ patio: 'done', [first]: 'done', [second]: 'done', foto: 'next' }), tag + 'the rooftop is next');
    ok(shut(s, 'derbi', 'pase', 'salto', theirs), tag + 'and nothing else');
    let p = full.plan(s, ctx, 'p1');
    same([p.e, p.foe, p.venue, p.duration, p.rules.ven.tactic, p.n], ['foto', 'selfie', 'azo', 90, null, 5], tag + 'the rooftop’s match');
    ok(match(FS, p) !== null, tag + 'which starts');
    got = play(full, s, ctx, 'foto', 'lost');
    s = got.state;
    same([got.outcome.next, got.outcome.moved, got.outcome.meeting, got.outcome.sticker.state], ['reveal', true, false, 'got'], tag + 'rooftop lost, and now the rival’s sticker');

    p = full.plan(s, ctx, 'd1');
    same([p.e, p.foe, p.venue, p.difficulty, p.duration, p.items, p.rules.ven.tactic], ['derbi', 'rival', 'ccn', 'normal', 120, null, theirs], tag + 'their tactic is the third one');
    ok(match(FS, p) !== null && shut(s, 'pase', 'salto', theirs), tag + 'and the match starts');
    got = play(full, s, ctx, 'derbi', 'lost');
    s = got.state;
    same([got.outcome.meeting, got.outcome.next, got.outcome.moved, got.outcome.tactic.id], [true, 'map', true, theirs], tag + 'derby lost, moves on');
    same([full.view(s, ctx).events.find((q) => q.e === theirs).state, full.summary(s).next, full.plan(s, ctx, 'x').e], ['open', 'PASE DE ENTRADA', 'pase'], tag + 'the town you left opens, and the river is still next');

    p = full.plan(s, ctx, 'r1');
    same([p.e, p.foe, p.venue, p.duration, p.rules.ven.tactic, p.n], ['pase', 'ribera', 'can', 120, null, 7], tag + 'the river’s match');
    ok(match(FS, p) !== null && shut(s, 'salto'), tag + 'which starts');
    got = play(full, s, ctx, 'pase', 'lost');
    s = got.state;
    same([got.outcome.next, got.outcome.moved, full.plan(s, ctx, 'x').e], ['map', true, 'salto'], tag + 'river lost, on to the falls');
    got = play(full, s, ctx, 'salto', 'lost');
    s = got.state;
    same([got.outcome.moved, got.outcome.sticker.state, got.grants.length], [false, 'empty', 0], tag + 'the final must be won');
    const c = full.plan(s, ctx, 'f2');
    same([c.rules.ven.coach, c.difficulty, c.items], [true, 'easy', []], tag + 'the next try is coached');
    const last = full.view(s, ctx).events.find((q) => q.e === 'salto');
    ok(last.retry && last.coach, tag + 'and says so');
    // The town left behind can be played on the way, as well as afterwards.
    const early = play(full, s, ctx, theirs, 'lost');
    same([early.state.route, early.outcome.moved, early.outcome.next, full.plan(early.state, ctx, 'x').e], [[first, second], true, 'map', 'salto'], tag + 'the third town before the final');
    ok(full.read(copy(early.state)), tag + 'and that save reads');
    got = play(full, s, ctx, 'salto', 'won');
    s = got.state;
    same([got.outcome.coach, got.outcome.next, got.outcome.moved, full.cleared(s), full.collected(s)], [true, 'champion', true, true, false], tag + 'won on the second try');
    same(got.grants.map((g) => g.key), ['ven:salto:trophy', 'ven:salto:trophy:xp'], tag + 'the same prize');
    same([got.grants[0].id, got.grants[0].kind, got.grants[1].who], ['ven-salto', 'trophy', 'four'], tag + 'trophy and a little XP');
    ok(full.plan(s, ctx, 'x') === null, tag + 'nothing left to play next');
    ok(full.summary(s).finale.e === 'salto' && full.summary(s).next === '', tag + 'summary');
    ok(full.view(s, ctx).status.startsWith('Champion · 7/8 events played · '), full.view(s, ctx).status);
    // The town left for last: its own sticker and stars, and nothing else moves.
    const kept = copy([s.meeting, s.route, s.photo]);
    got = play(full, s, ctx, theirs, 'won');
    s = got.state;
    same([got.outcome.replay, got.outcome.moved, got.outcome.next, got.outcome.meeting, got.grants.length], [false, true, 'map', false, 0], tag + 'the third town, afterwards');
    same([s.meeting, s.route, s.photo], kept, tag + 'it rewrites nothing');
    same([where(), full.view(s, ctx).status.startsWith('Champion · 8/8 events played · ')], ['got', true], tag + 'eight stickers');
    ok(full.read(copy(s)), tag + 'and the save reads');
  }

  section('replays, duplicates, stale plans');
  let s = at('derbi', ctx);
  const d = full.plan(s, ctx, 'dup');
  const one = ended(d, 'won');
  const after = full.finish(s, ctx, d, one.r, one.facts).state;
  ok(full.finish(after, ctx, d, one.r, one.facts) === null, 'the same finish twice');
  ok(full.finish(after, ctx, Object.assign({}, d, { attempt: 'other' }), Object.assign({}, one.r, { attempt: 'other' }), Object.assign({}, one.facts, { attempt: 'other' })) === null, 'a stale first-time plan');
  ok(full.finish(s, ctx, d, Object.assign({}, one.r, { attempt: 'no' }), one.facts) === null, 'another match’s result');
  ok(full.finish(s, ctx, d, one.r, null) === null && full.finish(s, ctx, d, Object.assign({}, one.r, { winner: 1 }), one.facts) === null, 'no facts, or a winner that does not fit');
  ok(full.finish(s, ctx, Object.assign({}, d, { chapter: 'par' }), one.r, one.facts) === null, 'another chapter’s plan');
  const wrong = Object.assign({}, d, { rules: { ven: Object.assign({}, d.rules.ven, { tactic: 'cabina' }) } });
  ok(full.finish(s, ctx, wrong, one.r, one.facts) === null, 'a plan with the wrong tactic');
  const before = JSON.stringify(s);
  full.plan(s, ctx, 'quit');
  ok(JSON.stringify(s) === before, 'planning and leaving commits nothing');
  s = play(full, at('cleared', ctx, { derbi: 'lost' }), ctx, 'viento', 'lost').state;
  for (const e of fx.IDS) {
    const got = play(full, s, ctx, e, 'all');
    same([got.outcome.replay, got.outcome.meeting, got.outcome.moved, got.outcome.next], [true, false, false, 'map'], e + ' replayed');
    same([got.state.meeting, got.state.route, got.state.photo, got.grants.length], [s.meeting, s.route, s.photo, 0], e + ': the road and the meeting stay');
    ok(got.outcome.stars.every((q, i) => q.got && (!q.had || s.events[e].stars[i])), e + ': a replay only adds stars');
    const lost = play(full, got.state, ctx, e, 'lost');
    same(lost.state.events[e].stars, got.state.events[e].stars, e + ': and never takes one away');
    s = lost.state;
    ok(full.read(copy(s)), e + ': still a good save');
  }
  same(full.stars(s), { got: 24, max: 24 }, 'twenty-four of twenty-four');
  ok(full.collected(s), 'all collected');

  section('a save that has been meddled with');
  const good = copy(at('cleared', ctx));
  const bent = (fn) => {
    const o = copy(good);
    fn(o);
    return full.read(o) === null;
  };
  ok(full.read(good), 'the good one');
  const breaks = {
    'extra key': (o) => (o.x = 1), 'no route': (o) => (o.route = []), 'half a route': (o) => o.route.pop(), 'bad route': (o) => (o.route[1] = 'foto'), 'another route': (o) => (o.route[1] = 'viento'), 'twice there': (o) => (o.route[1] = o.route[0]), 'three': (o) => o.route.push('viento'), 'an old save': (o) => { delete o.route; o.pick = 'cabina'; }, 'no town': (o) => { o.played -= o.events.cabina.played; delete o.events.cabina; },
    'no meeting': (o) => (o.meeting = null), 'played': (o) => o.played++, 'no trophy': (o) => (o.claimed = []), 'two trophies': (o) => o.claimed.push('x'),
    'no photo': (o) => (o.photo = null), 'photo': (o) => (o.photo.gk = 'chipi'), 'star': (o) => (o.events.patio.stars[0] = false),
    'skipped': (o) => delete o.events.patio, 'memory': (o) => (o.events.patio.memory = 'x'.repeat(91)), 'lost': (o) => (o.lost = 5),
  };
  for (const k of Object.keys(breaks)) ok(bent(breaks[k]), k);
  // Before the derby only the two towns you picked can be behind you.
  const both = copy(at('derbi', ctx));
  both.events.viento = copy(both.events.cabina);
  both.played++;
  ok(full.read(both) === null, 'three towns before the derby');
  ok(full.read(null) === null && full.read([]) === null && full.view({ v: 2 }, ctx) === null && full.plan({ v: 2 }, ctx, 'a') === null, 'nonsense');

  let t = full.fresh();
  for (const e of ['patio', 'cabina', 'rayo', 'foto', 'derbi', 'viento', 'pase', 'salto']) t = play(full, t, ctx, e, 'all').state;
  same(full.stars(t), { got: 24, max: 24 }, 'all 24, each at the first try');
  ok(full.cleared(t) && full.collected(t) && full.view(t, ctx).status === 'Champion · 8/8 events played · 24/24 stars', 'collected');

  section('the view and the outcome, key for key against the fixture');
  // Where the two differ, as paths. A key on the rewards is what the career matches words by.
  function differ(got, want, p, out) {
    const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
    if (kind(got) !== kind(want)) out.push(p + ': ' + kind(got) + ' not ' + kind(want));
    else if (kind(got) === 'array') got.forEach((v, i) => (want.length ? differ(v, want[Math.min(i, want.length - 1)], p + '.' + i, out) : 0));
    else if (kind(got) === 'object') {
      for (const k of new Set(Object.keys(got).concat(Object.keys(want)))) {
        if (k === 'key' && /rewards\.\d+$/.test(p)) continue;
        if (!(k in got) || !(k in want)) out.push(p + '.' + k + (k in got ? ': extra' : ': missing'));
        else differ(got[k], want[k], p + '.' + k, out);
      }
    }
    return out;
  }
  for (const name of STEPS) {
    const c = fx.ctx('barcelona');
    const got = full.view(at(name, c, { patio: 'won' }), c);
    const want = fx.vm(name, 'barcelona');
    same(differ(got, want, 'vm', []).slice(0, 8), [], name);
    for (const k of ['stage', 'at', 'id', 'name']) same(got[k], want[k], name + ' ' + k);
    same(got.events.map((q) => q.state), want.events.map((q) => q.state), name + ' event states');
    same(got.stickers.map((q) => [q.id, q.e, q.state]), want.stickers.map((q) => [q.id, q.e, q.state]), name + ' stickers');
    same(got.posts.map((q) => q.state), want.posts.map((q) => q.state), name + ' posts');
  }
  for (const [e, from] of [['patio', 'new'], ['cabina', 'post'], ['rayo', 'half'], ['viento', 'cleared'], ['foto', 'foto'], ['derbi', 'derbi'], ['pase', 'pase'], ['salto', 'salto']]) {
    for (const how of ['won', 'lost']) {
      const c = fx.ctx('barcelona');
      const got = play(full, at(from, c), c, e, how).outcome;
      const want = fx.outcome(e, how === 'won', 'barcelona');
      same(differ(got, want, 'out', []).slice(0, 8), [], e + ' ' + how);
      same([got.n, got.meeting, got.moved, got.next, got.sticker.state], [want.n, want.meeting, want.moved, want.next, want.sticker.state], e + ' ' + how + ' values');
    }
  }

  section('stars come from the facts');
  const stars = (e, from, facts, how) => {
    const s = at(from, ctx);
    const p = full.plan(s, ctx, 'f', { e });
    const x = ended(p, how || 'won');
    return full.finish(s, ctx, p, x.r, Object.assign(x.facts, facts)).state.events[e].stars;
  };
  same(stars('patio', 'new', { goals: [fx.goal({ by: 'captain' }), fx.goal({ by: 'captain' })] }), [true, false, false], 'one scorer, no assist');
  same(stars('patio', 'new', { goals: [fx.goal({ by: 'captain', assist: 'chipi' }), fx.goal({ by: 'chipi' })] }), [true, true, true], 'assist and two');
  same(stars('patio', 'new', { goals: [fx.goal({ by: 'captain', own: true, assist: 'x' }), fx.goal({ team: 1, assist: 'x' })] }), [true, false, false], 'own goals and theirs do not count');
  same(stars('cabina', 'post', { goals: [fx.goal({ cross: true }), fx.goal({ team: 1, def: true })] }), [true, true, false], 'a cross of yours, a defender of theirs');
  same(stars('cabina', 'post', { goals: [fx.goal({ def: true })] }, 'lost'), [false, false, true], 'a defender assist counts in a defeat');
  same(stars('rayo', 'post', { kept: 3 }), [true, true, false], 'kept through three presses, no quick goal');
  same(stars('rayo', 'post', { kept: 2, escapes: 5, goals: [fx.goal({ quick: true })] }), [true, false, true], 'two kept are not three: only the quick one');
  same(stars('viento', 'post', { goals: [fx.goal({ switch: true }), fx.goal({ team: 1, chip: true })] }), [true, true, false], 'your switch, their chip');
  same(stars('viento', 'post', { goals: [fx.goal({ chip: true })] }, 'lost'), [false, false, true], 'a chip counts in a defeat');
  same(stars('foto', 'foto', { photo: fx.photo({ taken: 3, blocked: 2, saved: 1 }) }, 'lost'), [false, true, false], 'three photos spoilt count in a defeat');
  same(stars('foto', 'foto', { photo: fx.photo({ taken: 3, blocked: 2 }) }, 'lost'), [false, false, false], 'two are not three');
  same(stars('foto', 'foto', { photo: fx.photo({ taken: 1, goals: 1 }), goals: [fx.goal({ late: true }), fx.goal({ team: 1, late: true })] }), [true, false, true], 'a late goal of yours');
  same(stars('foto', 'foto', { photo: fx.photo({ taken: 1, goals: 1 }), goals: [fx.goal({}), fx.goal({ team: 1, late: true })] }), [true, false, false], 'a late goal of theirs is not');
  same(stars('pase', 'pase', { goals: [fx.goal({ relay: true })] }), [true, true, false], 'an assist by the last scorer');
  same(stars('pase', 'pase', { saves: 4, goals: [fx.goal({ team: 1, relay: true })] }, 'lost'), [false, false, true], 'four saves count in a defeat, their assist never');
  same(stars('pase', 'pase', { saves: 3 }), [true, false, false], 'three saves are not four');
  same(stars('derbi', 'derbi', { tactic_beaten: 0, conceded: 1 }), [true, false, false], 'derby: neither');
  same(stars('derbi', 'derbi', { tactic_beaten: 3, conceded: 0 }, 'big'), [true, true, true], 'derby: both');
  same(stars('derbi', 'derbi', { tactic_beaten: 2, conceded: 1 }), [true, false, false], 'derby: beaten twice is not three times');
  same(stars('salto', 'salto', { seq: fx.seq({ cut: 1 }), goals: [fx.goal({ team: 1, trio: true })] }, 'lost'), [false, true, false], 'a cut counts in a defeat, their trio never');
  same(stars('salto', 'salto', { seq: fx.seq(), goals: [fx.goal({ trio: true })] }), [true, false, true], 'trio');

  // A star earned when once was enough stays earned: the stop again, with nothing to show.
  for (const [e, from, k] of [['derbi', 'derbi', 1], ['foto', 'foto', 1], ['pase', 'pase', 2]]) {
    const go = (state, how) => {
      const p = full.plan(state, ctx, 'k' + ++seq, { e });
      const x = ended(p, how);
      return full.finish(state, ctx, p, x.r, Object.assign(x.facts, { saves: 0, tactic_beaten: 0, photo: fx.photo() })).state;
    };
    const old = go(at(from, ctx), 'won');
    ok(!old.events[e].stars[k], e + ': nothing done, no star');
    old.events[e].stars[k] = true; // as the old rule left it, after one of each
    ok(full.read(copy(old)), e + ': the old save still reads');
    ok(go(old, 'lost').events[e].stars[k], e + ': and the star stays');
  }

  section('squads and kits');
  for (const home of HOMES) {
    const bad = [];
    for (const o of [{}, { big: true }, { custom: true }, { new: true }]) {
      const c = fx.ctx(home, o);
      for (const [name, e] of [['new', 'patio'], ['post', 'cabina'], ['post', 'rayo'], ['post', 'viento'], ['foto', 'foto'], ['derbi', 'derbi'], ['pase', 'pase'], ['salto', 'salto']]) {
        const p = full.plan(at(name, c), c, 'k', { e });
        if (!match(FS, p)) bad.push(e + ' refused');
        const all = [].concat(...p.sides.map((q) => [q.gk].concat(q.out)));
        if (e !== 'derbi' && new Set(all).size !== all.length) bad.push(e + ' somebody twice');
      }
    }
    ok(!bad.length, home + ': ' + bad.join(', '));
  }
  for (const [who, name, e] of [['chela', 'new', 'patio'], ['merida', 'post', 'cabina'], ['lago', 'post', 'rayo'], ['yaque', 'post', 'viento'], ['selfie', 'foto', 'foto'], ['ribera', 'pase', 'pase'], ['valeria', 'salto', 'salto'], ['rival', 'derbi', 'derbi']]) {
    const c = fx.ctx('barcelona');
    c.origin = Object.assign({}, c.origin, { kit: Object.assign({}, who === 'rival' ? c.rivalOrigin.kit : FS.VenezuelaCast.PEOPLE[who].kit) });
    const p = full.plan(at(name, c), c, 'k', { e });
    const m = match(FS, p);
    ok(m && FS.CareerChapters.apart(m.teams[1].def.c1, m.teams[0].def.c1) >= 150, who + ': an away kit when yours is the same');
  }
  const CREWS = ['chela', 'merida', 'lago', 'yaque', 'selfie', 'ribera', 'valeria'];
  for (const id of CREWS) {
    if (id !== 'selfie') same(FS.Legends.clean(FS.VenezuelaCast.RAW[id]), FS.VenezuelaCast.RAW[id], id + ' passes clean unchanged'); // he is the ladder's own
    const k = FS.VenezuelaCast.PEOPLE[id].kit;
    const crews = CREWS.filter((q) => q !== id).map((q) => FS.VenezuelaCast.PEOPLE[q].kit);
    const near = Object.values(FS.Career.ORIGINS).map((o) => o.kit).concat(FS.Career.KITS, crews).filter((o) => FS.CareerChapters.apart(k.c1, o.c1) < 150);
    ok(!near.length, id + ': a kit unlike any home’s');
  }
  same(FS.VenezuelaCast.legend('valeria').num, 8, 'she wears 8');
}

// ---------------------------------------------------------------- real careers
function checkCareer() {
  const open = (mem, slot) => {
    const q = load({ mem });
    const c = q.FS.Career.create({ slot });
    c.load();
    return { q, c };
  };
  // A Paris-cleared save made without Venezuela on the map, then opened with it.
  const old = (slot, home, o) => {
    const mem = {};
    const q = load({ mem, register: false });
    const kit = q.careers();
    const c = kit.cleared(Object.assign({ slot, home }, o));
    return Object.assign({ mem, kit, made: c }, open(mem, slot));
  };
  const state = (mem, slot) => open(mem, slot).c.own.view('ven');
  // One match by the career's own road: a real one is started, the result is made up.
  function turn(q, c, how, e) {
    const p = c.own.begin('ven', e ? { e } : undefined);
    if (!p) return null;
    const m = match(q.FS, p);
    const { r, facts } = ended(p, how);
    const got = c.own.finish(Object.assign(q.careers().won(p), r), facts);
    return { p, m, got };
  }
  function trip(slot, home, o, label) {
    const t = old(slot, home, o);
    let { q, c, mem } = t;
    const kit = q.careers();
    ok(c.travel('ven'), label + 'travel from a cleared Paris');
    const count = () => {
      const r = c.own.view('ven').rival.record;
      return r.w + r.l;
    };
    const first = count();
    let a = turn(q, c, 'won');
    ok(a && a.m && a.got, label + 'patio');
    kit.box(a.got.rewards);
    kit.train(c);
    kit.unpack(c);
    // Leaving halfway: the town is not chosen by setting off for it.
    const away = c.own.begin('ven', { e: 'cabina' });
    ok(away && c.quit(away.attempt) && c.own.view('ven').posts.every((x) => x.state === 'open'), label + 'left Mérida halfway, both still open');
    a = turn(q, c, 'won', 'rayo');
    ok(a && a.m && a.got && a.got.outcome.next === 'post', label + 'the lake');
    kit.box(a.got.rewards);
    kit.train(c);
    kit.unpack(c);
    ({ q, c } = open(mem, slot));
    same([c.own.view('ven').stage, c.own.view('ven').posts.map((x) => x.state)], ['post', ['open', 'picked', 'open']], label + 'one trip left, also after a reload');
    a = turn(q, c, 'won', 'viento');
    ok(a && a.m && a.got && a.got.outcome.next === 'map', label + 'the beach');
    ok(!c.own.begin('ven', { e: 'cabina' }), label + 'two towns, no more');
    kit.box(a.got.rewards);
    kit.train(c);
    kit.unpack(c);
    const quit = c.own.begin('ven');
    const was = JSON.stringify(c.own.view('ven').events.map((e) => e.state));
    ok(c.quit(quit.attempt) && c.own.finish(Object.assign(kit.won(quit)), ended(quit, 'won').facts) === null, label + 'quit');
    same(JSON.stringify(c.own.view('ven').events.map((e) => e.state)), was, label + 'and nothing moved');
    // A reload with a match open: the old one cannot be finished.
    const stale = c.own.begin('ven');
    ({ q, c } = open(mem, slot));
    ok(stale && c.own.finish(q.careers().won(stale), ended(stale, 'won').facts) === null, label + 'stale after a reload');
    same(c.own.view('ven').at, 3, label + 'the save came back');
    a = turn(q, c, 'won');
    ok(a && a.m && a.got && a.p.e === 'foto' && a.got.outcome.next === 'reveal' && !a.got.outcome.meeting, label + 'the rooftop');
    q.careers().box(a.got.rewards);
    q.careers().train(c);
    q.careers().unpack(c);
    same(count(), first, label + 'which is no derby');
    a = turn(q, c, 'won');
    ok(a && a.m && a.got && a.got.outcome.meeting, label + 'derby');
    ok(c.own.finish(Object.assign(q.careers().won(a.p)), ended(a.p, 'won').facts) === null, label + 'duplicate finish');
    same(count(), first + 1, label + 'the derby counted once');
    q.careers().box(a.got.rewards);
    q.careers().train(c);
    q.careers().unpack(c);
    a = turn(q, c, 'won');
    ok(a && a.m && a.got && a.p.e === 'pase', label + 'the river');
    q.careers().box(a.got.rewards);
    q.careers().train(c);
    q.careers().unpack(c);
    a = turn(q, c, 'lost');
    ok(a && a.m && a.got && a.p.e === 'salto', label + 'final lost');
    q.careers().train(c);
    q.careers().unpack(c);
    ({ q, c } = open(mem, slot));
    a = turn(q, c, 'won');
    ok(a && a.m && a.got && a.p.rules.ven.coach, label + 'coached and won');
    ok(a.got.cleared && a.got.rewards.some((r) => r.name === 'FALTA UNA'), label + 'trophy given: ' + a.got.rewards.map((r) => r.name).join(', '));
    q.careers().box(a.got.rewards);
    q.careers().train(c);
    q.careers().unpack(c);
    ({ q, c } = open(mem, slot));
    same(c.own.view('ven').stage, 'cleared', label + 'still champion after a reload');
    const p = c.own.begin('ven', { e: 'derbi' });
    const x = ended(p, 'won');
    const again = c.own.finish(Object.assign(q.careers().won(p), x.r), x.facts);
    ok(again && again.outcome.replay && !again.outcome.meeting, label + 'derby replayed');
    same(count(), first + 1, label + 'and not counted again');
    // The town that was left, at last.
    a = turn(q, c, 'won', 'cabina');
    ok(a && a.m && a.got && !a.got.outcome.replay && !a.got.outcome.meeting, label + 'Mérida, afterwards');
    same(count(), first + 1, label + 'and no derby counted for it');
    same([state(mem, slot).at, state(mem, slot).stars.max], [8, 24], label + 'eight stops, twenty-four stars to have');
    return { q, c };
  }

  const TRIPS = [
    ['rookie', 'colombia', {}, 'rookie colombia: '],
    ['rookie', 'mine', {}, 'rookie, own home: '],
    ['classic', 'barcelona', { custom: true }, 'custom captain: '],
    ['classic', 'venezuela', { losing: true }, 'venezuela, rival ahead: '],
  ];
  // Every match of the trip, started for real and then left, to move on by a made-up result.
  function squads(slot, home) {
    const { q, c, kit } = old(slot, home);
    const label = slot + ' ' + home + ': ';
    if (!c.travel('ven')) return ok(false, label + 'travel');
    const bad = [];
    for (const e of ['patio', 'cabina', 'viento', 'foto', 'derbi', 'rayo', 'pase', 'salto']) {
      const p = c.own.begin('ven', { e });
      const m = p && match(q.FS, p);
      if (!m) {
        bad.push(e + ' refused');
        break;
      }
      if (p.e !== e) bad.push(e + ' is ' + p.e);
      const x = ended(p, 'won');
      const got = c.own.finish(Object.assign(q.careers().won(p), x.r), x.facts);
      if (!got) bad.push(e + ' not counted');
      else kit.box(got.rewards);
      kit.train(c);
      kit.unpack(c);
    }
    words(c.own.view('ven'), label, bad);
    ok(!bad.length, label + bad.slice(0, 3).join(' | '));
  }

  if (job < TRIPS.length) trip(...TRIPS[job]);
  else {
    const i = job - TRIPS.length;
    squads(i < HOMES.length ? 'rookie' : 'classic', HOMES[i % HOMES.length]);
  }
}

({ words: checkWords, state: checkState, career: checkCareer })[part]();
done();
