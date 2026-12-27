'use strict';
// Headless check of Chapter 2's rules (js/chapters/buenosaires.js) and its match
// watcher (buenosaires-track.js). Every event and star both ways, whole runs from
// the four homes, the cup, replays, damaged states, legal squads over many
// collections, and the watcher against real matches.
//   node tools/buenosaires-rulescheck.js
const vm = require('vm');
const { load, cpu, play, ok, same, plain, section, done } = require('./buenosaires-load.js');

const w = load();
const FS = w.FS;
const fx = require('./buenosaires-fixture.js')(FS);
const C = FS.CareerChapters.bue;
const J = JSON.stringify;

// ------------------------------------------------- who is who, until the cast is in
const outfield = () => FS.STARS.filter((s) => s.pos !== 'gk');
function standIn() {
  const ids = ['nina', 'perdon', 'tito', 'tarjeta', 'primo', 'chispa', 'moo'];
  const prefer = { nina: ['caroloca', 'zizou'], perdon: ['capitano', 'juancho'], tito: ['rei', 'josedelu'], tarjeta: ['capitano', 'dinho'], primo: ['juancho', 'bicho'], chispa: ['caroloca', 'kyky'], moo: ['capitano', 'juancho'] };
  const legends = {};
  const PEOPLE = {};
  for (const id of ids) {
    legends[id] = fx.legend(id);
    const c = fx.ctx().origin.kit;
    PEOPLE[id] = { id, n: legends[id].n, nick: 'THE ' + id.toUpperCase(), role: '', bio: 'bio', style: 'style', icon: '★', short: id.slice(0, 3).toUpperCase(), crew: legends[id].n + '’s crew', kit: c, prefer: { gk: 'arana', out: prefer[id] } };
  }
  const free = (ctx) => {
    const taken = ctx.you.owned.concat(ctx.you.out, ctx.you.bench, ctx.rival.out);
    return outfield().filter((s) => !taken.includes(s.id)).sort((a, b) => b.ovr - a.ovr).map((s) => s.id);
  };
  return {
    PEOPLE,
    legend: (id) => FS.Legends.clean(legends[id]),
    free,
    squad(id, o) {
      const want = o.want ? [o.want] : [];
      const all = want.concat(prefer[id], outfield().map((s) => s.id));
      const out = all.filter((s, i) => all.indexOf(s) === i && !o.you.out.includes(s) && (want.includes(s) || !o.you.owned.includes(s)) && (want.includes(s) || !o.rival.out.includes(s)));
      return { gk: o.you.gk === 'arana' ? 'loco' : 'arana', out: out.slice(0, 2) };
    },
    scene: (e, when) => [{ who: e === 'uninvited' || e === 'revenge' ? 'rival' : 'nina', text: e + ' ' + when }],
    news: (e) => ({ title: e.toUpperCase(), sub: 'sub' }),
    blurb: (e) => 'about ' + e,
  };
}
if (!FS.BueCast) FS.BueCast = standIn();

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
  const L = FS.Legends;
  L.enter(p.sides[0].captain, p.sides[1].captain);
  const q = p.sides.map((s, t) => [index(s.gk), FS.LEGEND + t, index(s.out[0]), index(s.out[1])]);
  ok(FS.squadsOk(q), what + ' squads ' + J(p.sides.map((s) => [s.gk].concat(s.out))));
  L.enter(null, null);
}
function starts(p, what) {
  const m = FS.CareerMatch.start(p, {});
  ok(!!m, what + ' starts');
  FS.CareerMatch.end();
  return m;
}
// The same state after a save and a load.
function reload(s, what) {
  const back = C.read(JSON.parse(J(s)));
  if (ok(!!back, what + ' reads back ' + J(s))) same(back, s, what + ' round trip');
  return back || s;
}

// Plays the engine's part: attempts, grants and what they do to the collection.
function career(home, o) {
  const c = { ctx: fx.ctx(home, o), s: C.fresh(), n: 0, grants: {} };
  c.apply = (grants) => {
    for (const g of grants) {
      ok(!c.grants[g.key], 'grant given once: ' + g.key);
      c.grants[g.key] = g;
      if (g.kind === 'recruit') {
        c.ctx.you.owned.push(g.star);
        c.ctx.you.bench.push(g.star);
      }
    }
  };
  // won: did you win. f: Facts to change. at: { e, leg } for a replay.
  c.match = (won, f, at) => {
    const before = J([c.s, c.ctx.you, c.ctx.rival]);
    const p = C.plan(c.s, c.ctx, 'b' + ++c.n, at);
    if (!ok(!!p, home + ' has a plan ' + J([c.s.at, at]))) return null;
    legal(p, home + ' ' + p.e);
    const score = won ? [2, 1] : [1, 2];
    const res = { attempt: p.attempt, score, pens: null, winner: won ? 0 : 1 };
    const facts = fx.facts(Object.assign({ attempt: p.attempt, score, winner: res.winner, conceded: score[1] }, f));
    const given = J([p, res, facts]);
    const out = C.finish(c.s, c.ctx, p, res, facts);
    if (!ok(!!out, home + ' ' + p.e + ' finishes')) return null;
    same([J([c.s, c.ctx.you, c.ctx.rival]), J([p, res, facts])], [before, given], p.e + ' changes nothing it is given');
    c.apply(out.grants);
    c.s = reload(out.state, home + ' after ' + p.e);
    if (out.outcome.meeting) {
      // The career writes it down: the chapter only says that it counted.
      c.ctx.meetings.push({ chapter: 'bue', n: 0, won, score, pens: null });
      c.ctx.record[won ? 'w' : 'l']++;
    }
    ok(C.finish(c.s, c.ctx, p, res, facts) === null, p.e + ' cannot finish twice');
    return { p, out: out.outcome, grants: out.grants };
  };
  c.act = (a) => {
    const out = C.act(c.s, c.ctx, a);
    if (!out) return null;
    c.apply(out.grants);
    c.s = reload(out.state, home + ' after ' + a.a);
    if (out.passed.length) c.ctx.rival.out = [out.passed[0], c.ctx.rival.out[1]];
    return out;
  };
  // Whatever is waiting, then one match.
  c.step = (won, f) => {
    if (c.s.offer) c.act({ a: 'sign', id: c.s.offer.cards[0] });
    return c.match(won, f);
  };
  c.to = (i) => {
    while (c.s.at < i) if (!c.step(true)) break;
    if (c.s.offer) c.act({ a: 'sign', id: c.s.offer.cards[0] });
    return c;
  };
  return c;
}

// ------------------------------------------------------------------ the data
same(FS.CareerChapters.problems(C, false), [], 'the registry has no complaint');
ok(FS.CareerChapters.get('bue') === C && C.ui() === FS.BueView, 'registered, with its screens');
same(C.EVENTS.map((q) => [q.e, q.title, q.icon, q.who, q.kind]), fx.E, 'events as agreed');
for (const q of C.EVENTS) same(q.stars.map((t) => t.text), fx.STARS[q.e], q.e + ' star texts');
same([C.id, C.n, C.venue, C.after, C.next, C.stars(C.fresh()), C.cleared(C.fresh())], ['bue', 2, 'bue', 'rio', 'par', { got: 0, max: 24 }, false], 'the chapter');
same(reload(C.fresh(), 'fresh'), C.fresh(), 'a new chapter');
ok(C.fresh().events !== C.fresh().events, 'fresh objects');
ok(C.view(C.fresh(), fx.ctx()).news.title === 'CHAMPIONS OF RIO HIT TOWN', 'no result in the paper before a match');
section('registered: the eight events and a new chapter');

// ------------------------------------------------------------- plans and views
for (const home of fx.HOMES) {
  for (const o of [{}, { custom: true, big: true }]) {
    const c = career(home, o);
    for (let i = 0; i < 9; i++) {
      const v = C.view(c.s, c.ctx);
      if (!ok(!!v, home + ' view ' + i)) break;
      same([v.stage, v.at, v.events.length, v.events.filter((e) => e.state === 'next').length], [i === 8 ? 'cleared' : 'match', i, 8, i === 8 ? 0 : 1], home + ' view ' + i);
      for (const e of v.events) ok(e.foe.team.length === 4 && e.foe.captain && e.scene.length <= 4 && typeof e.blurb === 'string', home + ' ' + e.e + ' card');
      ok(!!v.champion === (i === 8), 'champion only when cleared');
      if (i === 8) break;
      const p = C.plan(c.s, c.ctx, 'p');
      same([p.v, p.n, p.title, p.fixture, p.start, p.venue, p.ending, p.chapter, p.e, p.replay], [2, i + 1, C.EVENTS[i].title, C.EVENTS[i].e + (C.EVENTS[i].e === 'cup' ? '-semi' : ''), null, 'bue', 'pens', 'bue', C.EVENTS[i].e, false], home + ' plan');
      const agreed = fx.plan(p.e, { ctx: c.ctx });
      same([p.kind, p.difficulty, p.duration, p.items, p.rules, p.fight, p.foe], [agreed.kind, agreed.difficulty, agreed.duration, agreed.items, agreed.rules, agreed.fight, agreed.foe], home + ' ' + p.e + ' as agreed');
      starts(p, home + ' ' + p.e);
      if (p.e === 'cup') {
        c.match(true);
        const f = C.plan(c.s, c.ctx, 'p');
        same([f.leg, f.foe, f.difficulty, f.items], ['final', 'chispa', 'normal', ['turbo', 'gol', 'banana']], home + ' the final');
        starts(f, home + ' final');
      }
      c.step(true);
      if (c.s.offer) c.act({ a: 'sign', id: c.s.offer.cards[0] });
    }
  }
}
{
  // The rival brings their training. Yours is the engine's, and missing fields are fine.
  const c = career('madrid').to(3);
  const up = { captain: { sho: 2 } };
  c.ctx.rival.up = up;
  c.ctx.you.up = { captain: { pas: 4 } };
  c.ctx.unknown = { anything: 1 };
  // A side challenge the chapter never heard of. The career's list and count are the record.
  c.ctx.meetings.push({ chapter: 'bue', n: 0, won: false, score: [0, 9], pens: null, challenge: 'stake' });
  c.ctx.record.l++;
  let p = C.plan(c.s, c.ctx, 'u');
  same([p.sides[1].up, p.sides[0].up], [up, undefined], 'training in the plan');
  ok(!p.sides.some((q) => 'boost' in q), 'boost went with version 1');
  ok(p.sides[1].up !== up, 'a copy of it');
  starts(p, 'with training');
  const board = C.view(c.s, c.ctx).rival;
  same([board.record, board.last.score], [c.ctx.record, [0, 9]], 'the Grudge Board shows the record of the career');
  delete c.ctx.you.boost;
  delete c.ctx.rival.boost;
  delete c.ctx.rival.up;
  delete c.ctx.signing;
  p = C.plan(c.s, c.ctx, 'v');
  same([p.sides[0].up, p.sides[1].up], [undefined, undefined], 'no up');
  starts(p, 'without boost');
  ok(!!C.view(c.s, c.ctx), 'and it shows');
}
section('every event lines up and starts, from all four homes');

// ---------------------------------------------------------------------- stars
const G = fx.goal;
const fight = (o) => Object.assign({ won: true, you: 'tarzan', foe: 'captain', byYou: true }, o);
// For each star: [won, facts, earned?]. The win star is checked by itself.
const WIN = [[true, {}, true], [false, {}, false]];
const CASES = {
  dirt: [WIN, [[false, { slides: 2 }, true], [true, { slides: 1 }, false]], [[false, { goals: [G({ green: true })] }, true], [true, { goals: [G({ team: 1, green: true }), G({ own: true, green: true })] }, false]]],
  enforcers: [WIN, [[false, { fights: [fight()] }, true], [true, { fights: [fight({ won: false }), fight({ foe: 'juancho' })] }, false]], [[false, { reds: 0 }, true], [true, { reds: 1 }, false]]],
  scout: [WIN, [[false, { goals: [G({ special: true })] }, true], [true, { goals: [G({ team: 1, special: true })] }, false]], [[false, { conceded: 1 }, true], [true, { conceded: 2 }, false]]],
  uninvited: [WIN, [[true, { punches: 0 }, true], [false, { punches: 0 }, false], [true, { punches: 1 }, false]], [[false, { goals: [G(), G({ team: 1 })] }, true], [true, { goals: [G({ team: 1 }), G()] }, false], [true, {}, false]]],
  short: [WIN, [[false, { goals: [G({ short: true })] }, true], [true, { goals: [G(), G({ team: 1, short: true })] }, false]], [[false, { goals: [G({ team: 1 }), G({ start: true })] }, true], [true, { goals: [G({ team: 1, short: true, start: true })] }, false]]],
  cup: [[], [[true, { trailed: 1 }, true], [false, { trailed: 1 }, false], [true, { trailed: 0 }, false]], [[true, { conceded: 0 }, true], [false, { conceded: 0 }, false], [true, { conceded: 1 }, false]]],
  revenge: [WIN, [[false, { fights: [fight()] }, true], [true, { fights: [fight({ won: false })] }, false]], [[false, { goals: [G({ strike: 'bicycle' })] }, true], [false, { goals: [G({ strike: 'volley' })] }, true], [false, { goals: [G({ special: true })] }, true], [true, { goals: [G(), G({ team: 1, strike: 'volley' })] }, false]]],
  moo: [WIN, [[false, { wall: 1 }, true], [true, { wall: 0 }, false]], [[false, { fights: [fight()] }, true], [true, { fights: [] }, false]]],
};
C.EVENTS.forEach((q, i) => {
  CASES[q.e].forEach((list, k) => {
    list.forEach(([won, f, yes], n) => {
      const r = career('barcelona').to(i);
      const out = r.match(won, f);
      if (!out) return;
      same(out.out.stars[k], { text: q.stars[k].text, had: false, got: yes }, q.e + ' star ' + (k + 1) + ' case ' + n);
      ok(r.s.events[q.e].stars[k] === yes, q.e + ' star kept ' + k);
    });
  });
});
{
  // The cup's first star is the trophy, not the semifinal.
  const c = career('madrid').to(5);
  same(c.match(true).out.stars[0].got, false, 'semifinal is not the cup');
  same(c.match(true).out.stars[0].got, true, 'the final is');
}
section('every star, earned and missed');

// ---------------------------------------------------------------- whole runs
const ALL = { slides: 3, goals: [G({ green: true, special: true, short: true, strike: 'bicycle' })], fights: [fight()], wall: 2, trailed: 1, conceded: 0 };
for (const home of fx.HOMES) {
  // Wins everything at once.
  let c = career(home);
  let steps = 0;
  while (c.s.at < 8 && steps++ < 30) c.step(true, ALL);
  same([c.s.at, C.cleared(c.s), C.stars(c.s).got, c.s.played, c.s.claimed.length], [8, true, 24, 9, 10], home + ' won first');
  same(Object.keys(c.grants).filter((k) => k !== 'bue:revenge:page:xp').sort(), c.s.claimed.slice().sort(), home + ' every key granted');
  const v = C.view(c.s, c.ctx);
  same([v.champion.played, v.champion.won, v.trophies.length, v.champion.stars.got, v.champion.mvp.id], [9, 9, 3, 24, c.s.signed], home + ' champion');

  // Loses every event once, then wins.
  c = career(home, { custom: true });
  steps = 0;
  let lastAt = -1;
  while (c.s.at < 8 && steps++ < 30) {
    const first = c.s.at !== lastAt;
    lastAt = c.s.at;
    const stays = c.s.at === 5 || c.s.at === 7;
    const r = c.step(stays ? !first : false);
    if (r && stays && first) same([r.out.moved, C.view(c.s, c.ctx).events[c.s.at].retry], [false, true], home + ' stays for a retry');
  }
  same([c.s.at, c.s.cup.won, c.s.cup.bye, c.s.mooLost, c.s.meetings.length], [8, true, false, 1, 2], home + ' lost first');

  // Nothing goes right: a win only where one is demanded, and only after the help.
  c = career(home, { big: true });
  c.match(false);
  c.match(false);
  c.match(false);
  if (c.s.offer) c.act({ a: 'walk' });
  c.match(false);
  c.match(false);
  c.match(false);
  const second = c.match(false);
  same([second.out.next, c.s.cup.bye, c.s.cup.leg, second.out.moved], ['bracket', true, 'final', true], home + ' the cousins are thrown out');
  ok(C.view(c.s, c.ctx).events[5].help !== '', 'bye is told');
  c.match(false);
  c.match(false);
  for (let i = 0; i < 2; i++) {
    same(C.plan(c.s, c.ctx, 'q').difficulty, 'normal', home + ' Moo still normal');
    c.match(false);
  }
  same([C.plan(c.s, c.ctx, 'q').difficulty, C.view(c.s, c.ctx).events[7].help !== ''], ['easy', true], home + ' a sock in the bell');
  c.match(false);
  same([c.s.mooLost, C.plan(c.s, c.ctx, 'q').difficulty], [3, 'easy'], home + ' three times');
  c.match(true, {}, { e: 'dirt' });
  c.match(false, {}, { e: 'dirt' });
  same([c.s.mooLost, C.plan(c.s, c.ctx, 'q').difficulty], [3, 'easy'], home + ' a replay does not count');
  c.match(false);
  same([c.s.mooLost, C.plan(c.s, c.ctx, 'q').difficulty, C.plan(c.s, c.ctx, 'q', { e: 'dirt' }).difficulty], [4, 'beginner', 'easy'], home + ' four times, and only him');
  ok(/cake/.test(C.view(c.s, c.ctx).events[7].help), 'and why');
  same(C.read(JSON.parse(J(c.s))), c.s, home + ' reads back the same');
  c.match(false);
  same([c.s.mooLost, C.plan(c.s, c.ctx, 'q').difficulty], [5, 'beginner'], home + ' and stays so');
  const had = Object.keys(c.grants).length;
  const end = c.match(true);
  same([c.s.at, end.out.next, c.s.signed, c.s.cup.won, c.s.played], [8, 'champion', null, false, 17], home + ' worst luck still finishes');
  same([!!c.grants['bue:moo:power'], !!c.grants['bue:moo:title'], Object.keys(c.grants).length > had], [true, true, true], home + ' the same prize');
  const again = C.plan(c.s, c.ctx, 'q', { e: 'moo' });
  same([again.difficulty, C.view(c.s, c.ctx).events[7].help], ['normal', ''], home + ' himself again in a replay');
  same(c.match(true, {}, { e: 'moo' }).grants.length, 0, home + ' and pays once');
}
section('whole chapter: won first, lost first, worst luck, saved after every step');

// ---------------------------------------------------------------- the cup
{
  const paths = { ww: [true, true], wl: [true, false], lww: [false, true, true], lwl: [false, true, false], llw: [false, false, true], lll: [false, false, false] };
  for (const name of Object.keys(paths)) {
    const c = career('brazil').to(5);
    const wins = paths[name];
    const trophy = wins[wins.length - 1];
    wins.forEach((won, n) => {
      const r = c.match(won);
      if (n === wins.length - 2) same([r.out.next, c.s.cup.leg, C.view(c.s, c.ctx).events[5].state], ['bracket', 'final', 'next'], name + ' between the matches');
    });
    same([c.s.at, c.s.cup.leg, c.s.cup.won, !!c.grants['bue:cup:trophy'], C.view(c.s, c.ctx).events[5].won], [6, 'over', trophy, trophy, trophy], name);
    const cup = C.view(c.s, c.ctx).cup;
    same([cup.rounds[2].r.won, cup.rounds[0].r && cup.rounds[0].r.won], [trophy ? 0 : 1, cup.bye ? null : 0], name + ' bracket');
    // A final replayed and won earns the trophy, once.
    const lose = c.match(false, {}, { e: 'cup', leg: 'final' });
    same([lose.grants.length, c.s.cup.won], [0, trophy], name + ' a lost replay');
    const semi = c.match(true, { trailed: 2, conceded: 0 }, { e: 'cup', leg: 'semi' });
    same([semi.out.stars.map((t) => t.got), semi.out.leg, c.s.cup.won], [[trophy, true, true], 'semi', trophy], name + ' a replayed semifinal');
    const again = c.match(true, {}, { e: 'cup', leg: 'final' });
    same([c.s.cup.won, again.grants.some((g) => g.key === 'bue:cup:trophy'), c.s.at, again.out.meeting], [true, !trophy, 6, false], name + ' a won replay');
    ok(c.match(true, {}, { e: 'cup' }).grants.length === 0, name + ' and nothing after');
  }
  const c = career('brazil').to(5);
  ok(C.plan(c.s, c.ctx, 'a', { e: 'cup', leg: 'final' }) === null && C.plan(c.s, c.ctx, 'a', { e: 'cup', leg: 'x' }) === null, 'no jumping to the final');
  c.match(true);
  ok(C.plan(c.s, c.ctx, 'a', { e: 'cup', leg: 'semi' }) === null, 'the semifinal is behind you');
  ok(C.plan(c.s, c.ctx, 'a', { e: 'moo' }) === null && C.plan(c.s, c.ctx, 'a', { e: 'nope' }) === null && C.plan(c.s, c.ctx, '') === null, 'no jumping ahead');
}
section('the cup, every way through it');

// ---------------------------------------------------- offers, repeats, replays
for (const home of fx.HOMES) {
  for (const won of [true, false]) {
    for (const sharp of [true, false]) {
      const c = career(home);
      c.match(true);
      c.match(true);
      const target = c.s.target;
      const p = C.plan(c.s, c.ctx, 'x');
      ok(p.target === target && p.sides[1].out.includes(target) && !c.ctx.you.owned.includes(target), 'the scout fields the target');
      const r = c.match(won, sharp ? { goals: [G({ special: true })] } : {});
      same(r.out.next, 'offer', 'offer next');
      const o = c.s.offer;
      same([o.cards.length, o.cards.includes(target), o.sharp, o.target], [sharp ? 2 : 1, won, sharp, target], home + ' offer ' + won + sharp);
      ok(o.cards.every((id) => !c.ctx.you.owned.includes(id) && !c.ctx.rival.out.includes(id)), 'only free stars offered');
      ok(C.plan(c.s, c.ctx, 'y') === null && C.plan(c.s, c.ctx, 'y', { e: 'dirt' }) === null, 'the offer blocks');
      const v = C.view(c.s, c.ctx);
      same([v.stage, v.offer.cards.map((f) => f.id), v.at], ['offer', o.cards, 3], 'offer screen');
      // Looked at again, with other luck: the same offer. With a bigger collection, only a card you now own changes.
      same(C.view(reload(c.s, 'offer'), Object.assign({}, c.ctx, { random: seeded(9) })).offer.cards.map((f) => f.id), o.cards, 'never rerolled');
      const big = fx.ctx(home, { big: true, random: seeded(9) });
      const later = C.view(reload(c.s, 'offer'), big).offer.cards.map((f) => f.id);
      ok(later.length === o.cards.length && later.every((id, k) => (big.you.owned.concat(big.rival.out, big.rival.signings).includes(o.cards[k]) ? id !== o.cards[k] : id === o.cards[k])), 'a card changed for nothing: ' + o.cards + ' / ' + later);
      ok(C.act(c.s, c.ctx, { a: 'sign', id: 'nobody' }) === null && C.act(c.s, c.ctx, { a: 'x' }) === null && C.act(c.s, c.ctx, null) === null, 'bad actions');
      const a = c.act(sharp ? { a: 'walk' } : { a: 'sign', id: o.cards[0] });
      same([a.grants.length, a.passed, c.s.signed, c.s.offer], [sharp ? 0 : 1, sharp ? o.cards : [], sharp ? null : o.cards[0], null], 'signed or walked');
      ok(C.act(c.s, c.ctx, { a: 'sign', id: o.cards[0] }) === null && C.act(c.s, c.ctx, { a: 'walk' }) === null, 'once');
    }
  }
}
{
  // The target stays, until somebody else has that player.
  const c = career('barcelona').to(2);
  const t = c.s.target;
  same(C.plan(c.s, c.ctx, 'a').target, t, 'target kept');
  c.ctx.you.owned.push(t);
  const p = C.plan(c.s, c.ctx, 'a');
  ok(p.target !== t && !p.sides[1].out.includes(t), 'swapped when you own the player');
  const theirs = p.target;
  c.ctx.rival.out = [theirs, c.ctx.rival.out[1]];
  ok(C.plan(c.s, c.ctx, 'a').target !== theirs, 'swapped when the rival has the player');
  const seen = C.act(c.s, c.ctx, { a: 'seen', what: 'scout' });
  same([seen.state.target, seen.state.seen], [C.plan(c.s, c.ctx, 'a').target, ['scout']], 'shown is fixed');
  reload(seen.state, 'seen');
  // Nobody left to sign: no offer, and on we go.
  c.ctx.you.owned = outfield().map((s) => s.id);
  const r = c.match(true);
  same([r.out.next, c.s.offer, c.s.at], ['map', null, 3], 'no offer when nobody is free');
}
{
  // Replays keep stars, pay only what is new, and never move anything.
  const c = career('argentina');
  while (c.s.at < 8) c.step(true);
  const keys = c.s.claimed.slice();
  const kept = J([c.s.at, c.s.meetings, c.s.cup.lost, c.s.mooLost, c.s.target, c.s.signed]);
  for (const q of C.EVENTS) {
    const r = c.match(true, ALL, { e: q.e });
    same([r.out.replay, r.out.meeting, r.out.moved, r.out.next === 'offer' || r.out.next === 'champion'], [true, false, false, false], q.e + ' replay');
    ok(c.s.events[q.e].stars.every(Boolean), q.e + ' stars on a replay');
    const again = c.match(false, {}, { e: q.e });
    ok(again.grants.length === 0 && again.out.stars.every((t) => t.had && t.got), q.e + ' stars kept');
    ok(c.match(true, ALL, { e: q.e }).grants.length === 0, q.e + ' pays once');
  }
  same(J([c.s.at, c.s.meetings, c.s.cup.lost, c.s.mooLost, c.s.target, c.s.signed]), kept, 'replays move nothing');
  ok(keys.every((k) => c.s.claimed.includes(k)) && c.s.claimed.length === 10 && C.stars(c.s).got === 24, 'all claimed once');
  ok(C.plan(c.s, c.ctx, 'z') === null, 'nothing next when cleared');
  // A plan the state is no longer waiting on.
  const d = career('brazil');
  const old = C.plan(d.s, d.ctx, 'old');
  d.match(true);
  const res = { attempt: 'old', score: [2, 1], pens: null, winner: 0 };
  ok(C.finish(d.s, d.ctx, old, res, fx.facts({ attempt: 'old' })) === null, 'a stale plan');
  const p = C.plan(d.s, d.ctx, 'n');
  const f = fx.facts({ attempt: 'n' });
  const bad = [{ attempt: 'o' }, { winner: 1 }, { winner: 2 }, { score: [1, 1] }, { score: null }, { score: [-1, 0] }, { pens: [1] }];
  for (const b of bad) ok(C.finish(d.s, d.ctx, p, Object.assign({ attempt: 'n', score: [2, 1], pens: null, winner: 0 }, b), f) === null, 'bad result ' + J(b));
  const good = { attempt: 'n', score: [1, 1], pens: [3, 2], winner: 0 };
  ok(C.finish(d.s, d.ctx, p, good, fx.facts({ attempt: 'other' })) === null && C.finish(d.s, d.ctx, p, good, null) === null, 'facts of another match');
  ok(C.finish(d.s, d.ctx, Object.assign({}, p, { e: 'moo' }), good, f) === null && C.finish(d.s, d.ctx, Object.assign({}, p, { replay: true }), good, f) === null, 'a plan for another event');
  ok(!!C.finish(d.s, d.ctx, p, good, f), 'penalties settle it');
}
{
  // The rival may sign one of the two while the player makes up their mind.
  const c = career('madrid');
  while (!c.s.offer) c.step(true, { goals: [G({ special: true })] });
  const was = c.s.offer.cards.slice();
  const shown = () => C.view(c.s, c.ctx).offer.cards.map((q) => q.id);
  same(shown(), was, 'the offer as dealt');
  c.ctx.rival.out[1] = was[1];
  const now = shown();
  ok(now.length === 2 && now[0] === was[0] && !was.includes(now[1]), 'only the taken card changes: ' + was + ' / ' + now);
  same(shown(), now, 'and only once');
  ok(C.act(c.s, c.ctx, { a: 'sign', id: was[1] }) === null, 'somebody who has signed for the rival');
  const got = C.act(c.s, c.ctx, { a: 'sign', id: now[1] });
  ok(!!got && got.grants[0].star === now[1] && !got.passed.includes(now[1]) && got.passed.length === 1 && got.passed[0] === now[0], 'the one who came instead');
}
section('offers never rerolled, full time only once, replays never pay twice');

// ------------------------------------------------------------- damaged states
{
  const states = [];
  const c = career('barcelona');
  states.push(plain(c.s));
  while (c.s.at < 8) {
    if (c.s.offer) c.act({ a: 'sign', id: c.s.offer.cards[0] });
    c.match(c.s.at !== 5 || c.s.cup.lost > 0, c.s.at === 2 ? { goals: [G({ special: true })] } : {});
    states.push(plain(c.s));
  }
  // Every value in every state, changed for another kind of thing.
  const junk = ['x', -1, 1.5, null, {}, [], 'constructor', '__proto__', true, 1e12];
  const paths = (o, at, out) => {
    if (o && typeof o === 'object') {
      for (const k of Object.keys(o)) {
        out.push(at.concat(k));
        paths(o[k], at.concat(k), out);
      }
    }
    return out;
  };
  // Changes that can still make a good state: free text and marks, a star or a
  // count that nothing else pins down, a target, a shootout.
  const harmless = (path, j) => {
    const p = path.join('.');
    if (path[0] === 'last' || path[0] === 'seen') return true;
    if (j === null) return p === 'target' || p === 'offer' || /pens$/.test(p); // offer: walked away
    return j === true && /\.stars\.[12]$/.test(p);
  };
  for (const s of states) {
    for (const path of paths(s, [], [])) {
      for (const j of junk) {
        const m = plain(s);
        let o = m;
        for (const k of path.slice(0, -1)) o = o[k];
        const k = path[path.length - 1];
        if (J(o[k]) === J(j)) continue;
        o[k] = j;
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
  const full = states[states.length - 1];
  const broken = (what, change) => {
    const m = plain(full);
    change(m);
    ok(C.read(m) === null, 'rejects ' + what);
  };
  ok(!!C.read(full), 'the whole one reads');
  broken('at behind the events', (m) => (m.at = 6));
  broken('an event missing', (m) => delete m.events.dirt);
  broken('a made-up event', (m) => (m.events.toString = m.events.dirt));
  broken('a key twice', (m) => m.claimed.push(m.claimed[0]));
  broken('a key nobody knows', (m) => (m.claimed[0] = 'bue:nope'));
  broken('a key not earned', (m) => (m.signed = null));
  broken('a key unclaimed', (m) => m.claimed.pop());
  broken('a cup that cannot be', (m) => (m.cup.leg = 'semi'));
  broken('a cup won and lost', (m) => (m.cup.final = { won: false, score: [0, 1], pens: null }));
  broken('a bye with a semifinal', (m) => ((m.cup.bye = true), (m.cup.lost = 2)));
  broken('a meeting missing', (m) => m.meetings.pop());
  broken('a score that disagrees', (m) => (m.meetings[0].score = [0, 3]));
  const offered = states.find((s) => s.offer);
  if (ok(!!offered && offered.offer.cards.length === 2, 'an offer to damage')) {
    const bad = (what, change) => {
      const m = plain(offered);
      change(m);
      ok(C.read(m) === null, 'rejects offer ' + what);
    };
    bad('unknown id', (m) => (m.offer.cards[1] = 'zed'));
    bad('keeper', (m) => (m.offer.cards[1] = 'dibu'));
    bad('twice', (m) => (m.offer.cards[1] = m.offer.cards[0]));
    bad('empty', (m) => (m.offer.cards = []));
    bad('too many', (m) => m.offer.cards.push('magic'));
    bad('without the target', (m) => (m.offer.target = 'magic'));
    bad('after signing', (m) => (m.signed = 'magic'));
  }
  for (const v of [null, undefined, 1, 'x', [], {}, { v: 1 }]) ok(C.read(v) === null && C.view(v, c.ctx) === null && C.plan(v, c.ctx, 'a') === null && C.act(v, c.ctx, { a: 'walk' }) === null, 'not a state ' + J(v));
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
  const outs = outfield().map((s) => s.id);
  const states = [];
  const c = career('barcelona');
  while (c.s.at < 8) {
    if (c.s.offer) c.act({ a: 'sign', id: c.s.offer.cards[0] });
    states.push(c.s);
    c.match(true);
  }
  states.push(c.s);
  for (let i = 0; i < 250; i++) {
    const home = pickOne(fx.HOMES);
    const ctx = fx.ctx(home, { custom: R() < 0.5 });
    ctx.you.gk = pickOne(keepers);
    ctx.you.out = some(outs, 2);
    ctx.you.bench = some(outs.filter((id) => !ctx.you.out.includes(id)), Math.floor(R() * (i % 5 ? 10 : outs.length)));
    ctx.you.owned = [ctx.you.gk].concat(ctx.you.out, ctx.you.bench);
    // The rival may have overlaps, and now and then something that is not a player.
    ctx.rival.gk = R() < 0.1 ? 'ghost' : pickOne(keepers);
    ctx.rival.out = R() < 0.1 ? [ctx.you.out[0], ctx.you.out[0]] : some(outs, 2);
    const s = pickOne(states);
    const before = J([s, ctx.you, ctx.rival]);
    const e = C.EVENTS[Math.floor(R() * (Math.min(s.at, 7) + 1))].e;
    const p = C.plan(s, ctx, 'r' + i, { e });
    if (!ok(!!p, 'a plan for ' + e)) continue;
    legal(p, 'random ' + i + ' ' + e);
    if (i % 4 === 0) starts(p, 'random ' + i + ' ' + e);
    const v = C.view(s, ctx);
    for (const q of v.events) {
      const ids = q.foe.team.map((f) => f.id).filter((id) => outs.includes(id) || keepers.includes(id));
      ok(!ids.some((id) => id === ctx.you.gk || ctx.you.out.includes(id)) && new Set(ids).size === ids.length, 'card squad ' + q.e + ' ' + J(ids));
    }
    same(J([s, ctx.you, ctx.rival]), before, 'nothing changed');
  }
}
section('no star on both sides, over 250 collections');

// ---------------------------------------------------------------- the watcher
const random = (seed) => {
  w.seededRandom = seeded(seed);
  vm.runInContext('Math.random = window.seededRandom', w);
};
const at = (i) => {
  const c = career('barcelona').to(i);
  return C.plan(c.s, c.ctx, 'w' + i);
};
const fingerprint = (m) => J([m.score, m.stats, m.time, m.clock, m.winner, m.ball.x, m.ball.y, m.ball.kickId, m.players.map((p) => [p.x, p.y, p.state])]);
function game(p, seed) {
  random(seed);
  const m = FS.CareerMatch.start(p, {});
  C.dress(m, p);
  cpu(FS, m, 'hard');
  ok(play(m), p.e + ' finishes');
  FS.CareerMatch.end();
  return m;
}
{
  const total = { goals: 0, fights: 0, slides: 0 };
  [0, 1, 2, 4, 6, 7].forEach((i, n) => {
    const p = at(i);
    const m = game(p, 100 + n);
    const f = C.report(m);
    same(f, plain(f), p.e + ' facts are plain');
    same([f.attempt, f.score, f.winner, f.conceded, f.reds, f.yellows], [p.attempt, m.score, m.winner, m.score[1], m.stats[0].red, m.stats[0].yellow], p.e + ' facts against the match');
    same([f.goals.filter((g) => g.team === 0).length, f.goals.filter((g) => g.team === 1).length], m.score, p.e + ' every goal seen');
    ok(f.slides <= m.stats[0].steals && f.punches === 0, p.e + ' slides and punches');
    ok(f.fights.length === m.stats[0].fights + m.stats[1].fights && f.fights.filter((q) => q.won).length === m.stats[0].fights, p.e + ' fights ' + J([f.fights.length, m.stats]));
    ok(f.goals.every((g) => !g.own || (!g.green && !g.strike && !g.special)), 'own goals get no style');
    total.goals += f.goals.length;
    total.fights += f.fights.length;
    total.slides += f.slides;
    // The very same match without the watcher, the rules left in both.
    const watch = FS.BueTrack.watch;
    FS.BueTrack.watch = () => {};
    const bare = game(p, 100 + n);
    FS.BueTrack.watch = watch;
    same(fingerprint(bare), fingerprint(m), p.e + ' watching changes nothing');
    const c = career('barcelona').to(i);
    const out = C.finish(c.s, c.ctx, p, FS.CareerMatch.result(Object.assign(m, { done: true })), f);
    ok(!!out && !!C.read(plain(out.state)), p.e + ' real facts finish');
  });
  ok(total.goals > 0 && total.fights > 0 && total.slides > 0, 'the matches had something to watch ' + J(total));
}
section('the watcher against six played matches, watched and unwatched alike');

// -------------------------------------------------------------- staged moments
{
  const p = at(4);
  // A match at the moment play starts, with everybody else out of the way.
  const stage = () => {
    random(5);
    const m = FS.CareerMatch.start(p, {});
    FS.BueTrack.watch(m, p);
    for (let i = 0; i < 1200 && m.phase !== 'play'; i++) m.update(1 / 120);
    return m;
  };
  const clear = (m, ...keep) => {
    m.players.forEach((q, i) => {
      if (keep.includes(q)) return;
      q.x = 30 + i * 3;
      q.y = 20 + q.team * 10;
      q.frozen = 99;
    });
  };
  const striker = (m, t) => m.players.find((q) => q.team === t && q.role === 'fwd' && q.state !== 'bin');
  const spot = (m, q) => {
    const g = m.goal(1 - q.team);
    q.x = g.x + (q.team === 0 ? -170 : 170);
    q.y = g.cy;
    q.z = 0;
    q.state = 'free';
    q.noBallT = 0;
    q.eff.star = 0;
    m.give(q);
    m.ball.x = q.x;
    m.ball.y = q.y;
    m.ball.z = 0;
  };
  const roll = (m, what) => {
    const before = m.score[0] + m.score[1];
    for (let i = 0; i < 600 && m.score[0] + m.score[1] === before; i++) m.update(1 / 120);
    return ok(m.score[0] + m.score[1] > before, 'staged ' + what + ' went in') ? m.bueSeen.goals[m.bueSeen.goals.length - 1] : {};
  };
  const id = (q) => (q.look.legend ? 'captain' : q.look.id);
  const shoot = (m, q, power, strike) => m.shoot(q, power, 0, 0, strike);
  // Straight into the net from just in front of it.
  const push = (m, t) => {
    const g = m.goal(1 - t);
    m.ball.owner = null;
    m.ball.x = g.x + (t === 0 ? -6 : 6);
    m.ball.y = g.cy;
    m.ball.z = 0;
    m.ball.vx = t === 0 ? 900 : -900;
    m.ball.vy = 0;
    m.ball.vz = 0;
  };

  let m = stage();
  let q = striker(m, 0);
  clear(m, q);
  spot(m, q);
  shoot(m, q, m.zone(q).lo + 0.02, false);
  let g = roll(m, 'green');
  same([g.team, g.own, g.by, g.green, g.strike, g.special], [0, false, id(q), true, '', false], 'a green shot');

  m = stage();
  q = striker(m, 0);
  clear(m, q);
  spot(m, q);
  shoot(m, q, 0.5, false);
  g = roll(m, 'weak shot');
  same([g.green, g.strike], [false, ''], 'not from the green');

  for (const [z, how] of [[40, 'bicycle'], [5, 'volley']]) {
    m = stage();
    q = striker(m, 0);
    clear(m, q);
    spot(m, q);
    m.ball.owner = null;
    q.z = z;
    m.ball.z = z;
    shoot(m, q, 0.85, true);
    g = roll(m, how);
    same([g.green, g.strike], [false, how], how);
  }

  // A shot somebody else then takes over and carries in is not that kick's goal.
  m = stage();
  q = striker(m, 0);
  const other = m.players.find((o) => o.team === 0 && o !== q && o.role !== 'gk' && o.state !== 'bin');
  clear(m, q, other);
  spot(m, q);
  shoot(m, q, m.zone(q).lo + 0.02, false);
  m.give(other);
  push(m, 0);
  g = roll(m, 'second touch');
  same([g.green, g.strike], [false, ''], 'a new touch ends the green');

  m = stage();
  q = striker(m, 0);
  clear(m, q);
  spot(m, q);
  m.ball.owner = null;
  m.launch(q, m.goal(1).cy, 20, 1200);
  same(roll(m, 'special').special, true, 'a special');

  // Their own goal counts for you, with none of the style.
  m = stage();
  q = striker(m, 1);
  clear(m, q);
  spot(m, q);
  shoot(m, q, m.zone(q).lo, false);
  push(m, 0);
  g = roll(m, 'own goal');
  same([g.team, g.own, g.by, g.green, g.special], [0, true, id(q), false, false], 'an own goal');

  // Tackled in: the tackler's goal.
  m = stage();
  q = striker(m, 0);
  let o = striker(m, 1);
  clear(m, q, o);
  o.x = m.goal(1).x - 12;
  o.y = m.goal(1).cy;
  o.state = 'free';
  o.perk = {};
  o.eff.star = 0;
  m.give(o);
  q.x = o.x - 18;
  q.y = o.y;
  q.state = 'slide';
  q.st = 0.4;
  q.hit = false;
  q.vx = 400;
  q.vy = 0;
  m.slideCheck(q);
  same([m.bueSeen.slides, m.stats[0].steals], [1, 1], 'a slide tackle');
  q.noBallT = o.noBallT = 9;
  push(m, 0);
  g = roll(m, 'tackled in');
  same([g.team, g.own, g.by], [0, false, id(q)], 'the tackler scored');

  // Fights and punches.
  m = stage();
  q = striker(m, 0);
  o = m.players.find((x) => x.team === 1 && x.look.legend);
  m.setCtrl(m.seats[0], q);
  m.startPunch(q);
  m.startPunch(m.players.find((x) => x.team === 0 && x !== q && x.role !== 'gk'));
  m.startPunch(o);
  same(m.bueSeen.punches, 1, 'only a punch a person threw');
  m.startFight(q, o);
  m.fight.bar = 1;
  m.decideFight();
  same(m.bueSeen.fights, [{ won: true, you: id(q), foe: 'captain', byYou: true }], 'a fight you started');
  m.fight = null;
  m.startFight(o, q);
  m.fight.bar = 1;
  m.decideFight();
  same(m.bueSeen.fights[1], { won: false, you: id(q), foe: 'captain', byYou: false }, 'a fight they started');

  // Short-handed: during the start, then later for another reason. The rules may
  // have sent somebody off already; if not, do it here.
  m = stage();
  let off = m.players.find((x) => x.team === 0 && x.state === 'bin');
  if (!off) {
    off = m.players.find((x) => x.team === 0 && x.role === 'def');
    m.bin(off, p.rules.short.you);
  }
  q = striker(m, 0);
  clear(m, q, off);
  spot(m, q);
  shoot(m, q, m.zone(q).lo, false);
  g = roll(m, 'short');
  same([g.short, g.start], [true, true], 'short at the start');
  m.unbin(off);
  m.kickoff(0, false);
  for (let i = 0; i < 1200 && m.phase !== 'play'; i++) m.update(1 / 120);
  clear(m, q, off);
  m.bin(off, 15);
  spot(m, q);
  shoot(m, q, m.zone(q).lo, false);
  g = roll(m, 'short later');
  same([g.short, g.start], [true, false], 'short later');

  // Behind, then nothing in a shootout.
  m = stage();
  q = striker(m, 1);
  clear(m, q);
  spot(m, q);
  shoot(m, q, m.zone(q).lo, false);
  roll(m, 'against');
  same([FS.BueTrack.facts(m).trailed, FS.BueTrack.facts(m).conceded], [1, 1], 'trailed');
  const stats = J([m.stats[0].red, m.stats[0].yellow]);
  m.startPens();
  for (let i = 0; i < 1200 && m.phase !== 'play'; i++) m.update(1 / 120);
  const goalsBefore = m.bueSeen.goals.length;
  const runner = m.pens.p;
  m.startPunch(runner);
  m.scoreGoal(1 - runner.team);
  ok(m.pens.n[runner.team] === 1 && m.bueSeen.goals.length === goalsBefore && m.bueSeen.punches === 0, 'a shootout does not count');
  same(J([m.stats[0].red, m.stats[0].yellow]), stats, 'shootout stats');
  same(FS.BueTrack.facts(m).pens, m.pens.n, 'penalties reported');
  m.bue = { wall: 2 };
  same(FS.BueTrack.facts(m).wall, 2, 'Moo and the wall');
  FS.CareerMatch.end();
}
section('staged: green, bicycle, volley, special, own goal, slide, fight, short, shootout');

done();
