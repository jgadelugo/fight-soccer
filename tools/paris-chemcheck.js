'use strict';
// Paris with and without team chemistry: docs/legends/chemistry.md.
// 1. What FS.ParisChem makes of the career's facts, and of none.  2. What the chapter
// says and offers with a duo, and that it asks nothing of anybody without one.
// 3. Real duos firing under Paris's rules.  4. Whole careers that made their duos.
//   node tools/paris-chemcheck.js
const { load, play, cpu, ok, same, plain, section, done } = require('./paris-load.js');
const { start } = require('./paris-balance.js');
const w = load();
const FS = w.FS;
const Chem = FS.ParisChem;
const F = FS.ParisFlair;
const C = FS.CareerChapters.par;
const fx = require('./paris-fixture.js')(FS);

// ------------------------------------------------------------- 1. the adapter
const g = (key, assist, o) => Object.assign({ team: 0, key, assist, own: false }, o);
let pairs = Chem.fold({}, { goals: [g('captain', 'chipi'), g('chipi', 'captain'), g('tarzan', null), g('captain', 'chipi', { team: 1 }), g('captain', 'loco', { own: true }), g('loco', 'tarzan'), null, { team: 0 }] });
same(pairs, { 'captain|chipi': 2, 'loco|tarzan': 1 }, 'who made goals for whom');
const before = JSON.stringify(pairs);
Chem.fold(pairs, { goals: [g('captain', 'chipi')] });
same(JSON.stringify(pairs), before, 'fold changes nothing it is given');
for (const odd of [null, undefined, {}, { goals: 'no' }, { goals: [1, 'x', { team: 0, key: 'A B', assist: 'c' }] }]) same(Chem.fold(pairs, odd), pairs, 'an odd report');
let many = {};
for (let i = 0; i < 40; i++) many = Chem.fold(many, { goals: [g('captain', 'a' + i), g('captain', 'chipi')] });
ok(Object.keys(many).length === 12 && many['captain|chipi'] === 40, 'twelve pairs, the strongest stay');
same(Chem.read(JSON.parse(JSON.stringify(many))), many, 'read back');
for (const bad of [null, [], { x: 1 }, { 'b|a': 1 }, { 'a|a': 1 }, { 'a|b': 0 }, { 'a|b': 1.5 }, { 'a|b': 1e9 }, { 'a|b|c': 1 }, Object.fromEntries(Array.from({ length: 13 }, (_, i) => ['a|b' + i, 1]))]) same(Chem.read(bad), null, 'not to be trusted: ' + JSON.stringify(bad));

const c = fx.ctx('barcelona'); // loco, captain, tarzan, chipi
const withChem = (you, rival, x) => Object.assign({}, c, { chem: fx.chem(you, rival, x) });
same(Chem.best(c, {}), null, 'nobody yet');
same(Chem.best(c, pairs), { a: 'captain', b: 'chipi', n: 2, name: '', bond: '', from: 'report' }, 'the best of those who play');
same(Chem.best(c, { 'captain|becks': 9, 'loco|tarzan': 1 }), { a: 'loco', b: 'tarzan', n: 1, name: '', bond: '', from: 'report' }, 'the bench does not count');
same(Chem.best(withChem(['engines']), pairs), { a: 'captain', b: 'chipi', n: 2, name: 'TWIN ENGINES', bond: 'PARTNERS IN GRIME', from: 'chem' }, 'a duo that plays');
same(Chem.best(withChem(['wall', 'magic']), pairs).name, 'THE MAGICIANS', 'two who pass to each other before a keeper and his wall');
same(Chem.best(withChem([]), pairs).from, 'report', 'bonds without a duo: whoever makes the goals');
same(Chem.best(withChem([], [], 25), {}), { a: 'captain', b: 'chipi', n: 0, name: '', bond: 'CAGE MATES', from: 'bond' }, 'no goals yet: whoever gets on best');
same(Chem.best(withChem([], [], 5), {}), null, 'NEW FACES are not a pair yet');
same(Chem.pairs(c, {}), [], 'no pair, no bonus');
same(Chem.pairs(c, pairs), [['captain', 'chipi']], 'the pair of the reports');
same(Chem.pairs(withChem(['engines', 'wall']), {}), [['captain', 'chipi'], ['loco', 'tarzan']], 'both duos');
same(Chem.pairs(withChem(['wall']), pairs), [['loco', 'tarzan'], ['captain', 'chipi']], 'a wall does not cost anybody their pair');
same([['engines'], ['magic'], ['wall'], ['force'], []].map((q) => Chem.call(withChem(q))), ['a one-two', 'two tricks running', '', '', ''], 'duos that play with the ball');
same(Chem.theirs(withChem([], ['magic', 'wall']), ['captain', 'dibu', 'bala', 'oscar']).map((d) => d.name), ['THE MAGICIANS', 'BRICK WALL'], 'theirs');
same(Chem.theirs(withChem([], ['magic']), ['captain', 'dibu', 'bala', 'rainha']), [], 'not with somebody who is not there');
const friends = withChem([]);
friends.chem.you.duos = [{ id: 'friends', a: 'captain', b: 'chipi', tier: 2 }];
same(Chem.duos(friends), [], 'old friends are a picture, not a duo');
for (const chem of [null, 7, {}, { you: null, rival: 3 }, { you: { duos: 'x', pairs: 4 } }, { you: { duos: [null, { id: 'new', a: 'captain', b: 'chipi' }, { id: 'toString', a: 'captain', b: 'chipi' }, { id: 'wall', a: 'nobody', b: 'loco' }], pairs: [null, 3] } }]) {
  const odd = Object.assign({}, c, { chem });
  same([Chem.best(odd, pairs).from, Chem.pairs(odd, pairs), Chem.call(odd), Chem.theirs(odd, ['captain', 'dibu'])], ['report', [['captain', 'chipi']], '', []], 'odd chemistry: by the reports');
}
same([Chem.best({}, {}), Chem.best(null, null), Chem.pairs(null, null), Chem.call(undefined), Chem.theirs(null, null)], [null, null, [], '', []], 'nothing at all');
const L = (team, id, fired, wait) => ({ team, id, key: 'loco|tarzan', fired, wait: wait || 0 });
const fake = { chem: { duos: [L(0, 'wall', 2), L(1, 'wall', 5), L(0, 'friends', 3), L(0, 'magic', 1, 4), null] } };
same([Chem.fired(null), Chem.fired({}), Chem.fired(fake)], [0, 0, 3], 'duos that fired');
same([Chem.ready(fake, 'wall'), Chem.ready(fake, 'magic'), Chem.ready(fake, 'engines'), Chem.ready(null, 'wall')], [true, false, false, false], 'ready to go off');
const mind = {};
same([Chem.news(fake, mind).length, Chem.news(fake, mind).length], [8, 0], 'news is told once');
fake.chem.duos[0].fired++;
same(Chem.news(fake, mind), [{ team: 0, id: 'wall', pair: ['loco', 'tarzan'] }], 'and the next one again');
same([Chem.told(null), Chem.told({ chem: null }), Chem.told({ chem: fake.chem })], [{ you: null, them: null }, { you: null, them: null }, { you: { name: 'BRICK WALL', n: 3 }, them: { name: 'BRICK WALL', n: 5 } }], 'after the match');
same([Chem.shown(null), Chem.shown({}), Chem.shown({ chem: { duos: [] } }), Chem.shown(fake)], [false, false, false, true], 'badges to make room for');
const words = FS.Chemistry;
FS.Chemistry = undefined;
same([Chem.best(withChem(['engines']), pairs).from, Chem.fired(fake), Chem.told({ chem: fake.chem }).you], ['report', 0, null], 'a game without js/chemistry.js');
FS.Chemistry = words;
section('what chemistry says of a crew, and what the reports say without it');

// --------------------------------------------------------------- 2. the chapter
{
  // A state that far down the line, every match won without a report.
  const to = (n, ctx) => {
    let s = C.fresh();
    for (let i = 0; s.at < n; i++) {
      const p = C.plan(s, ctx, 'a' + i);
      const r = { attempt: p.attempt, score: [2, 1], pens: null, winner: 0, report: null, chem: null };
      s = C.finish(s, ctx, p, r, fx.facts({ attempt: p.attempt })).state;
    }
    return s;
  };
  const bare = to(8, c);
  const duo = withChem(['engines', 'wall'], ['magic', 'wall']);
  const said = (ctx, e) => C.view(bare, ctx).events.find((q) => q.e === e);
  const text = (q) => JSON.stringify(q.scene);

  // The same matches, with or without: only what your pairs are worth differs.
  for (const q of C.EVENTS) {
    const [a, b] = [c, duo].map((ctx) => plain(C.plan(bare, ctx, 'x', { e: q.e })));
    same([a.rules.flair.pairs, b.rules.flair.pairs], [[], [['captain', 'chipi'], ['loco', 'tarzan']]], q.e + ': pairs');
    a.rules.flair.pairs = b.rules.flair.pairs = null;
    same(a, b, q.e + ': the match itself');
    const stars = said(c, q.e).stars.map((t) => t.text);
    same(stars, q.stars.map((t) => t.text), q.e + ': the stars without a duo');
    same(said(duo, q.e).stars.map((t, i) => t.text.startsWith(stars[i])), [true, true, true], q.e + ': and with one, never less');
  }
  ok(/, or a one-two$/.test(said(duo, 'duo').stars[2].text), 'a one-two is a way to the third star: ' + said(duo, 'duo').stars[2].text);
  same(said(withChem(['wall', 'force'].slice(0, 1)), 'duo').stars[2].text, 'Score within 5 seconds of three passes in a row', 'a wall is not');

  // Table for two: a duo, a pair, a bond, nobody.
  ok(/TWIN ENGINES/.test(text(said(duo, 'duo'))), 'Dédé knows its name');
  ok(/how it starts/.test(text(said(withChem([], [], 25), 'duo'))), 'two who get on');
  ok(/Nobody yet/.test(text(said(c, 'duo'))) && C.view(bare, c).duo === null, 'nobody yet, and that is fine');
  ok(/Never let go/.test(text(said(withChem(['engines'], [], 150), 'duo'))), 'RIDE OR DIE');

  // The guest list. Oscar is the one passed up in the sample.
  ok(/^Oscar Alba and I are THE MAGICIANS now\. You had first pick\.$/.test(said(duo, 'guests').scene[1].text), 'the one you passed up: ' + said(duo, 'guests').scene[1].text);
  ok(/TWIN ENGINES/.test(said(duo, 'guests').scene[3].text), 'your answer');
  same(C.view(bare, duo).rival.duo.counter, FS.Chemistry.DUOS.magic.counter, 'how to stop them');
  ok(C.view(bare, c).rival.duo === null && !/THE MAGICIANS|null|undefined/.test(text(said(c, 'guests'))), 'nothing to brag about without one');
  const stranger = withChem([], ['engines']);
  same(said(stranger, 'guests').scene[1].text, 'Hombre Bala and I are TWIN ENGINES now. I had it printed.', 'somebody else of theirs');

  // Full time: what went off is talked about.
  const end = (e, ctx, won, chem) => {
    const p = C.plan(bare, ctx, 'z', { e });
    return JSON.stringify(C.finish(bare, ctx, p, { attempt: 'z', score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1, report: null, chem }, fx.facts({ attempt: 'z' })).outcome.lines);
  };
  const log = (t, id, fired) => ({ v: 1, duos: [{ team: t, id, key: 'captain|chipi', tier: 1, fired }], log: [] });
  ok(/TWIN ENGINES, 3 times/.test(end('duo', duo, true, log(0, 'engines', 3))) && /TWIN ENGINES, once/.test(end('duo', duo, true, log(0, 'engines', 1))), 'Dédé counted');
  ok(/live, on my channel/.test(end('guests', duo, true, log(0, 'engines', 1))), 'Lulu has it on tape');
  ok(/THE MAGICIANS, was it/.test(end('guests', duo, false, log(1, 'magic', 1))), 'theirs beat you');
  for (const chem of [null, undefined, 7, { duos: 'no' }]) for (const e of ['duo', 'guests']) ok(!/undefined|null/.test(end(e, c, true, chem)), e + ': no word of it without');
}
section('what is said and offered with a duo, and nothing asked without one');

// ----------------------------------------------------------------- 3. on the pitch
const STEP = 1 / 120;
const run = (m, secs, each) => {
  for (let i = 0; i < secs * 120 && !m.done; i++) {
    m.update(STEP);
    if (each && each() === false) return;
  }
};
const D = (id, a, b, tier) => ({ id, a, b, tier: tier || 1 });
const place = (p, x, y) => Object.assign(p, { x, y, vx: 0, vy: 0, z: 0, vz: 0, state: 'free', st: 0, noBallT: 0, dizzy: 0, frozen: 0, trick: 0, cdTrick: 0, cdSlide: 0, charging: false });
function stage(e, yours, theirs) {
  const plan = fx.plan(e, { ctx: fx.ctx('barcelona') });
  plan.rules.flair.pairs = [];
  plan.sides[0].duos = yours || [];
  plan.sides[1].duos = theirs || [];
  FS.CareerMatch.end();
  const m = start(FS, plan);
  m.aiOutfield = () => {};
  m.aiKeeper = () => {};
  m.itemKeys = [];
  m.items = [];
  run(m, 8, () => m.phase !== 'play');
  tidy(m);
  return m;
}
function tidy(m) {
  let k = 0;
  for (const p of m.players) place(p, p.role === 'gk' ? (p.team ? FS.PITCH.w - 20 : 20) : 150 + 170 * k++, p.role === 'gk' ? 30 : p.team ? 520 : 50);
  Object.assign(m.ball, { x: 620, y: 300, z: 0, vx: 0, vy: 0, vz: 0, owner: null, chicken: 0, lastKicker: null, passTo: null, shot: false });
}
const who = (m, t, id) => m.players.find((p) => p.team === t && F.idOf(p) === id);
// A pass and the pass straight back.
function oneTwo(m, t, a, b) {
  const [p, q] = [who(m, t, a), who(m, t, b)];
  tidy(m);
  place(p, 400, 300);
  place(q, 560, 200);
  m.give(p);
  for (const [from, to] of [[p, q], [q, p]]) {
    m.pass(from, to);
    run(m, 2, () => m.ball.owner !== to);
  }
  run(m, STEP * 2);
  return p;
}
const moves = (m, t) => plain(m.par.flair[t] ? m.par.flair[t].moves : {});
const ENGINES = [D('engines', 'captain', 'chipi')];
{
  let m = stage('duo', ENGINES);
  m.meter = [0, 0];
  let p = oneTwo(m, 0, 'captain', 'chipi');
  same([moves(m, 0).duo && moves(m, 0).duo.n, m.chem.duos[0].fired], [1, 1], 'a one-two is a move');
  ok(m.meter[0] >= 0.12 && m.meter[1] < 0.01, 'and IN TUNE: ' + m.meter);
  ok(!(p.eff.turbo > 0), 'no turbo on top of TWIN ENGINES');
  m.scoreGoal(1);
  ok(FS.ParisTrack.facts(m).goals[0].chain === true, 'a goal off a one-two is the third star');
  same(FS.ParisTrack.facts(m).duos, 1, 'in the facts');

  // The same passes without the duo: nothing is taken away, nothing is given.
  m = stage('duo');
  oneTwo(m, 0, 'captain', 'chipi');
  ok(!m.chem && !moves(m, 0).duo && !moves(m, 0).combo, 'two passes are two passes');
  m.scoreGoal(1);
  ok(!FS.ParisTrack.facts(m).goals[0].chain, 'and no star');
  m = stage('duo');
  const [x, y, z] = ['captain', 'chipi', 'tarzan'].map((id) => who(m, 0, id));
  tidy(m);
  place(x, 400, 300);
  place(y, 560, 200);
  place(z, 560, 400);
  m.give(x);
  for (const [from, to] of [[x, y], [y, z], [z, x]]) {
    m.pass(from, to);
    run(m, 2, () => m.ball.owner !== to);
  }
  m.scoreGoal(1);
  ok(x.eff.turbo > 0 && FS.ParisTrack.facts(m).goals[0].chain, 'three passes do it for anybody');

  // Two tricks running: whoever finished it runs.
  m = stage('duo', [D('magic', 'captain', 'chipi')]);
  m.meter = [0, 0];
  for (const id of ['captain', 'chipi']) {
    const q = who(m, 0, id);
    place(q, 500, 300);
    m.give(q);
    m.credit(q, 'skill');
    run(m, 0.05);
  }
  ok(moves(m, 0).duo && m.meter[0] >= 0.2 && who(m, 0, 'chipi').eff.turbo > 2, 'two tricks running');

  // A wall wins the ball back. Good, but it is not a combination.
  m = stage('duo', [D('wall', 'loco', 'tarzan')]);
  m.credit(who(m, 0, 'tarzan'), 'steal');
  run(m, 0.05);
  ok(moves(m, 0).duo && !(m.time - m.par.comboAt[0] < 5), 'a wall is a move and no chain');

  // Their duos earn them style where both crews are judged, once you have one too.
  m = stage('guests', [], [D('engines', 'captain', 'oscar')]);
  oneTwo(m, 1, 'captain', 'oscar');
  ok(m.chem.duos[0].fired === 1 && !moves(m, 1).duo && m.par.flair[1].total === 0, 'no style for theirs against a crew without a duo');
  m = stage('guests', [D('wall', 'loco', 'tarzan')], [D('engines', 'captain', 'oscar')]);
  oneTwo(m, 1, 'captain', 'oscar');
  ok(moves(m, 1).duo && !moves(m, 0).duo && m.par.flair[1].total === 10, 'the rival’s one-two: ' + m.par.flair[1].total);

  // What the crowd asks for.
  const asked = (q, n) => {
    const all = new Set();
    for (let i = 0; i < n; i++) {
      q.par.want = null;
      q.par.wishIn = 0;
      run(q, STEP);
      if (q.par.want) all.add(q.par.want.id);
    }
    return all;
  };
  ok(!asked(stage('guests'), 200).has('onetwo'), 'nobody without the duo is asked for it');
  ok(!asked(stage('train', ENGINES), 200).has('onetwo'), 'nor in the first match');
  m = stage('guests', ENGINES);
  ok(asked(m, 200).has('onetwo') && !asked(m, 200).has('tricks'), 'a duo that could do it is asked');
  m.chem.duos[0].wait = 9;
  ok(!asked(m, 200).has('onetwo'), 'not while it catches its breath');
  m = stage('guests', ENGINES.concat(D('wall', 'loco', 'tarzan')));
  m.par.want = { id: 'onetwo', text: F.WANTS.onetwo.text, t: 25, of: 25 };
  m.credit(who(m, 0, 'tarzan'), 'steal');
  run(m, 0.05);
  ok(m.par.want && !m.par.flair[0].wants, 'the other duo is not what was asked');
  oneTwo(m, 0, 'captain', 'chipi');
  ok(!m.par.want && m.par.flair[0].wants === 1, 'MERCI');
  FS.CareerMatch.end();
}
section('a one-two, two tricks, a wall: what each is worth in Paris');

// Whole matches with duos on both sides, under every rule.
let fired = 0;
for (const [e, leg] of [['train'], ['critic'], ['rush'], ['roof'], ['guests'], ['duo'], ['night', 'chef'], ['night', 'mime'], ['night', 'ourlet'], ['pigeon']]) {
  const plan = fx.plan(e, { ctx: fx.ctx('barcelona'), leg });
  plan.sides[0].duos = ENGINES.concat(D('wall', 'loco', 'tarzan', 3));
  if (e === 'guests') plan.sides[1].duos = [D('engines', 'captain', 'oscar', 3), D('wall', 'dibu', 'bala', 3)];
  const m = start(FS, plan);
  cpu(FS, m, 'normal');
  let well = true;
  play(m, (q) => (well = well && q.players.every((p) => Number.isFinite(p.x + p.y))));
  const r = FS.CareerMatch.result(m);
  const f = FS.ParisTrack.facts(m);
  ok(well && !!r && r.chem && r.chem.duos.length === (e === 'guests' ? 4 : 2), e + ' with duos: to a result');
  const mine = r.chem.duos.filter((d) => d.team === 0).reduce((n, d) => n + d.fired, 0);
  same(f.duos, mine, e + ': every one of them noticed');
  fired += mine;
  FS.CareerMatch.end();
}
ok(fired > 5, 'duos that went off: ' + fired);
section('ten matches with duos under Paris’s rules: ' + fired + ' went off');

// ------------------------------------------------------- 4. careers that made them
const HOST = ['tools/buenosaires-fixture.js', 'tools/paris-fixture.js', 'tools/paris-host.js'];
for (const [search, name] of [['duos', 'TWIN ENGINES'], ['duos=magic', 'THE MAGICIANS'], ['duos=force', 'THE ENFORCERS'], ['home=mine', '']]) {
  const q = load({ search: '?new&at=4&' + search, mem: {}, after: HOST });
  q.frames(12);
  const H = q.ParisHost;
  const v = H.view();
  ok(v.at === 4 && (name ? v.duo.name === name && !!v.rival.duo : !v.duo.name), search + ': ' + JSON.stringify([v.at, v.duo && v.duo.name, v.rival.duo]));
  H.kick('guests');
  const [you, them] = H.open.sides;
  const real = (s) => (s.duos || []).filter((d) => d.id !== 'friends').map((d) => d.id);
  if (name) {
    ok(real(you).length >= 1 && real(them).length >= 1 && them.duos.some((d) => FS.Chemistry.DUOS[d.id].name === v.rival.duo.name), search + ': the duo the poster names is on the pitch: ' + real(them));
    ok(q.FS.App.match.chem.duos.length >= 2 && Array.from(q.FS.ParisChem.pairs({ you: { gk: you.gk, out: you.out }, chem: H.career.chem.facts() }, {})).length >= 1, search + ': playing');
  } else ok(!real(you).length && !v.call && !H.open.rules.flair.pairs.some((p) => p.length !== 2), 'a crew that never made a duo has none, and plays on'); // their rival may
  const m = q.FS.App.match;
  const was = plain(H.career.chem.facts());
  m.score = [2, 1];
  m.endMatch();
  m.phaseT = 0.05;
  q.frames(40);
  ok(H.out && H.out.won && H.view().at === 5, search + ': won, and on');
  const now = plain(H.career.chem.facts());
  ok(now.you.pairs.some((p) => (was.you.pairs.find((o) => o.key === p.key) || {}).x !== p.x || p.x === 150), search + ': the bonds grew by the career’s hand');
  ok(!Object.keys(H.state).includes('chem'), 'and Paris keeps none of it');
}
section('careers that made their duos on the way, and one that did not');
done('chemistry or not: all good');
