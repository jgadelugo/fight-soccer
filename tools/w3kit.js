'use strict';
// Whole Rookie careers played by the computer, for the Wave 3A checks and measurements.
// Everything is real: the career, its rewards, the matches. Not a check itself.
//   const K = require('./w3kit.js');
//   const g = K.open({ seed: 7, store: mem });           // the game; the same seed, the same career
//   const run = K.career(g, { style: 'passing' });       // starts one, or goes on with the one in store
//   run.until((v) => v.chapter.id === 'par');            // plays until that is true of c.view()
//   run.log                                              // one line for every match, see line() below
//   K.pool(__filename, jobs).then((all) => ...)          // jobs shared out over several threads
//   K.serve(fn)                                          // in that file: what a thread does with a job
// opts of career:
//   origin     'barcelona'...          style   a name out of K.STYLES, or (view, what) => a name
//   scouting   0..1, how often he scouts before a story match (never by default)
//   dares      true: takes a challenge as soon as there is one
//   lineup     'regulars' (default: whoever starts keeps starting) or 'suggested'
//   captain    a Legend, when he may bring his own
//   play       (m, what) => { style, each }, the last word on one match
//   help       false: turns the coached try down (it is taken by default when offered)
const path = require('path');
const vm = require('vm');
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const headless = require('./headless.js');

const seeded = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// What a player here leaves to chance: the dice of the match being played, never node's own,
// so that the same seed is the same career.
let chance = Math.random;
function open(o) {
  o = o || {};
  const store = o.store || {};
  const w = headless({ store, console: o.console });
  const g = { w, FS: w.FS, store, seed: o.seed === undefined ? 1 : o.seed };
  g.dice = (n) => {
    chance = seeded(n ^ 0x5bd1e995);
    return (vm.runInContext('Math', w).random = seeded(n));
  };
  g.dice(g.seed);
  return g;
}

// ---------------------------------------------------------------- how somebody plays
// d: on top of the 'normal' computer. hook(m, p, dt, D): before each step of one of yours
// with the ball; true when it has done something. home: where he stands without it.
const pass = (rate, room) => (m, p, dt) => {
  if (p.charging || p.trick || p.carryT < 0.25 || chance() > rate * dt) return false;
  const g = m.goal(1 - p.team);
  if (room && Math.hypot(g.x - p.x, g.cy - p.y) < room) return false;
  const to = m.bestPass(p);
  if (to) m.pass(p, to);
  return !!to;
};
const STYLES = {
  beginner: { base: 'beginner' },
  easy: { base: 'easy' },
  normal: { base: 'normal' },
  strong: { base: 'hard' },
  // Finds the free one, again and again.
  passing: { base: 'normal', d: { punch: 0.05, shootR: 300 }, hook: pass(3, 210) },
  // Passes to get a better shot and takes it: how somebody who likes passing really plays.
  combine: { base: 'normal', d: { punch: 0.05 }, hook: (m, p, dt) => {
    if (p.charging || p.trick || p.carryT < 0.25) return false;
    const g = m.goal(1 - p.team);
    const far = (q) => Math.hypot(g.x - q.x, g.cy - q.y);
    const pressed = m.players.some((o) => o.team !== p.team && o.role !== 'gk' && o.state === 'free' && Math.hypot(o.x - p.x, o.y - p.y) < 90);
    if (chance() > (pressed ? 5 : 1.5) * dt) return false;
    const to = m.bestPass(p);
    // Forward to somebody closer, or out of trouble: never back just to keep it.
    if (!to || (far(to) > far(p) - 90 && !(pressed && far(to) < far(p) + 60))) return false;
    m.pass(p, to);
    return true;
  } },
  // Hits first.
  brawling: { base: 'normal', d: { punch: 1.6, tackle: 0.7 } },
  // Stays back, wins it clean, never throws a punch.
  defensive: { base: 'normal', d: { punch: 0, tackle: 2, shootR: 380 }, home: -150 },
  // Shoots from anywhere.
  long: { base: 'normal', d: { shootR: 680, punch: 0.05 } },
  // Never lets go of it.
  carry: { base: 'normal', d: { punch: 0.05, shootR: 260 }, never: true },
  // Keeps the ball and waits: long spells, few shots.
  patient: { base: 'normal', d: { punch: 0, shootR: 260, dec: 0.5 }, hook: pass(1.6, 240) },
};

// Both sides to the computer. Yours as `style` says, the other at the match's own.
function drive(FS, m, style) {
  const S = typeof style === 'object' ? style : STYLES[style || 'normal'];
  if (!S) throw new Error('no style called ' + style);
  const mine = Object.assign({}, FS.DIFF[S.base], S.d);
  for (const s of m.seats) s.ctrl = null;
  m.seats.length = 0;
  m.teams[0].human = null;
  const as = (p, f) => {
    const theirs = m.diff;
    if (p.team === 0) m.diff = mine;
    try {
      return f();
    } finally {
      m.diff = theirs;
    }
  };
  for (const name of ['speedOf', 'aiOutfield', 'aiKeeper', 'aiPen']) {
    const real = m[name];
    m[name] = function (p, ...rest) {
      return as(p, () => real.call(this, p, ...rest));
    };
  }
  const plan = m.duelPlan;
  m.duelPlan = function (s, p) {
    as(p, () => plan.call(this, s, p));
  };
  const carrier = m.aiCarrier;
  m.aiCarrier = function (p, dt, D) {
    if (p.team === 0 && S.hook && S.hook(this, p, dt, D)) return undefined;
    return carrier.call(this, p, dt, D);
  };
  if (S.never) {
    const best = m.bestPass;
    m.bestPass = function (p) {
      return p.team === 0 ? null : best.call(this, p);
    };
  }
  if (S.home) {
    const home = m.homeTarget;
    m.homeTarget = function (p, has) {
      const t = home.call(this, p, has);
      if (p.team === 0 && !has) t.x = Math.max(120, t.x + S.home);
      return t;
    };
  }
  return m;
}
// The game itself runs at 120 steps a second. 60 is twice as fast to play and comes out
// close enough to compare two things; W3_STEP=120 for the real thing.
const STEP = 1 / (Number(process.env.W3_STEP) || 60);
function play(m, each) {
  for (let i = 0; i < 900 / STEP && !m.done; i++) {
    m.update(STEP);
    if (each) each(m, i);
  }
  return m.done;
}

// ---------------------------------------------------------------- a career
function career(g, opts) {
  const o = Object.assign({ origin: 'barcelona', style: 'normal', scouting: 0, lineup: 'regulars' }, opts);
  const { FS, w } = g;
  const rng = seeded(g.seed * 7919 + 13); // his own choices, apart from the match dice
  const c = FS.Career.create({ slot: 'rookie', storage: w.localStorage, random: seeded(g.seed * 104729 + 7) });
  if (c.load() !== 'ok' && !c.start(o.origin)) throw new Error('no career');
  const run = { c, g, log: [], opts: o };
  const v = () => c.view();
  const state = () => JSON.parse(g.store[FS.CareerSave.ROOKIE]);
  run.view = v;
  run.state = state;
  let level = {}; // of everybody, before the match being told
  const people = () => {
    const s = state();
    return ['captain', s.team.gk].concat(s.team.out, s.team.bench).reduce((q, k) => ((q[k] = s.people[k].xp), q), {});
  };

  // Everything between two matches. true when it did something.
  function chores() {
    const q = v();
    if (q.packs) {
      const p = q.pack;
      if (!p.offer) return c.theme(p.id, p.themes[Math.floor(rng() * p.themes.length)].id);
      const best = p.offer.slice().sort((a, b) => b.ovr - a.ovr)[0];
      const weak = q.team.bench.slice().sort((a, b) => a.ovr - b.ovr)[0];
      if (c.choose(best.id, p.id, p.kind !== 'training' && q.team.full ? weak.id : undefined)) return true;
      throw new Error('a pack nobody can open: ' + p.kind);
    }
    if (q.stage === 'captain') return c.captain(o.captain || null);
    for (const k of q.training) {
      const ch = c.choice(k);
      const open = ch.options.filter((x) => !x.off);
      if (!c.train(k, open[Math.floor(rng() * open.length)].id)) throw new Error('cannot train ' + k);
      return true;
    }
    if (o.lineup === 'suggested') {
      const t = q.team;
      const now = [t.gk.id].concat(t.out.map((x) => x.id)).join();
      if ([t.suggested.gk].concat(t.suggested.out).join() !== now && c.lineup(t.suggested)) return true;
    }
    return false;
  }
  // What a chapter's own screens ask for.
  function errands(id) {
    const q = c.own.view(id);
    if (!q) throw new Error('the chapter ' + id + ' cannot be read');
    if (q.offer && q.offer.cards) return c.own.act(id, { a: 'sign', id: q.offer.cards[0].id }) || c.own.act(id, { a: 'walk' });
    if (id === 'par' && q.at >= 1 && !q.look.id) return c.own.act(id, { a: 'dress', id: 'feet' });
    if (id === 'par' && q.at === 7 && q.atelier && !q.atelier.sewn) return c.own.act(id, { a: 'sew', cloth: 'bell', cut: 0, wear: true });
    return false;
  }
  run.chores = () => {
    let any = false;
    for (let i = 0; i < 200; i++) {
      if (chores()) any = true;
      else if (v().chapter.own && v().stage === 'match' && errands(v().chapter.id)) any = true;
      else return any;
    }
    throw new Error('never done: ' + v().stage);
  };

  // One match. what: { scout }, { challenge }, { fx }, { e, leg } or nothing for the next one.
  run.match = function (what) {
    const q = v();
    const own = q.chapter.own && !(what && (what.scout || what.challenge));
    const ask = Object.assign({}, what);
    if (!own && !what && q.fixture.coach && o.help !== false) ask.coached = true;
    const plan = own ? c.own.begin(q.chapter.id, ask) : c.begin(ask);
    if (!plan) return null;
    const before = people();
    level = before;
    g.dice(g.seed * 1000003 + run.log.length * 7907 + 1);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    if (!m) throw new Error('the match would not start: ' + plan.title);
    const ch = FS.CareerChapters.get(plan.chapter);
    // A told chapter dresses its own fixtures only, as js/road.js does it.
    if (ch.dress && (own || (ch.fixtures || []).some((f) => f.id === plan.fixture))) ch.dress(m, plan);
    const say = (o.play && o.play(m, { plan, view: q })) || {};
    const style = say.style || (typeof o.style === 'function' ? o.style(q, plan) : o.style);
    drive(FS, m, style);
    if (!play(m, say.each)) throw new Error('never finished: ' + plan.title);
    const r = FS.CareerMatch.result(m);
    FS.CareerMatch.end();
    const got = own ? c.own.finish(r, ch.report(m)) : c.finish(r);
    if (!got) throw new Error('did not count: ' + plan.title);
    const l = line(plan, r, got, style, what, before, people());
    run.log.push(l);
    if (o.each) o.each(l, { plan, r, got, m });
    return l;
  };
  // { ch, fx, kind, foe, won, score, pens, replay, tactic, style, four, xp: { who: all of it },
  //   from: { who: the match's own part }, before: { who: XP }, after }
  function line(plan, r, got, style, what, before, after) {
    const xp = {};
    const from = {};
    for (const q of got.gains) {
      xp[q.card.key] = q.gained;
      from[q.card.key] = q.parts.filter((p) => p.text !== 'Reward').reduce((a, p) => a + p.n, 0);
    }
    return {
      ch: plan.chapter, fx: plan.fixture, kind: plan.kind, foe: plan.foe === 'rival' || plan.kind === 'rival' || plan.kind === 'derby' ? 'rival' : 'local', won: r.winner === 0, score: r.score, pens: r.pens, replay: !!plan.replay,
      coached: !!plan.coached, tactic: plan.tactic ? plan.tactic.id : null, difficulty: plan.difficulty, style: typeof style === 'string' ? style : 'custom', what: what || null,
      four: Object.keys(xp), xp, from, before, after, report: r.report, chem: got.chem, habits: r.habits || null, goals: (got.goals || []).filter((q) => q.fresh).length,
      heat: got.rivalry ? got.rivalry.after : null,
    };
  }

  // Everything up to and including one match, or the trip to the next city. false when there
  // is nothing left to play.
  run.next = function () {
    run.chores();
    const q = v();
    if (q.stage === 'cleared') {
      const on = q.chapters.find((x) => x.state === 'open');
      if (!on) return false;
      return c.travel(on.id); // the first match there is the next step
    }
    if (o.dares && q.rivalry.challenge && q.rivalry.challenge.kind !== 'stake' && run.match({ challenge: true })) return true;
    if (o.scouting && rng() < o.scouting) {
      if (!q.scouting) {
        const free = c.missions().filter((x) => x.state === 'open');
        if (free.length && !q.team.full) c.target(free[Math.floor(rng() * free.length)].star.id);
      }
      if (v().scouting && run.match({ scout: true })) run.chores();
    }
    if (!run.match()) throw new Error('no match to play in ' + q.chapter.id + ' ' + q.stage);
    return true;
  };
  // stop(view, run) is asked between matches. false when the road ended first.
  run.until = function (stop, max) {
    for (let i = 0; i < (max || 200); i++) {
      run.chores();
      if (stop(v(), run)) return true;
      if (!run.next()) return stop(v(), run);
    }
    throw new Error('still going after ' + (max || 200) + ' matches');
  };
  return run;
}

// ---------------------------------------------------------------- numbers
const sorted = (a) => a.slice().sort((x, y) => x - y);
const at = (a, q) => { const s = sorted(a); if (!s.length) return NaN; const i = (s.length - 1) * q; const lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const spread = (a) => ({ n: a.length, median: at(a, 0.5), lo: at(a, 0.1), hi: at(a, 0.9), mean: a.reduce((x, y) => x + y, 0) / (a.length || 1) });

// ---------------------------------------------------------------- several threads
// Every job on its own; the answers in the order of the jobs. file has to call serve().
function pool(file, jobs, threads) {
  const n = Math.min(jobs.length, threads || Math.max(1, Math.min(6, os.cpus().length - 2)));
  const out = new Array(jobs.length);
  let next = 0;
  return Promise.all(Array.from({ length: n }, () => new Promise((done, fail) => {
    const t = new Worker(path.resolve(file), { workerData: { w3: true } });
    const give = () => (next < jobs.length ? t.postMessage({ i: next, job: jobs[next++] }) : t.postMessage(null));
    t.on('message', (msg) => {
      if (msg.error) { fail(new Error(msg.error)); t.terminate(); return; }
      out[msg.i] = msg.got;
      give();
    });
    t.on('error', fail);
    t.on('exit', done);
    give();
  }))).then(() => out);
}
// true in a thread: that file has nothing else to do then.
function serve(fn) {
  if (isMainThread || !workerData || !workerData.w3) return false;
  parentPort.on('message', (msg) => {
    if (!msg) return parentPort.close();
    try {
      parentPort.postMessage({ i: msg.i, got: JSON.parse(JSON.stringify(fn(msg.job))) });
    } catch (e) {
      parentPort.postMessage({ error: e.stack || String(e) });
    }
  });
  return true;
}

module.exports = { open, career, drive, play, seeded, STYLES, spread, pool, serve };
