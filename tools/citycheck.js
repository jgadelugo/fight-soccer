'use strict';
// The three cities of a Rookie career, pass or fail. docs/legends/wave-3a-gameplay.md
// 1. A Classic career gets the same plans and plays the same matches as before Wave 3A.
// 2. Capt. Salsa: lose twice, then take the coached try or leave it. One prize either way.
// 3. The Rookie lessons of Buenos Aires and Paris, and only there.
// 4. Whole stretches of road: no punches, passing, fighting and defending all get through.
// How hard it all is: tools/citybalance.js.
//   node tools/citycheck.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { execFileSync } = require('child_process');
const K = require('./w3kit.js');

const root = path.join(__dirname, '..');
const BEFORE = '961e3d8'; // the last commit before the cities changed
const saves = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'w3careers.json'), 'utf8'));
const plain = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
// A game with that save in it.
function open(seed, save) {
  const g = K.open({ seed });
  if (save) g.store[g.FS.CareerSave.ROOKIE] = save;
  return g;
}

// ---------------------------------------------------------------- whole stretches, in threads
const ROADS = {
  // Somebody who never throws a punch wins the first derby.
  nopunch: (job) => tries(job, 'derby', 'defensive', (run, l) => l.won && run.c.own.view('bue').events[3].stars[1].got),
  passing: (job) => tries(job, 'short', 'combine', (run, l) => l.won),
  fighting: (job) => tries(job, 'revenge', 'brawling', (run, l) => l.won),
  defending: (job) => tries(job, 'moo', 'defensive', (run, l) => l.won),
  // Paris from the first stop to the last, with the powers they arrived with.
  paris: (job) => {
    const g = open(job.seed, saves().paris.save);
    const run = K.career(g, { style: job.style });
    const done = run.until((v) => v.chapter.id === 'par' && v.stage === 'cleared', 60);
    const s = run.state().chapters.par.state;
    return { done, shows: Object.values(s.night).filter(Boolean).length, guards: job.style === 'defensive', matches: run.log.length };
  },
};
// The same match with other dice until it goes right. n: how many it took, 0: never.
function tries(job, name, style, good) {
  for (let n = 1; n <= 12; n++) {
    const g = open(job.seed + n, saves()[name].save);
    const run = K.career(g, { style });
    run.chores();
    const l = run.match();
    if (good(run, l)) return { n };
  }
  return { n: 0 };
}

// ---------------------------------------------------------------- the game as it was
function oldGame() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'citycheck-'));
  const show = (f) => execFileSync('git', ['show', BEFORE + ':' + f], { cwd: root, maxBuffer: 1 << 26 });
  const put = (f) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), show(f));
  };
  put('index.html');
  put('tools/headless.js');
  for (const s of fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/<script src="[^"]+"/g)) put(s.slice(13, -1).split('?')[0]);
  // How players and keepers play has changed since, for everybody and on purpose. With
  // today's play in both, whatever still differs is the career's doing.
  for (const f of ['js/game.js', 'js/ending.js']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  const w = require(path.join(dir, 'tools/headless.js'))({ store: {} });
  fs.rmSync(dir, { recursive: true, force: true });
  return { w, FS: w.FS };
}
const newGame = () => {
  const g = K.open({ seed: 1 });
  return { w: g.w, FS: g.FS };
};
const dice = (g, n) => (vm.runInContext('Math', g.w).random = K.seeded(n));

// One match of this plan with these dice.
function played(g, plan, seed) {
  dice(g, seed);
  const m = g.FS.CareerMatch.start(plain(plan), { fight: 0, replay: false });
  assert(m, 'the match starts: ' + plan.title);
  const ch = g.FS.CareerChapters.get(plan.chapter);
  if (ch.dress) ch.dress(m, plain(plan));
  K.drive(g.FS, m, 'normal');
  assert(K.play(m), 'it ends: ' + plan.title);
  g.FS.CareerMatch.end();
  return { score: plain(m.score), pens: plain(m.pens && m.pens.n) };
}

// Everything between two matches, the first thing on offer every time.
function chores(c) {
  for (let i = 0; i < 100; i++) {
    const v = c.view();
    if (v.packs) {
      const p = v.pack;
      if (!p.offer) assert(c.theme(p.id, p.themes[0].id));
      else assert(c.choose(p.offer[0].id, p.id, p.kind !== 'training' && v.team.full ? v.team.bench[0].id : undefined));
    } else if (v.stage === 'captain') assert(c.captain(null));
    else if (v.training && v.training.length) assert(c.train(v.training[0], c.choice(v.training[0]).options.find((o) => !o.off).id));
    else return;
  }
  throw new Error('never done with the packs');
}
const fake = (plan, won) => ({ attempt: plan.attempt, winner: won ? 0 : 1, score: won ? [2, 0] : [0, 2], pens: null });

// Rio in a Classic career, Salsa lost twice on the way: every plan and every view of him.
function classicRio(g) {
  dice(g, 5);
  const c = g.FS.Career.create({ slot: 'classic', storage: g.w.localStorage, random: K.seeded(11) });
  c.load();
  assert(c.start('barcelona'));
  const plans = [];
  let lost = 0;
  for (let i = 0; i < 12; i++) {
    chores(c);
    const v = c.view();
    if (v.stage === 'cleared') break;
    assert.strictEqual(v.fixture.coach || null, null, 'no coach in Classic');
    assert.strictEqual(c.begin({ coached: true }), null, 'no coached try in Classic');
    const plan = c.begin();
    assert(plan);
    const lose = v.fixture.id === 'salsa' && lost < 2;
    if (lose) lost++;
    plans.push(plain(plan));
    assert(c.finish(fake(plan, !lose)));
  }
  assert.strictEqual(lost, 2);
  return plans;
}

// Every match of a chapter that runs itself, for a Classic ctx: each one lost twice, so
// that the helped ones are seen too, then won.
function classicOwn(g, id, facts) {
  const fx = require(id === 'bue' ? './buenosaires-fixture.js' : './paris-fixture.js')(g.FS);
  const ch = g.FS.CareerChapters.get(id);
  dice(g, 3);
  const ctx = fx.ctx('barcelona', { random: K.seeded(9) });
  let state = ch.fresh();
  const plans = [];
  const lost = {};
  for (let i = 0; i < 80 && !ch.cleared(state); i++) {
    if (state.offer) {
      state = ch.act(state, ctx, { a: 'walk' }).state;
      continue;
    }
    const plan = ch.plan(state, ctx, 'a' + i);
    assert(plan, id + ' plans');
    plans.push(plain(plan));
    lost[plan.fixture] = (lost[plan.fixture] || 0) + 1;
    const won = lost[plan.fixture] > 2;
    const r = fake(plan, won);
    const out = ch.finish(state, ctx, plan, r, Object.assign({ attempt: r.attempt, goals: [], fights: [], moves: [], style: [0, 0] }, facts));
    assert(out, id + ' finishes ' + plan.fixture);
    state = out.state;
  }
  assert(ch.cleared(state), id + ' can be walked to the end');
  return plans;
}

function classic() {
  const was = oldGame();
  const now = newGame();
  const sets = [
    ['rio', classicRio(was), classicRio(now)],
    ['bue', classicOwn(was, 'bue'), classicOwn(now, 'bue')],
    ['par', classicOwn(was, 'par'), classicOwn(now, 'par')],
  ];
  for (const [id, a, b] of sets) assert.deepStrictEqual(b, a, id + ': a Classic career gets the plans it always got');
  const all = sets.reduce((q, s) => q.concat(s[2]), []);
  const sample = ['salsa', 'enforcers', 'short', 'moo', 'rush', 'guests', 'night-ourlet', 'pigeon'];
  sample.forEach((f, i) => {
    const plan = all.filter((p) => p.fixture === f).pop();
    assert(plan, 'a plan for ' + f);
    assert.deepStrictEqual(played(now, plan, 40 + i), played(was, plan, 40 + i), f + ': the same dice, the same Classic match');
  });
  console.log('ok   Classic: ' + all.length + ' plans as before, ' + sample.length + ' matches to the same score');
  // The Rookie lines of Rio are not there for anybody else.
  for (const f of now.FS.CareerChapters.get('rio').fixtures) {
    const old = was.FS.CareerChapters.fixture('rio', f.id);
    const c = { rival: 'Madrid', signed: 'Rei' };
    assert.strictEqual(now.FS.CareerChapters.say(f.blurb, c), was.FS.CareerChapters.say(old.blurb, c));
    assert.notStrictEqual(now.FS.CareerChapters.say(f.blurb, Object.assign({ rookie: true }, c)), now.FS.CareerChapters.say(f.blurb, c));
  }
  console.log('ok   Rio: the Rookie lines only where ctx says rookie');
}

// ---------------------------------------------------------------- Capt. Salsa
function salsa() {
  const start = saves().salsa.save; // beaten twice already
  const claimed = (g) => JSON.parse(g.store[g.FS.CareerSave.ROOKIE]).claimed.slice().sort();
  const career = (g) => {
    const run = K.career(g, {});
    run.chores();
    return run.c;
  };
  const prizes = {};
  for (const coached of [false, true]) {
    let g = open(1, start);
    let c = career(g);
    const offer = c.view().fixture;
    assert.strictEqual(offer.id, 'salsa');
    assert(offer.coach && offer.coach.hint, 'two losses: a coached try is on the table');
    // Taken or not, quitting and a reload leave it there.
    const first = c.begin(coached ? { coached: true } : undefined);
    assert.strictEqual(first.difficulty, coached ? 'beginner' : 'normal');
    assert.strictEqual(!!first.coached, coached);
    assert(c.quit(first.attempt));
    g = open(2, g.store[g.FS.CareerSave.ROOKIE]);
    c = career(g);
    assert(c.view().fixture.coach, 'still offered after a reload');
    const plan = c.begin(coached ? { coached: true } : undefined);
    const had = claimed(g);
    const got = c.finish(fake(plan, true));
    assert(got, 'the win counts');
    assert.strictEqual(c.finish(fake(plan, true)), null, 'once only');
    prizes[coached] = { keys: claimed(g).filter((k) => !had.includes(k)), rewards: plain(got.rewards.map((r) => r.name)) };
    assert(prizes[coached].keys.length, 'it pays');
    chores(c);
    assert.strictEqual(c.view().fixture.coach || null, null, 'no coach once he is beaten');
    assert.strictEqual(c.begin({ fx: 'salsa', coached: true }), null, 'nor in a replay');
    const again = c.begin({ fx: 'salsa' });
    assert.strictEqual(again.difficulty, 'normal', 'a replay is the match itself');
  }
  assert.deepStrictEqual(prizes[true], prizes[false], 'the same prize either way');
  // Before two losses there is nothing to offer.
  const g = open(3, saves().rematch.save);
  const c = career(g);
  c.finish(fake(c.begin(), true));
  chores(c);
  for (let lost = 0; lost < 2; lost++) {
    assert.strictEqual(c.view().fixture.id, 'salsa');
    assert.strictEqual(c.view().fixture.coach || null, null, 'no coach after ' + lost + ' losses');
    assert.strictEqual(c.begin({ coached: true }), null);
    c.finish(fake(c.begin(), false));
    chores(c);
  }
  assert(c.view().fixture.coach, 'and there after the second');
  console.log('ok   Salsa: offered after two losses, taken or not, one prize, gone once won');
}

// ---------------------------------------------------------------- the lessons
function lessons() {
  const g = newGame();
  const bfx = require('./buenosaires-fixture.js')(g.FS);
  const pfx = require('./paris-fixture.js')(g.FS);
  const bue = g.FS.CareerChapters.get('bue');
  const par = g.FS.CareerChapters.get('par');
  // Paris says so in the plan, for a Rookie only.
  const rp = par.plan(par.fresh(), Object.assign(pfx.ctx('barcelona'), { rookie: true }), 'x');
  assert.strictEqual(rp.rules.flair.rookie, true);
  assert.strictEqual(par.plan(par.fresh(), pfx.ctx('barcelona'), 'x').rules.flair.rookie, undefined);

  const flair = (rookie) => {
    const plan = plain(rp);
    if (!rookie) delete plan.rules.flair.rookie;
    dice(g, 1);
    const m = g.FS.CareerMatch.start(rookieFree(plan), { fight: 0, replay: false });
    g.FS.ParisTrack.watch(m, plan);
    g.FS.ParisRules.apply(m, plan);
    m.phase = 'play';
    const mine = m.players.find((p) => p.team === 0 && p.role === 'gk');
    const theirs = m.players.find((p) => p.team === 1 && p.role === 'gk');
    m.credit(theirs, 'save');
    m.credit(mine, 'save');
    m.credit(m.players.find((p) => p.team === 0 && p.role !== 'gk'), 'steal');
    const f = g.FS.ParisTrack.facts(m);
    g.FS.CareerMatch.end();
    return f;
  };
  assert.deepStrictEqual(plain(flair(true).moves.map((q) => q.id).sort()), ['save', 'steal']);
  assert(flair(true).style[0] > 0);
  assert.strictEqual(flair(true).style[1], 0, 'only your own saves and tackles');
  assert.strictEqual(flair(false).style[0], 0);
  console.log('ok   Paris: saves and clean tackles are flair for a Rookie');

  // Buenos Aires: a pass to somebody in space gets them going.
  const space = (rookie) => {
    const plan = bue.plan(bue.fresh(), bfx.ctx('barcelona'), 'y');
    dice(g, 2);
    const m = g.FS.CareerMatch.start(rookieFree(plan), { fight: 0, replay: false });
    if (rookie) plan.ruleset = 'rookie';
    g.FS.BueRules.apply(m, plan);
    m.phase = 'play';
    const [a, b] = m.players.filter((p) => p.team === 0 && p.role !== 'gk');
    for (const p of m.players) if (p.team === 1) Object.assign(p, { x: 1000, y: 40 });
    Object.assign(b, { x: 300, y: 300 });
    Object.assign(m.ball, { lastKicker: a, passKick: m.ball.kickId, shot: false, owner: null });
    m.give(b);
    g.FS.CareerMatch.end();
    return b.eff.turbo;
  };
  assert(space(true) > 0, 'in space, off you go');
  assert.strictEqual(space(false), 0);
  console.log('ok   Buenos Aires: the space lesson, for a Rookie');
}
// A fixture's plan has no Rookie levels, so it starts as a Classic match would.
const rookieFree = (plan) => Object.assign(plain(plan), { ruleset: 'classic' });

// ----------------------------------------------------------------
async function main() {
  const t0 = Date.now();
  const jobs = [
    { road: 'nopunch', seed: 100 }, { road: 'passing', seed: 200 }, { road: 'fighting', seed: 300 }, { road: 'defending', seed: 400 },
    { road: 'paris', style: 'combine', seed: 21 }, { road: 'paris', style: 'brawling', seed: 22 }, { road: 'paris', style: 'defensive', seed: 23 },
  ];
  const roads = K.pool(__filename, jobs, 3);
  classic();
  salsa();
  lessons();
  const got = await roads;
  const [nopunch, passing, fighting, defending] = got;
  assert(nopunch.n, 'the no-punch objective can be done');
  assert(passing.n, 'passing wins the short-handed match');
  assert(fighting.n, 'a fighting crew wins the revenge match');
  assert(defending.n, 'a defensive crew gets past Big Moo');
  console.log('ok   Buenos Aires: no punches (try ' + nopunch.n + '), passing (try ' + passing.n + '), fighting (try ' + fighting.n + '), Big Moo (try ' + defending.n + ')');
  got.slice(4).forEach((q, i) => {
    const style = jobs[4 + i].style;
    assert(q.done, style + ' finishes Paris');
    assert.strictEqual(q.shows, 3, style + ' plays all three shows');
    console.log('ok   Paris: ' + style + ' finishes it in ' + q.matches + ' matches');
  });
  console.log('cities: all good (' + Math.round((Date.now() - t0) / 1000) + ' s)');
}

if (!K.serve((job) => ROADS[job.road](job))) main().catch((e) => { console.error(e); process.exit(1); });
