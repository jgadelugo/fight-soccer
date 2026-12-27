'use strict';
// The corners of keeping progress: what must not change a career, what a new career
// keeps and what it starts clean, a captain who is swapped, two tabs with one result.
//   node tools/compat-progress-cases.js
const game = require('./headless.js');
const K = require('./compatkit.js');
const P = require('./compat-progress-kit.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more).slice(0, 500)));
}
const J = JSON.stringify;
const keys = (o) => Object.keys(o || {});
const superset = (now, was) => was.every((k) => now.includes(k));
const same = (a, b) => J(a) === J(b);

// A device with a career well along in each place, played by the kit.
const store = {};
const rookie = P.career({ seed: 1, slot: 'rookie', origin: 'brazil', store }).start().play({ steps: 110 });
const classicOf = () => store[K.KEYS.classic];
const afterRookie = J(store);
const classic = P.career({ seed: 3, slot: 'classic', origin: 'argentina', store }).start().play({ steps: 90 });

// ---------------------------------------------------------------- the two places
ok('a Classic career leaves the Rookie one byte for byte', store[K.KEYS.rookie] === JSON.parse(afterRookie)[K.KEYS.rookie]);
{
  const held = classicOf();
  rookie.reload();
  rookie.play({ steps: 15 });
  ok('a Rookie career leaves the Classic one byte for byte', classicOf() === held);
}

// ---------------------------------------------------------------- Classic has no Rookie things
{
  classic.reload();
  const c = classic.c();
  const held = J(store);
  const v = c.view();
  const tries = [c.retrain('captain'), c.wear('tour'), c.equip('captain', 'c.full'), c.title('captain', 'goals'), c.behave({ voice: 'cool' }), c.powers('captain'), c.titles('captain'), c.manners(), c.powerData && c.emblems().length];
  ok('a Classic career refuses everything that is Rookie only', tries.every((q) => !q), tries.map((q) => !!q));
  ok('and none of it is written', J(store) === held);
  const s = classic.raw();
  ok('a Classic career never carries rules, moves, nicknames, an emblem or deeds', ['rules', 'powers', 'titles', 'emblem'].every((k) => s[k] === undefined) && s.past.deeds === undefined && !v.powers);
}

// ---------------------------------------------------------------- looking, practising, friends
{
  for (const run of [rookie, classic]) {
    run.reload();
    const c = run.c();
    const held = J(store);
    const v = c.view();
    const four = [v.team.captain, v.team.gk].concat(v.team.out, v.team.bench);
    for (const q of four) {
      const p = c.powers(q.key);
      if (p) for (const m of p.moves) c.tryMove(q.key, m.id);
    }
    run.FS.CrewCareer.list(run.w.localStorage);
    c.passport();
    ok(run.o.slot + ': trying moves, the Passport and Bring Your Crew write nothing', J(store) === held);
  }
  // The game's own practice, an ordinary match and a draft-like one left half way.
  const mem = Object.assign({}, store);
  const w = game({ store: mem });
  const App = w.FS.App;
  const careers = () => [K.KEYS.classic, K.KEYS.rookie, K.KEYS.album, K.KEYS.powers, K.KEYS.titles].map((k) => mem[k]);
  const held = J(careers());
  App.startPractice();
  for (let i = 0; i < 600; i++) App.match.update(1 / 60);
  for (const what of ['ball', 'slow', 'fight']) App.practiceAct(what);
  App.match.prac.best = 9;
  App.quitMatch();
  App.startPractice();
  App.quitMatch();
  ok('practice changes neither career nor any album', J(careers()) === held);
  App.cfg.mode = 0;
  App.startMatch();
  for (let i = 0; i < 600; i++) App.match.update(1 / 60);
  App.quitMatch();
  App.startMatch();
  App.match.score = [3, 0];
  App.match.endMatch();
  for (let i = 0; i < 1200; i++) App.match.update(1 / 60);
  App.quitMatch();
  ok('an ordinary match, finished or left, changes neither career nor any album', J(careers()) === held);
}

// ---------------------------------------------------------------- one result, two tabs
function twoTabs(what, make) {
  const mem = Object.assign({}, store);
  const run = P.career({ seed: 9, slot: 'rookie', store: mem, wins: 1 });
  const a = run.c();
  run.reload();
  const b = run.c();
  if (!make(a)) return ok(what + ': there is a match to play', false, a.view().stage);
  const first = run.end(make.plan, make.own);
  const before = K.parse(mem[K.KEYS.rookie]);
  b.sync();
  if (!make(b)) return ok(what + ': the other tab can play it too', false);
  const second = run.end(make.plan, make.own);
  const hand = (c, q) => (make.own ? c.own.finish(q.r, q.facts) : c.finish(q.r));
  const took = hand(b, second);
  const held = mem[K.KEYS.rookie];
  const again = hand(a, first);
  const after = K.parse(mem[K.KEYS.rookie]);
  ok(what + ': the tab that finishes first counts', !!took && after.people.captain.st.games === before.people.captain.st.games + 1);
  ok(what + ': the other one is refused and nothing moves', again === null && mem[K.KEYS.rookie] === held, !!again);
}
{
  // A new career in storage for the story, so there is a fixture left to play.
  const fresh = {};
  P.career({ seed: 4, slot: 'rookie', store: fresh, wins: 1 }).start();
  const keep = store[K.KEYS.rookie];
  store[K.KEYS.rookie] = fresh[K.KEYS.rookie];
  const story = (c) => (story.plan = c.begin());
  twoTabs('story match', story);
  store[K.KEYS.rookie] = keep;
}
{
  const scout = (c) => {
    if (!c.view().scouting) c.target(c.missions().find((q) => q.state === 'open').star.id);
    return (scout.plan = c.begin({ scout: true }));
  };
  twoTabs('scouting match', scout);
}

// ---------------------------------------------------------------- the captain
{
  rookie.reload();
  const c = rookie.c();
  const FS = rookie.FS;
  if (!rookie.raw().captainOpen) rookie.play({ steps: 60, until: () => rookie.raw().captainOpen });
  const place = () => {
    const p = rookie.raw().people.captain;
    return { xp: p.xp, st: p.st, cups: p.cups, marks: p.marks };
  };
  const ana = P.design(FS, 'ANA', 1);
  const beto = P.design(FS, 'BETO', 2);
  const was = place();
  const got = () => J(rookie.raw().titles.got);
  rookie.c().captain(ana);
  const mine = got();
  const anaWho = rookie.c().view().team.captain.who;
  rookie.c().captain(beto);
  rookie.c().captain(ana);
  rookie.c().captain(ana);
  ok('swapping the captain keeps the place: level, numbers, trophies and moments', same(place(), was), [was, place()]);
  ok('the same Legend again is the same person', rookie.c().view().team.captain.who === anaWho);
  ok('nobody loses a nickname to the swapping', superset(keys(JSON.parse(got())), keys(JSON.parse(mine))), [mine, got()]);
  const edited = Object.assign({}, ana, { n: 'ANITA', stats: Object.assign({}, ana.stats) });
  rookie.c().captain(edited);
  ok('a Legend edited and brought back keeps the place and the nicknames', same(place(), was) && rookie.c().view().team.captain.who === anaWho);
  const held = store[K.KEYS.rookie];
  FS.Legends.store.list = [];
  FS.Legends.save();
  rookie.reload();
  ok('deleting the Legend from the shelf does not touch the career that has him', store[K.KEYS.rookie] === held && rookie.c().view().team.captain.n === 'ANITA');
}

// ---------------------------------------------------------------- a new career after an old one
{
  // A full album, so every reward of the album is there to be given.
  const run = P.career({ seed: 12, slot: 'rookie', store });
  const full = K.parse(store[K.KEYS.album]);
  for (const s of run.FS.STARS) full.stars[s.id] = full.stars[s.id] || { careers: ['old'], best: 3 };
  store[K.KEYS.album] = J(full);
  run.reload();
  const before = K.ledger(store);
  const other = classicOf();
  ok('a new career starts over the old one', run.c().start('barcelona', 'pulga'));
  const s = run.raw();
  const now = K.ledger(store);
  ok('the old one is put aside first', !!store[K.KEYS.aside]);
  ok('the album keeps every star and trophy', !K.lost(before.album, now.album).length, K.lost(before.album, now.album));
  ok('the Power Album keeps every card', superset(keys(now.powers.entries), keys(before.powers.entries)) && keys(before.powers.entries).every((k) => !before.powers.entries[k].foil || now.powers.entries[k].foil));
  ok('the nickname book keeps every name', !before.nicknames || !K.lost(before.nicknames, now.nicknames).length);
  ok('no badge, chemistry, memory, record or claim comes along', !s.badges.length && !keys(s.chem.you).length && !keys(s.chem.them).length && !s.past.matches.length && !s.past.miles.length && !s.meetings.length && s.totals.w + s.totals.l === 0 && !s.claimed.length && !s.past.deeds, [s.badges, s.claimed]);
  ok('nor a choice, a nickname or an earned move', Object.values(s.people).every((p) => !p.picks.length && !p.cups.length) && !keys(s.titles.got).length && keys(s.powers.got).every((id) => run.FS.MoveList.get(id).slot === 1), [s.titles.got, keys(s.powers.got)]);
  ok('the album rewards are there once: one champion pack, 40 XP each, one old friend', s.packs.length === 1 && s.packs[0].kind === 'champion' && Object.values(s.people).every((p) => p.xp === 40) && s.team.bench.join() === 'pulga', [s.packs.length, Object.values(s.people).map((p) => p.xp), s.team.bench]);
  for (let i = 0; i < 3; i++) run.reload();
  const t = run.raw();
  ok('and reloading gives none of them again', same([s.packs, s.people, s.claimed], [t.packs, t.people, t.claimed]));
  ok('the other place is not touched by any of it', classicOf() === other);
}

// ---------------------------------------------------------------- a full bench
{
  const mem = {};
  const run = P.career({ seed: 21, slot: 'rookie', store: mem, wins: 1 }).start();
  run.c().begin();
  const s = run.raw();
  const taken = s.team.out.concat(s.team.bench, s.rival.out, s.rival.bench, s.team.gk, s.rival.gk);
  const free = run.FS.STARS.filter((q) => q.pos !== 'gk' && !taken.includes(q.id)).map((q) => q.id);
  s.team.bench = free.slice(0, 6);
  for (const id of s.team.bench) s.people[id] = run.FS.CareerGrowth.fresh({ k: 'pack' });
  mem[K.KEYS.rookie] = J(s);
  run.reload();
  const star = free[6];
  run.FS.CareerScout.met = () => true;
  run.c().target(star);
  run.c().finish(run.end(run.c().begin({ scout: true }), false).r);
  const held = () => {
    const q = run.raw();
    return [q.team.bench.filter((k) => k === star).length, q.packs.filter((p) => p.how && p.offer.includes(star)).length];
  };
  ok('a star won with the bench full waits for a place, once', same(held(), [0, 1]), held());
  for (let i = 0; i < 3; i++) run.reload();
  ok('and still waits after reloading', same(held(), [0, 1]), held());
  const pack = run.raw().packs.find((p) => p.how);
  const gone = run.raw().team.bench[0];
  const xp = run.raw().people[gone].xp;
  run.c().choose(star, pack.id, gone);
  run.reload();
  ok('signed, he is on the bench once and no pack is left of him', same(held(), [1, 0]), held());
  ok('who made room keeps everything for coming back', run.raw().people[gone].xp === xp && !run.raw().team.bench.includes(gone));
}

// ---------------------------------------------------------------- levels and retraining
{
  const FS = K.device({}).FS;
  const G = FS.CareerGrowth.under('rookie');
  const rng = P.seeded(8);
  const differs = [];
  let builds = 0;
  for (const q of FS.STARS) {
    const base = FS.CareerRookie.star(q.id);
    for (let n = 0; n < 8; n++, builds++) {
      // Chosen at each level as it is reached.
      let early = G.fresh();
      for (let l = 1; l < G.MAX; l++) {
        early.xp = G.XP[l];
        const open = G.choice(early, base).options.filter((o) => !o.off);
        early = G.pick(early, base, open[Math.floor(rng() * open.length)].id);
      }
      // Trained again from nothing, all at once, with the same choices.
      let late = G.retrain(early);
      if (late.xp !== early.xp || G.pending(late) !== G.MAX - 1) differs.push([q.id, 'retrain lost a level']);
      for (const p of early.picks) late = G.pick(late, base, p.id) || (differs.push([q.id, 'not offered again', p]), late);
      const card = (p) => J(G.grow(base, p.picks, G.levelOf(p.xp).level));
      if (card(late) !== card(early) || G.reconcile(early, base).picks.length !== early.picks.length) differs.push([q.id, early.picks]);
    }
  }
  ok('the same choices give the same player whenever they are made (' + builds + ' builds), and none is taken back on loading', !differs.length, differs.slice(0, 3));
}

// ---------------------------------------------------------------- every home there is
{
  const homes = Object.keys(game().FS.Career.ORIGINS);
  const wrong = [];
  for (const home of homes) {
    for (const slot of ['classic', 'rookie']) {
      const mem = {};
      const run = P.career({ seed: 4, slot, origin: home, store: mem, wins: 1 }).start().play({ steps: 25 });
      const held = J(mem);
      const was = K.ledger(mem);
      for (let i = 0; i < 3; i++) run.reload();
      const c = run.raw().claimed;
      if (J(mem) !== held || K.lost(was, K.ledger(mem)).length || new Set(c).size !== c.length || !run.finishes) wrong.push([home, slot, run.finishes]);
    }
  }
  ok('every home, Classic and Rookie (' + homes.length + ' homes): matches count, claims once, reloads change nothing', !wrong.length, wrong);
}

// ---------------------------------------------------------------- opening each old save
for (const name of K.names()) {
  const q = K.get(name);
  const g = K.device(q.store);
  g.FS.CrewCareer.list(g.w.localStorage);
  if (!same(q.store, K.get(name).store)) ok(name + ': Bring Your Crew wrote to an old save', false);
}
ok('Bring Your Crew reads every old save and writes to none', true);

console.log(bad ? '\n' + bad + ' check(s) failed' : '\nall checks passed');
process.exitCode = bad ? 1 : 0;
