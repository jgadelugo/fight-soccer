'use strict';
// The rival's plan: what they learn (js/rivaltrack.js), what they answer
// (js/careerrival.js), how it plays (js/rivalplan.js) and that a career keeps to it.
//   node tools/tacticcheck.js
const fs = require('fs');
const path = require('path');
const K = require('./w3kit.js');
const game = require('./headless.js');
const balance = require('./tacticbalance.js');

const J = JSON.stringify;
const clone = (v) => JSON.parse(J(v));
const IDS = ['receiver', 'press', 'distance', 'deep', 'move', 'lane'];
const quiet = { log() {}, warn() {}, error() {} };
const careers = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'w3careers.json'), 'utf8'));

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + J(more)));
}

// A match's habits, nothing done but what is said.
const habits = (o) => Object.assign({ v: 1, goals: 0, assisted: 0, shots: 0, long: 0, longGoals: 0, breaks: 0, fights: 0, specials: 0, by: {} }, o);
// Habits that show each plan, one match of two like it.
const SHOW = {
  receiver: habits({ goals: 3, assisted: 2, shots: 7 }),
  press: habits({ goals: 1, shots: 12, long: 7, longGoals: 1 }),
  distance: habits({ shots: 6, fights: 4 }),
  deep: habits({ goals: 3, shots: 6, breaks: 2 }),
  move: habits({ goals: 1, shots: 6, specials: 3 }),
  lane: habits({ goals: 3, shots: 7, by: { rei: 3 } }),
};
const meeting = (h) => ({ ch: 'rio', fx: 'rematch', seq: 1, won: true, score: [2, 1], habits: h });
const question = (a, b, o) =>
  Object.assign({ key: 'bue:uninvited', seed: 'c:bue', team: { captain: 'chancla', gk: 'dibu', out: ['capitano', 'tarzan'] }, levels: { captain: 5, dibu: 5, capitano: 5, tarzan: 5 }, meetings: [a, b].filter((h) => h !== undefined).map(meeting) }, o);

// ------------------------------------------------------------ what they answer
function answers() {
  const w = game({ console: quiet });
  const FS = w.FS;
  const R = FS.CareerRival;
  const T = FS.RivalTrack;
  const ask = (a, b, o) => R.plan(question(a, b, o));

  for (const id of IDS) {
    const q = question(SHOW[id], SHOW[id]);
    const before = J(q);
    const p = R.plan(q);
    ok(id + ': two matches of it give that plan', !!p && p.id === id && p.facts.games === 2 && R.planOk(p), p);
    ok(id + ': the same question, the same plan, nothing changed', J(p) === J(R.plan(q)) && J(q) === before);
    ok(id + ': the habits of the example are sound, and small', T.sound(SHOW[id]) && J(SHOW[id]).length < 400);
    ok(id + ': one match of it is not enough', ask(SHOW[id]) === null && ask(habits({}), SHOW[id]) === null, ask(SHOW[id]));
  }
  ok('one very clear match is', (ask(habits({ fights: 9 })) || {}).id === 'distance' && ask(habits({ fights: 9 })).facts.games === 1);
  ok('an old save says nothing', ask(null, null) === null && R.plan(question()) === null);
  ok('a quiet match says nothing', ask(habits({ goals: 1, shots: 4 }), habits({ goals: 1, shots: 5 })) === null);
  ok('two habits at once are no habit', ask(habits({ goals: 3, assisted: 2, fights: 4 }), habits({ goals: 3, assisted: 2, fights: 4 })) === null);
  ok('a part of a big score is no habit', ask(habits({ goals: 6, assisted: 2, shots: 12 }), habits({ goals: 6, assisted: 1, shots: 12 })) === null);
  ok('one star and then another is nobody', ask(habits({ goals: 3, by: { rei: 3 } }), habits({ goals: 3, by: { bicho: 3 } })) === null);

  const junk = [null, undefined, 0, -1, 'x', [], {}, true, NaN];
  ok('junk for a question', junk.every((v) => R.plan(v) === null));
  ok('junk for meetings and habits', junk.every((v) => R.plan(question(SHOW.receiver, SHOW.receiver, { meetings: v })) === null && R.plan(question(SHOW.receiver, SHOW.receiver, { meetings: [v, v] })) === null));
  const bent = [];
  // Nothing is a fine count and an empty list of scorers is fine: everything else is not.
  for (const k of Object.keys(SHOW.receiver)) for (const v of junk.concat(1.5, 1e9, 100, '2')) if (v !== (k === 'by' ? undefined : 0) && !(k === 'by' && J(v) === '{}')) bent.push(Object.assign(clone(SHOW.receiver), { [k]: v }));
  bent.push(
    habits({ goals: 1, assisted: 2 }),
    habits({ goals: 1, breaks: 2 }),
    habits({ shots: 1, long: 2 }),
    habits({ goals: 1, by: { rei: 2 } }),
    habits({ goals: 3, by: { constructor: 3 } }),
    habits({ goals: 3, by: { prototype: 3 } }),
    habits({ goals: 3, by: { 'Not A Key': 3 } }),
    habits({ goals: 3, by: [3] }),
    habits({ goals: 9, by: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1 } }),
    Object.assign(habits({}), { extra: 1 }),
    Object.assign(habits({}), { v: 2 }),
    JSON.parse('{"v":1,"goals":3,"assisted":0,"shots":3,"long":0,"longGoals":0,"breaks":0,"fights":0,"specials":0,"by":{"__proto__":3}}')
  );
  const trap = {};
  Object.defineProperty(trap, 'v', { enumerable: true, get() { throw new Error('no'); } });
  bent.push(trap, Object.create({ v: 1 }));
  const wrong = bent.filter((h) => T.sound(h));
  ok('bent habits are turned down (' + bent.length + ')', !wrong.length, wrong.slice(0, 3));
  const said = w.console.error;
  ok('and never throw', bent.every((h) => R.plan(question(h, h)) === null) && said === w.console.error);

  // planOk: everything R.plan makes, and nothing changed by hand.
  const tampered = [];
  for (const id of IDS) {
    const p = ask(SHOW[id], SHOW[id]);
    const set = (f) => {
      const q = clone(p);
      f(q);
      tampered.push([id, q]);
    };
    set((q) => (q.v = 2));
    set((q) => (q.id = 'speed'));
    set((q) => (q.id = '__proto__'));
    set((q) => (q.rating = 99));
    set((q) => delete q.swap);
    set((q) => (q.facts = null));
    set((q) => (q.facts.n = 1e9));
    set((q) => (q.facts.n = '3'));
    set((q) => (q.facts.games = 3));
    set((q) => (q.facts.speed = 2));
    set((q) => (q.swap = { key: 'capitano', id: 'capitano.wall' }));
    set((q) => (q.swap = { key: 'tarzan', id: 'capitano.sweep' }));
    set((q) => (q.swap = { key: 'capitano', id: 'capitano.sweep', speed: 2 }));
    set((q) => (q.target = 'nobody'));
    set((q) => (q.target = 'constructor'));
    set((q) => (q.target = 'dibu'));
  }
  const taken = tampered.filter(([, q]) => R.planOk(q));
  ok('tampered plans are turned down (' + tampered.length + ')', !taken.length, taken.slice(0, 3));
  ok('junk is no plan', junk.every((v) => !R.planOk(v) && R.tell(v).id === ''));

  // Swaps, at every level, for every one of theirs who could be out there.
  const out = FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
  const keepers = FS.STARS.filter((s) => s.pos === 'gk').map((s) => s.id);
  let swaps = 0;
  let none = 0;
  const illegal = [];
  for (let level = 1; level <= 10; level++) {
    for (let i = 0; i < out.length; i++) {
      const two = [out[i], out[(i + 1) % out.length]];
      const gk = keepers[i % keepers.length];
      const levels = { captain: level, [gk]: level, [two[0]]: level, [two[1]]: level };
      for (const seed of ['a', 'b', 'c']) {
        const p = ask(SHOW.move, SHOW.move, { seed, team: { captain: 'chancla', gk, out: two }, levels });
        const could = ['captain'].concat(two).some((k) => R.DEFEND.some((id) => FS.MoveList.fits(k, id, level)));
        if (!p) {
          none++;
          if (could) illegal.push(['none', level, two]);
          continue;
        }
        swaps++;
        const s = p.swap;
        if (!could || !['captain'].concat(two).includes(s.key) || !FS.MoveList.fits(s.key, s.id, level) || s.id === FS.MoveList.first(s.key) || !R.DEFEND.includes(s.id) || !R.planOk(p)) illegal.push([level, two, s]);
      }
    }
  }
  ok('swaps are legal at every level (' + swaps + ' given, ' + none + ' with nobody able)', !illegal.length && swaps > 0 && none > 0, illegal.slice(0, 4));
  ok('no plan for a level 1 crew with no move to give', ask(SHOW.move, SHOW.move, { levels: { captain: 1, dibu: 1, capitano: 1, tarzan: 1 } }) === null);
  const withoutBall = R.DEFEND.filter((id) => !/without the ball|any time/i.test(FS.MoveList.get(id).act));
  ok('every one of those moves is for without the ball', !withoutBall.length, withoutBall);

  // Words.
  const long = [];
  let told = 0;
  for (const id of IDS) {
    for (const games of [1, 2]) {
      for (const target of id === 'lane' ? out.concat('captain') : [null]) {
        const p = ask(SHOW[id], SHOW[id]);
        p.facts = { games, n: 99, of: p.facts.of ? 99 : 0 };
        p.target = target;
        const t = R.tell(p);
        told++;
        if (t.id !== id || !t.icon || !t.title || t.title.length > 24 || !t.why || t.why.length > 90 || !t.warn || t.warn.length > 60 || !t.weak || t.weak.length > 60) long.push([id, target, t]);
      }
    }
  }
  ok('the words fit (' + told + ')', !long.length, long.slice(0, 3));
}

// ------------------------------------------------------------ in a match
const spy = (m) => Object.assign({}, m);
const changed = (a, b) => Object.keys(b).filter((k) => a[k] !== b[k]).sort();

// One id in the real derby, the same dice with the plan and without.
function visible(job) {
  const { id, star, bench } = job;
  const out = [];
  const say = (what, yes, more) => out.push([id + (bench ? ' (star on your bench)' : '') + ': ' + what, !!yes, more]);
  const s = balance.setup({ career: 'derby' });
  const { FS, g } = s;
  const plan = balance.makePlan(FS, s.plan, id);
  const target = bench ? ['dinho', 'zizou', 'migue'].find((k) => !J(s.plan.sides[0]).includes('"' + k + '"')) : s.plan.sides[0].out[0];
  if (plan.target) plan.target = target;
  const dressed = (on, seed, extra) => {
    const p = Object.assign(clone(s.plan), extra);
    if (on) {
      p.tactic = plan;
      if (plan.swap) p.sides[1].mv = Object.assign({}, p.sides[1].mv, { [plan.swap.key]: plan.swap.id });
    }
    g.dice(seed);
    const m = FS.CareerMatch.start(p, { fight: 0, replay: false });
    if (m && s.chapter.dress) s.chapter.dress(m, p);
    return m;
  };

  if (!bench) {
    // What putting it on the match touches.
    const p = clone(s.plan);
    const m = FS.CareerMatch.start(p, { fight: 0, replay: false });
    const was = spy(m);
    const diff = J(m.diff);
    const players = J(m.players.map((q) => [q.perk, q.sig, q.mv, q.look.ovr]));
    FS.RivalPlan.apply(m, plan);
    const got = changed(was, m).filter((k) => !['rivalPlan', 'update', 'aiOutfield', 'homeTarget', 'assignChasers', 'startPunch'].includes(k));
    say('only moves them about: no rating, speed, meter or keeper', !got.length && m.diff === was.diff && J(m.diff) === diff && J(m.players.map((q) => [q.perk, q.sig, q.mv, q.look.ovr])) === players, got);
  }

  const read = balance.probe(id, star || (plan.target ? (bench ? null : target) : null));
  const sum = [0, 1].map(() => ({ d: 0, n: 0 }));
  let banners = [];
  let specials = 0;
  const GAMES = id === 'move' ? 6 : id === 'distance' ? 8 : 12;
  const punches = [0, 0]; // thrown by theirs
  for (let i = 0; i < GAMES; i++) {
    for (const on of [false, true]) {
      const m = dressed(on, 5000 + i * 31);
      if (!m) return say('the match starts', false), out;
      K.drive(FS, m, 'normal');
      let shown = 0;
      let last = null;
      const punch = m.startPunch;
      m.startPunch = function (q) {
        const out = punch.call(this, q);
        if (q.team === 1 && q.state === 'punch') punches[on ? 1 : 0]++;
        return out;
      };
      // A star on your bench: the one of theirs keeps to whoever is furthest up.
      const at = bench
        ? (mm) => {
            const c = mm.ball.owner;
            // Only where he has the job at all: once the ball is on its way to their goal.
            if (mm.phase !== 'play' || mm.fight || !c || c.team !== 0 || c.role === 'gk' || mm.ball.x < FS.RivalPlan.TUNE.shadeFrom * FS.PITCH.w) return null;
            const front = mm.players.filter((q) => q.team === 0 && q.role !== 'gk' && q.state !== 'bin' && q.state !== 'down').sort((a, b) => b.x - a.x)[0];
            return Math.min(...mm.players.filter((q) => q.team === 1 && q !== mm.teams[1].chaser && q.role !== 'gk' && q.state !== 'bin').map((q) => Math.hypot(q.x - front.x, q.y - front.y)));
          }
        : read;
      const done = K.play(m, (mm, k) => {
        if (mm.banner && mm.banner !== last) {
          last = mm.banner;
          if (mm.banner.txt.startsWith('🧠')) shown++;
        }
        if (k % 10) return;
        const d = at(mm);
        if (d !== null && Number.isFinite(d)) {
          sum[on ? 1 : 0].d += d;
          sum[on ? 1 : 0].n++;
        }
      });
      if (!done) say('the match ends', false);
      if (on) {
        banners.push(shown);
        if (plan.swap) {
          const q = m.players.find((o) => o.team === 1 && (o.look.legend ? 'captain' : o.look.id) === plan.swap.key);
          if (!q || q.mv.id !== plan.swap.id) say('he has the new move', false, q && q.mv);
          specials += m.tally.lines[m.players.indexOf(q)].specials;
        }
      }
      FS.CareerMatch.end();
    }
  }
  say('said once, in every match', banners.every((n) => n === 1), banners);
  if (id === 'move') say('the new move is used', specials > 0, specials);
  else {
    const [off, on] = sum.map((q) => Math.round(q.d / q.n));
    // Distance: the chaser stays further off. Deep: the last man's own goal line is nearer.
    if (id === 'distance') say('seen on the pitch, ' + punches[0] + ' punches from theirs without the plan and ' + punches[1] + ' with it, ' + off + ' and ' + on + ' px off the carrier', punches[0] > 3 && punches[1] === 0, [punches, off, on]);
    else say('seen on the pitch, ' + off + ' px without the plan and ' + on + ' with it', sum[0].n > 20 && on < off - 8, [off, on]);
  }

  // Sin bins, a shootout and the chapters with rules of their own.
  if (!bench) {
    let fine = true;
    for (const extra of [{ start: { bin: [[1, 1, 25], [1, 2, 25]] }, duration: 30 }, { duration: 6, ending: 'pens' }, { duration: 6, ending: 'golden' }, { duration: 6, ending: 'extra' }]) {
      const m = dressed(true, 41, extra);
      K.drive(FS, m, 'normal');
      if (!m || !K.play(m)) fine = false;
      FS.CareerMatch.end();
    }
    say('sin bins, shootouts, golden goal and extra time all finish', fine);
  }
  return out;
}
// The same, under the rules of the other two derbies.
function elsewhere(job) {
  const s = balance.setup({ career: job.career });
  const out = [];
  for (const id of IDS) {
    let fine = false;
    try {
      const p = clone(s.plan);
      p.tactic = balance.makePlan(s.FS, s.plan, id);
      if (p.tactic.swap) p.sides[1].mv = Object.assign({}, p.sides[1].mv, { [p.tactic.swap.key]: p.tactic.swap.id });
      s.g.dice(7);
      const m = s.FS.CareerMatch.start(p, { fight: 0, replay: false });
      if (s.chapter.dress) s.chapter.dress(m, p);
      K.drive(s.FS, m, 'normal');
      fine = !!m.rivalPlan && K.play(m) && s.FS.CareerMatch.result(m).habits !== undefined;
      s.FS.CareerMatch.end();
    } catch (e) {
      fine = String(e.stack || e).slice(0, 300);
    }
    out.push([job.career + ' derby (' + s.plan.fixture + ') with ' + id, fine === true, fine]);
  }
  return out;
}

// ------------------------------------------------------------ Classic
function classic() {
  const { planner, cpu, play } = require('./careermatchcheck.js');
  const w = game({ console: quiet });
  const FS = w.FS;
  const P = planner(w);
  const run = (tactic) => {
    require('vm').runInContext('Math', w).random = K.seeded(3);
    const plan = P.plan(1);
    if (tactic) plan.tactic = tactic;
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    cpu(w, m);
    play(m);
    const r = FS.CareerMatch.result(m);
    FS.CareerMatch.end();
    return { m, r };
  };
  const a = run();
  const b = run({ v: 1, id: 'deep', facts: { games: 2, n: 3, of: 4 }, swap: null, target: null });
  ok('a Classic match keeps no habits and takes no plan', !b.m.habits && !b.m.rivalPlan && b.r && !('habits' in b.r), Object.keys(b.r || {}));
  ok('and plays out the same', !!a.r && J([a.r.score, a.r.report]) === J([b.r.score, b.r.report]));
}

// ------------------------------------------------------------ a whole career
function career(job) {
  const out = [];
  const say = (what, yes, more) => out.push([job.style + ': ' + what, !!yes, more]);
  const KEY = 'bue:uninvited';
  const g = K.open({ seed: job.seed, console: quiet });
  const SLOT = g.FS.CareerSave.ROOKIE;
  g.store[SLOT] = careers().rematch.save;
  const run = K.career(g, { style: job.style });
  run.until((v) => v.chapter.id === 'bue' && v.stage === 'match' && v.chapter.done === 3, 30);
  const s = run.state();
  const kept = J(s.tactics && s.tactics[KEY]);
  say('an answer is written when the derby comes up: ' + (s.tactics && s.tactics[KEY] ? s.tactics[KEY].id : 'none'), s.tactics && KEY in s.tactics, s.tactics);
  if (job.plan) say('and it is a plan', !!s.tactics[KEY]);
  const h = s.meetings[s.meetings.length - 1].habits;
  say('the meeting keeps its habits, under 400 bytes', !!h && g.FS.RivalTrack.sound(h) && J(h).length < 400, h);

  // Another tab, the same save.
  const fresh = () => {
    const c = g.FS.Career.create({ slot: 'rookie', storage: g.w.localStorage, random: K.seeded(9) });
    if (c.load() !== 'ok') throw new Error('no save');
    return c;
  };
  const tactic = (c, what) => {
    const p = c.own.begin('bue', what);
    return p ? J(p.tactic || null) : 'no plan for a match';
  };
  const c = fresh();
  say('a reload keeps it', J(run.state().tactics[KEY]) === kept);
  const first = tactic(c);
  say('the match gets it, and the same on a second try', first === kept && tactic(c) === kept && tactic(fresh()) === kept, [first, kept]);

  // Lost twice: they leave you alone, though the answer is kept.
  const edit = (f) => {
    const was = g.store[SLOT];
    const o = JSON.parse(was);
    f(o);
    g.store[SLOT] = J(o);
    return was;
  };
  const lose = (o) => {
    for (const m of o.meetings.slice(-2)) Object.assign(m, { won: false, score: [0, 2], pens: null });
  };
  const was = edit(lose);
  say('after two straight losses the match gets no plan', tactic(fresh()) === 'null');
  edit((o) => {
    lose(o);
    delete o.tactics;
  });
  const sore = fresh();
  tactic(sore);
  say('and none is worked out', tactic(sore) === 'null');
  g.store[SLOT] = was;
  edit((o) => (o.tactics[KEY] = { v: 1, id: 'speed' }));
  say('a tampered one is worked out again', tactic(fresh()) === kept);
  g.store[SLOT] = was;
  // A new move of theirs reaches the match the career makes.
  const rv = s.rival;
  const levels = ['captain', rv.gk].concat(rv.out).reduce((o, k) => ((o[k] = g.FS.CareerGrowth.levelOf(((rv.people || {})[k === 'captain' ? rv.captain : k] || {}).xp || 0).level), o), {});
  const move = g.FS.CareerRival.plan(question(SHOW.move, SHOW.move, { team: { captain: rv.captain, gk: rv.gk, out: rv.out }, levels }));
  if (move) {
    edit((o) => (o.tactics[KEY] = move));
    const p = fresh().own.begin('bue');
    g.dice(2);
    const m = p && g.FS.CareerMatch.start(p, { fight: 0, replay: false });
    const him = m && m.players.find((q) => q.team === 1 && (q.look.legend ? 'captain' : q.look.id) === move.swap.key);
    say('a new move reaches the match: ' + move.swap.id, !!him && him.mv.id === move.swap.id && !!m.rivalPlan, p && p.tactic);
    if (m) g.FS.CareerMatch.end();
    g.store[SLOT] = was;
  } else say('their crew has a move to switch to', false, levels);

  // The tabs above have written since: a new one takes over, as after a reload.
  const next = K.career(g, { style: job.style });
  next.chores();
  const played = next.match();
  next.chores();
  say('playing it changes nothing', !!played && played.fx.startsWith('uninvited') && J(run.state().tactics[KEY]) === kept, played && played.fx);
  say('nor does a replay', tactic(fresh(), { e: 'uninvited' }) !== 'no plan for a match' && J(run.state().tactics[KEY]) === kept);
  const met = run.state().meetings.filter((m) => m.ch === 'bue').pop();
  say('the meeting says which plan it was', !!met && (met.tactic || null) === (played.tactic || null), met);
  return out;
}

const work = (job) => (job.kind === 'career' ? career(job) : job.kind === 'elsewhere' ? elsewhere(job) : visible(job));

if (require.main === module && !K.serve(work)) {
  const start = Date.now();
  console.log('what they answer');
  answers();
  console.log('Classic');
  classic();
  const jobs = IDS.map((id) => ({ kind: 'visible', id })).concat(
    { kind: 'visible', id: 'lane', bench: true },
    { kind: 'elsewhere', career: 'revenge' },
    { kind: 'elsewhere', career: 'guests' },
    { kind: 'career', style: 'passing', seed: 3 },
    { kind: 'career', style: 'brawling', seed: 3, plan: true }
  );
  K.pool(__filename, jobs, 4).then(
    (all) => {
      console.log('in a match, and in a career');
      for (const q of all) for (const [what, yes, more] of q) ok(what, yes, more);
      console.log((bad ? bad + ' failed' : 'all good') + ' (' + Math.round((Date.now() - start) / 1000) + ' s)');
      process.exitCode = bad ? 1 : 0;
    },
    (e) => {
      console.error(e);
      process.exitCode = 1;
    }
  );
}
