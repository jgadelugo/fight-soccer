'use strict';
// Whole careers played through the real engine with made-up full times, for
// tools/compat-progress.js. Not a check itself.
// The same seed is the same career, so one played in one sitting and one reloaded before
// every step must leave the very same text behind.
//   const P = require('./compat-progress-kit.js');
//   const run = P.career({ seed: 3, slot: 'rookie', origin: 'brazil', reload: false });
//   run.play({ steps: 2000, until: (v) => ..., after: (what, before, run) => ... });
//   run.store     // what is in storage
const game = require('./headless.js');
const K = require('./compatkit.js');

const seeded = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const DAY = 20450;

// A Legend of the player's own, as the Forge would leave it.
const design = (FS, n, i) => {
  const l = FS.Legends.fresh();
  l.n = n;
  l.num = 2 + (i || 0);
  l.lid = 'lmade' + (i || 0) + 'xyz';
  return l;
};

function career(o) {
  o = Object.assign({ seed: 1, slot: 'rookie', origin: 'barcelona', wins: 0.7, store: {} }, o);
  const w = game({ store: o.store, console: o.console });
  const FS = w.FS;
  // Nothing may depend on the day the check is run, or on dice nobody seeded.
  if (FS.CareerHistory) FS.CareerHistory.today = () => DAY;
  const M = require('vm').runInContext('Math', w);
  const run = { w, FS, store: o.store, o, finishes: 0, steps: 0, seen: {}, log: [] };
  const rng = seeded(o.seed * 7919 + 13); // what the player does
  const dice = seeded(o.seed * 104729 + 7); // what the career draws
  M.random = seeded(o.seed * 31 + 5);
  const int = (n) => Math.floor(rng() * n);
  const pick = (a) => a[int(a.length)];
  const chance = (p) => rng() < p;
  run.rng = rng;
  run.pick = pick;

  const fresh = () => {
    const c = FS.Career.create({ slot: o.slot, storage: w.localStorage, random: dice });
    c.how = c.load();
    return c;
  };
  let c = fresh();
  run.c = () => c;
  run.reload = () => (c = fresh());
  run.raw = () => K.parse(o.store[K.KEYS[o.slot]]);

  // ---------------------------------------------------------------- one match
  const did = (q) => {
    const n = (p, most) => (chance(p) ? 1 + int(most) : 0);
    const gk = q.pos === 'gk';
    q.goals = gk ? n(0.05, 1) : n(0.45, 4);
    q.assists = n(0.35, 3);
    q.saves = gk ? n(0.8, 7) : 0;
    q.steals = n(0.6, 5);
    q.blocks = n(0.4, 3);
    q.fights = n(0.3, 2);
    q.shots = q.goals + n(0.4, 3);
    q.skills = n(0.5, 4);
    q.specials = n(0.4, 2);
    q.specialGoals = q.specials && q.goals ? n(0.4, 1) : 0;
    q.touches = 4 + int(20);
    q.winner = chance(0.1) ? 1 : 0;
  };
  // Makes up what was done, on top of the report a real match object gives.
  function embroider(r, plan) {
    const mine = r.report.players.filter((q) => q.team === 0);
    for (const q of r.report.players) did(q);
    const goals = [];
    const score = [0, 0];
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < r.score[t]; i++) {
        const side = r.report.players.filter((q) => q.team === t && q.pos !== 'gk');
        const who = pick(side);
        score[t]++;
        goals.push({ team: t, key: who.key, assist: chance(0.5) ? pick(side.filter((q) => q !== who)).key : null, own: false, clock: 10 + int(80), special: chance(0.2), green: chance(0.2), chip: false, volley: false, bici: chance(0.25), score: score.slice() });
      }
    }
    r.report.goals = goals;
    r.report.potm = { team: chance(0.7) ? 0 : 1, key: pick(mine).key };
    r.report.trailed = int(3);
    r.report.late = chance(0.3);
    const sides = plan.sides.map((s) => [s.gk, 'captain'].concat(s.out));
    r.moves = [];
    for (let t = 0; t < 2; t++) {
      for (const key of sides[t]) {
        const all = FS.MoveList.of(key);
        if (!all.length || !chance(0.85)) continue;
        let id = all[0].id;
        if (t === 0 && plan.rookie !== false) {
          const p = c.powers(key);
          if (p) id = p.equipped;
        }
        const uses = 1 + int(5);
        r.moves.push({ team: t, key, id, uses, good: int(uses + 1), goals: int(2), assists: int(2), saves: int(3), wins: int(2), feat: int(3), target: int(3), recoveries: int(3), tags: [pick(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])], evo: (plan.sides[t].up || {})[key] ? ((plan.sides[t].up[key].find((q) => q.l === 5) || {}).id || null) : null });
      }
    }
    return r;
  }
  // A match that has been begun, taken to a full time nobody played.
  run.end = (plan, own) => {
    const ch = FS.CareerChapters.get(plan.chapter);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    if (!m) throw new Error('the match would not start: ' + plan.title);
    if (own === undefined) own = !!ch && FS.CareerChapters.runsItself(ch);
    if (own && ch.dress) ch.dress(m, plan);
    const won = chance(o.wins);
    const a = 1 + int(4);
    const b = int(a);
    m.score = won ? [a, b] : [b, a];
    if (chance(0.15)) {
      const even = int(3);
      m.score = [even, even];
      m.pens = { team: 0, n: won ? [4, 3] : [3, 4], m: [[1, 1, 0, 1, 0], [1, 0, 1, 0, 0]], t: 0, p: null, res: '' };
    }
    m.endMatch();
    m.done = true;
    const r = embroider(FS.CareerMatch.result(m), plan);
    const facts = own ? ch.report(m) : null;
    FS.CareerMatch.end();
    return { r, facts, own };
  };

  // ---------------------------------------------------------------- one step
  // Something that waits between two matches, or null when nothing does.
  function chore(v) {
    const must = v.stage === 'pack';
    if (v.pack && (must || chance(0.7))) {
      if (!v.pack.offer) return ['theme', () => c.theme(v.pack.id, pick(v.pack.themes).id)];
      const card = pick(v.pack.offer);
      const leaves = v.team.full ? pick(v.team.bench).id : undefined;
      return ['choose', () => c.choose(card.id, v.pack.id, leaves)];
    }
    if (v.stage === 'captain' || (v.captain.unlocked && chance(0.02))) {
      const r = rng();
      const offer = v.captain.offers.length ? pick(v.captain.offers) : null;
      const who = r < 0.3 ? null : r < 0.5 && offer ? offer.id : design(FS, pick(['ANA', 'BETO', 'CHELA', 'ÑOÑO']), int(3));
      return ['captain', () => c.captain(who)];
    }
    if (v.training.length && chance(0.75)) {
      const key = pick(v.training);
      const got = c.choice(key);
      return ['train ' + key, () => c.train(key, pick(got.options.filter((q) => !q.off)).id)];
    }
    if (v.chapter.own && chance(0.8)) {
      const id = v.chapter.id;
      const own = c.own.view(id);
      if (own && own.offer && own.offer.cards) {
        const card = chance(0.7) ? pick(own.offer.cards) : null;
        return ['act sign', () => c.own.act(id, card ? { a: 'sign', id: card.id } : { a: 'walk' })];
      }
      if (id === 'par' && own && own.at >= 1 && own.look && !own.look.id) return ['act dress', () => c.own.act(id, { a: 'dress', id: 'feet' })];
      if (id === 'par' && own && own.at === 7 && own.atelier && !own.atelier.sewn) return ['act sew', () => c.own.act(id, { a: 'sew', cloth: 'bell', cut: 0, wear: true })];
    }
    return null;
  }
  // Something a player may do when nothing has to be done.
  function whim(v) {
    const four = ['captain', v.team.gk.id].concat(v.team.out.map((q) => q.id));
    const all = four.concat(v.team.bench.map((q) => q.id));
    const list = [
      ['lineup', () => {
        const outs = v.team.out.concat(v.team.bench).filter((q) => q.pos !== 'gk').map((q) => q.id);
        const keepers = [v.team.gk].concat(v.team.bench.filter((q) => q.pos === 'gk')).map((q) => q.id);
        const a = pick(outs);
        return c.lineup({ gk: pick(keepers), out: [a, pick(outs.filter((k) => k !== a))] });
      }],
      ['retrain', () => c.retrain(pick(all))],
      ['equip', () => {
        const key = pick(all);
        const p = c.powers(key);
        return p && c.equip(key, pick(p.moves.filter((m) => m.state !== 'locked')).id);
      }],
      ['nickname', () => {
        const key = pick(all);
        const t = c.titles(key);
        const open = t && t.list.filter((q) => q.state !== 'locked');
        return open && open.length && c.title(key, chance(0.2) ? null : pick(open).id);
      }],
      ['manners', () => c.behave({ voice: pick([...FS.Legends.VOICES, null]), cel: pick([...FS.Legends.VOICES, null]) })],
      ['emblem', () => {
        const e = c.emblems();
        return e.length && c.wear(chance(0.8) ? pick(e).id : null);
      }],
      ['scouting', () => {
        const free = c.missions().filter((q) => q.state === 'open');
        return free.length && c.target(chance(0.9) ? pick(free).star.id : null);
      }],
      ['stake', () => {
        const r = c.rivalry();
        return r.challenge && r.challenge.kind === 'stake' && r.stakes.length && c.stake(pick(r.stakes).id);
      }],
      ['lead', () => {
        const q = c.chem.view().pairs.find((p) => p.duo);
        return q && c.chem.lead(q.key);
      }],
      ['drop', () => v.team.bench.length > 2 && c.drop(pick(v.team.bench).id)],
      ['travel', () => {
        const open = v.chapters.filter((q) => q.state !== 'locked');
        return c.travel(pick(open).id);
      }],
    ];
    return pick(list);
  }
  // The match to play from where the career stands: [name, begin].
  function match(v) {
    const id = v.chapter.id;
    if (chance(0.08)) return ['scout', () => c.begin({ scout: true })];
    if (chance(0.08) && v.rivalry.challenge) return ['challenge', () => c.begin({ challenge: true })];
    if (v.stage === 'cleared') {
      // Whichever of those open: the Tour before Venezuela, or after.
      const next = v.chapters.filter((q) => q.state === 'open');
      if (next.length && chance(0.7)) return ['travel', null, () => c.travel(pick(next).id)];
      const done = v.chapters.filter((q) => q.state !== 'locked' && q.id !== id);
      if (done.length && chance(0.3)) return ['travel', null, () => c.travel(pick(done).id)];
    }
    if (v.chapter.own) {
      const own = c.own.view(id);
      const fork = own && own.stage === 'post' ? (own.posts || []).filter((q) => q.state === 'open') : [];
      const again = v.summary && v.summary.replay;
      if (again) return ['replay', () => c.own.begin(id, { e: again.e, leg: again.leg })];
      if (fork.length) return ['match', () => c.own.begin(id, { e: pick(fork).e })];
      return ['match', () => c.own.begin(id, {})];
    }
    const played = v.fixtures.filter((q) => q.state === 'done');
    if (played.length && (v.stage === 'cleared' || chance(0.05))) {
      const fx = pick(played);
      return ['replay', () => c.begin({ fx: fx.id })];
    }
    return ['match', () => c.begin(v.fixture.coach && chance(0.5) ? { coached: true } : undefined)];
  }

  run.start = () => {
    if (!c.start(o.origin)) throw new Error('no start');
    return run;
  };
  // One step: { what, out, plan } or null when the step did nothing.
  run.step = () => {
    if (o.reload) run.reload();
    const v = c.view();
    let s = chore(v);
    if (!s && chance(0.25)) s = whim(v);
    if (s) {
      const out = s[1]();
      return { what: s[0], out };
    }
    const m = match(v);
    if (m[2]) return { what: m[0], out: m[2]() };
    const own = v.chapter.own && m[0] !== 'scout' && m[0] !== 'challenge';
    const plan = m[1]();
    if (!plan) return { what: m[0] + ' refused', out: null };
    if (chance(0.06)) {
      const before = o.store[K.KEYS[o.slot]];
      // Left half way: quit, or the page reloaded under it.
      if (chance(0.5)) c.quit(plan.attempt);
      else {
        const played = run.end(plan, own);
        run.reload();
        const out = played.own ? c.own.finish(played.r, played.facts) : c.finish(played.r);
        if (out !== null) throw new Error('a result was taken after a reload');
      }
      return { what: 'abandoned ' + m[0], out: true, abandoned: true, begun: before, plan };
    }
    const played = run.end(plan, own);
    const hand = () => (played.own ? c.own.finish(played.r, played.facts) : c.finish(played.r));
    const before = run.raw();
    const out = hand();
    if (!out) return { what: m[0] + ' not counted', out: null, plan };
    run.finishes++;
    return { what: m[0], out, plan, result: played.r, before, again: hand };
  };
  // o: { steps, until(view), after(step, run) }
  run.play = (q) => {
    for (let i = 0; i < q.steps; i++) {
      run.steps++;
      const s = run.step();
      run.log.push(s.what);
      run.seen[s.what.split(' ')[0]] = (run.seen[s.what.split(' ')[0]] || 0) + 1;
      if (q.after) q.after(s, run);
      if (q.until && q.until(c.view(), run)) break;
    }
    return run;
  };
  return run;
}

module.exports = { career, seeded, design, DAY };
