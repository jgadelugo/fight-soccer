'use strict';
// Headless check of Chapter 3's matches (js/chapters/paris-flair.js, -track.js,
// -rules.js and -hud.js). 1. Each flair move, once and only when real.  2. The
// sums: freshness, look, pair, gain, wishes, ovation.  3. The goals and their
// facts.  4. Each event's rule and its answer.  5. Lady Pigeon.  6. The HUD.
// 7. Watched is unwatched.  8. Every fixture to a result.  9. Nothing shared has
// changed.
//   node tools/paris-matchcheck.js
const { fork } = require('child_process');
const os = require('os');
const vm = require('vm');
const { load, cpu, play, ok, same, plain, section, done } = require('./paris-load.js');
const { makePlan, start, train } = require('./paris-balance.js');

const FIXTURES = [['train', ''], ['critic', ''], ['rush', ''], ['roof', ''], ['guests', ''], ['duo', ''], ['night', 'chef'], ['night', 'mime'], ['night', 'ourlet'], ['pigeon', '']];
const EACH = 8; // matches a fixture
const STEP = 1 / 120;

const finite = (m) => [m.ball, ...m.players].every((o) => Number.isFinite(o.x + o.y + o.z + o.vx + o.vy));
const sane = (m) => m.par.flair.every((S) => !S || (Number.isFinite(S.v + S.total) && S.v >= 0 && S.v <= 100 && S.ovation >= 0 && S.recent.length <= 5));

// A canvas that only minds the numbers it is given.
function canvas() {
  const bad = [];
  const ctx = new Proxy(
    { measureText: (s) => ({ width: String(s).length * 8 }) },
    {
      get: (t, k) => (k in t ? t[k] : (t[k] = (...a) => a.some((v) => typeof v === 'number' && !Number.isFinite(v)) && bad.push(String(k)))),
      set: (t, k, v) => ((t[k] = v), true),
    },
  );
  return { ctx, bad };
}
function paint(FS, m, c) {
  FS.setPitch(m.size);
  for (const f of ['under', 'over', 'hud']) FS.ParisHud[f](c.ctx, m);
}

// ------------------------------------------------ 8: one fixture, many times
function worker(job) {
  const w = load({ mem: {} });
  const FS = w.FS;
  const fx = require('./paris-fixture.js')(FS);
  const [e, leg] = FIXTURES[job];
  const out = { played: 0, problems: [] };
  const want = (yes, what) => yes || out.problems.push(e + ' ' + leg + ': ' + what);
  for (let i = 0; i < EACH; i++) {
    const c = fx.ctx(i % 5 === 4 ? 'mine' : fx.HOMES[i % 4], { custom: i % 2 === 1 });
    const plan = makePlan(FS, fx, e, { ctx: c, leg, help: i % 4 === 3, look: ['', 'feet', 'boot', 'heart'][i % 4] });
    if (i % 4 === 2) train(FS, plan, 5, i);
    const m = start(FS, plan);
    if (!m) {
      want(false, 'does not start');
      continue;
    }
    cpu(FS, m, i % 2 ? 'easy' : 'normal');
    const c2 = canvas();
    let k = 0;
    let well = true;
    play(m, () => {
      if (k++ % 40) return;
      well = well && finite(m) && sane(m);
      paint(FS, m, c2);
    });
    const r = FS.CareerMatch.result(m);
    const f = FS.ParisTrack.facts(m);
    want(well, 'numbers gone wrong');
    want(!c2.bad.length, 'the HUD draws nowhere: ' + c2.bad.slice(0, 3));
    want(r && (r.winner === 0 || r.winner === 1), 'no result');
    want(f && f.goals.filter((g) => g.team === 0).length === m.score[0] && f.goals.filter((g) => g.team === 1).length === m.score[1], 'goals missed');
    want(f && f.goals.every((g) => (g.team === 0 && !g.own ? g.mark >= 3 && g.mark <= 10 : g.mark === 0)), 'marks');
    want(f && JSON.stringify(JSON.parse(JSON.stringify(f))) === JSON.stringify(f), 'facts are not plain');
    want(!m.par.flocks.length && !(m.par.wall && m.par.wall.up > 0) && !(m.par.rush && m.par.rush.run > 0), 'something left over at full time');
    want(plan.rules.flair.both || f.style[1] === 0, 'style for them without both');
    out.played++;
    FS.CareerMatch.end();
  }
  process.send(out, () => process.exit(0));
}
if (process.argv[2] === 'worker') {
  worker(Number(process.argv[3]));
} else main();

async function main() {
  // Every fixture at once, while the staged checks run here.
  const matches = (async () => {
    const out = [];
    let next = 0;
    const one = async () => {
      while (next < FIXTURES.length) {
        const job = next++;
        out[job] = await new Promise((res) => {
          const c = fork(__filename, ['worker', String(job)]);
          let got = null;
          c.on('message', (m) => (got = m));
          c.on('exit', () => res(got));
        });
      }
    };
    await Promise.all(Array.from({ length: Math.max(2, Math.min(10, os.cpus().length - 2)) }, one));
    return out;
  })();

  const w = load({ mem: {} });
  const FS = w.FS;
  const F = FS.ParisFlair;
  const Rules = FS.ParisRules;
  const fx = require('./paris-fixture.js')(FS);
  const shared = () => plain({ stars: FS.STARS, teams: FS.TEAMS, diff: FS.DIFF, venues: FS.VENUES, bosses: FS.Ladder.BOSSES, items: FS.ITEMS, people: FS.ParisCast.PEOPLE, raw: FS.ParisCast.RAW, thread: FS.ParisCast.THREAD, moves: F.MOVES, wants: F.WANTS, looks: F.LOOKS, ranks: F.RANKS });
  const BEFORE = shared();
  const METHODS = Object.getOwnPropertyNames(FS.Match.prototype).map((k) => [k, FS.Match.prototype[k]]);

  // -------------------------------------------------------------- the stage
  const run = (m, secs, each) => {
    for (let i = 0; i < secs * 120 && !m.done; i++) {
      m.update(STEP);
      if (each && each(m) === false) return;
    }
  };
  const toPlay = (m) => run(m, 8, () => m.phase !== 'play');
  const mine = (m) => m.players.filter((p) => p.team === 0 && p.role !== 'gk');
  const theirs = (m) => m.players.filter((p) => p.team === 1 && p.role !== 'gk');
  const keeper = (m, t) => m.players.find((p) => p.team === t && p.role === 'gk');
  const place = (p, x, y) => Object.assign(p, { x, y, vx: 0, vy: 0, z: 0, vz: 0, state: 'free', st: 0, noBallT: 0, dizzy: 0, frozen: 0, trick: 0, cdTrick: 0, cdSlide: 0, charging: false });
  // A match in play where nobody moves unless told to. plan: anything to change.
  function stage(e, o, tweak) {
    o = o || {};
    const plan = fx.plan(e, Object.assign({ ctx: fx.ctx('barcelona'), start: [0, 0] }, o));
    plan.rules.flair.pairs = o.pair ? [o.pair] : [];
    if (tweak) tweak(plan);
    FS.CareerMatch.end();
    const m = start(FS, plan);
    if (!o.ai) {
      m.aiOutfield = () => {};
      m.aiKeeper = () => {};
    }
    m.itemKeys = [];
    m.items = [];
    toPlay(m);
    tidy(m);
    return m;
  }
  // Everybody to the edges, and the ball out of the way.
  function tidy(m) {
    let k = 0;
    for (const p of m.players) place(p, p.role === 'gk' ? (p.team ? FS.PITCH.w - 20 : 20) : 150 + 170 * k++, p.role === 'gk' ? 30 : p.team ? 520 : 50);
    Object.assign(m.ball, { x: 620, y: 300, z: 0, vx: 0, vy: 0, vz: 0, owner: null, chicken: 0, lastKicker: null, passTo: null, shot: false });
    m.banner = null;
  }
  const you = (m) => m.par.flair[0];
  const count = (m, id, t) => ((m.par.flair[t || 0].moves[id] || {}).n || 0);
  const has = (m, p, x, y) => {
    place(p, x, y);
    m.give(p);
  };

  // ------------------------------------------------------- 1. each move
  {
    const m = stage('train');
    const [a, b, c] = mine(m);
    const [d] = theirs(m);
    for (const [id, mx, my] of [['rainbow', 1, 0], ['roulette', 0, 1], ['elastico', 0, 0]]) {
      tidy(m);
      has(m, a, 500, 300);
      m.startTrick(a, mx, my);
      run(m, 1);
      ok(count(m, id) === 0, id + ' against nobody counts');
      tidy(m);
      has(m, a, 500, 300);
      place(d, 540, 300);
      place(theirs(m)[1], 460, 300);
      m.startTrick(a, mx, my);
      run(m, 1);
      ok(count(m, id) === 1, id + ' counted ' + count(m, id) + ' times beating two');
    }
    // A slide skilled past, by a player in the middle of his special: no trick.
    tidy(m);
    has(m, a, 500, 300);
    a.eff.star = 2;
    a.sig = Object.assign({}, a.sig, { k: 'x' });
    place(d, 478, 300);
    m.startSlide(d, 1, 0);
    run(m, 0.3);
    a.eff.star = 0;
    ok(count(m, 'olay') === 1, 'a slide skilled past: ' + count(m, 'olay'));
    // A flip over nothing, then over a slide.
    tidy(m);
    place(a, 500, 300);
    m.startTrick(a, 0, 0);
    run(m, 1);
    ok(!count(m, 'flip'), 'a flip over nobody counts');
    place(a, 500, 300);
    place(d, 450, 300);
    m.startTrick(a, 0, 0);
    run(m, 0.15);
    m.startSlide(d, 1, 0);
    run(m, 1);
    ok(count(m, 'flip') === 1, 'a flip over a slide: ' + count(m, 'flip'));

    // Shots: from their half only, and only when they are what they say.
    const strike = (x, z, pz) => {
      tidy(m);
      place(a, x, 300);
      Object.assign(a, { z: pz, vz: 0 });
      Object.assign(m.ball, { x: x + 10, y: 300, z });
      ok(m.canStrike(a), 'the strike cannot be staged');
      m.shoot(a, 0.8, 0, 0, true);
    };
    const shoot = (x, power) => {
      tidy(m);
      has(m, a, x, 300);
      m.shoot(a, power, 0, 0, false);
    };
    shoot(300, 0.8);
    shoot(300, 0.1);
    strike(300, 40, 0);
    ok(!count(m, 'green') && !count(m, 'chip') && !count(m, 'volley'), 'style from your own half');
    shoot(900, 0.5);
    ok(!count(m, 'green') && !count(m, 'chip'), 'an ordinary shot counts');
    shoot(900, 1);
    ok(!count(m, 'green'), 'a shot in the red counts');
    shoot(900, 0.8);
    ok(count(m, 'green') === 1, 'no green');
    shoot(900, 0.1);
    ok(count(m, 'chip') === 1, 'no chip');
    strike(900, 40, 0);
    strike(900, 70, 30);
    ok(count(m, 'volley') === 1 && count(m, 'bicycle') === 1, 'volley and bicycle: ' + [count(m, 'volley'), count(m, 'bicycle')]);
    // A special.
    tidy(m);
    has(m, a, 500, 300);
    a.sig = { k: 'nolook', name: 'X', time: 1, when: 'any' };
    m.meter = [0, 0];
    ok(!m.signature(a, 0, 0) && !count(m, 'special'), 'a special with no meter');
    m.meter = [1, 1];
    ok(m.signature(a, 0, 0) && count(m, 'special') === 1, 'no special');
    a.eff.star = 0;

    // Three passes that arrive, to two people or more.
    const pass = (from, to) => {
      m.pass(from, to);
      run(m, 2, () => m.ball.owner !== to);
      return m.ball.owner === to;
    };
    const passers = () => {
      tidy(m);
      place(a, 400, 300);
      place(b, 560, 200);
      place(c, 560, 400);
      m.give(a);
    };
    passers();
    ok(pass(a, b) && pass(b, c), 'the passes do not arrive');
    ok(!count(m, 'combo'), 'two passes are a combo');
    ok(pass(c, a) && count(m, 'combo') === 1, 'three passes are not: ' + count(m, 'combo'));
    ok(pass(a, b) && pass(b, c) && count(m, 'combo') === 1, 'the chain starts again from nothing');
    // Broken by them, by a shot, or by a loose ball.
    for (const [what, fn] of [['them', () => m.give(d)], ['a shot', () => m.shoot(m.ball.owner, 0.5, 0, 0, false)], ['a loose ball', () => (m.ball.lastKicker = m.ball.owner, m.ball.owner = null, m.give(c))]]) {
      passers();
      m.par.chain = [[], []];
      const was = count(m, 'combo');
      pass(a, b);
      pass(b, a);
      fn();
      tidy(m);
      place(a, 400, 300);
      place(b, 560, 200);
      place(c, 560, 400);
      m.give(a);
      pass(a, b);
      ok(count(m, 'combo') === was, 'a chain lives through ' + what);
    }
    // A blocked pass that a team-mate picks up has not arrived.
    passers();
    m.par.chain = [[], []];
    m.pass(a, b);
    m.ball.passAt = -9;
    m.give(c);
    ok(m.par.chain[0].length === 0, 'a blocked pass arrives');
    // Fights and tackles are worth nothing.
    const t = you(m).total;
    tidy(m);
    has(m, d, 500, 300);
    place(a, 470, 300);
    m.startSlide(a, 1, 0);
    run(m, 0.4);
    ok(you(m).total === t, 'a tackle is stylish');
    // Nothing in the shootout.
    m.startBreak('pens');
    run(m, 12);
    toPlay(m);
    ok(m.pens, 'no shootout');
    F.add(m, 0, 'bicycle', a);
    m.startTrick(m.pens.p, 0, 1);
    run(m, 30);
    ok(you(m).total === t && !m.par.want, 'style in the shootout');
  }
  section('each flair move: seen once, and only when it is real');

  // ------------------------------------------------------- 2. the sums
  {
    const add = (m, id, o) => {
      const t = you(m).total;
      F.add(m, 0, id, mine(m)[0], o);
      return Math.round((you(m).total - t) * 100) / 100;
    };
    let m = stage('train');
    same([add(m, 'rainbow'), add(m, 'rainbow'), add(m, 'rainbow'), add(m, 'rainbow'), add(m, 'rainbow')], [12, 6, 3, 0, 0], 'freshness');
    ok(you(m).pop.txt === 'DÉJÀ VU', 'no déjà vu');
    for (const id of ['chip', 'green', 'combo', 'volley', 'special']) add(m, id);
    ok(add(m, 'rainbow') === 12, 'not fresh again after five others');
    ok(count(m, 'rainbow') === 4, 'n counts what was worth something');
    ok(Math.abs(you(m).v - Math.min(100, you(m).total * F.METER)) < 0.01, 'the meter is not the points: ' + you(m).v);
    m = stage('night', { leg: 'ourlet' });
    same([add(m, 'rainbow'), add(m, 'rainbow')], [12, 0], 'the dress code');
    for (const [look, id, other] of [['feet', 'rainbow', 'chip'], ['boot', 'chip', 'combo'], ['heart', 'combo', 'rainbow']]) {
      m = stage('train', { look });
      same([add(m, id), add(m, other)], [F.MOVES[id].pts * 1.5, F.MOVES[other].pts], look);
    }
    m = stage('train', { gain: 1.4 });
    ok(add(m, 'chip') === 11.2, 'gain');
    m = stage('roof', { gain: 1.4 });
    add(m, 'chip');
    F.add(m, 1, 'chip', theirs(m)[0]);
    ok(m.par.flair[1].total === 8, 'their style is helped or looked: ' + m.par.flair[1].total);
    m = stage('train', { pair: ['captain', 'chipi'] });
    const cap = m.players.find((p) => p.team === 0 && p.look.legend);
    const chipi = m.players.find((p) => p.team === 0 && p.look.id === 'chipi');
    const other = mine(m).find((p) => p !== cap && p !== chipi);
    const combo = (x, y) => {
      tidy(m);
      you(m).recent = [];
      place(x, 400, 300);
      place(y, 560, 200);
      m.give(x);
      const t = you(m).total;
      for (const [from, to] of [[x, y], [y, x], [x, y]]) {
        m.pass(from, to);
        run(m, 2, () => m.ball.owner !== to);
      }
      return Math.round((you(m).total - t) * 100) / 100;
    };
    ok(combo(cap, chipi) === 11.25, 'the pair');
    ok(combo(cap, other) === 9, 'not the pair');

    // The crowd wants.
    m = stage('train');
    const seen = [];
    run(m, 3);
    ok(!m.par.want, 'a wish at once');
    run(m, 2);
    ok(m.par.want && m.par.want.of === 25, 'no wish');
    m.duration = m.clock = 999;
    m.halfTime = false;
    for (let i = 0; i < 60; i++) {
      const id = m.par.want.id;
      ok(F.WANTS[id].level <= 1 && id !== seen[seen.length - 1], 'wish ' + id + ' after ' + seen[seen.length - 1]);
      seen.push(id);
      const move = F.WANTS[id].ids[0];
      you(m).recent = [move, move, move];
      const wants = you(m).wants;
      m.texts = [];
      ok(add(m, move) === F.MOVES[move].pts * 2 && you(m).wants === wants + 1 && !m.par.want, 'granted ' + id);
      ok(m.texts.some((t) => t.txt === 'MERCI!'), 'no merci');
      run(m, 4.8);
      ok(!m.par.want, 'the next wish is too soon');
      run(m, 0.5);
      ok(m.par.want, 'no next wish');
    }
    const first = m.par.want.id;
    run(m, 25.2);
    ok(!m.par.want, 'a wish lasts for ever');
    run(m, 5.2);
    ok(m.par.want && m.par.want.id !== first, 'the same wish again');
    for (const [e, level] of [['train', 1], ['roof', 2], ['duo', 3]]) {
      const q = stage(e);
      const all = new Set();
      for (let i = 0; i < 200; i++) {
        q.par.want = null;
        q.par.wishIn = 0;
        q.meter = [1, 1];
        run(q, STEP);
        all.add(q.par.want.id);
      }
      same([...all].sort(), Object.keys(F.WANTS).filter((k) => F.WANTS[k].level <= level && !F.WANTS[k].duo).sort(), e + ' wishes');
      q.par.lastWant = '';
      q.meter = [0, 0];
      for (let i = 0; i < 80; i++) {
        q.par.want = null;
        q.par.wishIn = 0;
        run(q, STEP);
        ok(q.par.want.id !== 'special', 'a special nobody can pay for');
      }
    }

    // Ranks and the ovation.
    m = stage('train');
    const ranks = [];
    const ids = ['bicycle', 'rainbow', 'combo', 'roulette', 'volley', 'special', 'elastico', 'chip'];
    m.meter = [0.2, 0];
    let low = 0;
    for (let i = 0; !you(m).ovation && i < 80; i++) {
      add(m, ids[i % 8]);
      ok(you(m).rank >= low, 'a rank dropped');
      low = you(m).rank;
      if (ranks[ranks.length - 1] !== low) ranks.push(low);
    }
    same(ranks, [0, 1, 2, 3], 'the ranks in order');
    ok(you(m).v === 100 && you(m).ovation === 10 && you(m).ovations === 1 && /OVATION/.test(m.banner.txt) && m.flash > 0, 'no ovation');
    ok(Math.abs(m.meter[0] - 0.55) < 0.01, 'the star meter: ' + m.meter[0]);
    add(m, 'chip');
    ok(you(m).v === 100 && you(m).ovations === 1, 'a second ovation inside the first');
    run(m, 0.1);
    ok(mine(m).every((p) => p.eff.turbo > 3.5) && !theirs(m).some((p) => p.eff.turbo > 0), 'the crew does not run');
    // The Chicken Ball sits still at your feet, and not at theirs.
    const [a] = mine(m);
    tidy(m);
    has(m, a, 500, 300);
    m.ball.chicken = 8;
    run(m, 3);
    ok(m.ball.owner === a, 'the chicken left during your ovation');
    tidy(m);
    has(m, theirs(m)[0], 500, 300);
    m.ball.chicken = 8;
    const theirsNow = theirs(m)[0];
    let left = false;
    run(m, 3, () => !(left = m.ball.owner !== theirsNow));
    ok(left, 'the chicken sits still for them too');
    tidy(m);
    toPlay(m);
    run(m, 11);
    ok(!you(m).ovation && you(m).v === 25 && you(m).rank === 3, 'after the ovation: ' + [you(m).v, you(m).rank]);
    tidy(m);
    has(m, a, 500, 300);
    m.ball.chicken = 8;
    let gone = false;
    run(m, 3, () => !(gone = m.ball.owner !== a));
    ok(gone, 'the chicken is tame for ever');
    // It waits out a goal.
    you(m).v = 99;
    m.scoreGoal(1);
    ok(you(m).ovation === 10, 'no ovation off a goal');
    run(m, 2);
    ok(you(m).ovation === 10, 'the ovation runs out while nobody plays');
    toPlay(m);
    run(m, 0.1);
    ok(mine(m).some((p) => p.eff.turbo > 3.5), 'the turbo was spent on the celebration');
    // Head starts.
    m = stage('guests', { start: [25, 0] });
    ok(you(m).v === 25 && you(m).rank === 1 && m.par.flair[1].v === 0, 'the head start');
    ok(stage('pigeon', { start: [30, 0] }).par.flair[0].v === 30, 'the front row');
  }
  section('the sums: freshness, look, pair, gain, wishes, ranks and the ovation');

  // ------------------------------------------------- 3. goals and their facts
  const facts = (m) => FS.ParisTrack.facts(m);
  const last = (m) => facts(m).goals.slice(-1)[0];
  {
    let m = stage('train', { attempt: 'abc' });
    let [a, b, c] = mine(m);
    const d = theirs(m)[0];
    const clear = () => {
      tidy(m);
      m.par.ole.fill(-99);
      m.par.comboAt = [-99, -99];
      you(m).recent = [];
    };
    const score = () => {
      run(m, 3, () => m.phase === 'play');
      ok(m.phase === 'goal', 'the goal was not scored');
    };
    const again = () => {
      toPlay(m);
      clear();
    };
    // A tap-in.
    clear();
    has(m, a, 900, 300);
    m.scoreGoal(1);
    ok(last(m).mark === 3 && last(m).by === F.idOf(a) && last(m).assist === '' && !last(m).trick, 'a tap-in: ' + JSON.stringify(last(m)));
    ok(you(m).total === 15, 'a goal is fifteen');
    again();
    // Made by a pass, after a trick, chipped.
    has(m, b, 700, 200);
    m.par.ole[m.players.indexOf(b)] = m.time;
    place(a, 900, 300);
    m.pass(b, a);
    run(m, 2, () => m.ball.owner !== a);
    m.shoot(a, 0.1, 0, 0, false);
    score();
    let g = last(m);
    ok(g.assist === F.idOf(b) && g.trick && g.chip && !g.green && g.strike === '' && g.mark === 10, 'a fine goal: ' + JSON.stringify(g));
    ok(count(m, 'goal:assist') === 1 && count(m, 'goal:trick') === 1 && count(m, 'goal:chip') === 1 && !count(m, 'goal'), 'its extras');
    again();
    has(m, a, 900, 300);
    m.shoot(a, 0.8, 0, 0, false);
    score();
    ok(last(m).green && !last(m).chip, 'a green goal');
    again();
    for (const [z, pz, how] of [[40, 0, 'volley'], [70, 30, 'bicycle']]) {
      place(a, 1100, 300);
      a.z = pz;
      Object.assign(m.ball, { x: 1110, y: 300, z });
      m.shoot(a, 1, 0, 0, true);
      score();
      ok(last(m).strike === how && count(m, 'goal:' + how) === 1, how + ' goal: ' + last(m).strike);
      again();
    }
    // Three passes and then a goal; an OLÉ too old; an ovation; a chicken.
    place(a, 500, 300);
    place(b, 700, 200);
    place(c, 700, 420);
    m.give(a);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      m.pass(from, to);
      run(m, 2, () => m.ball.owner !== to);
    }
    m.scoreGoal(1);
    ok(last(m).chain && !last(m).ovation && !last(m).chicken, 'a goal off a combo');
    again();
    has(m, a, 900, 300);
    m.par.ole[m.players.indexOf(a)] = m.time - 7;
    m.par.comboAt[0] = m.time - 6;
    you(m).ovation = 4;
    m.ball.chicken = 3;
    m.scoreGoal(1);
    g = last(m);
    ok(!g.trick && !g.chain && g.ovation && g.chicken, 'old tricks, ovation, chicken: ' + JSON.stringify(g));
    you(m).ovation = 0;
    again();
    // An own goal and one of theirs.
    has(m, d, 100, 300);
    m.scoreGoal(1);
    ok(last(m).own && last(m).mark === 0, 'an own goal');
    again();
    has(m, d, 100, 300);
    m.scoreGoal(0);
    ok(last(m).team === 1 && last(m).mark === 0 && facts(m).style[1] === 0 && facts(m).trailed === 0, 'their goal');
    const f = facts(m);
    same(Object.keys(f), ['v', 'attempt', 'score', 'pens', 'winner', 'conceded', 'trailed', 'goals', 'style', 'rank', 'ovations', 'wants', 'moves', 'dodges', 'mobbed', 'pecked', 'duos'], 'the shape of Facts');
    same(Object.keys(f.goals[0]).sort(), Object.keys(fx.goal()).sort(), 'the shape of a goal');
    ok(f.attempt === 'abc' && f.v === 1 && f.style[0] === Math.round(you(m).total) && f.rank === you(m).rank && f.conceded === 1, 'facts: ' + JSON.stringify(f));
    ok(f.moves.every((q, i) => q.id !== 'goal' && q.n >= 1 && (!i || f.moves[i - 1].pts >= q.pts)), 'moves, best first');
    f.goals[0].mark = 99;
    ok(facts(m).goals[0].mark !== 99, 'facts are not fresh');
    // Shootout goals never count.
    const n = f.goals.length;
    again();
    m.startBreak('pens');
    run(m, 90);
    ok(facts(m).goals.length === n && facts(m).pens, 'a shootout goal counted');
    // No lit goal without a lamp; a lit one under it.
    ok(!f.goals.some((q) => q.lit), 'lit with no spotlight');
    m = stage('roof');
    [a] = mine(m);
    for (const inside of [true, false]) {
      tidy(m);
      const s = m.par.spot;
      has(m, a, inside ? s.x : s.x + 260, s.y);
      m.scoreGoal(1);
      ok(last(m).lit === inside, 'lit: ' + inside);
      toPlay(m);
    }
  }
  section('goals: extras, marks, and Facts for every star');

  // ----------------------------------------------- 4. the rules and their answers
  {
    // Coaching: one at a time, in the order things happen.
    let m = stage('train');
    const heard = [];
    const listen = () => {
      const t = m.banner && m.banner.txt;
      if (t && Object.values(Rules.TIPS).includes(t) && heard[heard.length - 1] !== t) heard.push(t);
    };
    m.par.tipAt = 0;
    run(m, 9, listen);
    ok(m.par.told.flair && heard[0] === Rules.TIPS.want, 'the first tips: ' + heard[0]);
    for (let i = 0; i < 4; i++) F.add(m, 0, 'rainbow', mine(m)[0]);
    for (const id of ['chip', 'combo', 'bicycle']) F.add(m, 0, id, mine(m)[0]);
    run(m, 30, listen);
    ok(heard.length === 3 && new Set(heard).size === 3, 'the tips: ' + heard.length);
    const fresh0 = start(FS, fx.plan('train', { ctx: fx.ctx('barcelona') }));
    run(fresh0, 5);
    ok(fresh0.banner && fresh0.banner.txt === Rules.TIPS.flair, 'flair is not explained first');
    FS.CareerMatch.end();
    ok(!stage('roof').par.told.flair, 'coaching outside the first match');

    // The critic.
    m = stage('critic');
    let bof = theirs(m).find((p) => p.look.legend);
    has(m, mine(m)[0], 900, 300);
    m.scoreGoal(1);
    ok(m.par.act && m.par.act.kind === 'mark' && m.par.act.mark === 3 && !m.par.act.faint, 'no card');
    toPlay(m);
    ok(!(bof.dizzy > 0), 'dizzy over a three');
    tidy(m);
    has(m, mine(m)[1], 700, 200);
    m.par.ole[m.players.indexOf(mine(m)[1])] = m.time;
    place(mine(m)[0], 900, 300);
    m.pass(mine(m)[1], mine(m)[0]);
    run(m, 2, () => m.ball.owner !== mine(m)[0]);
    m.scoreGoal(1);
    ok(m.par.act.mark >= 8 && m.par.act.faint, 'no faint: ' + m.par.act.mark);
    toPlay(m);
    ok(bof.dizzy > 2.5, 'not dizzy from the kick-off: ' + bof.dizzy);
    run(m, 3.2, () => {});
    m.aiOutfield = () => {};
    ok(m.par.act === null, 'the card stays up');

    // Rush hour.
    const rush = () => {
      const q = stage('rush');
      q.par.rush.next = 0.1;
      run(q, 0.5);
      return q;
    };
    m = rush();
    ok(m.par.rush.warn > 0 && /6:42/.test(m.banner.txt) && m.shake > 0, 'no warning');
    ok(!theirs(m).some((p) => p.eff.turbo > 0), 'they run before the doors shut');
    run(m, 2);
    ok(m.par.rush.run > 0 && theirs(m).every((p) => p.eff.turbo > 3) && !mine(m).some((p) => p.eff.turbo > 0), 'no rush');
    let [a] = mine(m);
    let [d, d2] = theirs(m);
    tidy(m);
    has(m, a, 500, 300);
    place(d, 540, 300);
    m.startTrick(a, 0, 1);
    ok(d.state === 'down' && !(d.eff.turbo > 0) && m.par.dodges === 1 && d2.eff.turbo > 0, 'a trick does not stop him');
    run(m, 1.6);
    tidy(m);
    has(m, a, 500, 300);
    place(d2, 478, 300);
    a.eff.star = 2;
    a.sig = Object.assign({}, a.sig, { k: 'x' });
    m.startSlide(d2, 1, 0);
    run(m, 0.3);
    ok(d2.state === 'down' && m.par.dodges === 2 && facts(m).dodges === 2, 'skilled past, and he did not miss it');
    run(m, 6);
    ok(!(m.par.rush.run > 0) && m.par.rush.count === 1, 'the rush does not end');
    tidy(m);
    has(m, a, 500, 300);
    place(d, 540, 300);
    m.startTrick(a, 0, 1);
    ok(m.par.dodges === 2 && d.state !== 'down', 'a trick floors him with no rush on');
    m = rush();
    run(m, 2.2);
    m.kickoff(0, false);
    ok(!m.par.rush.run && !theirs(m).some((p) => p.eff.turbo > 0), 'the rush lives through a kick-off');
    m = rush();
    run(m, 2.2);
    m.startBreak('pens');
    run(m, 20);
    ok(!m.par.rush.run && !m.par.rush.warn, 'rush hour in the shootout');
    m = stage('rush');
    m.par.rush.next = 0.1;
    m.aiKeeper = () => {};
    m.give(keeper(m, 0));
    run(m, 3, () => {
      m.ball.owner = keeper(m, 0);
    });
    ok(!m.par.rush.warn && !m.par.rush.run, 'a rush while a keeper has it');

    // Lights out.
    m = stage('roof');
    [a] = mine(m);
    ok(m.par.spot && m.par.spot.r === 125 && m.par.dark > 0.25 && m.par.dark <= 0.46, 'no lamp');
    const from = [m.par.spot.x, m.par.spot.y];
    run(m, 6);
    const went = Math.hypot(m.par.spot.x - from[0], m.par.spot.y - from[1]);
    ok(went > 60 && went < 900, 'the lamp does not wander: ' + went);
    ok(m.par.spot.x > 0 && m.par.spot.x < FS.PITCH.w && m.par.spot.y > 0 && m.par.spot.y < FS.PITCH.h, 'the lamp left');
    for (const [dx, pts] of [[0, 24], [300, 12]]) {
      tidy(m);
      place(a, m.par.spot.x + dx, m.par.spot.y);
      you(m).recent = [];
      m.par.want = null;
      const t = you(m).total;
      F.add(m, 0, 'rainbow', a);
      ok(you(m).total - t === pts, 'in the light and out: ' + (you(m).total - t));
    }
    m.meter = [0, 0];
    has(m, a, m.par.spot.x, m.par.spot.y);
    run(m, 1, () => {
      a.x = m.par.spot.x;
      a.y = m.par.spot.y;
    });
    ok(m.meter[0] > 0.05 && m.meter[1] < 0.03, 'the lamp fills no meter: ' + m.meter);
    const early = m.par.dark;
    m.half = 2;
    run(m, 0.2);
    ok(m.par.dark > early && m.par.dark <= 0.45, 'the second half is no darker');
    m.startBreak('pens');
    run(m, 6);
    ok(!m.par.spot && !m.par.dark, 'the lamp in the shootout');

    // Table for two, both crews.
    m = stage('duo');
    for (const t of [0, 1]) {
      tidy(m);
      const [x, y, z] = t ? theirs(m) : mine(m);
      place(x, 400, 300);
      place(y, 560, 200);
      place(z, 560, 400);
      m.par.chain = [[], []];
      m.meter = [0, 0];
      m.give(x);
      for (const [f, to] of [[x, y], [y, z], [z, x]]) {
        m.pass(f, to);
        run(m, 2, () => m.ball.owner !== to);
      }
      ok(x.eff.turbo > 2.4 && x.eff.turbo <= 3 && m.meter[t] >= 0.12, 'not in tune, side ' + t);
      if (!t) ok(you(m).moves.combo.pts === 18, 'a combo does not count double');
    }

    // Butter.
    m = stage('night', { leg: 'chef' });
    ok(m.venue !== FS.VENUES.par && m.venue.grip < 4 && m.venue.friction < FS.VENUES.par.friction && FS.VENUES.par.grip === 6.5, 'butter');
    const goes = (q) => {
      tidy(q);
      const c = q.seats[0].ctrl;
      place(c, 300, 300);
      c.vx = 200;
      run(q, 0.3);
      return c.x - 300;
    };
    ok(goes(m) > goes(stage('train')) * 1.4, 'stops are no longer on butter');

    // The wall.
    const walled = () => {
      const q = stage('night', { leg: 'mime' });
      q.par.wall.next = 0.1;
      run(q, 0.3);
      ok(q.par.wall.warn > 0 && /WALL/.test(q.banner.txt), 'no warning of the wall');
      run(q, 1.3);
      ok(q.par.wall.up > 5, 'no wall');
      tidy(q);
      return q;
    };
    m = walled();
    let W = m.par.wall;
    ok(W.x === FS.PITCH.w - 200 && W.y1 - W.y0 === 210, 'where it stands');
    const roll = (y, vz, z) => {
      Object.assign(m.ball, { x: W.x - 60, y, z: z || 0, vx: 500, vy: 0, vz: vz || 0, owner: null, lob: -1 });
      run(m, 0.3);
      return m.ball.x;
    };
    ok(roll(300) < W.x, 'a low ball goes through');
    ok(roll(60) > W.x, 'it cannot be gone round');
    ok(roll(300, 0, 90) > W.x, 'a high ball bounces');
    [a] = mine(m);
    tidy(m);
    has(m, a, W.x - 60, 300);
    m.shoot(a, 0.1, 0, 0, false);
    run(m, 0.6);
    ok(m.ball.x > W.x, 'a chip does not clear it: ' + m.ball.x);
    tidy(m);
    has(m, a, W.x - 24, 300);
    m.shoot(a, 0.8, 0, 0, false);
    run(m, 0.2);
    ok(m.ball.x < W.x, 'a shot goes through from close');
    for (const [from, to] of [[-60, -1], [60, 1]]) {
      tidy(m);
      const c = m.seats[0].ctrl;
      place(c, W.x + from, 300);
      m.seats[0].inp.mx = -to;
      run(m, 1);
      ok(Math.sign(c.x - W.x) === to && Math.abs(c.x - W.x) >= 21, 'a player walks through from ' + from + ': ' + (c.x - W.x));
      place(c, W.x + from, 60);
      run(m, 1);
      ok(Math.sign(c.x - W.x) === -to, 'he cannot go round');
      m.seats[0].inp.mx = 0;
    }
    run(m, 8);
    ok(!m.par.wall.up, 'the wall stays');
    ok(roll(300) > W.x, 'a wall that is gone still stops it');
    m = walled();
    m.kickoff(0, false);
    ok(!m.par.wall.up && !m.par.wall.warn, 'a wall at the kick-off');
    m = walled();
    m.startBreak('pens');
    run(m, 20);
    ok(!m.par.wall.up, 'a wall in the shootout');
    // The computer does not stand with its nose on it.
    for (const t of [0, 1]) {
      let through = 0;
      for (let i = 0; i < 6; i++) {
        m = stage('night', { leg: 'mime', ai: true });
        cpu(FS, m, 'normal');
        m.par.wall.next = 0.05;
        run(m, 1.4);
        W = m.par.wall;
        tidy(m);
        for (const p of m.players) if (p.role !== 'gk') p.frozen = 99;
        const p = t ? theirs(m)[1] : mine(m)[1];
        place(p, W.x + (t ? 60 : -90), 300);
        m.give(p);
        m.meter = [0, 0]; // no special moves: it is the wall that is on trial
        let passed = false;
        run(m, 5, () => {
          passed = passed || (t ? m.ball.x < W.x - 20 : m.ball.x > W.x + 20);
          return !passed && m.phase === 'play';
        });
        through += passed || m.phase !== 'play' ? 1 : 0;
      }
      // Now and then he turns back and passes, which is his own business.
      ok(through >= 4, 'side ' + t + ' gets past the wall only ' + through + ' times of 6');
    }
    same(stage('night', { leg: 'ourlet' }).par.rule.stale, [1, 0], 'the dress code');
  }
  section('each rule, and the answer to it');

  // ------------------------------------------------------------ 5. Lady Pigeon
  {
    const arena = (half) => {
      const m = stage('pigeon');
      const b = m.par.boss;
      if (half === 2) {
        m.half = 2;
        m.clock = m.duration / 2 - 1;
      }
      b.next = 0.05;
      tidy(m);
      place(b.her, 900, 200);
      return m;
    };
    const her = (m) => m.par.boss.her;
    const up = (m) => m.par.flocks.filter((f) => !f.landed);
    ok(her(arena()).name === 'Lady Pigeon', 'who she is');
    // Stand in it: pecked, the ball a chicken, no mob.
    let m = arena();
    let [a, b2] = mine(m);
    has(m, a, 400, 300);
    run(m, 0.3);
    ok(up(m).length === 1 && m.par.boss.call > 0 && Math.abs(up(m)[0].x - m.ball.x) < 30 && m.par.flocks[0].r === 100, 'no call, or no shadow on the ball');
    const at = [her(m).x, her(m).y];
    run(m, 0.5);
    ok(her(m).x === at[0] && her(m).y === at[1], 'she walks while calling');
    run(m, 1.4);
    ok(a.dizzy > 1 && m.par.pecked === 1 && m.ball.chicken > 7 && !(b2.dizzy > 0), 'not pecked: ' + [a.dizzy, m.ball.chicken, m.par.pecked]);
    ok(!m.par.mobbed && !(her(m).dizzy > 0), 'mobbed with one of yours inside');
    // Get out of it: the flock turns on her.
    m = arena();
    [a] = mine(m);
    has(m, a, 400, 300);
    run(m, 0.3);
    place(a, 700, 300);
    run(m, 2);
    ok(m.par.mobbed === 1 && m.par.boss.mob > 2 && her(m).dizzy > 0 && /BREAD/.test(m.banner.txt), 'no mob');
    const still = [her(m).x, her(m).y];
    m.give(her(m));
    run(m, 1);
    ok(her(m).x === still[0] && her(m).y === still[1] && !(a.dizzy > 0), 'she moves while mobbed');
    run(m, 2.5);
    ok(!m.par.boss.mob && !(her(m).dizzy > 0.1), 'the mob never leaves');
    // A loose ball left in the circle is a chicken, and she is mobbed too.
    m = arena();
    run(m, 2.2);
    ok(m.ball.chicken > 0 && m.par.mobbed === 1 && !m.par.pecked, 'a loose ball in the shadow');
    // Two shadows in the second half; both must miss.
    for (const stay of [0, 1, 2]) {
      m = arena(2);
      m.clock = 45;
      [a] = mine(m);
      has(m, a, 300, 300);
      run(m, 0.3);
      ok(up(m).length === 1, 'the first of two');
      place(a, 600, 100);
      m.ball.x = 614;
      m.ball.y = 100;
      run(m, 0.8);
      ok(up(m).length === 2, 'no second shadow');
      const [one, two] = up(m);
      ok(Math.abs(two.x - m.ball.x) < 40 && Math.abs(two.t - (one.t - 0.7)) < 0.05, 'the second is not where the ball is going, 0.7s behind');
      if (stay === 1) place(a, one.x, one.y);
      else place(a, 900, 480);
      run(m, 1.1);
      if (stay === 2) place(a, two.x, two.y);
      else if (stay === 1) place(a, 900, 480);
      run(m, 1);
      ok(m.par.mobbed === (stay ? 0 : 1) && m.par.pecked === (stay ? 1 : 0), 'two shadows, stayed in ' + stay + ': ' + [m.par.mobbed, m.par.pecked]);
    }
    // A shadow heading: the ball is moving, the second goes ahead of it.
    m = arena(2);
    m.clock = 45;
    Object.assign(m.ball, { x: 300, y: 300, vx: 250 });
    run(m, 0.85);
    ok(up(m).length === 2 && up(m)[1].x > m.ball.x + 60, 'the second does not lead the ball');
    // Never while a keeper has it, in a fight, at a goal or in the shootout.
    m = arena();
    run(m, 6, () => {
      m.ball.owner = keeper(m, 0);
    });
    ok(!m.par.boss.calls && !m.par.flocks.length, 'a flock on a keeper');
    const stop = {
      keeper: (q) => q.give(keeper(q, 1)), fight: (q) => q.startFight(mine(q)[0], theirs(q)[0]), goal: (q) => q.scoreGoal(1),
      'kick-off': (q) => q.kickoff(0, false), shootout: (q) => q.startBreak('pens'), 'full time': (q) => q.endMatch(),
    };
    for (const [what, fn] of Object.entries(stop)) {
      m = arena();
      has(m, mine(m)[0], 400, 300);
      run(m, 0.5);
      ok(up(m).length === 1, what + ': nothing to stop');
      fn(m);
      run(m, 0.2);
      ok(!up(m).length, 'a shadow lives through: ' + what);
      run(m, 2);
      ok(!m.par.pecked && !m.par.mobbed, 'it still lands after: ' + what);
    }
    // Your ovation sends the flock away and she sulks.
    m = arena();
    run(m, 0.5);
    you(m).v = 99;
    F.add(m, 0, 'bicycle', mine(m)[0]);
    ok(!up(m).length && m.par.boss.sulk === 10, 'the flock stays through an ovation');
    const calls = m.par.boss.calls;
    m.par.boss.next = 0;
    run(m, 9.5);
    ok(m.par.boss.calls === calls, 'she calls while sulking');
    run(m, 3);
    ok(m.par.boss.calls === calls + 1, 'she sulks for ever');
    // The bouquet.
    m = arena(2);
    m.clock = 30.5;
    m.par.boss.next = 20;
    run(m, 0.2);
    ok(!m.par.boss.bouquet, 'the bouquet early');
    run(m, 0.5);
    ok(m.par.boss.bouquet && /BOUQUET/.test(m.banner.txt) && m.par.dark > 0.4 && m.par.spot.x === her(m).x && m.ball.chicken > 25, 'no bouquet');
    ok(!m.par.rule.spot && !F.inSpot(m, her(m)), 'her lamp doubles flair');
    const times = [];
    let n = m.par.boss.calls;
    run(m, 28, () => {
      if (m.par.boss.calls > n) {
        n = m.par.boss.calls;
        times.push(m.time);
      }
      for (const p of mine(m)) place(p, 60, 60);
      Object.assign(m.ball, { x: 625, y: 284, vx: 0, vy: 0, owner: null }); // and nowhere near a keeper
      ok(m.ball.chicken > 0 || m.phase !== 'play', 'the chicken went');
    });
    ok(times.length >= 3 && Math.abs(times[1] - times[0] - 9) < 0.5 && Math.abs(times[2] - times[1] - 9) < 0.5, 'the flock every nine seconds: ' + times.map((t, i) => (i ? (t - times[i - 1]).toFixed(1) : '')).join(' '));
    m.startBreak('pens');
    run(m, 8);
    ok(!m.ball.chicken && !m.par.flocks.length && !m.par.spot && !m.par.dark, 'the bouquet in the shootout');

    // A person can walk out, with the ball, at a normal run: from right on it,
    // eight ways, after 0.6s of looking.
    let slow = 0;
    for (const p of [0, 1, 2]) {
      for (let i = 0; i < 8; i++) {
        const q = stage('pigeon');
        q.par.boss.next = 0.02;
        const c = mine(q)[p];
        q.setCtrl(q.seats[0], c);
        tidy(q);
        has(q, c, 625, 284);
        run(q, 0.05);
        const f = q.par.flocks[0];
        place(c, f.x, f.y);
        let out = 0;
        let t = 0;
        run(q, 2.5, () => {
          t += STEP;
          if (t > 0.6) Object.assign(q.seats[0].inp, { mx: Math.cos((i * Math.PI) / 4), my: Math.sin((i * Math.PI) / 4), sprint: false });
          if (!out && Math.hypot(c.x - f.x, c.y - f.y) > f.r) out = t;
          return !out;
        });
        ok(out && out < f.warn - 0.1, 'cannot walk out: player ' + p + ' way ' + i + ' took ' + out.toFixed(2));
        slow = Math.max(slow, out);
      }
    }
    console.log('     walking out with the ball, 0.6s late: ' + slow.toFixed(2) + 's at worst, of ' + Rules.BOSS.warn + 's');
    // The computer gets out too.
    let out = 0;
    for (let i = 0; i < 24; i++) {
      const q = stage('pigeon', { ai: true });
      cpu(FS, q, 'normal');
      tidy(q);
      for (const p of theirs(q)) p.frozen = 99;
      q.par.boss.next = 0.02;
      const c = mine(q)[i % 3];
      has(q, c, 200 + (i % 8) * 120, 60 + (i % 3) * 220);
      run(q, 2.3);
      out += q.par.pecked ? 0 : 1;
    }
    ok(out >= 21, 'your crew on the computer stays under the birds: out ' + out + ' of 24');
  }
  section('Lady Pigeon: call, peck, mob, two shadows, sulk, bouquet, and a way out');

  // ---------------------------------------------------------------- 6. the HUD
  {
    const c = canvas();
    const states = [
      ['train', {}, (m) => (m.par.want = { id: 'chip', text: 'A CHIP', t: 12, of: 25 })],
      ['roof', {}, (m) => ((m.par.flair[0].ovation = 6), (m.par.flair[1].pop = { txt: 'DÉJÀ VU', pts: 0, t: 1 }))],
      ['critic', {}, (m) => (m.par.act = { kind: 'mark', mark: 9, faint: true, t: 2, of: 3 })],
      ['rush', {}, (m) => (m.par.rush.warn = 1)], ['rush', {}, (m) => (m.par.rush.run = 2)],
      ['night', { leg: 'mime' }, (m) => (m.par.wall.warn = 0.5)], ['night', { leg: 'mime' }, (m) => (m.par.wall.up = 3)],
      ['pigeon', {}, (m) => ((m.par.boss.next = 0), run(m, 1))], ['pigeon', {}, (m) => ((m.par.boss.next = 0), run(m, 2.4))],
      ['pigeon', {}, (m) => ((m.par.boss.sulk = 5), (m.par.dark = 0.45), (m.par.spot = { x: 600, y: 300, r: 110 }))],
    ];
    for (const [e, o, set] of states) {
      const m = stage(e, o);
      set(m);
      const before = JSON.stringify([m.par.flair, m.par.flocks, m.par.want, m.ball.x, m.score]);
      paint(FS, m, c);
      for (const touch of [true, false]) {
        FS.Touch.on = touch;
        paint(FS, m, c);
      }
      ok(JSON.stringify([m.par.flair, m.par.flocks, m.par.want, m.ball.x, m.score]) === before, e + ': the HUD changes the match');
    }
    ok(!c.bad.length, 'drawn nowhere: ' + c.bad.slice(0, 5));
    for (const f of ['under', 'over', 'hud']) FS.ParisHud[f](c.ctx, { players: [] });
    // No rules at all.
    for (const p of [undefined, {}, { rules: {} }]) {
      const plan = fx.plan('train', { ctx: fx.ctx('barcelona') });
      FS.CareerMatch.end();
      const m = FS.CareerMatch.start(plan, { fight: 0 });
      FS.ParisTrack.watch(m, p);
      FS.ParisRules.apply(m, p);
      m.paint = FS.ParisHud;
      cpu(FS, m);
      play(m, (q, i) => i % 240 || paint(FS, q, c));
      ok(m.done && m.par.flair[0] && !m.par.flair[1] && facts(m).v === 1, 'a missing rules object');
    }
    const bare = FS.CareerMatch.start(fx.plan('train', { ctx: fx.ctx('barcelona') }), { fight: 0 });
    ok(FS.ParisTrack.facts(bare) === null, 'facts of a match nobody watched');
  }
  section('the HUD draws every state and changes none; no rules is no trouble');

  // ------------------------------------------------------ 7. watched is unwatched
  {
    const w2 = load({ mem: {} });
    const fx2 = require('./paris-fixture.js')(w2.FS);
    const dice = (seed) => vm.runInContext('(function(){let s=' + seed + ';Math.random=()=>(s=(s*48271)%2147483647)/2147483647;})()', w2);
    const tale = (e, leg, seed, bare) => {
      dice(seed);
      const m = start(w2.FS, makePlan(w2.FS, fx2, e, { ctx: fx2.ctx('barcelona'), leg }), bare);
      cpu(w2.FS, m, 'normal');
      const out = [];
      play(m, (q, i) => i % 120 || out.push([q.ball.x, q.ball.y, q.score, q.par.flair[0].total, q.players.map((p) => p.x)]));
      w2.FS.CareerMatch.end();
      return JSON.stringify(out);
    };
    for (const [e, leg] of [['critic', ''], ['night', 'mime'], ['pigeon', '']]) ok(tale(e, leg, 77, false) === tale(e, leg, 77, true), e + ': watching changes the match');
    ok(tale('train', '', 5) !== tale('train', '', 6), 'the dice are not being used');
  }
  section('a watched match is the same match');

  // --------------------------------------------------------- 8 and 9
  const results = await matches;
  let played = 0;
  results.forEach((r, i) => {
    ok(!!r, FIXTURES[i] + ': the process died');
    if (!r) return;
    played += r.played;
    for (const p of r.problems) ok(false, p);
  });
  ok(played === FIXTURES.length * EACH, 'played ' + played);
  section('every fixture, custom captains, five homes, trained and helped: ' + played + ' matches to a result');
  same(shared(), BEFORE, 'something shared changed');
  for (const [k, f] of METHODS) ok(FS.Match.prototype[k] === f, 'Match.prototype.' + k + ' was replaced');
  ok(Object.getOwnPropertyNames(FS.Match.prototype).length === METHODS.length, 'Match.prototype grew');
  section('nothing shared has changed');
  done();
}
