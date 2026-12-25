'use strict';
// Headless check of Road to Legend's rules and save (js/career.js): the four
// origins, whole runs, the pack, XP, reloads at every step, damaged saves, and
// that nothing shared with the rest of the game is ever changed.
//   node tools/careercheck.js
const path = require('path');
globalThis.window = globalThis;
window.addEventListener = () => {};
const mem = {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) } });
const js = (f) => path.join(__dirname, '..', 'js', f);
for (const f of ['core.js', 'data.js']) require(js(f));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
// career.js loads before ladder.js does, as in index.html.
for (const f of ['game.js', 'stars.js', 'words.js', 'legends.js', 'powers.js', 'rivals.js', 'forge.js', 'career.js', 'ladder.js']) require(js(f));
const FS = window.FS;
const L = FS.Legends;
const C = FS.Career;
const fx = require('./careerfixture.js')(FS);

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const J = JSON.stringify;
const ORIGINS = ['barcelona', 'madrid', 'brazil', 'argentina'];
const shared = () => J([FS.STARS, Array.from(FS.Rivals), FS.Ladder.BOSSES, L.store, FS.TEAMS, C.ORIGINS, C.CAPTAINS, FS.legendStars]);
const before = shared();

// ------------------------------------------------------------------- helpers
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function box(text) {
  const st = { text: text === undefined ? null : text, writes: 0 };
  st.getItem = (k) => (k === C.KEY ? st.text : null);
  st.setItem = (k, v) => {
    if (k !== C.KEY) throw new Error('wrote ' + k);
    st.text = String(v);
    st.writes++;
  };
  return st;
}
const make = (st, seed) => C.create({ storage: st, random: seeded(seed === undefined ? 1 : seed) });
const reload = (st, seed) => {
  const c = make(st, seed);
  c.load();
  return c;
};
const res = (plan, won, o) => Object.assign({ attempt: plan.attempt, score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1 }, o);
const play = (c, won, o) => {
  const p = c.begin();
  return p && c.finish(res(p, won, o));
};
// A career taken `steps` of the way: 1 match 1, 2 the pack, 3 to 5 matches 2 to 4,
// 6 the captain, 7 the final.
function upTo(steps, o) {
  o = o || {};
  const st = box();
  const c = make(st, o.seed);
  c.start(o.origin || 'barcelona');
  const won = (n) => (o.won ? o.won[n - 1] : true);
  const moves = [() => play(c, won(1)), () => c.view().offer && c.choose(c.view().offer[0].id), () => play(c, won(2)), () => play(c, won(3)), () => play(c, won(4)), () => c.captain(null), () => play(c, won(5))];
  moves.slice(0, steps).forEach((f) => f());
  return { c, st };
}
const index = (id) => FS.STARS.findIndex((s) => s.id === id);
function legal(plan) {
  L.enter(plan.sides[0].captain, plan.sides[1].captain);
  const q = plan.sides.map((s, t) => [index(s.gk), FS.LEGEND + t, index(s.out[0]), index(s.out[1])]);
  const yes = FS.squadsOk(q);
  L.enter(null, null);
  return yes;
}
// Keys and kinds at every level. null on either side matches anything.
function differs(a, b, at) {
  if (a === null || b === null) return null;
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) return at + ' kind';
  if (typeof a !== 'object') return null;
  if (Array.isArray(a)) return a.length && b.length ? differs(a[0], b[0], at + '[0]') : null;
  if (J(Object.keys(a).sort()) !== J(Object.keys(b).sort())) return at + ' keys ' + Object.keys(a).sort() + ' / ' + Object.keys(b).sort();
  for (const k of Object.keys(a)) {
    if (k === 'star' || k === 'boost' && at.includes('.sides')) continue;
    const d = differs(a[k], b[k], at + '.' + k);
    if (d) return d;
  }
  return null;
}

// ------------------------------------------------------------------- origins
const PAIRS = { barcelona: ['madrid', 'mareo', 'chancla'], madrid: ['barcelona', 'chancla', 'mareo'], brazil: ['argentina', 'iman', 'beto'], argentina: ['brazil', 'beto', 'iman'] };
const list = C.origins();
ok('four origins, each with the right rival and captains', list.length === 4 && list.every((o, i) => {
  const p = PAIRS[ORIGINS[i]];
  return o.origin.id === ORIGINS[i] && o.rival.id === p[0] && o.captain.id === p[1] && o.rivalCaptain.id === p[2] && o.origin.kind === o.rival.kind;
}));
ok('the pairings reverse', ORIGINS.every((id) => C.ORIGINS[C.ORIGINS[id].rivalOrigin].rivalOrigin === id));
ok('every captain id names an outfield Legend', Object.keys(C.CAPTAINS).every((id) => Array.from(FS.Rivals).some((r) => r.n === C.CAPTAINS[id])));
for (const id of ORIGINS) {
  const st = box();
  const c = make(st);
  c.start(id);
  const v = reload(st).view();
  const p = c.begin();
  ok(id + ': starts, survives a reload, first match is legal', v.origin.id === id && v.rival.origin.id === PAIRS[id][0] && v.team.captain.id === PAIRS[id][1] && v.rival.captain.id === PAIRS[id][2] && J(v) === J(c.view()) && legal(p) && p.fixture === 1 && p.kind === 'rival');
}
{
  const st = box();
  const c = make(st);
  ok('an unknown origin is refused and nothing is written', !c.start('milan') && !c.start('toString') && !c.start(undefined) && !c.exists() && st.writes === 0 && c.view() === null && c.begin() === null);
  ok('a new device has no career, and saved is true', c.load() === 'none' && c.saved === true);
}

// ------------------------------------------------------------------- full runs
// Every call is followed by a new instance on the same storage.
function run(origin, wins, seed) {
  const st = box();
  let c = make(st, seed);
  const same = [];
  const plans = [];
  const outs = [];
  const step = (what, f) => {
    const got = f();
    const v = J(c.view());
    const next = make(st, seed + same.length + 100);
    const state = next.load();
    same.push(state === 'ok' && J(next.view()) === v ? null : what);
    c = next;
    return got;
  };
  const match = (n, won) => {
    const p = c.begin();
    plans.push(p);
    outs.push(c.finish(res(p, won)));
    step('match ' + n, () => {});
  };
  step('start', () => c.start(origin));
  match(1, wins[0]);
  const offer = c.view().offer;
  const signed = step('choose', () => c.choose(offer[1].id));
  match(2, wins[1]);
  step('lineup', () => c.lineup(c.view().team.suggested));
  match(3, wins[2]);
  match(4, wins[3]);
  step('captain', () => c.captain(null));
  match(5, true);
  return { c, st, plans, outs, offer, signed, lost: same.filter(Boolean) };
}
for (const [name, wins] of [['loss first', [false, true, true, false]], ['win first', [true, false, false, true]]]) {
  const r = run('barcelona', wins, 7);
  const v = r.c.view();
  ok(name + ': every reload gives the same view', !r.lost.length, r.lost);
  ok(name + ': all five played, every plan legal', r.outs.every(Boolean) && r.plans.every(legal) && J(r.plans.map((p) => p.fixture)) === J([1, 2, 3, 4, 5]));
  ok(name + ': next steps', J(r.outs.map((o) => o.next)) === J(['signing', 'match', 'match', 'captain', 'cleared']), r.outs.map((o) => o.next));
  const w = [wins[0], wins[3]].filter(Boolean).length;
  ok(name + ': record against the rival and the summary', v.stage === 'cleared' && v.rival.record.w === w && v.rival.record.l === 2 - w && v.summary.played === 5 && v.summary.won === wins.filter(Boolean).length + 1 && v.summary.favorite.id === r.signed.you.id);
  ok(name + ': the opening score and the last meeting are kept', J(v.fixtures[0].result.score) === J(wins[0] ? [2, 1] : [1, 2]) && v.rival.last.n === 4 && v.rival.last.won === wins[3]);
  const derby = r.plans[3].sides[1];
  ok(name + ': the rival fields the passed-over card in the rematch', r.signed.rival && derby.out.includes(r.signed.rival.id) && !derby.out.includes(r.signed.replaced.id) && r.offer.some((c) => c.id === r.signed.rival.id));
  ok(name + ': the rival took the best of the rest', r.signed.rival.ovr === Math.max(...r.offer.filter((c) => c.id !== r.signed.you.id).map((c) => c.ovr)));
  ok(name + ': difficulty, items and ending', J(r.plans.map((p) => p.difficulty)) === J(['easy', 'easy', 'easy', 'normal', 'normal']) && J(r.plans.map((p) => p.items)) === J([null, null, ['turbo'], null, ['fuego', 'turbo']]) && r.plans.every((p) => p.venue === 'rio' && p.duration === 90 && p.ending === 'pens'));
  ok(name + ': attempt ids are all different', new Set(r.plans.map((p) => p.attempt)).size === 5);
}
{
  const before1 = upTo(3).c.view().rival.line;
  const a = upTo(1, { won: [false] }).c.view().rival.line;
  const b = upTo(1, { won: [true] }).c.view().rival.line;
  const d = upTo(4).c.view();
  ok('the rival’s line changes with the last meeting and names the passed-over card', a !== b && d.rival.signed && d.rival.line.includes(d.rival.signed.n) && before1 !== d.rival.line);
}

// Team-mates of the locals are nobody's, the same every time, and ignore the line-up.
{
  let fine = true;
  for (let seed = 0; seed < 200; seed++) {
    const { c } = upTo(2, { seed, origin: ORIGINS[seed % 4] });
    for (let n = 2; n <= 5; n++) {
      const p = c.begin();
      const v = c.view();
      const mine = v.team.out.concat(v.team.bench, v.team.gk).map((q) => q.id);
      const them = p.sides[1];
      if (n !== 4 && them.out.concat(them.gk).some((id) => mine.includes(id) || v.rival.team.some((q) => q.id === id))) fine = false;
      c.lineup([mine[1], mine[0]]);
      const again = c.begin();
      if (J(again.sides[1]) !== J(them) || !legal(again) || !legal(p)) fine = false;
      c.finish(res(again, true));
      if (n === 4) c.captain(null);
    }
  }
  ok('200 careers: every opponent legal, stable, and outside both crews', fine);
}

// ------------------------------------------------------------------- the pack
{
  const count = {};
  let fine = true;
  const N = 6000;
  for (let seed = 0; seed < N; seed++) {
    const c = make(box(), seed);
    c.start('barcelona');
    play(c, seed % 2 === 0);
    const offer = c.view().offer.map((q) => q.id);
    if (offer.length !== 3 || new Set(offer).size !== 3) fine = false;
    for (const id of offer) count[id] = (count[id] || 0) + 1;
  }
  const taken = ['tarzan', 'becks', 'bala', 'rainha'];
  const eligible = FS.STARS.filter((s) => s.pos !== 'gk' && !taken.includes(s.id)).map((s) => s.id);
  const each = (N * 3) / eligible.length;
  ok('the offer is three different stars', fine);
  ok('each eligible star about equally likely, never one in a crew', J(Object.keys(count).sort()) === J(eligible.slice().sort()) && eligible.every((id) => Math.abs(count[id] - each) < each * 0.12), count);
}
{
  const { c, st } = upTo(1);
  const offer = J(c.view().offer);
  ok('a refresh before the choice cannot reroll', [2, 3, 4].every((seed) => J(reload(st, seed).view().offer) === offer));
  const writes = st.writes;
  const other = FS.STARS.find((s) => s.pos !== 'gk' && !c.view().offer.some((q) => q.id === s.id)).id;
  ok('no match and no captain while the pack waits', c.begin() === null && !c.captain(null) && st.writes === writes);
  ok('a card not in the offer is refused', c.choose(other) === null && c.choose('loco') === null && c.choose(undefined) === null && st.writes === writes && J(c.view().offer) === offer);
  const id = c.view().offer[0].id;
  const got = c.choose(id);
  const v = J(c.view());
  ok('choosing signs both in one write', got && got.you.id === id && got.rival && got.replaced && st.writes === writes + 1);
  const after = reload(st);
  ok('no second signing, before or after a refresh', c.choose(id) === null && after.choose(id) === null && after.choose(JSON.parse(offer)[1].id) === null && J(c.view()) === v && J(after.view()) === v && st.writes === writes + 1);
  const w = after.view();
  ok('the signing is on the pitch and suggested', w.team.out.some((q) => q.id === id) && w.team.suggested.includes(id) && w.team.bench.length === 1 && w.signing.you.id === id);
}

// ------------------------------------------------------------- finish and quit
{
  const st = box();
  const c = make(st);
  c.start('barcelona');
  const first = c.begin();
  const second = c.begin();
  const writes = st.writes;
  const v = J(c.view());
  const nonsense = [null, {}, res(first, true), res(second, true, { winner: null }), res(second, true, { winner: 2 }), res(second, true, { score: [1] }), res(second, true, { score: [-1, 0] }), res(second, true, { score: [1.5, 0] }), res(second, true, { score: [0, 3] }), res(second, true, { score: [1, 1] }), res(second, true, { pens: [1] }), res(second, true, { attempt: 'c99' })];
  ok('stale ids and bad results are refused with no change', first.attempt !== second.attempt && nonsense.every((r) => c.finish(r) === null) && st.writes === writes && J(c.view()) === v);
  const out = c.finish(res(second, true));
  const done = J(c.view());
  ok('finish works once', out && c.finish(res(second, true)) === null && c.finish(res(second, false)) === null && J(c.view()) === done);
}
{
  const st = box();
  const c = make(st);
  c.start('brazil');
  const p = c.begin();
  const v = J(c.view());
  c.quit('nope');
  c.quit(p.attempt);
  c.quit(p.attempt);
  ok('quitting gives no XP, result or pack', c.finish(res(p, true)) === null && J(c.view()) === v && c.view().offer === null);
  const q = c.begin();
  const later = reload(st);
  ok('an attempt left open by a closed page is dropped', later.finish(res(q, true)) === null && J(later.view()) === v && later.begin().attempt !== q.attempt);
  ok('load() again on a live instance is safe', c.load() === 'ok' && J(c.view()) === v);
}

// ------------------------------------------------------------- line-up and XP
{
  const { c, st } = upTo(2);
  const t = c.view().team;
  const have = t.out.concat(t.bench).map((q) => q.id);
  const writes = st.writes;
  ok('bad line-ups are refused', ![[have[0]], [have[0], have[0]], [have[0], 'loco'], [have[0], 'bala'], null, have].some((o) => c.lineup(o)) && st.writes === writes);
  const pick = [t.bench[0].id, t.out[0].id];
  ok('a bench swap is saved', c.lineup(pick) && J(reload(st).view().team.out.map((q) => q.id)) === J(pick) && reload(st).view().team.bench[0].id === t.out[1].id);
  const benched = c.view().team.bench[0];
  play(c, true);
  const w = c.view().team;
  ok('the bench keeps its XP and earns none', w.bench[0].xp === benched.xp && w.gk.xp === 60 && w.captain.xp === 60);
  c.lineup(c.view().team.suggested);
  ok('suggested puts the signing in', c.view().team.out.some((q) => q.id === c.view().signing.you.id) && J(c.view().team.out.map((q) => q.id)) === J(c.view().team.suggested));
}
{
  ok('level thresholds', [[0, 1, 40], [39, 1, 40], [40, 2, 80], [79, 2, 80], [80, 3, null], [500, 3, null]].every(([xp, level, next]) => C.levelOf(xp).level === level && C.levelOf(xp).next === next));
  const c = make(box());
  c.start('barcelona');
  const a = c.view().team;
  const o1 = play(c, false);
  ok('a lost match is 20 XP to the four who played', o1.gains.length === 4 && o1.gains.every((g) => g.gained === 20 && g.after.xp === 20 && !g.up) && c.view().team.gk.xp === 20);
  c.choose(c.view().offer[0].id);
  const o2 = play(c, true);
  const v = c.view();
  const starter = v.team.gk;
  ok('a win is 30, and 50 XP is level 2', o2.gains.every((g) => g.gained === 30) && starter.xp === 50 && starter.level === 2 && o2.gains[0].up);
  ok('level 2: +2 throwing for the keeper, +2 passing outfield', starter.stats.thr === a.gk.stats.thr + 2 && starter.boost.stat === 'THROWING' && starter.boost.plus === 2 && v.team.captain.stats.pas === a.captain.stats.pas + 2 && v.team.captain.boost.stat === 'PASSING' && starter.stats.ref === a.gk.stats.ref);
  const p3 = c.begin();
  const b = p3.sides[0].boost;
  ok('the plan carries the boosts', b.captain === 2 && b[starter.id] === 2 && J(p3.sides[1].boost) === '{}');
  c.finish(res(p3, true));
  ok('80 XP is level 3', c.view().team.gk.level === 3 && c.view().team.gk.next === null && c.view().team.gk.boost.plus === 4 && c.view().team.gk.stats.thr === Math.min(99, a.gk.stats.thr + 4));
  play(c, true);
  c.captain(null);
  play(c, true);
  const all = c.view().team;
  ok('no rating passes 99', [all.gk, all.captain].concat(all.out, all.bench).every((q) => Object.values(q.stats).every((n) => n <= 99)));
  // Becks passes at 97: the boost stops at 99.
  const d = make(box());
  d.start('madrid');
  play(d, true);
  d.choose(d.view().offer[0].id);
  d.lineup(['becks', 'tarzan']);
  play(d, true);
  play(d, true);
  const becks = d.view().team.out.find((q) => q.id === 'becks');
  ok('Becks tops out at 99 passing', becks.level === 3 && becks.stats.pas === 99 && index('becks') >= 0 && FS.STARS[index('becks')].stats.pas === 97);
}

// ------------------------------------------------------------- Salsa and replay
{
  const { c, st } = upTo(6);
  const xp = c.view().team.gk.xp;
  const lost = play(c, false);
  const v = c.view();
  ok('a lost final: XP kept, same fixture, retry', lost.next === 'match' && !lost.won && v.fixture.n === 5 && v.fixture.retry && v.fixtures[4].state === 'next' && v.fixtures[4].result === null && v.team.gk.xp === xp + 20 && J(reload(st).view()) === J(v));
  const won = play(c, true, { score: [1, 1], pens: [4, 2] });
  const end = c.view();
  ok('retry wins the chapter, on penalties too', won.next === 'cleared' && end.summary.played === 6 && end.summary.won === 5 && J(end.fixtures[4].result.pens) === J([4, 2]));
  const writes = st.writes;
  const p = c.begin();
  const again = c.finish(res(p, true));
  ok('a replay of the final is marked and gives nothing', p.replay && p.fixture === 5 && legal(p) && again.replay && again.gains.every((g) => g.gained === 0 && !g.up) && again.next === 'cleared' && J(c.view()) === J(end) && st.writes === writes + 1);
  play(c, false);
  ok('a lost replay changes nothing either', J(c.view()) === J(end) && J(reload(st).view()) === J(end));
}

// ------------------------------------------------------------- your own captain
{
  L.store = L.cleanStore({ list: [Object.assign(L.fresh(), { n: 'Pepa', pos: 'def' }), L.fresh()] });
  const shelf = J(L.store.list);
  const cards = C.cards(L.store.list);
  ok('cards for the shelf, same order, level 1, no boost', cards.length === 2 && cards[0].n === 'Pepa' && cards[1].n === 'Rookie' && cards.every((q) => q.key === 'captain' && q.id === 'custom' && q.legend && q.level === 1 && q.xp === 0 && q.boost.plus === 0));
  ok('an empty shelf is an empty list, and the shelf is untouched', J(C.cards([])) === '[]' && J(C.cards(undefined)) === '[]' && J(L.store.list) === shelf && cards[0].stats !== L.store.list[0].stats);

  const early = upTo(4).c;
  ok('the captain is locked before match 4 is over', !early.captain(L.store.list[0]) && !early.captain(null) && !early.view().captain.unlocked);
  const { c, st } = upTo(5);
  const xp = c.view().team.captain.xp;
  ok('after match 4 the captain must be settled first', c.view().stage === 'captain' && c.view().captain.unlocked && c.begin() === null);
  ok('nonsense is not a captain', !c.captain('salsa') && !c.captain(undefined) && !c.captain(7) && c.view().stage === 'captain');
  ok('a created Legend takes over and keeps the captain’s XP', c.captain(L.store.list[0]) && c.view().team.captain.n === 'Pepa' && c.view().team.captain.xp === xp && c.view().captain.custom && c.view().team.captain.id === 'custom');
  const v = J(c.view());
  L.store.list[0].n = 'Changed';
  L.store.list.splice(0, 2);
  const p = reload(st).begin();
  ok('deleting or editing the shelf Legend changes nothing', J(reload(st).view()) === v && p.sides[0].captain.n === 'Pepa' && legal(p));
  p.sides[0].captain.stats.pas = 1;
  ok('a plan is a copy', J(reload(st).view()) === v);
  L.store = L.cleanStore({});
  const stay = upTo(5).c;
  ok('staying with the starter works, and can change later', stay.captain(null) && !stay.view().captain.custom && stay.captain(L.fresh()) && stay.view().captain.custom);
}

// ------------------------------------------------------------- a short star list
{
  const stars = FS.STARS.slice();
  const crews = ['tarzan', 'becks', 'bala', 'rainha'];
  for (const extra of [2, 1, 0]) {
    const spare = stars.filter((s) => s.pos !== 'gk' && !crews.includes(s.id)).slice(0, extra);
    FS.STARS.splice(0, FS.STARS.length, ...stars.filter((s) => s.pos === 'gk' || crews.includes(s.id) || spare.includes(s)));
    const st = box();
    const c = make(st);
    c.start('argentina');
    play(c, true);
    const offer = c.view().offer;
    let fine = extra ? offer.length === extra : offer === null && c.view().stage === 'match';
    if (extra) {
      const got = c.choose(offer[0].id);
      fine = fine && !!got && (extra > 1 ? !!got.rival && !!got.replaced : got.rival === null && got.replaced === null);
    }
    for (let n = 2; n <= 5; n++) {
      const r = reload(st);
      const p = r.begin();
      fine = fine && !!p && legal(p) && !!r.finish(res(p, true));
      if (n === 4) fine = reload(st).captain(null) && fine;
    }
    ok('a pool of ' + extra + ': a shorter offer and a run that still finishes', fine && reload(st).view().stage === 'cleared');
    FS.STARS.splice(0, FS.STARS.length, ...stars);
  }
}

// ------------------------------------------------------------------ bad saves
{
  const saves = [1, 2, 3, 5].map((n) => upTo(n).st.text);
  const custom = upTo(5);
  custom.c.captain(L.fresh());
  saves.push(custom.st.text, upTo(7).st.text);
  const paths = (o, at) => (o && typeof o === 'object' ? Object.keys(o).flatMap((k) => [at.concat(k)].concat(paths(o[k], at.concat(k)))) : []);
  const DELETE = {};
  const junk = [DELETE, null, -1, 0, 1, 2, 99, 1.5, 'x', 'loco', 'dibu', 'tarzan', 'mareo', 'chancla', '__proto__', true, false, [], {}, [1, 1], ['bala', 'bala']];
  let tried = 0;
  let broken = 0;
  const wrong = [];
  for (const text of saves) {
    for (const at of paths(JSON.parse(text), [])) {
      for (const value of junk) {
        const o = JSON.parse(text);
        let p = o;
        for (const k of at.slice(0, -1)) p = p[k];
        const k = at[at.length - 1];
        if (value === DELETE) {
          if (Array.isArray(p)) p.splice(Number(k), 1);
          else delete p[k];
        } else p[k] = value;
        const bent = J(o);
        const st = box(bent);
        tried++;
        try {
          const c = make(st);
          const state = c.load();
          if (state === 'broken') {
            broken++;
            if (c.exists() || c.view() !== null || c.begin() !== null || st.text !== bent) wrong.push([at.join('.'), 'broken but used']);
          } else {
            const v = c.view();
            if (v.stage === 'signing') c.choose(v.offer[0].id);
            if (c.view().stage === 'captain') c.captain(null);
            const plan = c.begin();
            if (!plan || !legal(plan) || !c.finish(res(plan, true))) wrong.push([at.join('.'), 'ok but not playable']);
          }
        } catch (e) {
          wrong.push([at.join('.'), e.message]);
        }
      }
    }
  }
  ok(tried + ' bent saves (' + broken + ' broken): none throws or loads an illegal team', !wrong.length, wrong.slice(0, 5));
  const full = JSON.parse(saves[1]);
  ok('every missing field is broken', Object.keys(full).every((k) => {
    const o = Object.assign({}, full);
    delete o[k];
    return make(box(J(o))).load() === 'broken';
  }));
  const illegal = (f) => {
    const o = JSON.parse(saves[1]);
    f(o);
    return make(box(J(o))).load() === 'broken';
  };
  ok('a player in both teams, a keeper outfield, an unknown id are broken', illegal((o) => (o.rival.out[0] = o.team.out[0])) && illegal((o) => (o.team.out[0] = 'arana')) && illegal((o) => (o.team.gk = 'tarzan')) && illegal((o) => (o.rival.out[0] = 'nobody')) && illegal((o) => o.results.push({ n: 3, won: true, score: [1, 0], pens: null })));
  ok('junk and a future version are broken and left alone', ['', '{', 'null', '[]', '7', '"x"', J(Object.assign(JSON.parse(saves[0]), { v: 2 }))].every((text) => {
    const st = box(text);
    const c = make(st);
    return c.load() === 'broken' && st.text === text && st.writes === 0 && c.begin() === null && c.view() === null;
  }));
  const st = box('{');
  const c = make(st);
  c.load();
  ok('a new career replaces a broken save', c.start('madrid') && reload(st).view().origin.id === 'madrid');
  c.start('brazil');
  ok('a new career replaces an old one', reload(st).view().origin.id === 'brazil' && reload(st).view().fixture.n === 1);
}

// ------------------------------------------------------------- storage trouble
{
  const boom = () => {
    throw new Error('no storage');
  };
  for (const [name, storage] of [['throws on write', { getItem: () => null, setItem: boom }], ['throws on read and write', { getItem: boom, setItem: boom }], ['is null', null]]) {
    let fine = false;
    try {
      const c = C.create({ storage, random: seeded(3) });
      fine = c.load() === 'none' && c.saved === true;
      c.start('barcelona');
      fine = fine && c.saved === false && c.view().saved === false;
      play(c, true);
      fine = fine && c.load() === 'ok' && !!c.view().offer;
      c.choose(c.view().offer[0].id);
      fine = fine && c.load() === 'ok' && !!play(c, true) && c.view().fixture.n === 3;
    } catch (e) {
      fine = e.message;
    }
    ok('storage that ' + name + ': the game goes on in memory', fine === true, fine);
  }
  const c = C.create({ storage: { getItem: boom, setItem: () => {} } });
  ok('storage that throws on read only does not break loading', c.load() === 'none' && c.start('barcelona') && c.load() === 'ok' && c.saved);
  const d = C.create();
  d.start('brazil');
  ok('the default storage is localStorage, under its own key', J(Object.keys(mem)) === J([C.KEY]) && C.KEY === 'fightsoccer.career.v1');
}

// ------------------------------------------------------------------ the shapes
{
  const check = (what, a, b) => {
    const d = differs(a, b, what);
    ok(what + ' has the fixture’s shape', d === null, d);
  };
  check('origins()', fx.origins(), C.origins());
  const made = make(box());
  made.start('barcelona');
  check('view new', fx.vm('new'), made.view());
  const p1 = made.begin();
  check('plan 1', fx.plan(1), p1);
  check('outcome lost', fx.outcome(false), made.finish(res(p1, false)));
  check('view signing', fx.vm('signing'), made.view());
  made.choose(made.view().offer[0].id);
  check('view signed', fx.vm('signed'), made.view());
  const p2 = made.begin();
  check('plan 2', fx.plan(2), p2);
  check('outcome won', fx.outcome(true), made.finish(res(p2, true)));
  check('view twist', fx.vm('twist'), made.view());
  const p3 = made.begin();
  check('plan 3', fx.plan(3), p3);
  made.finish(res(p3, true, { score: [1, 1], pens: [3, 2] }));
  check('view derby', fx.vm('derby'), made.view());
  const p4 = made.begin();
  check('plan 4', fx.plan(4), p4);
  made.finish(res(p4, true));
  check('view captain', fx.vm('captain'), made.view());
  made.captain(null);
  check('view boss', fx.vm('boss'), made.view());
  const p5 = made.begin();
  check('plan 5', fx.plan(5), p5);
  made.finish(res(p5, false));
  check('view retry', fx.vm('retry'), made.view());
  play(made, true);
  check('view cleared', fx.vm('cleared'), made.view());
  const v = made.view();
  v.team.out.length = 0;
  v.origin.kit.c1 = '#000000';
  ok('view() is a fresh object each time', made.view().team.out.length === 2 && made.view().origin.kit.c1 !== '#000000');
}

ok('nothing shared with the rest of the game changed', shared() === before);
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
