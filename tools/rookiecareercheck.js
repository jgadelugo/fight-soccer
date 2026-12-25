'use strict';
// Headless check of a whole Rookie career, by its own rules, through Rio, Buenos Aires
// and Paris, reloading after every step: levels, recruits, replays, retraining, a new
// captain, the first boss, and that cards say what plays. A Classic career goes the same
// way beside it and must not notice. docs/legends/rookie-interface.md
//   node tools/rookiecareercheck.js
const game = require('./headless.js');
const w = game();
const FS = w.FS;
const fx = require('./rookiefixture.js')(FS);
const bueFx = require('./buenosaires-fixture.js')(FS);
const parFx = require('./paris-fixture.js')(FS);
const Rules = FS.CareerRules;
const G = FS.CareerGrowth.under('rookie');
const L = FS.Legends;
let bad = 0;
let count = 0;
function ok(what, yes, more) {
  count++;
  if (yes) return;
  bad++;
  if (bad < 40) console.log('  FAIL  ' + what + (more === undefined ? '' : ': ' + (JSON.stringify(more) || '').slice(0, 400)));
}
const part = (name) => console.log((bad ? 'so far ' + bad + ' wrong, ' : 'ok    ') + name);
const plain = (o) => JSON.parse(JSON.stringify(o));
const sorted = (o) => Object.keys(o || {}).sort().map((k) => [k, o[k]]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const shelf = (start) => {
  const mem = Object.assign({}, start);
  return { mem, getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
};
const dice = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const crew = (v) => [v.team.gk, v.team.captain].concat(v.team.out, v.team.bench);
// What a tally of a good match looks like for those who played.
const report = (p, won) => ({ v: 1, score: won ? [2, 1] : [1, 2], pens: null, won, players: [], potm: null, goals: [{ team: 0, key: p.sides[0].out[1], assist: 'captain', own: false }] });
const result = (p, won) => ({ attempt: p.attempt, score: won ? [2, 1] : [1, 2], pens: null, winner: won ? 0 : 1, report: report(p, won) });

// One career, and what is always true of it.
function start(slot, storage, origin, seed) {
  const random = dice(seed || 7);
  const o = { storage, slot, random };
  let c = FS.Career.create(o);
  c.load();
  if (origin) c.start(origin);
  return {
    get c() { return c; },
    // The page closes and opens again: nothing may be different.
    again(what) {
      const was = plain(c.view());
      c = FS.Career.create(o);
      ok(what + ': the save opens again', c.load() === 'ok');
      const now = plain(c.view());
      for (const v of [was, now]) delete v.album;
      ok(what + ': and is the same after it', same(now, was), Object.keys(now).filter((k) => !same(now[k], was[k])));
    },
  };
}
// Every card: inside the ceiling of its level, and what the growth rules say.
function fair(what, card) {
  ok(what + ': ' + card.n + ' is a rookie card', card.rookie && card.cap === Rules.cap(card.level) && card.rank === Rules.rank(card.level), card);
  ok(what + ': ' + card.n + ' is within the ceiling', Object.values(card.stats).every((v) => v <= card.cap), [card.level, card.stats]);
  ok(what + ': ' + card.n + ' starts as a rookie', Object.values(card.base.stats).every((v) => v <= 80), card.base.stats);
}
// The players of a plan are the ones on the cards.
function plays(what, plan, v, foe) {
  ok(what + ': the plan is a Rookie one', !!plan && plan.ruleset === 'rookie');
  if (!plan) return;
  const m = FS.CareerMatch.start(plan, { fight: 'mix', replay: false });
  ok(what + ': the match starts', !!m);
  if (!m) return;
  const cards = crew(v);
  const side = (t) => m.players.filter((p) => p.team === t);
  ok(what + ': four against four', side(0).length === 4 && side(1).length === 4);
  const check = (t, key, card) => {
    const p = side(t).find((q) => q.name === card.n);
    ok(what + ': ' + card.n + ' is on the pitch', !!p, side(t).map((q) => q.name));
    if (!p) return;
    const star = p.look;
    ok(what + ': ' + card.n + ' plays as good as the card', same(sorted(star.stats), sorted(card.stats)), [card.level, star.stats, card.stats]);
    ok(what + ': ' + card.n + ' has the perks of the card', same(sorted(star.perk), sorted(card.star.perk)), [star.perk, card.star.perk]);
  };
  for (const key of ['captain', plan.sides[0].gk].concat(plan.sides[0].out)) check(0, key, cards.find((q) => q.key === key));
  if (foe) for (const card of foe.team) check(1, card.id, card);
  FS.CareerMatch.end();
}

// Everything that waits: packs, a captain, training. pick(options): which of them.
function settle(r, o) {
  for (let i = 0; i < 80; i++) {
    const v = r.c.view();
    if (v.training.length) {
      const key = v.training[0];
      const ch = r.c.choice(key);
      const open = ch.options.filter((q) => !q.off);
      ok('a choice always has something in it', open.length > 0, ch);
      const before = r.c.profile(key).card;
      const it = open[i % open.length];
      r.c.train(key, it.id);
      const after = r.c.profile(key).card;
      if (ch.kind === 'stat') ok('a rating goes to what it said', before.stats[it.id] === it.was && after.stats[it.id] === it.now && it.now > it.was, [it, after.stats]);
    } else if (v.stage === 'pack') {
      if (!v.pack.offer) r.c.theme(v.pack.id, v.pack.themes[0].id);
      const p = r.c.view().pack;
      const told = p.offer[0];
      if (o && o.offer) o.offer(told, v);
      const bench = r.c.view().team.bench;
      r.c.choose(told.id, p.id, bench.length > 2 ? bench[bench.length - 1].id : undefined);
      const now = crew(r.c.view()).find((q) => q.id === told.id);
      ok('somebody signed comes as the card said', !!now && now.level === told.level && same(plain(now.base), plain(told.base)), [told.level, now && now.level]);
    } else if (v.stage === 'captain') r.c.captain((o && o.captain) || null);
    else return;
  }
}
const levels = (v) => [v.team.gk, v.team.captain].concat(v.team.out).map((q) => q.level);

// ---------------------------------------------------------------- 1. from the first day
const mem = shelf({ [FS.CareerSave.KEY]: JSON.stringify(fx.classic()) });
const classicWas = mem.mem[FS.CareerSave.KEY];
const r = start('rookie', mem, 'barcelona');
{
  const v = r.c.view();
  ok('it says it is a Rookie career', v.rules === 'rookie' && r.c.rookie === true);
  for (const card of crew(v).concat(v.rival.team || [], [v.rival.captain])) fair('day one', card);
  ok('everybody is level 1', levels(v).every((n) => n === 1), levels(v));
  ok('and about 75 overall', crew(v).every((q) => q.ovr >= 70 && q.ovr <= 78), crew(v).map((q) => q.ovr));
  ok('no Rookie number is written to the roster', FS.STARS.filter((s) => s.pos !== 'gk').every((s) => Object.values(s.stats).some((n) => n > 80)));
  r.again('day one');
  part('from the first day');
}

// ---------------------------------------------------------------- 2. Rio
{
  let recruits = 0;
  const seen = [];
  let boss = 0;
  // Bring in a captain of your own when the rematch allows it: far too good on paper.
  const own = L.clean(fx.imported());
  const paper = JSON.stringify(own);
  for (let i = 0; i < 60 && r.c.view().stage !== 'cleared'; i++) {
    const v = r.c.view();
    if (v.stage !== 'match' || v.training.length) {
      settle(r, {
        captain: own,
        offer: (card, at) => {
          recruits++;
          const mean = levels(at).reduce((a, b) => a + b, 0) / 4;
          ok('a recruit is one level behind the starters', card.level === Math.max(1, Math.round(mean) - 1) || card.xp > G.XP[card.level - 1], [card.level, levels(at)]);
        },
      });
      r.again('Rio, choices');
      continue;
    }
    const p = r.c.begin();
    const now = r.c.view();
    plays('Rio, ' + p.fixture, p, now, p.sides[1].captain && now.fixture.team ? { team: now.fixture.team } : null);
    // Another begin for the same match: the first must not count as well.
    const lose = i === 0;
    const xp = now.team.captain.xp;
    const got = r.c.finish(result(p, !lose));
    ok('Rio: it counts', !!got && got.won === !lose);
    ok('Rio: once', r.c.finish(result(p, !lose)) === null);
    if (p.kind === 'boss') boss += got.rewards.filter((q) => /first boss/i.test(q.text)).length;
    seen.push([p.fixture, r.c.view().team.captain.xp - xp]);
    r.again('Rio, ' + p.fixture);
  }
  settle(r);
  const v = r.c.view();
  ok('Rio is won', v.stage === 'cleared', v.stage);
  ok('somebody was signed on the way', recruits > 0);
  ok('the first boss pays once', boss === 1, boss);
  ok('the captain is the one brought in', v.team.captain.n === own.n, v.team.captain.n);
  ok('at the level of the place, not a new start', v.team.captain.level > 1 && v.team.captain.xp > 100, v.team.captain.xp);
  ok('with a rookie\'s ratings', Rules.legal(v.team.captain.base.stats), v.team.captain.base.stats);
  ok('and the design itself is as it was', JSON.stringify(own) === paper && JSON.stringify(L.clean(fx.imported())) === paper);
  ok('levels 2 to 4 after Rio', levels(v).every((n) => n >= 2 && n <= 4), levels(v));
  for (const card of crew(v)) fair('after Rio', card);
  part('Rio: ' + seen.map((q) => q.join(' +')).join(', ') + ' XP');
}

// ---------------------------------------------------------------- 3. a match again
{
  const was = plain(r.c.view());
  const p = r.c.begin({ fx: 'first' });
  ok('a finished match can be played again', !!p && p.replay);
  const got = r.c.finish(result(p, true));
  const now = r.c.view();
  const gain = now.team.captain.xp - was.team.captain.xp;
  const full = 20 + 10; // played and won; whatever else it pays comes on top
  ok('it pays half', got.replay && gain >= full / 2 && gain <= 27, gain);
  ok('and nothing else', !got.rewards.length && same(now.rival.record, was.rival.record) && now.packs === was.packs && same(now.chapter.done, was.chapter.done), got.rewards);
  const b = r.c.begin({ fx: 'salsa' });
  const again = r.c.finish(result(b, true));
  ok('the first boss does not pay twice', again && !again.rewards.length, again && again.rewards);
  r.again('a replay');
  settle(r);
  // The same under Classic rules pays nothing, as always.
  const c = start('classic', shelf(), 'barcelona').c;
  const first = c.begin();
  c.finish(result(first, true));
  settle({ c });
  const xp = c.view().team.captain.xp;
  const re = c.begin({ fx: 'first' });
  ok('a Classic plan has nothing new in it', !('ruleset' in first) && !('ruleset' in re) && first.sides.every((s) => !('lv' in s)));
  c.finish(result(re, true));
  ok('a Classic replay still pays nothing', c.view().team.captain.xp === xp);
  part('a match again: +' + gain + ' XP');
}

// ---------------------------------------------------------------- 4. retraining, and a new captain
{
  const v = r.c.view();
  const key = crew(v).find((q) => q.key !== 'captain' && q.level >= 3).key;
  const was = r.c.profile(key).card;
  ok('there is something to choose again', was.retrain);
  const card = r.c.retrain(key);
  ok('retraining gives every choice back and takes no XP', card && card.xp === was.xp && card.level === was.level && card.pending === was.level - 1, card && [card.pending, card.level]);
  ok('there is nothing more to give back', r.c.retrain(key) === null && r.c.retrain('nobody') === null);
  r.again('retraining');
  // The same choices again make the same player.
  const picks = JSON.parse(mem.mem[FS.CareerSave.ROOKIE]).people[key].picks;
  ok('no choices are left behind', picks.length === 0);
  settle(r);
  ok('and it is not worth more than before', r.c.profile(key).card.ovr <= was.ovr + 1 && r.c.profile(key).card.level === was.level);
  // Back and forth between two captains: the place keeps its XP, and its choices when they fit.
  const at = r.c.view().team.captain;
  r.c.captain(null);
  for (const l of [Object.assign(fx.imported(), { n: 'Otra', perk: 'tough' }), L.toRookie(fx.imported())]) {
    r.c.captain(l);
    const now = r.c.view().team.captain;
    ok('a new captain takes the place as it is', now.xp === at.xp && now.level === at.level && now.ovr <= at.cap, [now.xp, at.xp]);
    fair('a new captain', now);
    settle(r);
    ok('and every choice can be made', r.c.view().team.captain.pending === 0);
    r.again('a new captain');
  }
  part('retraining, and a new captain');
}

// ---------------------------------------------------------------- 5. Buenos Aires and Paris
const facts = {
  bue: (p, res) => bueFx.facts(Object.assign({ goals: [bueFx.goal(), bueFx.goal({ special: true }), bueFx.goal({ team: 1 })] }, res)),
  par: (p, res) => parFx.facts(Object.assign({ goals: [parFx.goal({ assist: p.sides[0].out[1] }), parFx.goal({ trick: true, mark: 7 }), parFx.goal({ team: 1, mark: 0 })], style: [92, 40], rank: 2, ovations: 1, wants: 1 }, res)),
};
const paid = [];
let tricks = 0;
for (const id of ['bue', 'par']) {
  ok('on to ' + id, r.c.travel(id));
  // Everybody who can plays with a move he has switched to.
  settle(r);
  const switched = {};
  for (const q of crew(r.c.view())) {
    const other = r.c.powers(q.key).moves.filter((o) => o.slot > 1 && o.state !== 'locked').pop();
    if (other && r.c.equip(q.key, other.id)) switched[q.key] = other;
  }
  tricks += Object.keys(switched).length;
  for (let i = 0; i < 40; i++) {
    settle(r);
    const v = r.c.own.view(id);
    if (!v || v.stage === 'cleared') break;
    if (v.stage === 'offer') {
      const card = v.offer.cards[0];
      r.c.own.act(id, { a: 'sign', id: card.id });
      const now = crew(r.c.view()).find((q) => q.id === card.id);
      ok(id + ': who signs comes as the card said', now && same(plain(now.stats), plain(card.stats)), [now && now.stats, card.stats]);
      continue;
    }
    if (id === 'par' && v.at === 1 && !v.look.id) r.c.own.act('par', { a: 'dress', id: 'feet' });
    if (id === 'par' && v.at === 7 && !v.atelier.sewn) ok('the atelier sews for a rookie too', !!r.c.own.act('par', { a: 'sew', cloth: 'bell', cut: 0, wear: true }));
    const show = r.c.own.view(id);
    const next = show.events.find((e) => e.state === 'next');
    const p = r.c.own.begin(id);
    const lose = i === 2;
    // The switched moves go along, and the chapter's own cards say their names. In the
    // finale of Paris the captain wears the sewn power, and nothing is laid over it.
    const sewn = id === 'par' && p.fixture === 'pigeon';
    const mine = p.sides[0];
    for (const [key, o] of Object.entries(switched)) {
      if (key !== 'captain' && key !== mine.gk && !mine.out.includes(key)) continue;
      const moved = (mine.mv || {})[key];
      ok(id + ', ' + p.fixture + ': ' + key + (key === 'captain' && sewn ? ' wears what was sewn' : ' plays ' + o.name), moved === (key === 'captain' && sewn ? undefined : o.id), moved);
      const card = show.you && (key === 'captain' ? show.you.captain : show.you.team.find((q) => q.id === key));
      if (card && !(key === 'captain' && sewn)) ok(id + ', ' + p.fixture + ': the card of ' + key + ' says so too', card.special.name === r.c.profile(key).card.special.name && card.special.name === r.c.powers(key).moves.find((q) => q.id === o.id).name, card.special.name);
    }
    // His own power, or the sewn one: the rest of the captain is the card.
    plays(id + ', ' + p.fixture, p, r.c.view(), next.foe);
    const got = r.c.own.finish(result(p, !lose), facts[id](p, result(p, !lose)));
    ok(id + ', ' + p.fixture + ': it counts', !!got);
    paid.push(...got.rewards.filter((q) => /first boss/i.test(q.text)));
    r.again(id + ', ' + p.fixture);
  }
  settle(r);
  const v = r.c.view();
  ok(id + ' is cleared', v.stage === 'cleared', [v.stage, r.c.own.view(id).at]);
  for (const card of crew(v)) fair('after ' + id, card);
  const e = r.c.own.view(id).events[0];
  const xp = v.team.captain.xp;
  const p = r.c.own.begin(id, { e: e.e });
  const got = r.c.own.finish(result(p, true), facts[id](p, result(p, true)));
  ok(id + ': a stop again pays half, and no story', got && got.replay && r.c.view().team.captain.xp > xp && r.c.view().team.captain.xp - xp <= 27, r.c.view().team.captain.xp - xp);
  settle(r);
  part(id + ': levels ' + levels(r.c.view()).join(' ') + ', the rival\'s ' + r.c.view().rival.captain.level);
}
ok('there were moves to switch to', tricks >= 4, tricks);
ok('no later boss pays as the first', paid.length === 0, paid);

// ---------------------------------------------------------------- 6. and the old one
ok('the Classic career never moved', mem.mem[FS.CareerSave.KEY] === classicWas);
{
  const all = JSON.stringify(JSON.parse(mem.mem[FS.CareerSave.ROOKIE]));
  console.log('      the Rookie save after Paris is ' + all.length + ' characters');
}

console.log(bad ? 'FAILED (' + bad + ' of ' + count + ')' : 'OK (' + count + ')');
process.exit(bad ? 1 : 0);
