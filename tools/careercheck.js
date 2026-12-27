'use strict';
// Headless check of Road to Legend's rules (js/career.js): the four origins, whole
// runs with a reload after every step, packs, XP and training, replays, more than
// one chapter, damaged saves, and that nothing shared with the rest of the game is
// ever changed. Two tabs, backups and old saves are in tools/careersavecheck.js.
//   node tools/careercheck.js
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
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
  }
}
const J = JSON.stringify;
const ORIGINS = ['barcelona', 'madrid', 'brazil', 'argentina'];

const mem = {};
const w = game({ store: mem });
const FS = w.FS;
const L = FS.Legends;
const C = FS.Career;
const Ch = FS.CareerChapters;
const G = FS.CareerGrowth;
const KEY = C.KEY;
const shared = () => J([FS.STARS, Array.from(FS.Rivals), FS.Ladder.BOSSES, L.store, FS.TEAMS, C.ORIGINS, C.CAPTAINS, C.START, FS.legendStars, Ch.list()]);
for (const q of Array.from(Ch.list())) if (q.id !== 'rio') Ch.drop(q.id); // only Rio and those made up here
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
  const st = { text: text === undefined ? null : text, writes: 0, bad: null };
  st.getItem = (k) => (k === KEY ? st.text : k === KEY + '.bad' ? st.bad : null);
  st.setItem = (k, v) => {
    if (k === KEY + '.bad') return (st.bad = String(v)); // what cannot be read is put aside first
    if (k !== KEY) throw new Error('wrote ' + k);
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
// Every value the engine hands out goes through the shapes.
const misshapen = [];
function shaped(kind, v) {
  if (v) for (const p of shape[kind](v)) if (misshapen.length < 8) misshapen.push(kind + ' ' + p);
  return v;
}
const view = (c) => shaped('vm', c.view());
const res = (plan, won, o) => Object.assign({ attempt: plan.attempt, score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1, report: null }, o);
const finish = (c, r) => shaped('outcome', c.finish(r));
const play = (c, won, o, what) => {
  const p = c.begin(what);
  return p && finish(c, res(p, won, o));
};
// The waiting pack with its cards out: a scout pack needs a theme first.
const opened = (c) => {
  const p = view(c).pack;
  if (!p || p.offer) return p;
  c.theme(p.id, p.themes[0].id);
  return view(c).pack;
};
const choose = (c, i) => {
  const p = opened(c);
  if (!p) return p;
  // An outfield star where there is one, so the line-up checks can field him.
  const cards = p.offer.filter((q) => q.pos !== 'gk');
  return shaped('signing', c.choose((cards[i || 0] || p.offer[i || 0]).id, p.id));
};
const MOVES = [(c, won) => play(c, won), (c) => choose(c), (c, won) => play(c, won), (c, won) => play(c, won), (c, won) => play(c, won), (c) => c.captain(null), (c, won) => play(c, won)];
// A career taken `steps` of the way: 1 match 1, 2 the pack, 3 to 5 matches 2 to 4,
// 6 the captain, 7 the final.
function upTo(steps, o) {
  o = o || {};
  const st = box();
  const c = make(st, o.seed);
  c.start(o.origin || 'barcelona');
  const won = [true, true, true, true, true];
  const which = [0, null, 1, 2, 3, null, 4];
  MOVES.slice(0, steps).forEach((f, i) => f(c, which[i] === null ? true : (o.won || won)[which[i]]));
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
// A report with this much done by `who`.
function report(score, did) {
  const counts = shape.COUNTS.reduce((o, k) => ((o[k] = 0), o), {});
  const players = Object.keys(did || {}).map((key) => Object.assign({ key, team: 0, place: 1, pos: 'fwd', legend: key === 'captain' }, counts, did[key]));
  return {
    v: 1, score, pens: null, won: score[0] > score[1], team: [counts, counts], players, goals: [], fights: [], cards: [],
    trailed: 0, led: 0, comeback: false, late: false, clean: score[1] === 0, potm: { team: 0, key: 'captain' },
  };
}

// ------------------------------------------------------------------- origins
const RIVALS = [['barcelona', 'madrid'], ['brazil', 'argentina'], ['portugal', 'spain'], ['mexico', 'usa'], ['colombia', 'venezuela'], ['milan', 'turin'], ['london', 'manchester']];
const PAIRS = {};
for (const [a, b] of RIVALS) {
  PAIRS[a] = [b];
  PAIRS[b] = [a];
}
const ALL = RIVALS.flat();
part('origins', () => {
  const list = C.origins();
  list.forEach((o) => {
    shaped('origin', o.origin);
    shaped('card', o.captain);
  });
  ok('fourteen origins, seven rivalries, each pair side by side', J(list.map((o) => o.origin.id)) === J(ALL) && list.every((o) => {
    const other = list.find((q) => q.origin.id === PAIRS[o.origin.id][0]);
    return o.rival.id === other.origin.id && o.rivalCaptain.n === other.captain.n && o.origin.kind === o.rival.kind;
  }));
  // Nobody starts ahead: the same budget, and ratings and power within a whisker.
  const worth = (id) => {
    const l = C.ready(C.PAIRS[id][0]);
    return { stats: L.statPts(l.stats), power: L.powerPts(l.power), ovr: L.star(l).ovr, left: L.left(l) };
  };
  const uneven = RIVALS.filter(([x, y]) => {
    const p = worth(x);
    const q = worth(y);
    return Math.abs(p.stats - q.stats) > 6 || Math.abs(p.power - q.power) > 6 || Math.abs(p.ovr - q.ovr) > 1;
  });
  ok('no pair is stronger than the other', !uneven.length && ALL.every((id) => worth(id).left === 0 && worth(id).ovr >= 85 && worth(id).ovr <= 87), [uneven, ALL.map(worth)]);
  ok('fourteen captains, fourteen crews, two kits to a rivalry', new Set(list.map((o) => o.captain.n)).size === 14 && new Set(list.map((o) => o.origin.crew)).size === 14 && list.every((o) => o.origin.kit.c1 !== o.rival.kit.c1));
  ok('the pairings reverse', ORIGINS.every((id) => C.ORIGINS[C.ORIGINS[id].rivalOrigin].rivalOrigin === id));
  ok('every captain id names an outfield Legend', Object.keys(C.CAPTAINS).every((id) => C.ready(id) && C.ready(id).pos !== 'gk'));
  for (const id of ALL) {
    const st = box();
    const c = make(st);
    c.start(id);
    const v = view(reload(st));
    const p = c.begin();
    ok(id + ': starts, survives a reload, first match is legal', v.origin.id === id && v.rival.origin.id === PAIRS[id][0] && v.team.captain.id === C.PAIRS[id][0] && v.rival.captain.id === C.PAIRS[id][1] && J(v) === J(c.view()) && legal(p) && p.v === 2 && p.fixture === 'first' && p.n === 1 && p.chapter === 'rio');
  }
  const st = box();
  const c = make(st);
  ok('an unknown origin is refused and nothing is written', !c.start('atlantis') && !c.start('toString') && !c.start(undefined) && !c.exists() && st.writes === 0 && c.view() === null && c.begin() === null);
  ok('a new device has no career, and saved is true', c.load() === 'none' && c.saved === true);
});

// ------------------------------------------------------------------- full runs
// Every call is followed by a new instance on the same storage.
function run(origin, wins, seed) {
  const st = box();
  let c = make(st, seed);
  const lost = [];
  const plans = [];
  const outs = [];
  let count = 0;
  const step = (what, f) => {
    const got = f();
    const v = J(c.view());
    const next = make(st, seed + 100 + count++);
    if (next.load() !== 'ok' || J(next.view()) !== v) lost.push(what);
    c = next;
    return got;
  };
  const match = (won) => {
    const p = c.begin();
    plans.push(p);
    outs.push(finish(c, res(p, won)));
    step(p.fixture, () => {});
  };
  step('start', () => c.start(origin));
  match(wins[0]);
  const offer = step('theme', () => opened(c)).offer;
  const signed = step('choose', () => choose(c, 1));
  match(wins[1]);
  step('lineup', () => c.lineup(c.view().team.suggested));
  match(wins[2]);
  match(wins[3]);
  step('captain', () => c.captain(null));
  match(true);
  return { c, st, plans, outs, offer, signed, lost };
}
part('runs', () => {
  for (const [name, wins] of [['loss first', [false, true, true, false]], ['win first', [true, false, false, true]]]) {
    const r = run('barcelona', wins, 7);
    const v = view(r.c);
    ok(name + ': every reload gives the same view', !r.lost.length, r.lost);
    ok(name + ': all five played in order, every plan legal', r.outs.every(Boolean) && r.plans.every(legal) && J(r.plans.map((p) => p.fixture)) === J(['first', 'pickup', 'turbo', 'rematch', 'salsa']));
    ok(name + ': next steps', J(r.outs.map((o) => o.next)) === J(['pack', 'match', 'match', 'captain', 'cleared']), r.outs.map((o) => o.next));
    const rival = [wins[0], wins[3]].filter(Boolean).length;
    ok(name + ': record against the rival and the summary', v.stage === 'cleared' && v.rival.record.w === rival && v.rival.record.l === 2 - rival && v.summary.played === 5 && v.summary.won === wins.filter(Boolean).length + 1 && v.summary.favorite.id === r.signed.you.id, v.summary);
    ok(name + ': the opening score and the last meeting are kept', J(v.fixtures[0].result.score) === J(wins[0] ? [2, 1] : [1, 2]) && v.rival.last.won === wins[3]);
    const derby = r.plans[3].sides[1];
    ok(name + ': the rival fields the passed-over card in the rematch', r.signed.rival && derby.out.includes(r.signed.rival.id) && !derby.out.includes(r.signed.replaced.id) && r.offer.some((q) => q.id === r.signed.rival.id));
    ok(name + ': the rival took the best of the rest', r.signed.rival.ovr === Math.max(...r.offer.filter((q) => q.id !== r.signed.you.id).map((q) => q.ovr)));
    ok(name + ': difficulty, items and ending', J(r.plans.map((p) => p.difficulty)) === J(['easy', 'easy', 'easy', 'normal', 'normal']) && J(r.plans.map((p) => p.items)) === J([null, null, ['turbo'], null, ['fuego', 'turbo']]) && r.plans.every((p) => p.venue === 'rio' && p.duration === 90 && p.ending === 'pens' && !p.replay));
    ok(name + ': attempt ids are all different', new Set(r.plans.map((p) => p.attempt)).size === 5);
    ok(name + ': the chapter badge, once', v.badges.length === 1 && v.badges[0].id === 'rio' && r.outs[4].cleared && r.outs[4].rewards.some((q) => q.name === v.badges[0].name));
    // The story's own, one for every third win and the champion's.
    const kinds = v.packList.map((q) => q.kind).sort().join(' ');
    const won = wins.filter(Boolean).length + 1;
    const want = ['boss', 'champion', 'training'].concat(wins[1] ? ['poach'] : [], wins[3] ? ['rivalry'] : [], Array(Math.floor(won / 3)).fill('victory'));
    ok(name + ': the packs the run earned are waiting, none of them a must', kinds === want.sort().join(' ') && !v.pack.must, [kinds, want]);
  }
  const a = view(upTo(1, { won: [false] }).c).rival.line;
  const b = view(upTo(1, { won: [true] }).c).rival.line;
  const d = view(upTo(4).c);
  ok('the rival’s line changes with the last meeting and names the passed-over card', a !== b && d.rival.signed && d.rival.line.includes(d.rival.signed.n));
});

// Team-mates of the locals are nobody's, the same every time, and ignore the line-up.
part('opponents', () => {
  let fine = true;
  for (let seed = 0; seed < 100; seed++) {
    const { c } = upTo(2, { seed, origin: ORIGINS[seed % 4] });
    for (let n = 2; n <= 5; n++) {
      const p = c.begin();
      const v = c.view();
      const ours = v.team.out.concat(v.team.bench, v.team.gk).map((q) => q.id);
      const them = p.sides[1];
      if (n !== 4 && them.out.concat(them.gk).some((id) => ours.includes(id) || v.rival.team.some((q) => q.id === id))) fine = false;
      c.lineup([ours[1], ours[0]]);
      const again = c.begin();
      if (J(again.sides[1]) !== J(them) || !legal(again) || !legal(p)) fine = false;
      finish(c, res(again, true));
      if (n === 4) c.captain(null);
    }
  }
  ok('100 careers: every opponent legal, stable, and outside both crews', fine);
});

// ------------------------------------------------------------------- the pack
part('pack', () => {
  const count = {};
  let fine = true;
  const N = 3000;
  for (let seed = 0; seed < N; seed++) {
    const c = make(box(), seed);
    c.start('barcelona');
    const p = c.begin();
    c.finish(res(p, seed % 2 === 0));
    const themes = c.view().pack.themes;
    c.theme(c.view().pack.id, themes[seed % 3].id);
    const offer = c.view().pack.offer.map((q) => q.id);
    if (offer.length !== 3 || new Set(offer).size !== 3) fine = false;
    for (const id of offer) count[id] = (count[id] || 0) + 1;
  }
  const taken = ['tarzan', 'becks', 'bala', 'rainha'];
  const eligible = FS.STARS.filter((s) => !taken.includes(s.id) && s.id !== 'loco' && s.id !== 'dibu').map((s) => s.id);
  ok('the offer is three different stars', fine);
  ok('every free star turns up, never one in a crew', J(Object.keys(count).sort()) === J(eligible.slice().sort()), count);

  const { c, st } = upTo(1);
  const themed = view(c).pack;
  ok('three themes first, and no cards yet', themed.offer === null && themed.themes.length === 3 && c.choose('zizou') === null && !c.theme(themed.id, 'nope') && !c.theme('nope', themed.themes[0].id));
  ok('the themes survive a reload', J(reload(st, 9).view().pack.themes) === J(themed.themes));
  const pack = opened(c);
  const offer = J(pack.offer);
  ok('the theme is picked once', !c.theme(pack.id, themed.themes[1].id) && J(view(c).pack.offer) === offer);
  ok('a must pack is the next thing', c.view().stage === 'pack' && pack.must && pack.name === 'SCOUT PACK' && c.view().packs === 1);
  ok('a refresh before the choice cannot reroll', [2, 3, 4].every((seed) => J(reload(st, seed).view().pack.offer) === offer));
  const writes = st.writes;
  const other = FS.STARS.find((s) => s.pos !== 'gk' && !pack.offer.some((q) => q.id === s.id)).id;
  ok('no match and no captain while it waits', c.begin() === null && c.begin({ fx: 'first' }) === null && !c.captain(null) && st.writes === writes);
  ok('a card not in the offer is refused', c.choose(other) === null && c.choose('loco') === null && c.choose(undefined) === null && c.choose(pack.offer[0].id, 'nope') === null && st.writes === writes);
  const id = pack.offer[0].id;
  const got = shaped('signing', c.choose(id));
  const v = J(c.view());
  ok('choosing signs both in one write', got && got.you.id === id && got.rival && got.replaced && st.writes === writes + 1);
  const after = reload(st);
  ok('no second signing, before or after a refresh', c.choose(id) === null && after.choose(id) === null && after.choose(pack.offer[1].id) === null && J(c.view()) === v && J(after.view()) === v && st.writes === writes + 1);
  ok('the signing waits on the bench', after.view().team.bench.length === 1 && after.view().team.bench[0].id === id && after.view().signing.you.id === id);
  ok('and his card says where he came from', /pack in Rio/.test(shaped('profile', after.profile(id)).how) && after.profile(id).active === false);
});

// ------------------------------------------------------------- finish and quit
part('finish', () => {
  const st = box();
  const c = make(st);
  c.start('barcelona');
  const first = c.begin();
  const second = c.begin();
  const writes = st.writes;
  const v = J(c.view());
  const nonsense = [null, {}, res(first, true), res(second, true, { winner: null }), res(second, true, { winner: 2 }), res(second, true, { score: [1] }), res(second, true, { score: [-1, 0] }), res(second, true, { score: [1.5, 0] }), res(second, true, { score: [0, 3] }), res(second, true, { score: [1, 1] }), res(second, true, { pens: [1] }), res(second, true, { attempt: 'c99' })];
  ok('stale ids and bad results are refused with no change', first.attempt !== second.attempt && nonsense.every((r) => c.finish(r) === null) && st.writes === writes && J(c.view()) === v);
  const out = finish(c, res(second, true));
  const done = J(c.view());
  ok('finish works once', out && c.finish(res(second, true)) === null && c.finish(res(second, false)) === null && J(c.view()) === done);

  const t = box();
  const d = make(t);
  d.start('brazil');
  const p = d.begin();
  const was = J(d.view());
  d.quit('nope');
  d.quit(p.attempt);
  d.quit(p.attempt);
  ok('quitting gives no XP, result or pack', d.finish(res(p, true)) === null && J(d.view()) === was && d.view().pack === null);
  const q = d.begin();
  const later = reload(t);
  ok('an attempt left open by a closed page is dropped', later.finish(res(q, true)) === null && J(later.view()) === was && later.begin().attempt !== q.attempt);
});

// ------------------------------------------------------------------- line-up
part('line-up', () => {
  const { c, st } = upTo(2);
  const t = view(c).team;
  const have = t.out.concat(t.bench).map((q) => q.id);
  const writes = st.writes;
  ok('bad line-ups are refused', ![[have[0]], [have[0], have[0]], [have[0], 'loco'], [have[0], 'bala'], null, {}, { gk: 'tarzan', out: have.slice(0, 2) }, { gk: 'dibu', out: have.slice(0, 2) }].some((o) => c.lineup(o)) && st.writes === writes);
  const pick = [t.bench[0].id, t.out[0].id];
  ok('a swap is saved, in either shape', c.lineup(pick) && J(reload(st).view().team.out.map((q) => q.id)) === J(pick) && reload(st).view().team.bench[0].id === t.out[1].id && reload(st).lineup({ gk: 'loco', out: [have[0], have[1]] }));
  c.load();
  c.lineup({ gk: 'loco', out: [have[0], have[1]] });
  const benched = view(c).team.bench[0];
  play(c, true);
  ok('the bench keeps its XP and earns none', c.view().team.bench[0].xp === benched.xp && c.view().team.gk.xp === 60);
});

// ------------------------------------------------------------ XP and training
part('training', () => {
  const c = make(box());
  c.start('barcelona');
  const o1 = play(c, false);
  ok('a match is XP for the four who played', o1.gains.length === 4 && o1.gains.every((g) => g.gained > 0 && g.after.xp === g.gained && g.parts.reduce((a, q) => a + q.n, 0) === g.gained));
  ok('nobody has anything to train yet', c.view().training.length === 0 && c.choice('loco') === null && c.train('loco', 'ref') === null);
  choose(c);
  const o2 = play(c, true);
  const v = view(c);
  ok('a new level leaves a choice', o2.gains.some((g) => g.up) && v.training.length > 0 && J(o2.training) === J(v.training) && v.team.gk.pending > 0, v.training);
  const key = v.training[0];
  const choice = shaped('choice', c.choice(key));
  const opt = choice.options.find((q) => !q.off);
  const writes = J(c.view());
  ok('an option that is not there is refused', c.train(key, 'nothing') === null && c.train('dibu', opt.id) === null && c.choice('dibu') === null && J(c.view()) === writes);
  const card = shaped('card', c.train(key, opt.id));
  ok('training is kept and counts once', !!card && card.pending === v.team.gk.pending - 1 && c.profile(key).card.xp === card.xp);
  const p = c.begin();
  ok('the plan carries the training', Object.keys(p.sides[0].up).length === 1 && p.sides[0].up[key].length === 1 && J(p.sides[1].up) === '{}');

  // What a player did goes on his record, for him alone.
  const heard = {};
  const earn = G.earn;
  G.earn = (p, ev) => {
    heard[Object.keys(heard).length] = ev;
    return earn(p, ev);
  };
  const r = make(box());
  r.start('barcelona');
  const q = r.begin();
  const out = finish(r, res(q, true, { score: [2, 0], report: report([2, 0], { captain: { goals: 2, shots: 3 }, loco: { saves: 4 } }) }));
  G.earn = earn;
  const evs = Object.values(heard);
  const cap = shaped('profile', r.profile('captain'));
  ok('each of the four earns from his own line of the report', evs.length === 4 && evs[0].tally.saves === 4 && !evs[0].potm && evs[1].tally.goals === 2 && evs[1].potm && !evs[2].tally && evs.every((e) => e.won && e.clean && e.xp && e.fixture === 'first'));
  ok('player of the match is named', out.potm && out.potm.you && out.potm.name === cap.card.n);
  ok('no profile for a stranger', r.profile('dibu') === null && r.profile('nobody') === null && r.profile('__proto__') === null);
  ok('the clean sheet objective is not for match 1', out.goals.length === 0);
});

// ----------------------------------------------------- objectives and replays
part('replays', () => {
  const { c, st } = upTo(2);
  const p = c.begin();
  const lostGoal = view(c).fixture.goals;
  const out = finish(c, res(p, true, { report: report([2, 1]) }));
  ok('an objective not met stays open', lostGoal.length === 1 && !lostGoal[0].got && out.goals.length === 1 && !out.goals[0].got);
  const was = view(c);
  ok('a match not yet played cannot be replayed', c.begin({ fx: 'rematch' }) === null && c.begin({ fx: 'nope' }) === null && c.begin({ fx: '__proto__' }) === null);
  const q = c.begin({ fx: 'pickup' });
  const again = finish(c, res(q, true, { report: report([1, 0]), score: [1, 0] }));
  ok('a replay gives the objective, once, and its reward', q.replay && legal(q) && again.replay && again.goals[0].got && again.goals[0].fresh && again.rewards.length === 1 && again.gains.every((g) => g.gained === 10), again.gains.map((g) => g.gained));
  const now = view(c);
  ok('a replay moves nothing else', now.stage === was.stage && J(now.fixtures.map((f) => [f.state, f.result])) === J(was.fixtures.map((f) => [f.state, f.result])) && J(now.rival.record) === J(was.rival.record) && now.fixtures[1].goals.got === 1);
  const third = play(c, true, { report: report([1, 0]), score: [1, 0] }, { fx: 'pickup' });
  ok('the next replay gives nothing', third.rewards.length === 0 && third.gains.every((g) => g.gained === 0 && !g.up) && !third.goals[0].fresh && J(reload(st).view()) === J(c.view()));
});

// ------------------------------------------------------------- Salsa and replay
part('salsa', () => {
  const { c, st } = upTo(6);
  const xp = c.view().team.gk.xp;
  const lost = play(c, false);
  const v = view(c);
  ok('a lost final: XP kept, same fixture, retry', lost.next === 'match' && !lost.won && v.fixture.id === 'salsa' && v.fixture.retry && v.fixture.must && v.fixtures[4].state === 'next' && v.fixtures[4].result === null && v.team.gk.xp > xp && J(reload(st).view()) === J(v));
  const won = play(c, true, { score: [1, 1], pens: [4, 2] });
  const end = view(c);
  ok('retry wins the chapter, on penalties too', won.next === 'cleared' && won.cleared && end.summary.played === 6 && end.summary.won === 5 && J(end.fixtures[4].result.pens) === J([4, 2]));
  const writes = st.writes;
  const p = c.begin();
  const again = finish(c, res(p, false));
  ok('after the chapter the next match is a replay of the final', p.replay && p.fixture === 'salsa' && legal(p) && again.replay && again.gains.every((g) => g.gained === 0) && again.next === 'cleared' && st.writes === writes + 2);
  ok('a lost replay changes nothing', J(view(c).fixtures) === J(end.fixtures) && J(c.view().summary.record) === J(end.summary.record));
});

// ------------------------------------------------------------- your own captain
part('captain', () => {
  L.store = L.cleanStore({ list: [Object.assign(L.fresh(), { n: 'Pepa', pos: 'def' }), L.fresh()] });
  const shelf = J(L.store.list);
  const cards = C.cards(L.store.list);
  cards.forEach((q) => shaped('card', q));
  ok('cards for the shelf, same order, level 1', cards.length === 2 && cards[0].n === 'Pepa' && cards[1].n === 'Rookie' && cards.every((q) => q.key === 'captain' && q.id === 'custom' && q.legend && q.level === 1 && q.xp === 0));
  ok('an empty shelf is an empty list, and the shelf is untouched', J(C.cards([])) === '[]' && J(C.cards(undefined)) === '[]' && J(L.store.list) === shelf && cards[0].stats !== L.store.list[0].stats);

  const early = upTo(4).c;
  ok('the captain is locked before the rematch is over', !early.captain(L.store.list[0]) && !early.captain(null) && !early.view().captain.unlocked);
  const { c, st } = upTo(5);
  const xp = c.view().team.captain.xp;
  ok('after the rematch the captain must be settled first', view(c).stage === 'captain' && c.view().captain.unlocked && c.begin() === null);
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
});

// ------------------------------------------------------------- a short star list
part('short list', () => {
  const stars = FS.STARS.slice();
  const crews = ['tarzan', 'becks', 'bala', 'rainha', 'loco', 'dibu'];
  for (const extra of [2, 1, 0]) {
    const spare = stars.filter((s) => s.pos !== 'gk' && !crews.includes(s.id)).slice(0, extra);
    FS.STARS.splice(0, FS.STARS.length, ...stars.filter((s) => crews.includes(s.id) || spare.includes(s)));
    const st = box();
    const c = make(st);
    c.start('argentina');
    play(c, true);
    const pack = opened(c);
    let fine = extra ? pack.offer.length === extra : pack === null && c.view().stage === 'match' && c.view().team.gk.xp === 60;
    if (extra) {
      const got = choose(c);
      fine = fine && !!got && (extra > 1 ? !!got.rival && !!got.replaced : got.rival === null && got.replaced === null);
    }
    for (let n = 2; n <= 5; n++) {
      const r = reload(st);
      const p = r.begin();
      fine = fine && !!p && legal(p) && !!r.finish(res(p, true));
      if (n === 4) fine = reload(st).captain(null) && fine;
    }
    ok('a pool of ' + extra + ': a shorter offer and a run that still finishes', fine && view(reload(st)).stage === 'cleared');
    FS.STARS.splice(0, FS.STARS.length, ...stars);
  }
});

// ---------------------------------------------------------- more than a chapter
const KIT = { c1: '#112233', c2: '#445566', shorts: '#778899', socks: '#aabbcc', gk: '#ddeeff' };
const TOLD = {
  id: 'test', order: 7, name: 'TEST', place: 'Test', venue: 'par', unlock: { after: 'rio' }, intro: 'A test.',
  fixtures: [
    { id: 'one', kind: 'local', title: 'ONE', blurb: 'One.', must: true, scene: { who: 'rival', lines: ['Hi.'] },
      opponent: { captain: 'siesta', short: 'TST', kit: KIT, gk: 'arana', out: ['rei', 'diez'], level: 5 },
      rewards: { win: [{ k: 'xp', n: 7 }, { k: 'star', id: 'pulga' }, { k: 'pack', pack: 'victory' }] } },
  ],
  done: { headline: 'DONE', line: 'Done.' }, rewards: [{ k: 'badge', id: 'test', name: 'Tester', icon: '🧪' }],
};
const POWER = { act: 'shot', fx: 'knock', size: 1, cost: 'none', name: 'BELL', shout: 'DONG!', color: '#ffe94a', icon: '🔔' };
const OWN = {
  id: 'own', v: 1, n: 8, name: 'OWN', city: 'Town', venue: 'par', after: 'test', ui: () => ({}),
  fresh: () => ({ wins: 0, last: '', offer: null }),
  read: (r) => (r && Number.isInteger(r.wins) ? JSON.parse(J(r)) : null),
  view: (s, ctx) => ({ id: 'own', wins: s.wins, you: ctx.you.name }),
  plan(s, ctx, attempt) {
    return {
      v: 2, attempt, chapter: 'own', fixture: 'e1', n: 1, kind: 'cup', title: 'CUP', replay: s.wins > 0, venue: 'par', difficulty: 'easy', duration: 90, items: null, ending: 'pens', fight: null, start: null,
      sides: [
        { name: ctx.origin.name, short: ctx.origin.short, full: ctx.origin.crew, kit: ctx.origin.kit, captain: ctx.you.captain, gk: ctx.you.gk, out: ctx.you.out },
        { name: 'Them', short: 'THM', full: 'Them', kit: KIT, captain: ctx.rival.captain, gk: ctx.rival.gk, out: ctx.rival.out, up: ctx.rival.up },
      ],
    };
  },
  report: () => ({}),
  finish(s, ctx, plan, result) {
    if (s.last === result.attempt) return null;
    return {
      state: { wins: s.wins + 1, last: result.attempt, offer: null },
      outcome: { replay: plan.replay, meeting: true, next: 'map' },
      grants: [
        { key: 'own:power', kind: 'power', power: POWER },
        { key: 'own:cup', kind: 'trophy', id: 'cup', name: 'THE CUP', icon: '🏆', text: 'Dented' },
        { key: 'own:friend', kind: 'captain', id: 'nina', legend: Object.assign({}, FS.Legends.fresh(), { n: 'Nina' }) },
        { key: 'own:xp', kind: 'xp', who: 'captain', amount: 30 },
      ],
    };
  },
  act(s, ctx, a) {
    if (a.a !== 'sign') return null;
    return { state: s, grants: [{ key: 'own:sign', kind: 'recruit', star: a.id }], passed: ['kyky'] };
  },
  stars: (s) => ({ got: s.wins, max: 3 }),
  cleared: (s) => s.wins >= 2,
};
part('chapters', () => {
  if (!Ch.add(TOLD) || !Ch.add(OWN)) return ok('the test chapters are accepted', false);
  try {
    const early = upTo(2).c;
    ok('locked until the one before is cleared', !early.travel('test') && !early.travel('own') && !early.travel('nope') && early.own.view('own') === null && early.own.begin('own') === null && J(early.view().chapters.map((q) => q.state)) === J(['now', 'locked', 'locked']));
    const { c, st } = upTo(7);
    ok('the next one opens', J(view(c).chapters.map((q) => q.state)) === J(['now', 'open', 'locked']) && c.travel('test'));
    let v = view(c);
    ok('there is something to play there, scene and all', v.chapter.id === 'test' && v.stage === 'match' && v.fixture.id === 'one' && v.fixture.scene.lines.length === 1 && v.fixture.opponent.team[0].level === 5 && J(v.chapters.map((q) => q.state)) === J(['done', 'now', 'locked']) && v.team.bench.length === 1 && v.rival.record.w === 2);
    const p = c.begin();
    ok('a grown opponent is grown in the plan', legal(p) && p.chapter === 'test' && Object.keys(p.sides[1].up).length === 4);
    const xp = c.view().team.gk.xp;
    const out = finish(c, res(p, true));
    v = view(c);
    ok('rewards: XP, a star, the badge', out.cleared && v.team.bench.some((q) => q.id === 'pulga') && v.badges.some((b) => b.id === 'test') && out.gains[0].parts.some((q) => q.text === 'Reward' && q.n === 7) && v.team.gk.xp === xp + out.gains[0].gained);
    const claimed = JSON.parse(st.text).claimed;
    ok('a reward’s pack and the champion’s wait in the hub', claimed.includes('test:one:win:2') && claimed.includes('test:chapter:champion:0') && v.packList.filter((q) => q.kind === 'champion').length === 2 && out.rewards.some((q) => q.name === 'CHAMPION PACK' || /CHAMPION/i.test(q.name)), [claimed, v.packList]);
    ok('back to Rio and on again', c.travel('rio') && view(c).stage === 'cleared' && c.travel('test') && c.travel('own'));
    v = view(c);
    ok('a chapter that runs itself: nothing to play from the hub', v.chapter.id === 'own' && v.fixtures.length === 0 && c.begin() === null && c.own.view('own').wins === 0);
    const q = c.own.begin('own');
    ok('its plan gets an attempt and the training', q.attempt && legal(q) && q.sides[0].up && c.finish(res(q, true)) === null);
    const got = c.own.finish(res(q, true), {});
    got.gains.forEach((g) => shaped('gain', g));
    v = view(c);
    ok('XP for the four, grants, the rivalry', got.gains.length === 4 && got.gains.every((g) => g.gained >= 30) && got.gains[1].gained > got.gains[0].gained && v.badges.some((b) => b.id === 'cup') && v.rival.record.w === 3 && got.rewards.some((r) => r.power && r.power.name === 'BELL'));
    ok('a captain to choose, shown on the captain screen', v.captain.offers.length === 1 && v.captain.offers[0].n === 'Nina' && c.captain('nina') && c.view().team.captain.n === 'Nina');
    ok('a second finish is nothing', c.own.finish(res(q, true), {}) === null);
    const r = c.own.begin('own');
    const again = c.own.finish(res(r, true), {});
    ok('a grant is given once per key', again.rewards.every((q) => / PACK$/.test(q.name)) && c.view().badges.filter((b) => b.id === 'cup').length === 1 && c.view().chapter.cleared && view(c).stage === 'cleared');
    const theirs = JSON.parse(st.text).rival.out;
    ok('act: signs, the rival takes the best passed over', c.own.act('own', { a: 'sign', id: 'zizou' }) && view(c).team.bench.some((k) => k.id === 'zizou') && JSON.parse(st.text).rival.out.includes('kyky') && !theirs.includes('kyky') && c.own.act('own', { a: 'what' }) === false);
    const d = reload(st);
    ok('all of it survives a reload', J(d.view()) === J(c.view()) && d.own.view('own').wins === 2);
    // A copy of the game without those chapters keeps them.
    Ch.drop('test');
    Ch.drop('own');
    const o = JSON.parse(st.text);
    o.future = { a: 1 };
    o.chapters.own.extra = 'kept';
    o.chapters.rio.fx.first.extra = 'kept';
    o.people.loco.extra = 'kept';
    const t = box(J(o));
    const e = reload(t);
    ok('an unknown chapter and unknown fields load', view(e).chapter.id === 'rio' && e.lineup(e.view().team.out.map((k) => k.id)));
    const w2 = JSON.parse(t.text);
    ok('and survive a write', w2.future.a === 1 && w2.chapter === 'own' && J(w2.chapters.own.state) === J(o.chapters.own.state) && w2.chapters.own.extra === 'kept' && w2.chapters.test && w2.chapters.rio.fx.first.extra === 'kept' && w2.people.loco.extra === 'kept');
  } finally {
    Ch.drop('test');
    Ch.drop('own');
  }
});

// ------------------------------------------------------------------ bad saves
part('bad saves', () => {
  const saves = [1, 3].map((n) => upTo(n).st.text);
  const custom = upTo(5);
  custom.c.captain(L.fresh());
  saves.push(custom.st.text, upTo(7).st.text);
  const paths = (o, at) => (o && typeof o === 'object' ? Object.keys(o).flatMap((k) => [at.concat(k)].concat(paths(o[k], at.concat(k)))) : []);
  const DELETE = {};
  const junk = [DELETE, null, -1, 99, 1.5, 'x', 'loco', 'tarzan', '__proto__', true, [], {}, ['bala', 'bala']];
  let tried = 0;
  let broken = 0;
  const wrong = [];
  const seen = new Set();
  for (const text of saves) {
    for (const at of paths(JSON.parse(text), [])) {
      // Lists repeat themselves: the first two of each are enough.
      const like = at.map((k) => (/^\d+$/.test(k) && +k > 1 ? '*' : k)).join('.') + ':' + text.length;
      if (at.some((k) => /^\d+$/.test(k) && +k > 1) || seen.has(like)) continue;
      seen.add(like);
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
            let v = c.view();
            if (v.stage === 'pack' && choose(c)) v = c.view();
            if (v.stage === 'captain' && c.captain(null)) v = c.view();
            v.training.forEach((key) => c.choice(key));
            c.profile('captain');
            const plan = c.begin();
            if (!plan || !legal(plan) || !c.finish(res(plan, true))) wrong.push([at.join('.'), value === DELETE ? 'gone' : value, 'ok but not playable']);
          }
        } catch (e) {
          wrong.push([at.join('.'), value === DELETE ? 'gone' : value, e.message]);
        }
      }
    }
  }
  ok(tried + ' bent saves (' + broken + ' broken): none throws or loads an illegal team', tried > 1000 && !wrong.length, wrong.slice(0, 5));
  const without = (k) => {
    const o = JSON.parse(saves[1]);
    delete o[k];
    return make(box(J(o))).load();
  };
  ok('only what a game cannot be played without is broken', J(['v', 'origin', 'team'].map(without)) === J(['broken', 'broken', 'broken']) && ['id', 'rev', 'captain', 'people', 'rival', 'chapters', 'meetings', 'packs', 'claimed', 'signing', 'badges'].every((k) => without(k) === 'ok'));
  const illegal = (f) => {
    const o = JSON.parse(saves[1]);
    f(o);
    return make(box(J(o))).load() === 'broken';
  };
  ok('a player in both teams, a keeper outfield, an unknown id are broken', illegal((o) => (o.rival.out[0] = o.team.out[0])) && illegal((o) => (o.team.out[0] = 'arana')) && illegal((o) => (o.team.gk = 'tarzan')) && illegal((o) => (o.rival.out[0] = 'nobody')) && illegal((o) => (o.origin = 'atlantis')));
  ok('junk and a future version are broken and left alone', ['', '{', 'null', '[]', '7', '"x"', J(Object.assign(JSON.parse(saves[0]), { v: 3 }))].every((text) => {
    const st = box(text);
    const c = make(st);
    return c.load() === 'broken' && st.text === text && st.writes === 0 && c.begin() === null && c.view() === null;
  }));
  const st = box('{');
  const c = make(st);
  c.load();
  ok('a new career replaces a broken save, which is put aside first', c.start('madrid') && reload(st).view().origin.id === 'madrid' && st.bad === '{');
  c.start('brazil');
  ok('a new career replaces an old one', reload(st).view().origin.id === 'brazil' && reload(st).view().fixture.n === 1);
});

// ------------------------------------------------------------- storage trouble
part('storage', () => {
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
      fine = fine && c.load() === 'ok' && !!c.view().pack && c.unsaved() !== null;
      choose(c);
      fine = fine && c.load() === 'ok' && !!play(c, true) && c.view().fixture.n === 3;
    } catch (e) {
      fine = e.message;
    }
    ok('storage that ' + name + ': the game goes on in memory', fine === true, fine);
  }
  const c = C.create({ storage: { getItem: boom, setItem: () => {} } });
  // What is there cannot be seen, so it is not written over: the career is in memory only.
  ok('storage that throws on read only does not break loading', c.load() === 'none' && c.start('barcelona') && c.load() === 'ok' && c.saved === false);
  const d = C.create();
  d.start('brazil');
  ok('the default storage is localStorage, under its own key, and it is the live one', J(Object.keys(mem).sort()) === J([KEY, FS.Collection.KEY]) && KEY === 'fightsoccer.career.v2' && C.live === d && C.newest() === mem[KEY]);
  w.breakStore = true;
  play(d, true);
  ok('newest() is what is in memory when it would not store', C.newest() !== mem[KEY] && JSON.parse(C.newest()).meetings.length === 1);
  w.breakStore = false;
});

ok('everything handed out has its shape', !misshapen.length, misshapen);
ok('nothing shared with the rest of the game changed', shared() === before);
console.log(bad ? bad + ' failed' : 'all good');
process.exit(bad ? 1 : 0);
