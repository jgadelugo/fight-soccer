'use strict';
// Headless check of chemistry's rules (js/chemistry.js) and its side of a career
// (js/careerchem.js): points, tiers, duos, reading a save, and whole careers with
// made-up results. docs/legends/chemistry.md. The duos on the pitch are not here.
//   node tools/chemistrycheck.js
const game = require('./headless.js');
const shape = require('./careershape.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 5).join(' | '));
  }
}
const J = JSON.stringify;

const w = game({ store: {} });
const FS = w.FS;
const C = FS.Chemistry;
const Career = FS.Career;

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
  st.getItem = (k) => (k === Career.KEY ? st.text : null);
  st.setItem = (k, v) => {
    if (k !== Career.KEY) throw new Error('wrote ' + k); // the album: kept nowhere
    st.text = String(v);
    st.writes++;
  };
  return st;
}
const make = (st, seed) => Career.create({ storage: st, random: seeded(seed === undefined ? 1 : seed) });
const reload = (st, seed) => {
  const c = make(st, seed);
  c.load();
  return c;
};
const misshapen = [];
function shaped(kind, v) {
  if (v) for (const p of shape[kind](v)) if (misshapen.length < 8) misshapen.push(kind + ' ' + p);
  return v;
}
const view = (c) => {
  const v = shaped('vm', c.view());
  if (v) shaped('chem', v.chem);
  return v;
};
const saved = (st) => JSON.parse(st.text);
const posOf = (id) => (id === 'captain' ? 'fwd' : (FS.STARS.find((s) => s.id === id) || {}).pos);

// A report with a line for each of the eight. did: { '0:loco': { saves: 4 } },
// goals: [[team, scorer, assist]], o: trailed, led, pos.
const zero = () => shape.COUNTS.reduce((a, k) => ((a[k] = 0), a), {});
function reportOf(fours, score, o) {
  o = o || {};
  const players = [];
  fours.forEach((four, team) =>
    four.forEach((key, place) =>
      players.push(Object.assign({ key, team, place, pos: (o.pos || {})[key] || posOf(key), legend: key === 'captain' }, zero(), (o.did || {})[team + ':' + key]))
    )
  );
  const goals = (o.goals || []).map(([team, key, assist]) => ({ team, key, assist, own: false, clock: 30, special: false, green: false, chip: false, volley: false, score: [1, 0] }));
  return {
    v: 1, score, pens: null, won: score[0] > score[1], team: [zero(), zero()], players, goals, fights: [], cards: [],
    trailed: o.trailed || 0, led: o.led || 0, comeback: score[0] > score[1] && !!o.trailed, late: false, clean: score[1] === 0, potm: { team: 0, key: 'captain' },
  };
}
const FOUR = ['loco', 'captain', 'tarzan', 'becks'];
const earn = (book, o) =>
  C.earn(book || {}, o.four || FOUR, {
    report: o.report === undefined ? reportOf([o.four || FOUR, ['dibu', 'captain', 'bala', 'rainha']], o.score || [1, 2], o) : o.report,
    side: o.side || 0, won: !!o.won, rival: !!o.rival, keen: o.keen,
  });
const rec = (o) => Object.assign({ x: 0, n: 0, w: 0, g: 0, t: 0, d: 0, f: 0, u: 0, k: null }, o);

// ------------------------------------------------------------------- the rules
part('points', () => {
  const gain = (got, key) => got.gains.find((g) => g.key === key);
  const lost = earn({}, { report: null });
  ok('six pairs, played only, when nobody counted', lost.gains.length === 6 && lost.gains.every((g) => g.gained === 4));
  const won = earn({}, { report: null, won: true, rival: true });
  ok('a win over your rival', won.gains.every((g) => g.gained === 10) && won.book['becks|captain'].w === 1);
  const back = earn({}, { won: true, score: [3, 2], trailed: 1 });
  ok('a comeback', gain(back, 'captain|tarzan').parts.some((p) => p.text === 'Came from behind' && p.n === 2));
  ok('their comeback is read from the other end', earn({}, { side: 1, won: true, score: [1, 2], led: 1, four: ['dibu', 'captain', 'bala', 'rainha'] }).gains.every((g) => g.parts.some((p) => p.text === 'Came from behind')));
  ok('a lost match against the rival is only played', earn({}, { report: null, rival: true }).gains.every((g) => g.gained === 4));

  // Every kind of pair can reach the cap of 6 by doing its own job, and no further.
  const jobs = {
    'keeper and defender': [['loco', 'tarzan'], { did: { '0:loco': { saves: 9 }, '0:tarzan': { steals: 3, blocks: 3, skills: 4, fights: 4 } }, score: [1, 0] }],
    'keeper and forward': [['loco', 'becks'], { did: { '0:loco': { saves: 6 }, '0:becks': { steals: 4, skills: 4 } }, score: [1, 0] }],
    'two defenders': [['bala', 'tarzan'], { did: { '0:bala': { steals: 6, blocks: 2 }, '0:tarzan': { blocks: 5 } }, score: [1, 0] }],
    'defender and forward': [['becks', 'tarzan'], { goals: [[0, 'becks', 'tarzan'], [0, 'tarzan', 'becks']], score: [2, 0] }],
    'two forwards': [['becks', 'rei'], { goals: [[0, 'becks', 'rei'], [0, 'rei', 'becks'], [0, 'becks', 'rei']], score: [3, 1] }],
  };
  for (const name of Object.keys(jobs)) {
    const [four, o] = jobs[name];
    const g = earn({}, Object.assign({ four }, o)).gains[0];
    ok(name + ' reach 6 for what they did, 10 with playing', g.gained === 10 && g.parts.reduce((a, p) => a + p.n, 0) === 10, g);
  }
  const all = earn({}, { four: ['loco', 'tarzan'], did: { '0:loco': { saves: 9, skills: 3 }, '0:tarzan': { steals: 9, skills: 3, fights: 3 } }, goals: [[0, 'tarzan', 'loco'], [0, 'loco', 'tarzan']], score: [2, 0] });
  const r = all.book['loco|tarzan'];
  ok('everything at once is still 6, and the story has its own limits', all.gains[0].gained === 10 && r.g === 2 && r.t === 3 && r.d === 3 && r.f === 2, [all.gains[0], r]);
  ok('no d without a keeper, no clean sheet for two forwards', earn({}, { four: ['becks', 'rei'], did: { '0:becks': { saves: 3 }, '0:rei': { steals: 3 } }, score: [1, 0] }).book['becks|rei'].d === 0);
  ok('two keepers are no pair', earn({}, { four: ['loco', 'dibu'], report: null }).gains.length === 0);
});

part('tiers', () => {
  ok('each threshold', J([0, 19, 20, 64, 65, 149, 150, 500].map(C.tierOf)) === J([0, 0, 1, 1, 2, 2, 3, 3]));
  let book = {};
  const at = {};
  let news = [];
  for (let i = 1; i <= 40; i++) {
    const got = earn(book, { report: null, won: i % 2 === 0 });
    book = got.book;
    news = news.concat(got.news);
    const t = C.tierOf(book['becks|captain'].x);
    if (t && !at[t]) at[t] = i;
  }
  ok('tiers come in order, each told once a pair', news.length === 18 && news.every((n) => n.k === 'tier') && at[1] < at[2] && at[2] < at[3], at);
  ok('never past the cap', Object.keys(book).every((k) => book[k].x === C.MAX && book[k].n === 40));
  ok('a full bond gains nothing and lists nothing', earn(book, { report: null }).gains.every((g) => g.gained === 0 && g.parts.length === 0));
  const before = J(book);
  earn(book, { report: null, won: true });
  ok('earning changes nothing it is given', J(book) === before);
});

part('duos', () => {
  const opens = (four, o) => {
    const key = C.key(four[0], four[1]);
    const got = earn({ [key]: rec({ x: 20 }) }, Object.assign({ four }, o));
    return [got.book[key].k, got.news.filter((n) => n.k === 'duo').map((n) => n.duo)];
  };
  const cases = {
    engines: [['becks', 'rei'], { goals: [[0, 'becks', 'rei'], [0, 'rei', 'becks']] }],
    wall: [['loco', 'tarzan'], { did: { '0:loco': { saves: 6 }, '0:tarzan': { steals: 6 } } }],
  };
  for (const id of Object.keys(cases)) {
    const [four, o] = cases[id];
    if (id === 'wall') {
      const key = C.key(...four);
      const got = earn({ [key]: rec({ x: 20, d: 3 }) }, Object.assign({ four }, o));
      ok('BRICK WALL opens at 6', got.book[key].k === 'wall' && got.news.some((n) => n.duo === 'wall'), got.book[key]);
    } else ok('TWIN ENGINES opens at two goals', J(opens(four, o)) === J(['engines', ['engines']]), opens(four, o));
  }
  const key = 'becks|rei';
  ok('no duo below CAGE MATES, whatever the story', !C.opened(rec({ x: 19, g: 9, t: 9, f: 9 }), 'becks', 'rei').length && C.active({ [key]: rec({ x: 19, g: 9 }) }, ['becks', 'rei'], {}).length === 0);
  ok('each story at its need', J(C.opened(rec({ x: 20, g: 2, t: 4, f: 3 }), 'becks', 'rei')) === J(['engines', 'force']));
  const both = earn({ [key]: rec({ x: 20, g: 1, t: 3, f: 2 }) }, { four: ['becks', 'rei'], goals: [[0, 'becks', 'rei']], did: { '0:becks': { skills: 3 }, '0:rei': { skills: 3 } } });
  ok('two at once: the one furthest past its need is played', both.book[key].k === 'magic' && both.news.filter((n) => n.k === 'duo').length === 2, both.book[key]);
  const even = earn({ [key]: rec({ x: 20, g: 1, f: 2 }) }, { four: ['becks', 'rei'], goals: [[0, 'becks', 'rei']], did: { '0:becks': { fights: 1 } } });
  ok('level: the order of the table', even.book[key].k === 'engines', even.book[key]);
  const r = rec({ x: 30, g: 2, f: 3, k: 'engines' });
  ok('the player may choose another open one, not a closed one', C.pick(r, 'becks', 'rei', 'force').k === 'force' && C.pick(r, 'becks', 'rei', 'magic') === null && C.pick(r, 'becks', 'rei', 'wall') === null && r.k === 'engines');
  const kept = earn({ [key]: C.pick(r, 'becks', 'rei', 'force') }, { four: ['becks', 'rei'], report: null });
  ok('the choice stays', kept.book[key].k === 'force' && kept.news.every((n) => n.k !== 'duo'));
});

part('active', () => {
  const book = {
    'becks|captain': rec({ x: 70, g: 2, k: 'engines' }),
    'captain|tarzan': rec({ x: 90, g: 2 }),
    'becks|tarzan': rec({ x: 50, f: 3 }),
    'loco|tarzan': rec({ x: 25, d: 6 }),
    'becks|loco': rec({ x: 30, d: 6 }),
  };
  const who = (o) => C.active(book, FOUR, o || {}).map((q) => q.id + ' ' + q.key);
  ok('the strongest first, nobody in two', J(who()) === J(['engines captain|tarzan', 'wall becks|loco']), who());
  ok('the lead goes first', J(who({ lead: 'becks|captain' })) === J(['engines becks|captain', 'wall loco|tarzan']), who({ lead: 'becks|captain' }));
  const down = C.active(book, FOUR, { down: true });
  ok('down: a tier lower, and nothing below CAGE MATES plays', J(down.map((q) => q.key + ' ' + q.tier)) === J(['captain|tarzan 1']), down);
  const friends = C.active(book, FOUR, { friends: ['becks', 'tarzan'] });
  ok('friends on top, one at most, the strongest', friends.length === 3 && friends[2].id === 'friends' && friends[2].key === 'captain|tarzan', friends);
  const many = {};
  for (const [a, b] of [['becks', 'captain'], ['rei', 'tarzan'], ['bala', 'oscar']]) many[C.key(a, b)] = rec({ x: 80, g: 5 });
  ok('never more than two', C.active(many, ['becks', 'captain', 'rei', 'tarzan', 'bala', 'oscar'], {}).length === C.SLOTS);
});

part('reading', () => {
  const state = {
    team: { gk: 'loco', out: ['tarzan', 'becks'], bench: [] },
    people: { captain: { st: { games: 12 } }, loco: { st: { games: 40 } }, tarzan: { st: { games: 3 } }, becks: { st: { games: 0 } } },
  };
  const old = C.read(undefined, state);
  ok('an old career gets a small head start', old.you['captain|loco'].x === 24 && old.you['captain|tarzan'].x === 6 && !old.you['becks|captain'] && old.you['loco|tarzan'].x === 6 && Object.keys(old.you).every((k) => old.you[k].n === 0) && J(old.them) === '{}');
  ok('at most 30', C.read(undefined, { team: state.team, people: { captain: { st: { games: 999 } }, loco: { st: { games: 999 } } } }).you['captain|loco'].x === 30);
  ok('a new chemistry is empty', J(C.read(C.fresh(), state)) === J(C.fresh()));
  const junk = [null, undefined, 7, 'x', [], {}, true, { you: 'x' }, { you: [1, 2] }, { you: { 'a|b': null }, lead: {}, last: 7 }, JSON.parse('{"__proto__":{"x":1},"you":{"__proto__":{"x":5},"__proto__|captain":{"x":5},"captain|constructor":{"x":1e300,"n":-4,"k":"__proto__"}}}')];
  const states = [undefined, null, 'x', {}, { team: 'x' }, { team: { gk: '__proto__', out: 'no' }, people: [] }];
  let threw = 0;
  let drift = 0;
  for (const j of junk) {
    for (const s of states) {
      try {
        const a = C.read(j, s);
        if (J(C.read(a, s)) !== J(a)) drift++;
      } catch (e) {
        threw++;
      }
    }
  }
  ok('damage never throws and reads the same twice', !threw && !drift, [threw, drift]);
  ok('nothing is inherited', ({}).x === undefined && Object.keys(C.read(junk[10], {}).you).join() === 'captain|constructor');
  const messy = C.read({
    v: 9, last: 'c3', lead: 'tarzan|captain',
    you: {
      'tarzan|captain': { x: 5 }, 'captain|captain': { x: 5 }, 'dibu|loco': { x: 5 }, 'captain|tarzan': { x: 1e9, n: 2.5, w: -1, g: 1e9, t: '3', k: 'wall' },
      'captain|loco': { x: 1, k: 'wall' }, 'captain|zzz': { x: 40, k: 'engines' }, 'becks|captain': { x: 0 }, 'a b|captain': { x: 3 }, 'captain|tarzan|x': { x: 3 },
    },
    them: { 'captain|dibu': { x: 50, k: 'wall' } },
  });
  ok('bounds, bad keys, bad duos', J(Object.keys(messy.you)) === J(['captain|loco', 'captain|tarzan', 'captain|zzz']) && messy.you['captain|tarzan'].x === C.MAX && messy.you['captain|tarzan'].g === 9999 && messy.you['captain|tarzan'].n === 0 && messy.you['captain|tarzan'].k === null && messy.you['captain|loco'].k === 'wall' && messy.you['captain|zzz'].k === 'engines' && messy.lead === null && messy.last === 'c3' && messy.them['captain|dibu'].k === 'wall', messy);
  const a = C.read({ you: { 'captain|zzz': { x: 1 }, 'captain|loco': { x: 2 } } });
  const b = C.read({ you: { 'captain|loco': { x: 2 }, 'captain|zzz': { x: 1 } } });
  ok('the same input, the same text, whatever its order', J(a) === J(b));

  const id = (i) => 'z' + String(i).padStart(15, '0');
  const full = {};
  for (let i = 0; i < 1000; i++) full[C.key(id(i), id(i + 1000))] = { x: C.MAX, n: 1e9, w: 1e9, g: 1e9, t: 1e9, d: 1e9, f: 1e9, u: 1e9, k: 'engines' };
  full['captain|tarzan'] = { x: 3 };
  const big = C.read({ last: 'c'.repeat(32), lead: C.key(id(1), id(2)), you: full, them: full });
  ok('400 pairs a side, people this game knows first', Object.keys(big.you).length === 400 && Object.keys(big.them).length === 400 && !!big.you['captain|tarzan'] && J(C.read(big)) === J(big));
  console.log('        the largest chemistry there can be: ' + J(big).length + ' characters');
});

// ------------------------------------------------------------------- careers
// The attempt just begun, finished with a report that fits its plan.
function result(p, won, o) {
  o = o || {};
  const fours = p.sides.map((s) => [s.gk, 'captain'].concat(s.out));
  const [you] = fours;
  const score = won ? [3, 1] : [1, 3];
  const goals = [[0, you[3], 'captain'], [0, 'captain', you[3]]];
  const did = {
    ['0:' + you[0]]: { saves: 3 }, ['0:' + you[1]]: { skills: 2, fights: 1 }, ['0:' + you[2]]: { steals: 3, blocks: 1 }, ['0:' + you[3]]: { skills: 2 },
    ['1:' + fours[1][0]]: { saves: 3 }, ['1:' + fours[1][2]]: { steals: 3 },
  };
  const report = reportOf(fours, score, { goals: goals.slice(0, won ? 2 : 1), did, trailed: o.trailed });
  return { attempt: p.attempt, score, pens: null, winner: won ? 0 : 1, report: o.report === undefined ? report : o.report, chem: o.chem || null };
}
const told = (c, won, o, what) => {
  const p = c.begin(what);
  if (!p) return null;
  const out = shaped('outcome', c.finish(result(p, won, o)));
  if (out && out.chem) shaped('chemdone', out.chem);
  return out;
};
// Whatever must be answered before a match.
function tidy(c) {
  for (let i = 0; i < 20; i++) {
    const v = c.view();
    if (v.stage === 'captain') c.captain(null);
    else if (v.stage === 'pack') {
      const p = v.pack;
      if (!p.offer) c.theme(p.id, p.themes[0].id);
      else {
        const q = p.offer.find((q) => q.pos !== 'gk') || p.offer[0];
        c.choose(q.id, p.id, v.team.bench.length ? v.team.bench[v.team.bench.length - 1].id : undefined);
      }
    } else return v;
  }
  return c.view();
}
// Start, then Rio to the end. Returns the career and what each match told.
function rio(seed, origin, wins) {
  const st = box();
  const c = make(st, seed);
  c.start(origin || 'barcelona');
  const outs = [];
  for (let i = 0; i < 12 && c.view().stage !== 'cleared'; i++) {
    tidy(c);
    const out = told(c, wins ? wins[i % wins.length] : true);
    if (out) outs.push(out);
  }
  return { c, st, outs };
}
// One Buenos Aires match, or the signing it asks about.
function bue(c, won) {
  tidy(c);
  const vm = c.own.view('bue');
  if (vm.offer) return c.own.act('bue', { a: 'sign', id: vm.offer.cards[0].id }) && { signed: vm.offer.cards[0].id };
  const p = c.own.begin('bue');
  if (!p) return null;
  const r = result(p, won);
  const facts = { v: 1, attempt: p.attempt, score: r.score, pens: null, winner: r.winner, goals: [], fights: [], punches: 0, slides: 0, reds: 0, yellows: 0, trailed: 0, conceded: r.score[1], wall: 0 };
  const out = c.own.finish(r, facts);
  if (out && out.chem) shaped('chemdone', out.chem);
  return out && Object.assign({ plan: p, result: r, facts }, out);
}

part('a new career', () => {
  const { c, st, outs } = rio(3);
  const first = outs[0].chem;
  ok('a career begins with nothing between anybody, and the first match is six gains', first.gains.length === 6 && first.gains.every((g) => g.before.x === 0 && g.gained > 0) && first.gains[0].gained >= first.gains[5].gained, first.gains.map((g) => g.gained));
  const v = view(c);
  const top = v.chem.pairs[0];
  ok('Rio ends with bonds to show, strongest first', top.tier.n >= 2 && v.chem.pairs.every((p, i) => !i || v.chem.pairs[i - 1].x >= p.x), v.chem.pairs.slice(0, 3).map((p) => [p.key, p.x]));
  ok('a duo has opened and plays', v.chem.duos.length >= 1 && saved(st).chem.you[v.chem.duos[0].key].k !== null, v.chem.duos);
  const news = outs.flatMap((o) => o.chem.news);
  ok('new tiers and duos were news', news.some((n) => n.k === 'tier') && news.some((n) => n.k === 'duo' && n.duo.id !== 'friends'));
  ok('CHILDHOOD FRIENDS is news once for each early pair', news.some((n) => n.duo && n.duo.id === 'friends') && new Set(news.filter((n) => n.duo && n.duo.id === 'friends').map((n) => n.pair.key)).size === news.filter((n) => n.duo && n.duo.id === 'friends').length);
  const told1 = c.chem.news();
  told1.forEach((n) => shaped('chemnews', n));
  ok('the news is told once', told1.length === news.length && c.chem.news().length === 0, [told1.length, news.length]);
  const d = reload(st);
  ok('a reload gives the same view, and no news', J(d.view()) === J(c.view()) && d.chem.news().length === 0);
  ok('the rival has grown a book of their own', Object.keys(saved(st).chem.them).length >= 6 && v.chem.rival.pairs.length === 6 && v.chem.rival.pairs.every((p) => p.x > 0));
  ok('and nobody there is further on than your best two', Math.max(...v.chem.rival.pairs.filter((p) => !p.key.includes('captain')).map((p) => p.x)) <= top.x, [v.chem.rival.pairs[0].x, top.x]);
  const facts = c.chem.facts();
  ok('facts have every pair', facts.v === 1 && facts.you.pairs.length === Object.keys(saved(st).chem.you).length && facts.rival.pairs.length === Object.keys(saved(st).chem.them).length && facts.you.duos.every((q) => q.id && q.a && q.b && q.tier >= 1) && J(d.chem.facts()) === J(facts));

  c.travel('bue');
  const before = J(saved(st).chem);
  let played = 0;
  let meeting = null;
  let replayed = null;
  for (let i = 0; i < 30 && played < 9; i++) {
    const got = bue(c, true);
    if (got && got.plan) {
      played++;
      if (got.outcome.meeting && !meeting) meeting = got;
      replayed = got;
    }
  }
  ok('Buenos Aires plays and chemistry keeps growing', played >= 4 && J(saved(st).chem) !== before && saved(st).chem.you['becks|captain'] !== undefined, played);
  ok('the rival brings their bonds into the chapter', !!meeting && meeting.plan.sides[0].duos.length > 0 && Array.isArray(meeting.plan.sides[1].duos), meeting && meeting.plan.sides.map((s) => s.duos));
  const same = J(saved(st).chem);
  ok('the same result again changes nothing', !!replayed && c.own.finish(replayed.result, replayed.facts) === null && J(saved(st).chem) === same);
  // A replay of the first match of the chapter, and of the first of Rio.
  tidy(c);
  const q = c.own.begin('bue', { e: 'dirt' });
  const r = q && result(q, true);
  const again = q && c.own.finish(r, { v: 1, attempt: q.attempt, score: r.score, pens: null, winner: 0, goals: [], fights: [], punches: 0, slides: 0, reds: 0, yellows: 0, trailed: 0, conceded: 1, wall: 0 });
  ok('a replay of a chapter that runs itself gives nothing', !!q && q.replay && !!again && again.chem === null && J(saved(st).chem) === same);
  c.travel('rio');
  const rep = told(c, true, {}, { fx: 'first' });
  ok('a replay of a told match gives nothing', rep.replay && rep.chem === null && J(saved(st).chem) === same);
  ok('the biggest real save', st.text.length < 60000, st.text.length);
  console.log('        a career after two chapters: ' + st.text.length + ' characters, ' + J(saved(st).chem).length + ' of them chemistry');
  view(c);
});

part('an old career', () => {
  const { st } = rio(5);
  const o = saved(st);
  delete o.chem;
  const t = box(J(o));
  const c = reload(t);
  const v = view(c);
  ok('it loads with a small head start for whoever starts', v.chem.pairs.length >= 6 && v.chem.pairs.every((p) => p.x <= 30 && p.games === 0) && v.chem.pairs.some((p) => p.x > 0));
  ok('the same every load, and nothing written', J(reload(t).view()) === J(c.view()) && t.text === J(o));
  tidy(c);
  const out = told(c, true, {}, { fx: 'first' });
  ok('a replay first writes no chemistry gains', out.replay && out.chem === null);
  c.travel('bue');
  const got = bue(c, true);
  ok('and it grows from there', got.chem.gains.length === 6 && got.chem.gains.every((g) => g.gained > 0), got.chem && got.chem.gains.map((g) => g.gained));
  const vanished = make(box(J(o)));
  vanished.load();
  ok('a damaged chemistry is not a damaged career', ['x', 7, [], null, { you: 3 }].every((junk) => {
    const d = reload(box(J(Object.assign({}, o, { chem: junk }))));
    return d.exists() && !!view(d).chem;
  }));
});

part('line-ups and captains', () => {
  const { c, st } = rio(7);
  const v = view(c);
  const bench = v.team.bench;
  const keys = (x) => Object.keys(x).sort().join();
  ok('a swap for every bench player and everybody he could replace', keys(v.chem.swaps) === bench.map((b) => b.id).sort().join() && bench.every((b) => keys(v.chem.swaps[b.id]) === (b.pos === 'gk' ? [v.team.gk] : v.team.out).map((q) => q.id).sort().join()), v.chem.swaps);
  const b = bench.find((q) => q.pos !== 'gk');
  const leaving = v.team.out[0].id;
  const want = { gk: v.team.gk.id, out: [b.id, v.team.out[1].id] };
  const look = c.chem.preview(want);
  shaped('chempreview', look);
  const writes = st.writes;
  ok('a preview changes nothing and matches the swap', st.writes === writes && J(c.view()) === J(v) && look.bond === v.chem.swaps[b.id][leaving].bond && J(look.lose) === J(v.chem.swaps[b.id][leaving].lose));
  ok('no preview of a line-up that cannot be', [null, {}.x, { out: [b.id, b.id] }, { out: ['loco', b.id] }, { gk: 'tarzan' }, { out: ['nobody', b.id] }].every((q) => c.chem.preview(q) === null));
  const had = J(saved(st).chem.you);
  const bonds = c.chem.pair('captain', leaving);
  c.lineup(want);
  const after = view(c);
  ok('the bench keeps every bond', J(saved(st).chem.you) === had && c.chem.pair('captain', leaving).x === bonds.x && after.chem.pairs.some((p) => p.key === bonds.key && !p.on));
  ok('the one who sat down is told how to get back', /^Start both of them/.test(c.chem.pair('captain', leaving).tips[0]));
  ok('pairs that are none', c.chem.pair('captain', 'captain') === null && c.chem.pair('loco', 'dibu') === null && c.chem.pair('__proto__', 'captain') === null && c.chem.pair('captain', 'nobody') === null);

  const mine = saved(st).chem.you;
  const cap = after.chem.pairs.find((p) => p.key.split('|').includes('captain'));
  c.load();
  const s = saved(st);
  s.captainOpen = true;
  const own = reload(box(J(s)));
  ok('a custom captain takes over the bonds', own.captain(FS.Legends.fresh()) && own.chem.pair(...cap.key.split('|')).x === cap.x && view(own).chem.pairs.find((p) => p.key === cap.key).who.some((q) => q.id === 'custom'), mine[cap.key]);

  const duo = view(c).chem.duos.find((d) => d.id !== 'friends');
  const open = view(c).chem.pairs.filter((p) => p.duo && p.on);
  ok('nothing to put first that is not there', c.chem.lead('nobody|captain') === false && c.chem.lead('__proto__') === false && c.chem.lead(duo.key, 'wall') === c.chem.pair(...duo.key.split('|')).story.some((q) => q.id === 'wall' && q.open));
  const other = open[open.length - 1];
  ok('the player puts a pair first, and it is saved', c.chem.lead(other.key) && view(c).chem.lead === other.key && c.view().chem.duos[0].key === other.key && J(reload(st).view()) === J(c.view()) && c.chem.lead(null) && c.view().chem.lead === null, [other.key, c.view().chem.duos]);
});

part('signings', () => {
  const st = box();
  const c = make(st, 11);
  c.start('barcelona');
  told(c, true);
  tidy(c);
  const passed = saved(st).passed;
  const signing = c.view().signing.you.id;
  ok('the rival signed the one passed over', !!passed && c.view().rival.team.some((q) => q.id === passed));
  for (let i = 0; i < 8 && c.view().stage !== 'cleared'; i++) {
    tidy(c);
    told(c, i % 2 === 0);
  }
  c.travel('bue');
  for (let i = 0; i < 6; i++) bue(c, i % 2 === 0);
  const v = view(c);
  const key = C.key('captain', passed);
  const them = saved(st).chem.them;
  const theirs = v.chem.rival.pairs.filter((p) => p.key.includes('captain') && p.key !== key);
  ok('he forms the strongest bond with their captain', !!them[key] && theirs.every((p) => them[key].x >= p.x), [them[key], theirs.map((p) => p.x)]);
  ok('and a duo with him, which they bring first', v.chem.rival.duos.length > 0 && v.chem.rival.duos[0].key === key, v.chem.rival.duos);
  ok('nothing of theirs is hidden: facts agree with the view', J(c.chem.facts().rival.duos.map((q) => q.id)) === J(v.chem.rival.duos.map((q) => q.id)));

  // Let go and signed again.
  c.lineup({ out: [signing].concat(c.view().team.out.map((q) => q.id).filter((id) => id !== signing)).slice(0, 2) });
  bue(c, true);
  const k = C.key('captain', signing);
  const bond = saved(st).chem.you[k];
  c.lineup({ out: c.view().team.out.concat(c.view().team.bench).filter((q) => q.pos !== 'gk' && q.id !== signing).map((q) => q.id).slice(0, 2) });
  ok('let go: the bond is kept', !!bond && c.drop(signing) && J(saved(st).chem.you[k]) === J(bond) && !view(c).chem.pairs.some((p) => p.key === k) && !!c.chem.pair('captain', signing));
  const s = saved(st);
  s.team.bench.push(signing);
  s.rival.bench = s.rival.bench.filter((q) => q !== signing);
  const back = reload(box(J(s)));
  ok('signed again: it is where it was', back.chem.pair('captain', signing).x === bond.x && view(back).chem.pairs.some((p) => p.key === k));
});

part('counted once', () => {
  const st = box();
  const c = make(st, 13);
  c.start('barcelona');
  const p = c.begin();
  const r = result(p, true, { chem: { v: 1, duos: [], log: [] } });
  c.finish(r);
  const after = J(saved(st).chem);
  ok('the same result twice', c.finish(r) === null && J(saved(st).chem) === after && saved(st).chem.last === p.attempt);
  tidy(c);
  const q = c.begin();
  const duos = [{ team: 0, id: 'engines', key: 'becks|captain', fired: 3 }, { team: 0, id: 'nope', key: 'captain|tarzan', fired: 3 }, { team: 0, id: 'magic', key: '__proto__', fired: 2 }, null, { team: 1, id: 'force', key: 'bala|dibu', fired: 1 }];
  const out = c.finish(result(q, true, { chem: { v: 1, duos, log: [] } }));
  ok('what fired is counted and told', out.chem.fired.length === 3 && saved(st).chem.you['becks|captain'].u === 3 && c.chem.pair('captain', 'becks').fired === 3 && out.chem.fired.some((f) => !f.you), out.chem.fired);

  // Two tabs on one career.
  tidy(c);
  const other = reload(st);
  const a = c.begin({ fx: 'first' });
  const b = other.begin() || other.begin(); // the first call only takes the other tab's news
  const got = other.finish(result(b, true));
  const now = J(saved(st).chem);
  ok('two tabs: each match counts once', !!got && !!got.chem && !!c.finish(result(a, true)) && J(saved(st).chem) === now);
  ok('and both see the same', J(c.view()) === J(other.view()) || (c.sync(), J(c.view()) === J(reload(st).view())));
});

part('side matches', () => {
  const { c, st } = rio(17);
  tidy(c);
  c.travel('bue');
  bue(c, true);
  tidy(c);
  const free = c.missions().find((m) => m.state === 'open');
  c.target(free.star.id);
  const counted = [];
  for (let i = 0; i < 4; i++) {
    tidy(c);
    if (!c.view().scouting) c.target(c.missions().find((m) => m.state === 'open').star.id);
    const them = J(saved(st).chem.them);
    const out = told(c, false, {}, { scout: true });
    counted.push(!!out.chem);
    ok('scouting match ' + (i + 1) + ': their crew plays no part', J(saved(st).chem.them) === them);
  }
  ok('two count between story matches, as with XP', J(counted) === J([true, true, false, false]), counted);
  const them = J(saved(st).chem.them);
  tidy(c);
  const got = bue(c, true);
  ok('a story match counts again, and they play one of their own', !!got.chem && (got.outcome.meeting || J(saved(st).chem.them) !== them));
});

part('the suggested crew', () => {
  let flipped = null;
  let wrong = null;
  for (let seed = 19; seed < 60 && !flipped; seed++) {
    const { st } = rio(seed);
    const s = saved(st);
    s.chem.you = {};
    const had = view(reload(box(J(s)))).team.suggested;
    const outs = s.team.out.concat(s.team.bench).filter((id) => posOf(id) !== 'gk');
    for (const a of outs) {
      for (const b of outs) {
        if (a >= b || flipped) continue;
        s.chem.you = { [C.key(a, b)]: rec({ x: C.MAX, g: 5, k: 'engines' }) };
        const now = view(reload(box(J(s)))).team.suggested;
        const same = J(now.out.slice().sort()) === J(had.out.slice().sort());
        if (same && /^Keeps /.test(now.why)) wrong = [had, now];
        if (!same) flipped = [had, now, a, b];
      }
    }
  }
  ok('a duo can tip the suggestion, and then says so', !!flipped && /^Keeps TWIN ENGINES together: /.test(flipped[1].why) && flipped[1].out.includes(flipped[2]) && flipped[1].out.includes(flipped[3]), flipped);
  ok('and does not claim what it did not decide', !wrong, wrong);
});

ok('every value had the right shape', !misshapen.length, misshapen);
ok('no em dash in anything a player reads', !/—/.test(J(rio(23).c.view().chem)));
console.log(bad ? '\n' + bad + ' FAILED' : '\nall fine');
process.exit(bad ? 1 : 0);
