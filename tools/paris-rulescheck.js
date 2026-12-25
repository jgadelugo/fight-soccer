'use strict';
// Headless check of Chapter 3's state (js/chapters/paris.js): the table, plans,
// every star both ways, the night, help, rewards, the atelier, whole runs,
// repeated attempts, damaged states and legal squads over every home.
//   node tools/paris-rulescheck.js
const { load, ok, same, plain, section, done } = require('./paris-load.js');

const w = load();
const FS = w.FS;
const fx = require('./paris-fixture.js')(FS);
const C = FS.CareerChapters.par;
const L = FS.Legends;
const J = JSON.stringify;
const G = fx.goal;
const LEGS = fx.LEGS;
const nothing = () => {};
if (!FS.ParisView) FS.ParisView = { open: nothing, refresh: nothing, step: nothing, tap: nothing, draw: nothing, drawResult: nothing, items: () => [] };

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
const index = (id) => FS.STARS.findIndex((s) => s.id === id);
function legal(p, what) {
  L.enter(p.sides[0].captain, p.sides[1].captain);
  const q = p.sides.map((s, t) => [index(s.gk), FS.LEGEND + t, index(s.out[0]), index(s.out[1])]);
  ok(FS.squadsOk(q), what + ' squads ' + J(p.sides.map((s) => [s.gk].concat(s.out))));
  L.enter(null, null);
}
function starts(p, what) {
  const m = FS.CareerMatch.start(p, {});
  ok(!!m, what + ' starts');
  FS.CareerMatch.end();
}
// The same state after a save and a load.
function reload(s, what) {
  const back = C.read(JSON.parse(J(s)));
  if (ok(!!back, what + ' reads back ' + J(s))) same(back, s, what + ' round trip');
  return back || s;
}

// Plays the engine's part: attempts, grants and the meetings it keeps.
function career(home, o) {
  const c = { ctx: fx.ctx(home, o), s: C.fresh(), n: 0, grants: {} };
  c.apply = (grants) => {
    for (const g of grants) {
      ok(!c.grants[g.key], 'grant given once: ' + g.key);
      c.grants[g.key] = g;
    }
  };
  // won: did you win. f: Facts to change. at: { e, leg } for a replay. r: Result to change.
  c.match = (won, f, at, r) => {
    const before = J([c.s, c.ctx.you, c.ctx.rival, c.ctx.meetings]);
    const p = C.plan(c.s, c.ctx, 'p' + ++c.n, at);
    if (!ok(!!p, home + ' has a plan ' + J([c.s.at, at]))) return null;
    const score = won ? [2, 1] : [1, 2];
    const res = Object.assign({ attempt: p.attempt, score, pens: null, winner: won ? 0 : 1, report: null }, r);
    const facts = fx.facts(Object.assign({ attempt: p.attempt, score: res.score, winner: res.winner, conceded: res.score[1], style: [0, 0], rank: 0, moves: [] }, f));
    const given = J([p, res, facts]);
    const out = C.finish(c.s, c.ctx, p, res, facts);
    if (!ok(!!out, home + ' ' + p.fixture + ' finishes')) return null;
    same([J([c.s, c.ctx.you, c.ctx.rival, c.ctx.meetings]), J([p, res, facts])], [before, given], p.fixture + ' changes nothing it is given');
    c.apply(out.grants);
    c.s = reload(out.state, home + ' after ' + p.fixture);
    ok(C.finish(c.s, c.ctx, p, res, facts) === null, p.fixture + ' cannot finish twice');
    if (out.outcome.meeting) c.ctx.meetings.push({ chapter: 'par', n: 5, won: res.winner === 0, score: res.score.slice(), pens: res.pens });
    return { p, out: out.outcome, grants: out.grants };
  };
  c.act = (a) => {
    const before = J(c.s);
    const out = C.act(c.s, c.ctx, a);
    same(J(c.s), before, 'act changes nothing it is given');
    if (!out) return null;
    same(out.passed, [], 'nobody passed over');
    c.apply(out.grants);
    c.s = reload(out.state, home + ' after ' + (a && a.a));
    return out;
  };
  c.to = (i, f) => {
    while (c.s.at < i) if (!c.match(true, f)) break;
    return c;
  };
  return c;
}
// Everything a match can be good for.
const ALL = {
  rank: 3, ovations: 1, wants: 2, dodges: 1, mobbed: 1, conceded: 0, style: [200, 10],
  goals: [G({ trick: true, mark: 10, lit: true, assist: 'loco', chain: true, ovation: true, chicken: true }), G({ assist: 'captain', by: 'loco' })],
  moves: ['roulette', 'chip', 'combo', 'green', 'volley', 'flip', 'olay'].map((id, i) => ({ id, n: 1, pts: 20 - i })),
};

// ------------------------------------------------------------------ the data
same(FS.CareerChapters.problems(C, true), [], 'the registry has no complaint');
ok(FS.CareerChapters.get('par') === C && C.ui() === FS.ParisView, 'registered, with its screens');
same([C.id, C.n, C.name, C.city, C.venue, C.after, C.SCREENS, C.ACTS], ['par', 3, 'UNDER THE LIGHTS', 'Paris', 'par', 'bue', ['night', 'look', 'atelier'], ['dress', 'sew', 'wear']], 'the chapter');
same(C.EVENTS.map((q) => [q.e, q.title, q.icon, q.who, q.kind, q.station]), fx.E, 'events as agreed');
for (const q of C.EVENTS) same(q.stars.map((t) => t.text), fx.STARS[q.e], q.e + ' star texts');
same([C.stars(C.fresh()), C.cleared(C.fresh())], [{ got: 0, max: 24 }, false], 'nothing yet');
same([C.summary(C.fresh()), C.summary(null).next], [{ played: 0, won: 0, done: 0, of: 8, next: 'THE LAST TRAIN', finale: null }, ''], 'where you stand');
same(reload(C.fresh(), 'fresh'), C.fresh(), 'a new chapter');
ok(C.fresh().events !== C.fresh().events && C.fresh().night !== C.fresh().night, 'fresh objects');
section('registered: the eight events and a new chapter');

// ------------------------------------------------------------- plans and views
for (const home of fx.HOMES.concat('mine')) {
  for (const o of [{}, { custom: true, big: true }]) {
    const c = career(home, o);
    for (let guard = 0; guard < 12; guard++) {
      const i = c.s.at;
      const v = C.view(c.s, c.ctx);
      if (!ok(!!v, home + ' view ' + i)) break;
      same([v.id, v.stage, v.at, v.events.length, v.events.filter((e) => e.state === 'next').length], ['par', i === 8 ? 'cleared' : 'match', i, 8, i === 8 ? 0 : 1], home + ' view ' + i);
      for (const e of v.events) ok(e.foe.team.length === 4 && e.foe.captain && e.scene.length <= 4 && typeof e.blurb === 'string' && e.station, home + ' ' + e.e + ' card');
      same([v.look.choices.length, v.night.shows.length, v.atelier.cloths.map((q) => q.cuts.length), v.lights], [3, 3, [3, 3, 3], v.stars.got], home + ' view parts');
      ok(v.news.title.length <= 34 && v.news.sub.length <= 80 && !!v.champion === (i === 8), home + ' news and champion');
      if (i === 8) break;
      const p = C.plan(c.s, c.ctx, 'v');
      const leg = i === 6 ? v.night.leg : '';
      same([p.v, p.n, p.title, p.fixture, p.start, p.venue, p.ending, p.chapter, p.e, p.leg, p.replay, p.fight], [2, i + 1, leg ? { chef: 'BUTTERFINGERS', mime: 'THE FOURTH WALL', ourlet: 'FINAL FITTING' }[leg] : C.EVENTS[i].title, C.EVENTS[i].e + (leg && '-' + leg), null, 'par', 'pens', 'par', C.EVENTS[i].e, leg, false, null], home + ' plan');
      const agreed = fx.plan(p.e, { ctx: c.ctx, leg });
      same([p.kind, p.difficulty, p.duration, p.items, p.foe], [agreed.kind, agreed.difficulty, agreed.duration, agreed.items, agreed.foe], home + ' ' + p.fixture + ' as agreed');
      const rules = (r) => Object.assign({}, r, { flair: [r.flair.gain, r.flair.both, r.flair.wants, r.flair.stale] });
      same(rules(p.rules), rules(agreed.rules), home + ' ' + p.fixture + ' rules');
      legal(p, home + ' ' + p.fixture);
      starts(p, home + ' ' + p.fixture);
      c.match(true);
    }
    ok(c.s.at === 8, home + ' got to the end');
  }
}
section('every event lines up and starts, from all fourteen homes and your own');

// ------------------------------------------------------- flair, help and missing things
{
  const c = career('madrid');
  c.ctx.meetings = [];
  same(C.plan(c.s, c.ctx, 'a').rules.flair, { gain: 1, start: [0, 0], both: false, look: '', wants: 1, stale: [1, 0.5, 0.25, 0], pairs: [] }, 'the first flair rule');
  c.to(4);
  same(C.plan(c.s, c.ctx, 'a').rules.flair.start, [0, 0], 'no rival match, no applause');
  c.ctx.meetings = [{ chapter: 'bue', n: 7, won: false, score: [0, 1], pens: null }, { chapter: 'par', n: 5, won: true, score: [9, 0], pens: null }];
  same(C.plan(c.s, c.ctx, 'a').rules.flair.start, [0, 25], 'their applause, and a stray par entry is ignored');
  c.ctx.meetings[0].won = true;
  same(C.plan(c.s, c.ctx, 'a').rules.flair.start, [25, 0], 'yours');
  c.match(false);
  same(C.plan(c.s, c.ctx, 'a', { e: 'guests' }).rules.flair.start, [0, 25], 'the chapter keeps its own meeting');
  ok(C.view(c.s, c.ctx).rival.record.l >= 1, 'in the record');

  // Your pair, from the reports.
  const p = career('madrid');
  const goals = [{ team: 0, key: 'chipi', assist: 'captain', own: false }, { team: 1, key: 'oscar', assist: 'bala', own: false }];
  p.match(true, {}, undefined, { report: { goals } });
  same([p.s.pairs, C.plan(p.s, p.ctx, 'a').rules.flair.pairs], [{ 'captain|chipi': 1 }, [['captain', 'chipi']]], 'who made goals for whom');
  const d = C.view(p.s, p.ctx).duo;
  same([d.a.id, d.b.id, d.n, d.name], ['captain', 'chipi', 1, ''], 'the duo card');
  p.match(true, {}, undefined, { report: undefined });
  same(p.s.pairs, { 'captain|chipi': 1 }, 'no report changes nothing');

  // Old saves: nothing of this need be there.
  for (const gone of [undefined, null]) {
    const q = career('brazil');
    Object.assign(q.ctx, { claimed: gone, chem: gone, signing: gone, meetings: [] });
    delete q.ctx.rival.signings;
    delete q.ctx.rival.up;
    delete q.ctx.you.owned;
    for (let i = 0; i < 10 && q.s.at < 8; i++) {
      ok(!!C.view(q.s, q.ctx), 'a view without ' + gone);
      q.match(true, {}, undefined, { report: null });
    }
    ok(!!q.act({ a: 'sew', cloth: 'own', cut: 0, wear: true }), 'and it sews');
    ok(q.s.at === 8 && !!C.view(q.s, q.ctx).champion, 'and ends');
  }
  // The rival brings their training.
  const t = career('madrid').to(4);
  t.ctx.rival.up = { captain: { sho: 2 } };
  const plan = C.plan(t.s, t.ctx, 'u');
  same(plan.sides[1].up, t.ctx.rival.up, 'their training');
  ok(plan.sides[1].up !== t.ctx.rival.up && plan.sides[0].up === undefined, 'a copy, and yours is the engine’s');
}
section('flair starts, your pair, and a career with things missing');

// ------------------------------------------------------------ no match files
{
  const keep = [FS.ParisTrack, FS.ParisRules, FS.ParisHud];
  delete FS.ParisTrack;
  delete FS.ParisRules;
  delete FS.ParisHud;
  const m = {};
  ok(C.dress(m, {}) === m && C.report(m) === null && m.paint === undefined, 'dress and report without the match files');
  const order = [];
  FS.ParisTrack = { watch: () => order.push('watch'), facts: () => ({ v: 1 }) };
  FS.ParisRules = { apply: () => order.push('apply') };
  FS.ParisHud = {};
  C.dress(m, {});
  same([order, C.report(m)], [['watch', 'apply'], { v: 1 }], 'watch, then the rules');
  ok(m.paint === FS.ParisHud, 'then the paint');
  [FS.ParisTrack, FS.ParisRules, FS.ParisHud] = keep;
}
section('dress and report');

// ---------------------------------------------------------------------- stars
// For each of stars 2 and 3: [won, facts, earned?].
const goals = (...a) => ({ goals: a });
const theirs = (o) => G(Object.assign({ team: 1 }, o));
const own = (o) => G(Object.assign({ own: true }, o));
const moves = (n, extra) => ({ moves: ['roulette', 'chip', 'combo', 'green', 'volley', 'flip', 'olay'].slice(0, n).map((id) => ({ id, n: 1, pts: 5 })).concat(extra || []) });
const flag = (k) => [[false, goals(G({ [k]: true })), true], [true, goals(theirs({ [k]: true }), own({ [k]: true }), G()), false]];
const CASES = {
  train: [[[false, { rank: 2 }, true], [true, { rank: 1 }, false]], [[false, { wants: 1 }, true], [true, { wants: 0 }, false]]],
  critic: [flag('trick'), [[false, goals(G({ mark: 8 })), true], [false, goals(G({ mark: 10 })), true], [true, goals(G({ mark: 7 })), false]]],
  rush: [[[false, { dodges: 1 }, true], [true, { dodges: 0 }, false]], [[false, { conceded: 1 }, true], [true, { conceded: 2 }, false]]],
  roof: [flag('lit'), [[false, { ovations: 1 }, true], [true, { ovations: 0 }, false]]],
  guests: [[[false, { style: [50, 49] }, true], [true, { style: [50, 50] }, false]], [[false, moves(7), true], [true, moves(6, [{ id: 'goal', n: 1, pts: 15 }, { id: 'olay', n: 0, pts: 0 }]), false]]],
  duo: [[[false, goals(G({ assist: 'loco' }), G({ assist: 'chipi' })), true], [true, goals(G({ assist: 'loco' }), G(), theirs({ assist: 'bala' })), false]], flag('chain')],
  pigeon: [[[false, { mobbed: 1, pecked: 0 }, true], [true, { mobbed: 3, pecked: 1 }, false]], flag('chicken')],
};
C.EVENTS.forEach((q, i) => {
  if (q.e === 'night') return;
  for (const won of [true, false]) {
    const c = career('barcelona').to(i);
    same(c.match(won).out.stars[0], { text: q.stars[0].text, had: false, got: won }, q.e + ' win star ' + won);
  }
  CASES[q.e].forEach((cases, k) => {
    cases.forEach(([won, f, yes], n) => {
      const c = career('barcelona').to(i);
      const r = c.match(won, f);
      same(r.out.stars[k + 1], { text: q.stars[k + 1].text, had: false, got: yes }, q.e + ' star ' + (k + 2) + ' case ' + n);
      ok(c.s.events[q.e].stars[k + 1] === yes, q.e + ' star kept ' + k);
    });
  });
});
{
  // The night's third star, on any show.
  for (let leg = 0; leg < 3; leg++) {
    const c = career('milan').to(6);
    for (let k = 0; k < 3; k++) c.match(true, k === leg ? goals(G({ ovation: true })) : goals(theirs({ ovation: true }), own({ ovation: true })));
    same(c.s.events.night.stars, [true, true, true], 'encore on show ' + leg);
  }
  const c = career('milan').to(6);
  for (let k = 0; k < 3; k++) c.match(true, goals(G()));
  same(c.s.events.night.stars, [true, true, false], 'no encore');
}
section('every star, earned and missed');

// ------------------------------------------------------------------ the night
for (let bits = 0; bits < 8; bits++) {
  const wins = [0, 1, 2].map((k) => !!(bits & (1 << k)));
  const n = wins.filter(Boolean).length;
  const c = career('london').to(6);
  const name = 'night ' + wins.map((q) => (q ? 'w' : 'l')).join('');
  ok(C.plan(c.s, c.ctx, 'a', { e: 'night', leg: 'mime' }) === null && C.plan(c.s, c.ctx, 'a', { e: 'night', leg: 'x' }) === null, 'only the next show');
  wins.forEach((won, k) => {
    const r = c.match(won);
    same([r.p.leg, r.p.replay, r.p.duration, r.out.leg, r.out.next, r.out.moved], [LEGS[k], false, 60, LEGS[k], k < 2 ? 'night' : 'atelier', true], name + ' show ' + k);
    same([r.out.night.leg, r.out.night.over, r.out.night.shows.map((q) => q.r && q.r.won)], [LEGS[k + 1] || '', k === 2, LEGS.map((_, j) => (j <= k ? wins[j] : null))], name + ' outcome night ' + k);
    same([c.s.at, c.s.events.night.played], [k < 2 ? 6 : 7, k + 1], name + ' moves on only after the third');
    if (k < 2) {
      ok(!c.s.claimed.includes('par:night:thread') && !c.s.claimed.includes('par:night:trophy'), name + ' nothing before the end');
      ok(C.plan(c.s, c.ctx, 'a', { e: 'night', leg: LEGS[k] }) === null, name + ' no show twice in the first run');
    }
  });
  same([!!c.grants['par:night:thread'], !!c.grants['par:night:trophy'], c.s.events.night.stars], [true, n >= 2, [n >= 2, n === 3, false]], name + ' rewards');
  const v = C.view(c.s, c.ctx);
  const lost = LEGS.filter((_, k) => !wins[k]);
  same([v.events[6].won, v.night.wins, v.night.over, v.events[6].foe.id], [n >= 2, n, true, lost.length ? lost[lost.length - 1] : 'ourlet'], name + ' view');
  same(C.plan(c.s, c.ctx, 'a', { e: 'night' }).leg, lost[0] || 'ourlet', name + ' the replay offered');
  // A show lost again takes nothing away, one put right can still win it all.
  const again = c.match(false, {}, { e: 'night', leg: 'chef' });
  same([again.grants.length, again.out.next, again.out.moved, c.s.night.chef.won, c.s.at], [0, 'night', false, wins[0], 7], name + ' a lost replay');
  for (const leg of lost) c.match(true, {}, { e: 'night', leg });
  same([c.s.events.night.stars[0], c.s.events.night.stars[1], !!c.grants['par:night:trophy'], c.s.at], [true, true, true, 7], name + ' replayed to a sweep');
  for (const leg of LEGS) ok(c.match(true, {}, { e: 'night', leg }).grants.length === 0, name + ' pays once');
}
section('the night, all eight ways and through replays');

// ----------------------------------------------------------------------- help
{
  const c = career('portugal');
  c.match(false);
  same([C.plan(c.s, c.ctx, 'a').rules.flair.gain, C.view(c.s, c.ctx).cold, c.s.cold], [1, false, 1], 'one loss');
  c.match(false);
  const p = C.plan(c.s, c.ctx, 'a');
  same([p.rules.flair.gain, p.rules.flair.wants, p.difficulty, C.view(c.s, c.ctx).cold], [1.4, 1, 'normal', true], 'Lulu helps after two');
  ok(C.view(c.s, c.ctx).events[2].help !== '', 'and it says so');
  same(C.plan(c.s, c.ctx, 'a', { e: 'train' }).rules.flair.gain, 1, 'not on a replay');
  c.match(true, {}, { e: 'train' });
  c.match(false, {}, { e: 'critic' });
  same(c.s.cold, 2, 'replays do not change the run of losses');
  c.match(true);
  same([c.s.cold, C.plan(c.s, c.ctx, 'a').rules.flair.gain, C.view(c.s, c.ctx).cold], [0, 1, false], 'until you win');
  c.to(7);
  same([C.plan(c.s, c.ctx, 'a').difficulty, C.plan(c.s, c.ctx, 'a').rules.boss.warn], ['normal', 1.8], 'the finale');
  c.match(false);
  same([c.s.lost, C.plan(c.s, c.ctx, 'a').difficulty, C.view(c.s, c.ctx).events[7].retry], [1, 'normal', true], 'once lost');
  c.match(true, {}, { e: 'train' });
  same([c.s.lost, c.s.cold], [1, 1], 'a replay does not count');
  c.match(false);
  const q = C.plan(c.s, c.ctx, 'a');
  same([q.difficulty, q.rules.boss.warn, q.rules.flair.gain, q.replay], ['easy', 2.5, 1.4, false], 'Gérard and the croissant');
  ok(/croissant/.test(C.view(c.s, c.ctx).events[7].help), 'the screen says so');
  c.match(false);
  same(C.plan(c.s, c.ctx, 'a').difficulty, 'easy', 'three times');
  c.match(false);
  same(C.plan(c.s, c.ctx, 'a').difficulty, 'beginner', 'four times');
  ok(/party/.test(C.view(c.s, c.ctx).events[7].help), 'and why');
  const end = c.match(true);
  same([c.s.at, c.s.lost, c.s.cold, end.out.next, C.cleared(c.s)], [8, 4, 0, 'champion', true], 'through');
  same([C.plan(c.s, c.ctx, 'a'), C.plan(c.s, c.ctx, 'a', { e: 'pigeon' }).difficulty], [null, 'normal'], 'nothing next, and she is herself again');
}
section('help after losses');

// ---------------------------------------------------------------- whole runs
const KEYS = ['par:guests:pass', 'par:night:thread', 'par:night:trophy', 'par:pigeon:title', 'par:tower'].concat(['lulu', 'bof', 'odile', 'projo', 'dede', 'ourlet'].map((q) => 'par:friend:' + q));
for (const home of fx.HOMES.concat('mine')) {
  // Wins everything at once.
  let c = career(home);
  c.to(8, ALL);
  same([c.s.at, C.cleared(c.s), C.stars(c.s).got, c.s.played, c.s.cold, c.s.lost], [8, true, 24, 10, 0, 0], home + ' won first');
  same(C.summary(c.s), { played: 10, won: 10, done: 8, of: 8, next: '', finale: { label: 'REPLAY LADY PIGEON', e: 'pigeon', leg: '' } }, home + ' summed up');
  {
    // A career that keeps the record: its count and its list, and nothing added.
    const all = c.ctx.meetings.concat({ chapter: 'par', n: 5, won: true, score: [2, 1], pens: null }, { chapter: 'par', n: 0, won: false, score: [0, 4], pens: null, challenge: true });
    const v = C.view(c.s, Object.assign({}, c.ctx, { meetings: all, record: { w: 31, l: 12 } }));
    same([v.rival.record, v.rival.last.score, v.champion.record], [{ w: 31, l: 12 }, [0, 4], { w: 31, l: 12 }], home + ' one record');
  }
  same(c.s.claimed.slice().sort(), KEYS.slice().sort(), home + ' every key');
  same(Object.keys(c.grants).sort(), KEYS.concat('par:guests:pass:xp').sort(), home + ' every key granted');
  same([c.grants['par:guests:pass:xp'].amount, c.grants['par:guests:pass:xp'].who, c.grants['par:night:thread'].power.name], [30, 'captain', 'THE LAST TRAIN'], home + ' xp and thread');
  for (const who of ['lulu', 'bof', 'odile', 'projo', 'dede', 'ourlet']) ok(!!L.clean(c.grants['par:friend:' + who].legend) && c.grants['par:friend:' + who].id === who, home + ' friend ' + who);
  let v = C.view(c.s, c.ctx);
  same([v.champion.played, v.champion.won, v.trophies.length, v.champion.stars.got, v.champion.style.total, v.champion.style.best], [10, 10, 4, 24, 2000, 200], home + ' champion');
  same(C.plan(c.s, c.ctx, 'f', { e: 'pigeon' }).rules.flair.start, [30, 0], home + ' the front row, at most thirty');

  // Loses everything it can.
  c = career(home, { big: true });
  for (let i = 0; i < 9; i++) c.match(false);
  same([c.s.at, c.s.cold, c.s.claimed], [7, 9, ['par:night:thread']], home + ' lost all the way');
  c.match(false);
  c.match(false);
  c.match(true);
  same([c.s.at, c.s.lost, c.s.claimed.slice().sort(), c.s.played], [8, 2, ['par:night:thread', 'par:pigeon:title'], 12], home + ' worst luck still finishes');
  v = C.view(c.s, c.ctx);
  same([v.champion.won, v.trophies.length], [1, 1], home + ' champion anyway');
}
{
  // Mixed luck, with replays and the atelier thrown in.
  const R = seeded(5);
  const pick = (a) => a[Math.floor(R() * a.length)];
  for (let run = 0; run < 40; run++) {
    const c = career(pick(fx.HOMES), { custom: R() < 0.5 });
    for (let step = 0; step < 30; step++) {
      const f = {};
      for (const k of Object.keys(ALL)) if (R() < 0.4) f[k] = ALL[k];
      if (R() < 0.3) c.act({ a: 'dress', id: pick(['feet', 'boot', 'heart']) });
      if (R() < 0.15) c.act({ a: 'sew', cloth: pick(['bell', 'own', 'rival']), cut: pick([0, 1, 2]), wear: R() < 0.5 });
      if (R() < 0.15) c.act({ a: 'wear', on: R() < 0.5 });
      if (R() < 0.1) c.act({ a: 'seen', what: 'step' + step });
      let at;
      if (c.s.at > 0 && (c.s.at === 8 || R() < 0.3)) {
        const i = Math.floor(R() * c.s.at);
        at = { e: C.EVENTS[i].e, leg: i === 6 ? pick(LEGS) : '' };
      }
      c.match(R() < 0.55, f, at, { report: { goals: [{ team: 0, own: false, key: pick(['captain', 'loco', 'tarzan']), assist: pick(['captain', 'chipi', null]) }] } });
    }
    same(c.s.claimed.slice().sort(), Object.keys(c.grants).filter((k) => k !== 'par:guests:pass:xp').sort(), 'run ' + run + ' claimed as granted');
  }
}
section('whole chapter: won, lost, mixed, saved after every step');

// -------------------------------------------------------------- the judges
{
  const marks = (e, won, f) => {
    const c = career('usa').to(C.EVENTS.findIndex((q) => q.e === e));
    return c.match(won, f).out.show.marks;
  };
  same(marks('train', true, {}), [1, 2, 2], 'nothing to see');
  same(marks('train', true, { style: [220, 0], wants: 1, ovations: 1 }), [7, 7, 7], 'all the style');
  same(marks('train', true, { style: [500, 0], goals: [G({ mark: 10 })], moves: ALL.moves.concat(ALL.moves.map((q) => ({ id: q.id + 'x', n: 1, pts: 1 }))), wants: 9 }), [8, 10, 10], 'a ten');
  same(marks('train', true, { style: [110, 0], moves: ALL.moves.slice(0, 3) }), [5, 6, 2], 'halfway');
  same(marks('pigeon', false, { wants: 5, ovations: 3 })[2], 0, 'Gérard will not judge for her loser');
  same(marks('pigeon', true, {})[2], 10, 'Gérard is won over');

  const c = career('usa');
  const a = c.match(true, { style: [60, 20], rank: 2, goals: [G({ mark: 7 }), theirs({ mark: 0 })], moves: [{ id: 'chip', n: 1, pts: 8 }, { id: 'combo', n: 2, pts: 18 }, { id: 'goal', n: 1, pts: 15 }, { id: 'green', n: 1, pts: 6 }, { id: 'flip', n: 1, pts: 12 }] }).out;
  same([a.style, a.rank, a.show.best, a.show.up, a.show.moves.map((q) => q.id)], [[60, 20], 2, 7, true, ['combo', 'flip', 'chip']], 'the broadcast');
  ok(a.show.moves.every((q) => typeof q.name === 'string' && q.name && q.n > 0), 'moves have names');
  ok(c.match(true, { style: [60, 0] }).out.show.up === false && c.match(true, { style: [61, 0], ovations: 2 }).out.show.up === true, 'your best so far');
  same(c.s.style, { total: 181, best: 61, ovations: 2 }, 'style adds up');
  ok(c.match(true, { style: ['x'], rank: 'x', ovations: -1, wants: null, moves: [null, { id: 'constructor', n: 1, pts: 1 }], goals: [null] }).out.show.marks.every(Number.isInteger), 'odd facts');
}
section('the judges and the numbers');

// ---------------------------------------------------------- choosing a look
{
  const c = career('spain');
  ok(c.act({ a: 'dress', id: 'feet' }) === null, 'nothing to choose yet');
  same(c.match(true).out.next, 'look', 'asked after the first match');
  ok(c.act({ a: 'dress', id: 'hat' }) === null && c.act({ a: 'dress' }) === null, 'not a look');
  for (const id of ['feet', 'boot', 'heart']) {
    ok(!!c.act({ a: 'dress', id }), 'dressed ' + id);
    same([c.s.look, C.plan(c.s, c.ctx, 'a').rules.flair.look, C.view(c.s, c.ctx).look.choices.filter((q) => q.on).map((q) => q.id)], [id, id, [id]], id);
  }
  same(c.match(true, {}, { e: 'train' }).out.next, 'map', 'not asked again');
  ok(c.act({ a: 'seen', what: 'a b' }) === null && c.act({ a: 'walk' }) === null && c.act(null) === null, 'bad actions');
  for (let i = 0; i < 45; i++) c.act({ a: 'seen', what: 'n' + i });
  same([c.s.seen.length, c.s.seen.includes('n44')], [40, true], 'forty marks');
  const d = career('spain');
  d.act({ a: 'seen', what: 'intro' });
  d.match(false);
  same(d.s.seen, ['intro'], 'seen is kept');
}
section('your look, and what has been seen');

// --------------------------------------------------------------- the atelier
for (const cloth of ['bell', 'own', 'rival']) {
  for (const cut of [0, 1, 2]) {
    const name = cloth + ' ' + cut;
    const c = career(cut ? 'mine' : 'mexico', { custom: cut === 2 }).to(6);
    ok(!C.view(c.s, c.ctx).atelier.open && c.act({ a: 'sew', cloth, cut, wear: true }) === null && c.act({ a: 'wear', on: true }) === null, name + ' shut until the night is over');
    c.to(7);
    const was = J([c.ctx.you, c.ctx.rival, FS.ParisCast.THREAD, FS.ParisCast.BELL]);
    const a = C.view(c.s, c.ctx).atelier;
    same([a.open, a.sewn, a.cloth, a.wear, a.cloths.map((q) => q.id), a.thread.name], [true, null, '', false, ['bell', 'own', 'rival'], 'THE LAST TRAIN'], name + ' open');
    const source = { bell: FS.ParisCast.BELL, own: c.ctx.you.captain.power, rival: c.ctx.rival.captain.power }[cloth];
    const want = plain(FS.Forge.fuse(source, FS.ParisCast.THREAD, 'Mme Ourlet')[cut]);
    same(a.cloths.find((q) => q.id === cloth).cuts[cut].power, want, name + ' the cut shown');
    const got = c.act({ a: 'sew', cloth, cut, wear: false });
    same([c.s.sewn, got.grants.map((g) => g.key), got.grants[0].power], [{ cloth, cut, power: want }, ['par:atelier:power'], want], name + ' sewn');
    same(J([c.ctx.you, c.ctx.rival, FS.ParisCast.THREAD, FS.ParisCast.BELL]), was, name + ' a copy: nothing of yours changes');
    for (const b of ['bell', 'own', 'rival']) ok(c.act({ a: 'sew', cloth: b, cut: 0, wear: true }) === null, name + ' works once');
    const mine = plain(c.ctx.you.captain);
    same(C.plan(c.s, c.ctx, 'a').sides[0].captain, mine, name + ' kept in the box');
    ok(c.act({ a: 'wear', on: 'yes' }) === null, name + ' on or off');
    ok(!!c.act({ a: 'wear', on: true }), name + ' wear');
    const p = C.plan(c.s, c.ctx, 'a');
    same([p.sides[0].captain.power, p.sides[0].captain.n], [want, mine.n], name + ' worn in the finale');
    same(L.clean(p.sides[0].captain), p.sides[0].captain, name + ' a legal captain');
    legal(p, name);
    starts(p, name);
    for (const q of C.EVENTS.slice(0, 7)) same(C.plan(c.s, c.ctx, 'a', { e: q.e }).sides[0].captain, mine, name + ' only the finale: ' + q.e);
    c.match(true);
    same(C.plan(c.s, c.ctx, 'a', { e: 'pigeon' }).sides[0].captain.power, want, name + ' and its replays');
    ok(!!c.act({ a: 'wear', on: false }), name + ' off');
    same(C.plan(c.s, c.ctx, 'a', { e: 'pigeon' }).sides[0].captain, mine, name + ' off again');
    same(J([c.ctx.you, c.ctx.rival]), J(JSON.parse(was).slice(0, 2)), name + ' your captain untouched');
  }
}
{
  const c = career('mexico').to(7);
  const bad = [{ cloth: 'silk', cut: 0 }, { cloth: 'bell', cut: 3 }, { cloth: 'bell', cut: -1 }, { cloth: 'bell', cut: '0' }, { cloth: 'bell' }, { cut: 0 }, { cloth: 'constructor', cut: 0 }, { cloth: 'bell', cut: 0, wear: 'yes' }];
  for (const b of bad) ok(c.act(Object.assign({ a: 'sew' }, b)) === null, 'rejects ' + J(b));
  ok(C.act({ v: 1 }, c.ctx, { a: 'sew', cloth: 'bell', cut: 0 }) === null, 'rejects a state');
  c.match(true);
  ok(!!c.act({ a: 'sew', cloth: 'bell', cut: 0 }) && c.s.wear === false && !c.act({ a: 'sew', cloth: 'bell', cut: 0 }), 'open after the finale too');
}
section('the atelier: every cloth and cut, once, worn only in the finale');

// ---------------------------------------------------- repeats and foreign attempts
{
  const c = career('brazil');
  const old = C.plan(c.s, c.ctx, 'old');
  c.match(true);
  const res = (attempt, o) => Object.assign({ attempt, score: [2, 1], pens: null, winner: 0 }, o);
  ok(C.finish(c.s, c.ctx, old, res('old'), fx.facts({ attempt: 'old' })) === null, 'a stale plan');
  const p = C.plan(c.s, c.ctx, 'n');
  const f = fx.facts({ attempt: 'n' });
  for (const b of [{ attempt: 'o' }, { winner: 1 }, { winner: 2 }, { score: [1, 1] }, { score: null }, { score: [-1, 0] }, { pens: [1] }]) ok(C.finish(c.s, c.ctx, p, res('n', b), f) === null, 'bad result ' + J(b));
  const good = res('n', { score: [1, 1], pens: [3, 2] });
  ok(C.finish(c.s, c.ctx, p, good, fx.facts({ attempt: 'other' })) === null && C.finish(c.s, c.ctx, p, good, null) === null, 'facts of another match');
  for (const b of [{ chapter: 'bue' }, { e: 'pigeon' }, { e: 'nope' }, { replay: true }]) ok(C.finish(c.s, c.ctx, Object.assign({}, p, b), good, f) === null, 'a foreign plan ' + J(b));
  ok(C.finish(c.s, c.ctx, null, good, f) === null && C.finish(c.s, c.ctx, p, null, f) === null, 'nothing');
  ok(!!C.finish(c.s, c.ctx, p, good, f), 'penalties settle it');
  ok(C.plan(c.s, c.ctx, 'a', { e: 'pigeon' }) === null && C.plan(c.s, c.ctx, 'a', { e: 'nope' }) === null && C.plan(c.s, c.ctx, '') === null, 'no jumping ahead');
  const n = career('brazil').to(6);
  const show = C.plan(n.s, n.ctx, 'x');
  n.match(true);
  ok(C.finish(n.s, n.ctx, show, res('x'), fx.facts({ attempt: 'x' })) === null, 'a show already played');
  const next = C.plan(n.s, n.ctx, 'y');
  ok(C.finish(n.s, n.ctx, Object.assign({}, next, { leg: 'ourlet' }), res('y'), fx.facts({ attempt: 'y' })) === null, 'a show out of turn');
}
section('full time only once, and only for this state');

// ------------------------------------------------------------- damaged states
{
  const states = [];
  const c = career('barcelona');
  const keep = () => states.push(plain(c.s));
  keep();
  while (c.s.at < 8) {
    c.match(c.s.at !== 7 || c.s.lost > 1, c.s.at % 2 ? ALL : {}, undefined, { report: { goals: [{ team: 0, key: 'chipi', assist: 'captain' }] } });
    keep();
    if (c.s.at === 7 && !c.s.sewn) {
      c.act({ a: 'sew', cloth: 'own', cut: 1, wear: false });
      c.act({ a: 'dress', id: 'boot' });
      c.act({ a: 'seen', what: 'intro' });
      keep();
    }
  }
  // Every value in every state, changed for another kind of thing.
  const junk = ['x', -1, 1.5, null, {}, [], 'constructor', '__proto__', true, 1e12, { toString: 1, valueOf: 1 }];
  const paths = (o, at, out) => {
    if (o && typeof o === 'object') {
      for (const k of Object.keys(o)) {
        out.push(at.concat(k));
        paths(o[k], at.concat(k), out);
      }
    }
    return out;
  };
  // Changes that can still make a good state: free text and marks, a star nothing
  // else pins down, a shootout, an empty list of pairs.
  const harmless = (path, j) => {
    const p = path.join('.');
    if (path[0] === 'last' || path[0] === 'seen' || (path[1] === 'power' && typeof j === 'string')) return true; // words go through the forge's rules
    if (p === 'pairs') return J(j) === '{}';
    if (j === null) return /pens$/.test(p);
    return j === true && (/\.stars\.[12]$/.test(p) || p === 'wear');
  };
  let tried = 0;
  for (const s of states) {
    for (const path of paths(s, [], [])) {
      for (const j of junk) {
        const m = plain(s);
        let o = m;
        for (const k of path.slice(0, -1)) o = o[k];
        const k = path[path.length - 1];
        if (J(o[k]) === J(j)) continue;
        o[k] = plain(j);
        tried++;
        let back = null;
        try {
          back = C.read(m);
        } catch (e) {
          ok(false, 'read threw at ' + path.join('.') + ' = ' + J(j) + ' ' + e.message);
        }
        if (!back) continue;
        ok(harmless(path, j), 'accepted ' + path.join('.') + ' = ' + J(j) + ' at ' + s.at);
        ok(!!C.view(back, c.ctx), 'a state it accepts can be shown');
      }
    }
    for (const k of Object.keys(s)) {
      const m = plain(s);
      delete m[k];
      ok(C.read(m) === null, 'missing ' + k);
    }
    for (const extra of ['"__proto__":1', '"constructor":1', '"more":1']) ok(C.read(JSON.parse(J(s).replace('{', '{' + extra + ','))) === null, 'extra key ' + extra);
  }
  ok(tried > 2000, 'damaged states tried: ' + tried);
  const full = states[states.length - 1];
  const broken = (what, change, from) => {
    const m = plain(from || full);
    change(m);
    ok(C.read(m) === null, 'rejects ' + what);
  };
  ok(!!C.read(full), 'the whole one reads');
  broken('at behind the events', (m) => (m.at = 6));
  broken('an event missing', (m) => delete m.events.train);
  broken('a made-up event', (m) => (m.events.toString = m.events.train));
  broken('a key twice', (m) => m.claimed.push(m.claimed[0]));
  broken('a key nobody knows', (m) => (m.claimed[0] = 'par:nope'));
  broken('a key not earned', (m) => m.claimed.push('par:tower'));
  broken('a key unclaimed', (m) => m.claimed.pop());
  broken('a show missing', (m) => (m.night.mime = null));
  broken('a sweep that was not', (m) => (m.night.chef = { won: false, score: [0, 1], pens: null }));
  broken('a meeting missing', (m) => m.meetings.pop());
  broken('a score that disagrees', (m) => (m.meetings[0].score = [0, 3]));
  broken('a power too big', (m) => (m.sewn.power.size = 4));
  broken('a power without a name', (m) => (m.sewn.power.name = 7));
  broken('a field too many', (m) => (m.sewn.power.more = 1));
  broken('a made-up cut', (m) => (m.sewn.cut = 3));
  broken('worn and never sewn', (m) => ((m.sewn = null), (m.wear = true), (m.claimed = m.claimed.filter((k) => k !== 'par:atelier:power'))));
  broken('cold after winning', (m) => (m.cold = 1));
  broken('thirteen pairs', (m) => 'abcdefghijklm'.split('').forEach((k) => (m.pairs[k + '|z'] = 1)));
  broken('best over total', (m) => (m.style.best = m.style.total + 1));
  broken('a look before a match', (m) => (m.look = 'feet'), states[0]);
  for (const v of [null, undefined, 1, 'x', [], {}, { v: 1 }]) ok(C.read(v) === null && C.view(v, c.ctx) === null && C.plan(v, c.ctx, 'a') === null && C.act(v, c.ctx, { a: 'seen', what: 'x' }) === null && C.finish(v, c.ctx, {}, {}, {}) === null && C.stars(v).got === 0 && !C.cleared(v), 'not a state ' + J(v));
}
section('damaged states are refused');

// -------------------------------------------------- squads, whatever you own
{
  const R = seeded(77);
  const pickOne = (a) => a[Math.floor(R() * a.length)];
  const some = (a, n) => {
    const left = a.slice();
    const out = [];
    while (out.length < n && left.length) out.push(left.splice(Math.floor(R() * left.length), 1)[0]);
    return out;
  };
  const keepers = FS.STARS.filter((s) => s.pos === 'gk').map((s) => s.id);
  const outs = FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
  const states = [];
  const c = career('barcelona');
  while (c.s.at < 8) {
    states.push(c.s);
    c.match(true);
  }
  states.push(c.s);
  for (let i = 0; i < 200; i++) {
    const home = pickOne(fx.HOMES.concat('mine'));
    const ctx = fx.ctx(home, { custom: R() < 0.5 });
    ctx.you.gk = pickOne(keepers);
    ctx.you.out = some(outs, 2);
    // Now and then nearly everybody, keepers included.
    const bench = i % 5 === 0 ? outs.length - Math.floor(R() * 3) : Math.floor(R() * 10);
    ctx.you.bench = some(outs.filter((id) => !ctx.you.out.includes(id)), bench);
    ctx.you.owned = [ctx.you.gk].concat(ctx.you.out, ctx.you.bench, i % 5 === 0 ? keepers : []);
    // The rival may have overlaps, and now and then something that is not a player.
    ctx.rival.gk = R() < 0.1 ? 'ghost' : pickOne(keepers);
    ctx.rival.out = R() < 0.1 ? [ctx.you.out[0], ctx.you.out[0]] : some(outs, 2);
    const s = pickOne(states);
    const before = J([s, ctx.you, ctx.rival]);
    const k = Math.floor(R() * (Math.min(s.at, 7) + 1));
    const e = C.EVENTS[k].e;
    const leg = e !== 'night' ? '' : s.at > 6 ? pickOne(LEGS) : undefined;
    const p = C.plan(s, ctx, 'r' + i, { e, leg });
    if (!ok(!!p, 'a plan for ' + e)) continue;
    legal(p, 'random ' + i + ' ' + p.fixture);
    if (i % 4 === 0) starts(p, 'random ' + i + ' ' + p.fixture);
    const v = C.view(s, ctx);
    for (const q of v.events.concat(v.night.shows)) {
      const ids = q.foe.team.map((f) => f.id).filter((id) => outs.includes(id) || keepers.includes(id));
      ok(ids.length === 3 && !ids.some((id) => id === ctx.you.gk || ctx.you.out.includes(id)) && new Set(ids).size === 3, 'card squad ' + J(ids));
    }
    same(J([s, ctx.you, ctx.rival]), before, 'nothing changed');
  }
}
section('no star on both sides, over 200 collections');

done();
