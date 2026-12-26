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
const short = FS.VenezuelaShort.chapter();
const HOMES = fx.HOMES.concat('mine');
const copy = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------- playing without a pitch
let seq = 0;
const ALL = () => ({
  goals: [fx.goal({ by: 'captain', assist: 'chipi', trio: true, switch: true, chip: true, cross: true, def: true, quick: true }), fx.goal({ by: 'chipi', assist: 'captain' })],
  tactic_beaten: 3, kept: 3, conceded: 0, seq: fx.seq({ full: 1, cut: 1, runs: 1 }),
  got: { block: true, late: true, relay: true, save: true },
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
  const p = ch.planFor(state, ctx, 'a' + ++seq, e ? { e } : undefined);
  if (!p) return null;
  const { r, facts } = ended(p, how || 'won');
  const got = ch.finish(state, ctx, p, r, facts);
  return got && Object.assign({ plan: p }, got);
}
// The short trip up to a sample of the fixture's: 'new' 'post' 'half' 'derbi' 'retry' 'salto' 'cleared'
function at(name, ctx, o) {
  o = o || {};
  let s = short.fresh();
  if (name === 'new') return s;
  s = play(short, s, ctx, 'patio', o.patio || 'won').state;
  if (name === 'post') return s;
  const [one, two] = o.route || fx.without(o.skip || 'viento');
  s = play(short, s, ctx, one, o.town || 'won').state;
  if (name === 'half') return s;
  s = play(short, s, ctx, two, o.town || 'won').state;
  if (name === 'derbi') return s;
  s = play(short, s, ctx, 'derbi', o.derbi || 'won').state;
  if (name === 'salto') return s;
  if (name === 'retry') return play(short, s, ctx, 'salto', 'lost').state;
  return play(short, s, ctx, 'salto', o.salto || 'won').state;
}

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
const WHO = ['kid', 'valeria', 'chela', 'merida', 'lago', 'yaque', 'rival', 'you'];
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
  section('words, every home, every stage of the short trip');
  for (const home of HOMES) {
    const bad = [];
    for (const name of ['new', 'post', 'half', 'derbi', 'retry', 'salto', 'cleared']) {
      const ctx = fx.ctx(home, { top: name === 'retry' });
      for (const skip of fx.TOWNS) words(short.view(at(name, ctx, { skip }), ctx), name, bad);
    }
    const ctx = fx.ctx(home);
    for (const e of fx.IDS) {
      const before = { patio: 'new', cabina: 'post', rayo: 'post', viento: 'post', derbi: 'derbi', salto: 'salto' }[e];
      for (const how of ['won', 'lost', 'pens', 'penslost', 'big', 'all']) {
        const got = play(short, at(before, ctx), ctx, e, how);
        words(got.outcome, e + ' ' + how, bad);
        // and again, as a replay; for viento, as the town left for last
        const again = play(short, at('cleared', ctx), ctx, e, how);
        words(again.outcome, 'replay ' + e + ' ' + how, bad);
        words(short.view(again.state, ctx), 'after ' + e + ' ' + how, bad);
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
      for (const name of ['derbi', 'salto', 'cleared']) words(short.view(at(name, ctx), ctx), name, bad);
      for (const how of ['won', 'lost']) words(play(short, at('derbi', ctx), ctx, 'derbi', how).outcome, how, bad);
    }
    ok(!bad.length, n + ': ' + bad.slice(0, 3).join(' | '));
    bags.push(short.view(at('derbi', ctx), ctx).rival.line);
  }
  ok(new Set(bags).size === bags.length && bags.every((s) => /sticker|square/i.test(s)), 'each says something of their own about the missing sticker');

  section('lines follow what happened');
  const said = (o) => o.lines.map((q) => q.text).join(' ');
  const vz = fx.ctx('venezuela');
  ok(/Paris and still owe me a ball/.test(short.view(short.fresh(), vz).events[0].scene[0].text), 'homecoming for a Venezuelan crew');
  const col = fx.ctx('colombia');
  ok(/Maru Turpial/.test(short.view(short.fresh(), col).events[0].scene.map((q) => q.text).join(' ')), 'Colombia meets a Venezuelan everybody knows');
  const b = fx.ctx('barcelona');
  const patio = play(short, short.fresh(), b, 'patio', 'won').outcome;
  ok(/Tía Chancla is on the COVER/.test(said(patio)), 'the rival is on the cover');
  ok(/penalties/i.test(said(play(short, short.fresh(), b, 'patio', 'pens').outcome)), 'penalties are told');
  const solo = fx.facts({ attempt: 'z', score: [3, 1], winner: 0, goals: [] });
  const p = short.planFor(at('salto', b), b, 'z');
  const blank = short.finish(at('salto', b), b, p, { attempt: 'z', score: [3, 1], pens: null, winner: 0 }, solo);
  ok(blank.state.photo.scorer === '' && !/winner|scored/i.test(blank.outcome.memory), 'no scorer known: no hero invented');
  ok(short.view(blank.state, b).champion.photo.scorer === null, 'and the photo leaves it blank');
  const pens = play(short, at('salto', b), b, 'salto', 'pens');
  ok(pens.state.photo.scorer === '' && /4-3 on penalties/.test(pens.outcome.memory), 'penalties: the shootout score, no scorer');
  const named = play(short, at('salto', b), b, 'salto', 'won');
  const who = named.state.photo.scorer;
  ok(who === 'captain', 'the decisive goal of a 2-1 is the second of yours: ' + who);
  ok(named.outcome.memory.includes(b.you.captain.n + ' got the winner'), named.outcome.memory);
  const beat = play(short, at('derbi', b), b, 'derbi', 'all').outcome;
  ok(beat.sticker.state === 'got' && beat.tactic.beaten === 3 && /upside down/.test(said(beat)), 'the tactic beaten is said');
  console.log('  ' + strings + ' strings read');
}

// ---------------------------------------------------------------- state
function checkState() {
  const ctx = fx.ctx('barcelona');

  section('the chapters are sound');
  for (const [ch, ids] of [[short, ['patio', 'cabina', 'rayo', 'viento', 'derbi', 'salto']], [full, ['patio', 'cabina', 'rayo', 'viento', 'foto', 'derbi', 'pase', 'salto']]]) {
    same(FS.CareerChapters.problems(ch).filter((q) => !q.startsWith('ui()')), [], 'no problems');
    same(ch.EVENTS.map((q) => q.e), ids, 'events in order');
    ok(ch.EVENTS.every((q) => !('who' in q) && q.foe && q.stars.length === 3 && q.title), 'foe, not who, and three stars');
    same(ch.stars(ch.fresh()), { got: 0, max: ids.length * 3 }, 'stars');
    ok(ch.read(copy(ch.fresh())) && !ch.cleared(ch.fresh()) && !ch.collected(ch.fresh()), 'a fresh state reads');
  }
  ok(!FS.CareerChapters.get('ven') || FS.CareerChapters.get('ven').EVENTS.length === 6, 'the full chapter is not registered');
  ok(short.read(copy(full.fresh())) === null && full.read(copy(short.fresh())) === null, 'neither reads the other');
  ok(short.read(copy(at('cleared', ctx))) && full.read(copy(at('cleared', ctx))) === null, 'nor a finished short save');
  same(full.EVENTS.filter((q) => q.built).map((q) => q.e), ['patio', 'cabina', 'rayo', 'viento', 'derbi', 'salto'], 'what is built');

  section('all six routes of the short trip');
  const TOWN = { cabina: ['merida', 'mer'], rayo: ['lago', 'mar'], viento: ['yaque', 'yaq'] };
  const ROUTES = [];
  for (const a of fx.TOWNS) for (const b of fx.TOWNS) if (a !== b) ROUTES.push([a, b, fx.TOWNS.find((e) => e !== a && e !== b)]);
  same(ROUTES.length, 6, 'six');
  for (const [first, second, theirs] of ROUTES) {
    const tag = first + ' then ' + second + ': ';
    const states = (s) => short.view(s, ctx).events.map((q) => q.state);
    const want = (o) => fx.IDS.map((e) => o[e] || 'locked');
    const posts = (s) => short.view(s, ctx).posts.map((q) => q.state).join(' ');
    const cards = (o) => fx.TOWNS.map((e) => o[e] || 'open').join(' ');
    let s = short.fresh();
    ok(['derbi', 'salto', first].every((e) => !short.plan(s, ctx, 'x', { e })), tag + 'nothing before the patio');
    let got = play(short, s, ctx, undefined, 'lost'); // losing moves on
    s = got.state;
    same([got.outcome.e, got.outcome.next, got.outcome.moved, got.outcome.meeting], ['patio', 'post', true, false], tag + 'patio lost');
    same(short.view(s, ctx).stage, 'post', tag + 'a postcard next');
    ok(!short.plan(s, ctx, 'x') && !short.plan(s, ctx, 'x', { e: 'derbi' }) && !short.plan(s, ctx, 'x', { e: 'foto' }), tag + 'no derby without the towns');
    same(states(s), want({ patio: 'done', cabina: 'open', rayo: 'open', viento: 'open' }), tag + 'three towns open');
    // Setting off for one and turning back leaves all of them open.
    const was = JSON.stringify(s);
    ok(short.plan(s, ctx, 'out', { e: theirs }) && JSON.stringify(s) === was && posts(s) === 'open open open', tag + 'setting off commits nothing');
    for (const [i, e] of [first, second].entries()) {
      const t = short.plan(s, ctx, 't' + i, { e });
      same([t.e, t.foe, t.venue, t.rules.ven.kind, t.rules.ven.tactic, t.n], [e, TOWN[e][0], TOWN[e][1], e, null, fx.IDS.indexOf(e) + 1], tag + 'the town’s own match');
      ok(match(FS, t) !== null, tag + 'which starts');
      const late = short.planFor(s, ctx, 'late', { e: theirs }); // planned in another tab, before the choice was made
      got = play(short, s, ctx, e, 'lost'); // losing it moves on too
      s = got.state;
      same([got.outcome.next, got.outcome.moved, got.outcome.meeting, got.outcome.sticker.state], [i ? 'reveal' : 'post', true, false, 'got'], tag + 'town lost, moves on');
      if (!i) {
        same([short.view(s, ctx).stage, short.view(s, ctx).at, posts(s)], ['post', 2, cards({ [first]: 'picked' })], tag + 'one trip left');
        same(states(s), want({ patio: 'done', [first]: 'done', [second]: 'open', [theirs]: 'open' }), tag + 'two towns open');
        ok(!short.plan(s, ctx, 'x') && !short.plan(s, ctx, 'x', { e: 'derbi' }), tag + 'one town is not enough for the derby');
        // Playing the first again does not use up the second trip.
        const again = play(short, s, ctx, first, 'won');
        same([again.state.route, again.outcome.replay, again.outcome.next], [[first], true, 'map'], tag + 'a replay is not a trip');
      } else {
        const l = ended(late, 'won');
        ok(!short.plan(s, ctx, 'x', { e: theirs }) && short.finish(s, ctx, late, l.r, l.facts) === null, tag + 'the choice is final');
      }
    }
    ok(short.act(s, ctx, { a: 'pick', e: theirs }) === null, tag + 'and no button changes it');
    same(states(s), want({ patio: 'done', [first]: 'done', [second]: 'done', derbi: 'next' }), tag + 'the derby is next');
    same([s.route, posts(s)], [[first, second], cards({ [first]: 'picked', [second]: 'picked', [theirs]: 'taken' })], tag + 'posts');
    const p = short.plan(s, ctx, 'd1');
    same([p.e, p.foe, p.venue, p.difficulty, p.duration, p.items, p.rules.ven.tactic], ['derbi', 'rival', 'ccn', 'normal', 120, null, theirs], tag + 'their tactic is the third one');
    ok(match(FS, p) !== null, tag + 'and the match starts');
    const where = () => short.view(s, ctx).stickers.find((q) => q.id === theirs).state;
    same(where(), 'taken', tag + 'their sticker is on the rival’s bag');
    got = play(short, s, ctx, 'derbi', 'lost');
    s = got.state;
    same([got.outcome.meeting, got.outcome.next, got.outcome.moved, got.outcome.tactic.id], [true, 'map', true, theirs], tag + 'derby lost, moves on');
    same([short.view(s, ctx).events.find((q) => q.e === theirs).state, short.summary(s).next, short.plan(s, ctx, 'x').e], ['open', 'LA CASCADA', 'salto'], tag + 'the town you left opens, and the final is still next');
    got = play(short, s, ctx, 'salto', 'lost');
    s = got.state;
    same([got.outcome.moved, got.outcome.sticker.state, got.grants.length], [false, 'empty', 0], tag + 'the final must be won');
    const c = short.plan(s, ctx, 'f2');
    same([c.rules.ven.coach, c.difficulty, c.items], [true, 'easy', []], tag + 'the next try is coached');
    ok(short.view(s, ctx).events[5].retry && short.view(s, ctx).events[5].coach, tag + 'and says so');
    got = play(short, s, ctx, 'salto', 'won');
    s = got.state;
    same([got.outcome.coach, got.outcome.next, got.outcome.moved, short.cleared(s)], [true, 'champion', true, true], tag + 'won on the second try');
    same(got.grants.map((g) => g.key), ['ven:salto:trophy', 'ven:salto:trophy:xp'], tag + 'the same prize');
    same([got.grants[0].id, got.grants[0].kind, got.grants[1].who], ['ven-salto', 'trophy', 'four'], tag + 'trophy and a little XP');
    ok(short.plan(s, ctx, 'x') === null, tag + 'nothing left to play next');
    ok(short.summary(s).finale.e === 'salto' && short.summary(s).next === '', tag + 'summary');
    // The town left for last: its own sticker and stars, and nothing else moves.
    const kept = copy([s.meeting, s.route, s.photo]);
    got = play(short, s, ctx, theirs, 'won');
    s = got.state;
    same([got.outcome.replay, got.outcome.moved, got.outcome.next, got.outcome.meeting, got.grants.length], [false, true, 'map', false, 0], tag + 'the third town, afterwards');
    same([s.meeting, s.route, s.photo], kept, tag + 'it rewrites nothing');
    same([where(), short.view(s, ctx).status.slice(0, 31)], ['got', 'Champion · 6/6 events played · '], tag + 'six stickers');
    ok(short.read(copy(s)), tag + 'and the save reads');
  }

  section('replays, duplicates, stale plans');
  let s = at('derbi', ctx);
  const d = short.planFor(s, ctx, 'dup');
  const one = ended(d, 'won');
  const after = short.finish(s, ctx, d, one.r, one.facts).state;
  ok(short.finish(after, ctx, d, one.r, one.facts) === null, 'the same finish twice');
  ok(short.finish(after, ctx, Object.assign({}, d, { attempt: 'other' }), Object.assign({}, one.r, { attempt: 'other' }), Object.assign({}, one.facts, { attempt: 'other' })) === null, 'a stale first-time plan');
  ok(short.finish(s, ctx, d, Object.assign({}, one.r, { attempt: 'no' }), one.facts) === null, 'another match’s result');
  ok(short.finish(s, ctx, d, one.r, null) === null && short.finish(s, ctx, d, Object.assign({}, one.r, { winner: 1 }), one.facts) === null, 'no facts, or a winner that does not fit');
  ok(short.finish(s, ctx, Object.assign({}, d, { chapter: 'par' }), one.r, one.facts) === null, 'another chapter’s plan');
  const wrong = Object.assign({}, d, { rules: { ven: Object.assign({}, d.rules.ven, { tactic: 'cabina' }) } });
  ok(short.finish(s, ctx, wrong, one.r, one.facts) === null, 'a plan with the wrong tactic');
  const before = JSON.stringify(s);
  short.plan(s, ctx, 'quit');
  ok(JSON.stringify(s) === before, 'planning and leaving commits nothing');
  s = play(short, at('cleared', ctx, { derbi: 'lost' }), ctx, 'viento', 'lost').state;
  for (const e of fx.IDS) {
    const got = play(short, s, ctx, e, 'all');
    same([got.outcome.replay, got.outcome.meeting, got.outcome.moved, got.outcome.next], [true, false, false, 'map'], e + ' replayed');
    same([got.state.meeting, got.state.route, got.state.photo, got.grants.length], [s.meeting, s.route, s.photo, 0], e + ': the road and the meeting stay');
    ok(got.outcome.stars.every((q, i) => q.got && (!q.had || s.events[e].stars[i])), e + ': a replay only adds stars');
    const lost = play(short, got.state, ctx, e, 'lost');
    same(lost.state.events[e].stars, got.state.events[e].stars, e + ': and never takes one away');
    s = lost.state;
    ok(short.read(copy(s)), e + ': still a good save');
  }
  same(short.stars(s), { got: 18, max: 18 }, 'eighteen of eighteen');
  ok(short.collected(s), 'all collected');

  section('a save that has been meddled with');
  const good = copy(at('cleared', ctx));
  const bent = (fn) => {
    const o = copy(good);
    fn(o);
    return short.read(o) === null;
  };
  ok(short.read(good), 'the good one');
  const breaks = {
    'extra key': (o) => (o.x = 1), 'not short': (o) => (o.short = false), 'no route': (o) => (o.route = []), 'half a route': (o) => o.route.pop(), 'bad route': (o) => (o.route[1] = 'foto'), 'another route': (o) => (o.route[1] = 'viento'), 'twice there': (o) => (o.route[1] = o.route[0]), 'three': (o) => o.route.push('viento'), 'an old save': (o) => { delete o.route; o.pick = 'cabina'; }, 'no town': (o) => { o.played -= o.events.cabina.played; delete o.events.cabina; },
    'no meeting': (o) => (o.meeting = null), 'played': (o) => o.played++, 'no trophy': (o) => (o.claimed = []), 'two trophies': (o) => o.claimed.push('x'),
    'no photo': (o) => (o.photo = null), 'photo': (o) => (o.photo.gk = 'chipi'), 'star': (o) => (o.events.patio.stars[0] = false),
    'skipped': (o) => delete o.events.patio, 'memory': (o) => (o.events.patio.memory = 'x'.repeat(91)), 'lost': (o) => (o.lost = 5),
  };
  for (const k of Object.keys(breaks)) ok(bent(breaks[k]), k);
  // Before the derby only the two towns you picked can be behind you.
  const both = copy(at('derbi', ctx));
  both.events.viento = copy(both.events.cabina);
  both.played++;
  ok(short.read(both) === null, 'three towns before the derby');
  ok(short.read(null) === null && short.read([]) === null && short.view({ v: 2 }, ctx) === null && short.plan({ v: 2 }, ctx, 'a') === null, 'nonsense');

  section('all six ordered pairs of the full trip');
  const pairs = [];
  for (const a of full.REGIONS) for (const b of full.REGIONS) if (a !== b) pairs.push([a, b]);
  for (const [a, b] of pairs) {
    const third = full.REGIONS.find((e) => e !== a && e !== b);
    const tag = a + ' then ' + b + ': ';
    let s = full.fresh();
    ok(!full.planFor(s, ctx, 'x', { e: a }), tag + 'no stop before the patio');
    s = play(full, s, ctx, 'patio', 'lost').state;
    ok(full.REGIONS.every((e) => full.planFor(s, ctx, 'x', { e })), tag + 'three stops');
    same(full.REGIONS.filter((e) => full.plan(s, ctx, 'x', { e })), ['cabina', 'rayo', 'viento'], tag + 'all of them built');
    ok(full.view(s, ctx).stage === 'post' && !full.planFor(s, ctx, 'x', { e: 'foto' }), tag + 'two before home');
    const early = full.planFor(s, ctx, 'early', { e: a });
    const x = ended(early, 'lost');
    s = full.finish(s, ctx, early, x.r, x.facts).state;
    same(s.route, [a], tag + 'first');
    ok(full.finish(s, ctx, early, x.r, x.facts) === null, tag + 'no duplicate');
    s = play(full, s, ctx, a, 'won').state; // a replay of the first does not move the route
    same(s.route, [a], tag + 'still one after a replay');
    s = play(full, s, ctx, b, 'lost').state;
    same(s.route, [a, b], tag + 'route');
    ok(!full.planFor(s, ctx, 'x', { e: third }) && !full.planFor(s, ctx, 'x', { e: 'derbi' }), tag + 'third shut, no derby yet');
    same(full.view(s, ctx).stickers.find((q) => q.id === third).state, 'taken', tag + 'sticker taken');
    s = play(full, s, ctx, 'foto', 'lost').state;
    const d = full.plan(s, ctx, 'x', { e: 'derbi' });
    same(d.rules.ven.tactic, third, tag + 'tactic');
    ok(match(FS, d) !== null, tag + 'derby starts');
    s = play(full, s, ctx, 'derbi', 'lost').state;
    ok(full.planFor(s, ctx, 'x', { e: third }) && !full.cleared(s), tag + 'third opens after the derby');
    s = play(full, s, ctx, 'pase', 'lost').state;
    s = play(full, s, ctx, 'salto', 'lost').state;
    ok(!full.cleared(s) && full.plan(s, ctx, 'x', { e: 'salto' }).rules.ven.coach, tag + 'coached');
    const win = play(full, s, ctx, 'salto', 'won');
    s = win.state;
    ok(full.cleared(s) && !full.collected(s) && win.outcome.next === 'champion', tag + 'champion');
    ok(full.view(s, ctx).status.startsWith('Champion · 7/8 events played · '), full.view(s, ctx).status);
    const meeting = copy(s.meeting);
    const last = play(full, s, ctx, third, 'won');
    s = last.state;
    same([last.outcome.replay, last.outcome.meeting, last.outcome.moved], [false, false, true], tag + 'first visit to the third');
    same([s.route, s.meeting], [[a, b], meeting], tag + 'it rewrites nothing');
    ok(last.grants.length === 0 && s.events[third].stars[0], tag + 'its own stars');
    ok(full.read(copy(s)), tag + 'save reads');
  }
  let t = full.fresh();
  for (const e of ['patio', 'cabina', 'rayo', 'foto', 'derbi', 'viento', 'pase', 'salto']) t = play(full, t, ctx, e, 'all').state;
  same(full.stars(t), { got: 24, max: 24 }, 'all 24');
  ok(full.cleared(t) && full.collected(t) && full.view(t, ctx).status === 'Champion · 8/8 events played · 24/24 stars', 'collected');
  words(full.view(t, ctx), 'full', []);
  ok(full.view(full.fresh(), ctx).events.length === 8, 'eight on the full sheet');
  const bad = [];
  for (const e of ['cabina', 'rayo', 'viento', 'foto', 'pase']) {
    let q = full.fresh();
    for (const k of ['patio', 'cabina', 'rayo', 'foto', 'derbi', 'viento', 'pase']) {
      if (k === e) break;
      q = play(full, q, ctx, k, 'won').state;
    }
    const got = play(full, q, ctx, e, 'won');
    words(got.outcome, e, bad);
    words(full.view(got.state, ctx), e, bad);
  }
  ok(!bad.length, 'words of the stops to come: ' + bad.slice(0, 4).join(' | '));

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
  for (const name of ['new', 'post', 'half', 'derbi', 'retry', 'salto', 'cleared']) {
    const c = fx.ctx('barcelona');
    const got = short.view(at(name, c, { patio: 'won' }), c);
    const want = fx.vm(name, 'barcelona');
    same(differ(got, want, 'vm', []).slice(0, 8), [], name);
    for (const k of ['stage', 'at', 'short', 'id', 'name']) same(got[k], want[k], name + ' ' + k);
    same(got.events.map((q) => q.state), want.events.map((q) => q.state), name + ' event states');
    same(got.stickers.map((q) => [q.id, q.e, q.state]), want.stickers.map((q) => [q.id, q.e, q.state]), name + ' stickers');
    same(got.posts.map((q) => q.state), want.posts.map((q) => q.state), name + ' posts');
  }
  for (const [e, from] of [['patio', 'new'], ['cabina', 'post'], ['rayo', 'half'], ['viento', 'cleared'], ['derbi', 'derbi'], ['salto', 'salto']]) {
    for (const how of ['won', 'lost']) {
      const c = fx.ctx('barcelona');
      const got = play(short, at(from, c), c, e, how).outcome;
      const want = fx.outcome(e, how === 'won', 'barcelona');
      same(differ(got, want, 'out', []).slice(0, 8), [], e + ' ' + how);
      same([got.n, got.meeting, got.moved, got.next, got.sticker.state], [want.n, want.meeting, want.moved, want.next, want.sticker.state], e + ' ' + how + ' values');
    }
  }

  section('stars come from the facts');
  const stars = (e, from, facts, how) => {
    const s = at(from, ctx);
    const p = short.planFor(s, ctx, 'f', { e });
    const x = ended(p, how || 'won');
    return short.finish(s, ctx, p, x.r, Object.assign(x.facts, facts)).state.events[e].stars;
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
  same(stars('derbi', 'derbi', { tactic_beaten: 0, conceded: 1 }), [true, false, false], 'derby: neither');
  same(stars('derbi', 'derbi', { tactic_beaten: 1, conceded: 0 }, 'big'), [true, true, true], 'derby: both');
  same(stars('salto', 'salto', { seq: fx.seq({ cut: 1 }), goals: [fx.goal({ team: 1, trio: true })] }, 'lost'), [false, true, false], 'a cut counts in a defeat, their trio never');
  same(stars('salto', 'salto', { seq: fx.seq(), goals: [fx.goal({ trio: true })] }), [true, false, true], 'trio');

  section('squads and kits');
  for (const home of HOMES) {
    const bad = [];
    for (const o of [{}, { big: true }, { custom: true }, { new: true }]) {
      const c = fx.ctx(home, o);
      for (const [name, e] of [['new', 'patio'], ['post', 'cabina'], ['post', 'rayo'], ['post', 'viento'], ['derbi', 'derbi'], ['salto', 'salto']]) {
        const p = short.plan(at(name, c), c, 'k', { e });
        if (!match(FS, p)) bad.push(e + ' refused');
        const all = [].concat(...p.sides.map((q) => [q.gk].concat(q.out)));
        if (e !== 'derbi' && new Set(all).size !== all.length) bad.push(e + ' somebody twice');
      }
    }
    ok(!bad.length, home + ': ' + bad.join(', '));
  }
  for (const [who, name, e] of [['chela', 'new', 'patio'], ['merida', 'post', 'cabina'], ['lago', 'post', 'rayo'], ['yaque', 'post', 'viento'], ['valeria', 'salto', 'salto'], ['rival', 'derbi', 'derbi']]) {
    const c = fx.ctx('barcelona');
    c.origin = Object.assign({}, c.origin, { kit: Object.assign({}, who === 'rival' ? c.rivalOrigin.kit : FS.VenezuelaCast.PEOPLE[who].kit) });
    const p = short.plan(at(name, c), c, 'k', { e });
    const m = match(FS, p);
    ok(m && FS.CareerChapters.apart(m.teams[1].def.c1, m.teams[0].def.c1) >= 150, who + ': an away kit when yours is the same');
  }
  for (const id of ['chela', 'merida', 'lago', 'yaque', 'valeria']) {
    same(FS.Legends.clean(FS.VenezuelaCast.RAW[id]), FS.VenezuelaCast.RAW[id], id + ' passes clean unchanged');
    const k = FS.VenezuelaCast.PEOPLE[id].kit;
    const crews = ['chela', 'merida', 'lago', 'yaque', 'valeria'].filter((q) => q !== id).map((q) => FS.VenezuelaCast.PEOPLE[q].kit);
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
    ok(a && a.m && a.got && a.got.outcome.next === 'reveal', label + 'the beach');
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
    ok(a && a.m && a.got && a.got.outcome.meeting, label + 'derby');
    ok(c.own.finish(Object.assign(q.careers().won(a.p)), ended(a.p, 'won').facts) === null, label + 'duplicate finish');
    same(count(), first + 1, label + 'the derby counted once');
    q.careers().box(a.got.rewards);
    q.careers().train(c);
    q.careers().unpack(c);
    a = turn(q, c, 'lost');
    ok(a && a.m && a.got, label + 'final lost');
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
    same([state(mem, slot).at, state(mem, slot).stars.max], [6, 18], label + 'six stops, eighteen stars to have');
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
    for (const e of ['patio', 'cabina', 'viento', 'derbi', 'rayo', 'salto']) {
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
