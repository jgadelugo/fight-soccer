'use strict';
// Headless check of the Legend Tour: the real game and the real career, from saved
// careers that have won Paris. Full times are set by hand, so it is quick.
//   node tools/tourcheck.js
// How hard the stops are, and what they do to XP: tools/pacing.js
const K = require('./w3kit.js');
const careers = require('./w3careers.js').read();

let failed = 0;
let asked = 0;
function ok(yes, what) {
  asked++;
  if (yes) return;
  failed++;
  if (failed < 30) console.log('  FAILED: ' + what);
}
const plain = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + (JSON.stringify(a).length < 200 ? ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b) : ''));
const section = (what) => console.log(what);

const STOPS = ['rio', 'kings', 'encore', 'revenge', 'final'];
const WON = [['THE RIO BOTTLE CAP'], ['TRAINING PACK'], ['+50 XP'], ['+60 XP'], ['THE TOUR CUP', '+80 XP']];
const CLAIMS = ['tour:rio:keepsake', 'tour:kings:training', 'tour:encore:xp', 'tour:revenge:xp', 'tour:final:trophy', 'tour:final:xp'];

// ---------------------------------------------------------------- a game to poke at
function game(name, seed, store) {
  const g = K.open({ seed: seed || 5, store: store || {} });
  const key = g.FS.CareerSave.ROOKIE;
  if (name && !g.store[key]) g.store[key] = careers[name].save;
  g.run = K.career(g, {});
  g.c = g.run.c;
  g.run.chores();
  g.save = () => JSON.parse(g.store[key]);
  g.tour = () => g.c.own.view('tour');
  g.state = () => {
    const q = g.save().chapters.tour;
    return q ? q.state : null;
  };
  g.keys = () => g.save().claimed.filter((k) => k.startsWith('tour'));
  g.xp = () => {
    const q = g.save().people;
    return Object.keys(q).reduce((a, k) => ((a[k] = q[k].xp), a), {});
  };
  g.four = () => {
    const t = g.save().team;
    return ['captain', t.gk].concat(t.out);
  };
  // A match of the Tour, started but not played.
  g.start = (what) => {
    const plan = g.c.own.begin('tour', what);
    if (!plan) return null;
    const m = g.FS.CareerMatch.start(plan, { fight: 0, replay: false });
    if (!m) throw new Error('the match would not start: ' + plan.title);
    g.FS.CareerChapters.get('tour').dress(m, plan);
    return { plan, m };
  };
  g.end = (q, a, b, pens) => {
    const { m } = q;
    m.score = [a, b];
    m.pens = pens ? { team: 0, n: pens, m: [[1, 1, 0, 1, 0], [1, 0, 1, 0, 0]], t: 0, p: null, res: '' } : null;
    m.endMatch();
    m.done = true;
    const r = g.FS.CareerMatch.result(m);
    const facts = g.FS.CareerChapters.get('tour').report(m);
    g.FS.CareerMatch.end();
    return { r, facts, got: g.c.own.finish(r, facts) };
  };
  // A scouting match, won, and whatever they asked for taken as done.
  g.scout = () => {
    g.FS.CareerScout.met = () => true;
    const plan = g.c.begin({ scout: true });
    if (!plan) return null;
    const m = g.FS.CareerMatch.start(plan, { fight: 0, replay: false });
    m.score = [3, 0];
    m.endMatch();
    m.done = true;
    const r = g.FS.CareerMatch.result(m);
    g.FS.CareerMatch.end();
    const got = g.c.finish(r);
    g.run.chores();
    return got;
  };
  g.match = (what, a, b, pens) => {
    const q = g.start(what);
    if (!q) return null;
    const got = g.end(q, a, b, pens).got;
    if (got) got.plan = q.plan;
    g.run.chores();
    return got;
  };
  return g;
}
const win = (g, what) => g.match(what, 3, 0);
const lose = (g, what) => g.match(what, 0, 2);
const go = (name, seed, store) => {
  const g = game(name, seed, store);
  ok(g.c.travel('tour'), name + ' cannot travel to the Tour');
  return g;
};
const others = (g) => {
  const q = g.save().chapters;
  return Object.keys(q).filter((k) => k !== 'tour').map((k) => [k, q[k]]);
};

// ------------------------------------------------------------ 1. who may go
{
  const g = game('pigeon');
  const FS = g.FS;
  same(FS.CareerChapters.problems(FS.CareerChapters.tour, true), [], 'the chapter is not well formed');
  ok(!g.c.travel('tour') && !g.c.own.begin('tour'), 'open before Paris is won');
  ok(g.c.view().chapters.find((q) => q.id === 'tour').state === 'locked', 'not shown as locked');
  for (const name of ['champion', 'struggler', 'explorer']) {
    const old = game(name);
    ok(old.c.view().chapters.find((q) => q.id === 'tour').state === 'open', name + ': not open after Paris');
    ok(old.c.travel('tour'), name + ': cannot travel');
    const v = old.tour();
    ok(v && v.at === 0 && v.events.length === 5 && v.stage === 'match', name + ': no fresh view');
    same(v.events.map((e) => e.state), ['next', 'locked', 'locked', 'locked', 'locked'], name + ' states');
    ok(v.events.every((e) => !e.bonus.got && e.bonus.text), name + ': bonus not told beforehand');
    same(old.keys(), [], name + ': something handed out for looking');
  }
  ok(!FS.CareerChapters.list('classic').some((q) => q.id === 'tour'), 'listed in Classic');
  const c = FS.Career.create({ storage: g.w.localStorage });
  if (c.load() !== 'ok') c.start('madrid');
  ok(!c.travel('tour') && !c.own.begin('tour') && c.own.view('tour') === null, 'Classic can go');
  section('locked before Paris, open for old cleared careers, not in Classic');
}

// ------------------------------------------------------------ 2. winning all five
{
  const g = go('champion');
  const before = plain(others(g));
  const badges = g.save().badges.map((b) => b.id);
  const packs = g.save().packs.length;
  STOPS.forEach((e, i) => {
    const xp = g.xp();
    const meetings = g.save().meetings.length;
    const q = g.start();
    ok(q && q.plan.e === e && !q.plan.replay, 'stop ' + (i + 1) + ' is ' + (q && q.plan.e));
    const st = plain(g.state());
    const { r, facts, got } = g.end(q, 3, 0);
    ok(got, e + ' did not count');
    for (const name of WON[i]) ok(got.rewards.filter((w) => w.name === name).length === 1, e + ' should give ' + name + ' once: ' + got.rewards.map((w) => w.name));
    same(g.keys(), CLAIMS.slice(0, i < 4 ? i + 1 : 6), e + ' claims');
    const bonus = [0, 0, 50, 60, 80][i];
    for (const q2 of got.gains) {
      const part = q2.parts.filter((p) => p.text === 'Reward').reduce((a, p) => a + p.n, 0);
      // A victory can bring a reward of its own; the Tour's part is at least its own.
      ok(part >= bonus, e + ' bonus XP for ' + q2.card.key + ' is ' + part);
      ok(g.xp()[q2.card.key] === xp[q2.card.key] + q2.gained, e + ' XP does not add up');
    }
    ok(got.outcome.meeting === (e === 'revenge'), e + ' meeting ' + got.outcome.meeting);
    ok(g.save().meetings.length === meetings + (e === 'revenge' ? 1 : 0), e + ' meetings in the career');
    // full time comes again
    const after = plain(g.save());
    ok(g.c.own.finish(r, facts) === null, e + ' counted twice');
    same(g.save(), after, e + ' a second finish changed the career');
    ok(JSON.stringify(st) !== JSON.stringify(g.state()), e + ' state unchanged');
    g.run.chores();
  });
  const v = g.tour();
  ok(v.stage === 'cleared' && v.champion && v.champion.won === 5 && v.champion.record, 'no champions');
  same(v.trophies.map((t) => t.id), ['tour-rio', 'tour-cup'], 'trophies');
  const now = g.save().badges.map((b) => b.id);
  same(now.slice(0, badges.length), badges, 'old badges changed');
  same(now.filter((b) => b.startsWith('tour')), ['tour-rio', 'tour-cup'], 'new badges');
  ok(!g.save().claimed.includes('tour:chapter:champion:0'), 'a champion pack for a side chapter');
  ok(g.save().packs.length === packs, 'packs left over');
  same(others(g), before, 'other chapters changed');
  ok(g.c.view().stage === 'cleared', 'the career does not say cleared');
  ok(g.FS.CareerChapters.get('tour').summary(g.state()).finale.e === 'final', 'no finale to replay');
  section('all five won: each bonus once, no champion pack, nothing else touched');

  // ---------------------------------------------------------- 3. replays
  for (const e of STOPS) {
    for (const [a, b] of [[4, 0], [0, 3]]) {
      const claimed = plain(g.save().claimed);
      const meetings = g.save().meetings.length;
      const got = g.match({ e }, a, b);
      ok(got && got.plan.replay && got.outcome.replay, e + ' replay not said');
      ok(got && !got.outcome.meeting, e + ' replay counted as a meeting');
      ok(got && !got.rewards.some((w) => WON.flat().includes(w.name) && w.name !== 'TRAINING PACK'), e + ' replay paid a bonus');
      same(g.save().claimed.filter((k) => k.startsWith('tour')), claimed.filter((k) => k.startsWith('tour')), e + ' replay claimed');
      ok(g.save().meetings.length === meetings, e + ' replay added a meeting');
      ok(g.state().at === 5, e + ' replay moved');
    }
  }
  section('replays: no bonus, no meeting, nothing moves');
}

// ------------------------------------------------------------ 4. losing, and the final
{
  let g = go('struggler');
  STOPS.slice(0, 4).forEach((e, i) => {
    const got = lose(g);
    ok(got && g.state().at === i + 1, e + ' lost should still move on');
    same(g.keys(), CLAIMS.slice(0, i + 1), e + ' lost: bonus');
    g = game(null, 5 + i, g.store); // closing the page between matches
    ok(g.tour().at === i + 1, e + ' forgotten after a reload');
  });
  const at = (n) => (n > 4 ? 'beginner' : n > 2 ? 'easy' : 'normal'); // of the try after n - 1 losses
  for (let n = 1; n <= 5; n++) {
    ok(!g.FS.CareerChapters.get('tour').helping(g.state()) === (n <= 2), 'help after ' + (n - 1) + ' losses');
    const got = lose(g);
    ok(got && got.outcome.next === 'map' && g.state().at === 4 && g.state().finalLost === n, 'lost final ' + n);
    ok(got.plan.difficulty === at(n) && !!got.plan.rules.help === n > 2, 'help in plan ' + n);
    same(g.keys(), CLAIMS.slice(0, 4), 'a lost final paid');
    const ev = g.tour().events[4];
    ok(ev.retry && !!ev.help === n >= 2 && /lunch/.test(ev.help) === n >= 4, 'the screen after ' + n + ' losses: ' + ev.help);
    if (n === 3) g = game(null, 8, g.store); // closing the page keeps the count
  }
  g = game(null, 9, g.store);
  const q = g.start();
  ok(q.plan.difficulty === 'beginner' && q.m.meter[0] >= 0.5, 'the help is not real');
  const got = g.end(q, 1, 0).got;
  ok(got && got.outcome.next === 'champion' && g.state().at === 5 && g.state().finalLost === 0, 'the helped final');
  same(g.keys(), CLAIMS, 'the helped final gives the same prize');
  ok(!g.FS.CareerChapters.get('tour').helping(g.state()), 'still helping');
  const again = g.match({ e: 'final' }, 0, 1);
  ok(again && again.plan.difficulty === 'normal' && !again.plan.rules.help, 'help on a replay');
  section('lost stops move on, the final waits and helps, reloads change nothing');
}

// ------------------------------------------------------------ 5. quit, spam, penalties
{
  const g = go('explorer');
  const st = plain(g.save().chapters.tour || null);
  let q = g.start();
  const xp = g.xp();
  ok(g.c.quit(q.plan.attempt), 'cannot quit');
  const r = g.end(q, 3, 0);
  ok(r.got === null, 'a match that was quit counted');
  same(g.save().chapters.tour || null, st, 'quitting moved the Tour');
  same(g.xp(), xp, 'quitting paid XP');
  same(g.keys(), [], 'quitting paid a bonus');
  const before = plain(g.save());
  for (let i = 0; i < 60; i++) ok(!g.c.own.act('tour', [null, {}, { a: 'sign', id: 'pulga' }, { a: 'dress' }, 'x'][i % 5]), 'act did something');
  same(g.save(), before, 'act spam changed the career');
  const got = g.match(undefined, 1, 1, [4, 2]);
  ok(got && got.outcome.won && got.outcome.pens && g.state().events.rio.won === 1, 'won on penalties');
  ok(!g.c.own.begin('tour', { e: 'final' }) && !g.c.own.begin('tour', { e: 'nothing' }), 'a stop that is not open started');
  // An older plan cannot be finished once another match has started.
  const a = g.start();
  g.FS.CareerMatch.end();
  const b = g.start();
  ok(g.end(a, 3, 0).got === null, 'the first of two starts counted');
  g.c.quit(b.plan.attempt);
  section('quitting, act spam, penalties, locked stops, stale attempts');
}

// ------------------------------------------------------------ 6. storage that refuses, another tab
{
  const g = go('champion');
  const kept = g.store[g.FS.CareerSave.ROOKIE];
  g.w.breakStore = true;
  let threw = false;
  try {
    for (let i = 0; i < 5; i++) ok(g.match(undefined, 2, 0), 'no storage: match ' + i + ' did not count');
  } catch (e) {
    threw = true;
    console.log(e.stack);
  }
  ok(!threw && g.tour().at === 5 && g.tour().saved === false, 'no storage: it should last until the page closes');
  same(g.store[g.FS.CareerSave.ROOKIE], kept, 'no storage: something was written');

  const one = go('champion');
  const two = game(null, 8, one.store);
  const q = one.start();
  ok(win(two) || win(two), 'the other tab could not play'); // the first try reads what is newer
  const after = plain(two.save());
  const late = one.end(q, 3, 0);
  ok(late.got === null, 'an old tab counted the same stop again');
  same(two.save(), after, 'an old tab wrote over newer progress');
  same(two.keys(), ['tour:rio:keepsake'], 'two tabs, one bonus');
  section('storage that refuses, and a second tab');
}

// ------------------------------------------------------------ 7. changing the crew mid-Tour
{
  const g = go('champion');
  win(g);
  win(g);
  const t = g.save().team;
  const sub = t.bench.find((k) => g.FS.STARS.find((s) => s.id === k).pos !== 'gk');
  const out = t.out[0];
  ok(sub, 'the saved career has nobody on the bench');
  ok(g.c.lineup({ gk: t.gk, out: [sub, t.out[1]] }), 'cannot swap');
  let xp = g.xp();
  const got = win(g);
  ok(got && got.plan.sides[0].out.includes(sub) && !got.plan.sides[0].out.includes(out), 'the swap is not on the pitch');
  ok(g.xp()[sub] >= xp[sub] + 50 && g.xp()[out] === xp[out], 'the bonus should go to who plays');
  // Let him go, then sign him again by scouting.
  ok(g.c.drop(out), 'cannot let him go');
  ok(g.c.target(out), 'cannot scout him again');
  ok(g.scout(), 'the scout match did not count');
  ok(g.save().team.bench.concat(g.save().team.out).includes(out), 'not signed again');
  same(g.keys(), CLAIMS.slice(0, 3), 'signing somebody again paid again');
  section('swapping a starter, letting one go and signing him again');

  // Somebody new: about one level under the starters, and chemistry comes with playing.
  const G = g.FS.CareerGrowth;
  const starters = g.four().map((k) => G.levelOf(g.save().people[k].xp).level);
  const free = g.c.missions().filter((q) => q.state === 'open')[0];
  ok(free && g.c.target(free.star.id), 'nobody left to scout');
  ok(g.scout(), 'no late signing');
  const id = free.star.id;
  const level = G.levelOf(g.save().people[id].xp).level;
  const mean = starters.reduce((a, b) => a + b, 0) / starters.length;
  ok(level >= Math.floor(mean) - 2 && level <= mean, 'a late signing comes at level ' + level + ', starters ' + starters);
  const now = g.save().team;
  const pos = g.FS.STARS.find((s) => s.id === id).pos;
  const want = pos === 'gk' ? { gk: id, out: now.out } : { gk: now.gk, out: [id, now.out[1]] };
  ok(g.c.lineup(want), 'the new one cannot start');
  const bonds = () => g.c.view().chem.pairs.filter((q) => JSON.stringify(q).includes('"' + id + '"'));
  const was = JSON.stringify(bonds());
  win(g);
  win(g);
  ok(bonds().length > 0 && JSON.stringify(bonds()) !== was, 'no chemistry with the late signing');
  ok(g.tour().stage === 'cleared', 'the Tour did not finish with the new one');
  same(g.keys(), CLAIMS, 'claims at the end');
  section('a late signing: level ' + level + ' beside starters ' + starters.join(',') + ', and chemistry');
}

// ------------------------------------------------------------ 8. the other side, for any crew
{
  const { FS } = game('champion');
  const Cast = FS.TourCast;
  const gks = FS.STARS.filter((s) => s.pos === 'gk').map((s) => s.id);
  const outs = FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
  const dice = K.seeded(11);
  const some = (a, n) => a.map((x) => [dice(), x]).sort((x, y) => x[0] - y[0]).slice(0, n).map((q) => q[1]);
  let bad = 0;
  for (let i = 0; i < 400; i++) {
    const mine = { gk: some(gks, 1)[0], out: some(outs, 2) };
    // Now and then somebody has everybody.
    const you = Object.assign({ bench: [], owned: i % 7 ? some(outs, 4) : FS.STARS.map((s) => s.id) }, mine);
    const rival = { gk: some(gks, 1)[0], out: some(outs.concat(mine.out), 2) };
    for (const id of Object.keys(Cast.PEOPLE)) {
      const t = Cast.squad(id, { you, rival });
      const all = [t.gk].concat(t.out);
      if (all.length !== 3 || new Set(all).size !== 3 || !gks.includes(t.gk) || t.out.some((k) => !outs.includes(k)) || all.some((k) => k === mine.gk || mine.out.includes(k))) bad++;
    }
    const t = Cast.legal({ you }, i % 3 ? rival.gk : mine.gk, i % 5 ? rival.out : ['nobody', mine.out[0]]);
    const all = [t.gk].concat(t.out);
    if (new Set(all).size !== 3 || !gks.includes(t.gk) || t.out.length !== 2 || t.out.some((k) => !outs.includes(k)) || all.some((k) => k === mine.gk || mine.out.includes(k))) bad++;
  }
  ok(!bad, bad + ' illegal crews');
  for (const id of Object.keys(Cast.PEOPLE)) {
    const l = Cast.legend(id);
    same(FS.Legends.clean(l), l, id + ' legend');
    ok(FS.Legends.left(l) >= 0, id + ' is over budget');
    ok(!Cast.RAW[id] || JSON.stringify(l) === JSON.stringify(Cast.RAW[id]), id + ' was changed by the rules');
  }
  section('legal crews for 400 odd squads, and legends within the budget');
}

// ------------------------------------------------------------ 9. a state nobody should trust
{
  const g = go('champion');
  const ch = g.FS.CareerChapters.get('tour');
  ok(ch.read(ch.fresh()), 'a fresh state is turned down');
  const states = [plain(ch.fresh())];
  for (let i = 0; i < 4; i++) {
    lose(g);
    states.push(plain(g.state()));
  }
  lose(g);
  states.push(plain(g.state()));
  win(g);
  states.push(plain(g.state()));
  for (const s of states) same(ch.read(plain(s)), s, 'a good state at ' + s.at);
  const bad = [
    null, 5, 'x', [], {},
    { v: 2 }, { at: 6 }, { at: -1 }, { at: 2.5 }, { last: 3 }, { played: 99 }, { finalLost: 3 }, { events: null }, { events: [] }, { events: { moon: {} } }, { extra: 1 },
  ];
  const done = states[states.length - 1];
  const all = bad.map((q) => (q && typeof q === 'object' && !Array.isArray(q) && Object.keys(q).length ? Object.assign(plain(done), q) : q));
  const bend = (f) => {
    const s = plain(done);
    f(s);
    all.push(s);
  };
  bend((s) => delete s.events.rio);
  bend((s) => (s.events.rio.stars = [true, true]));
  bend((s) => (s.events.rio.stars[0] = true)); // a star for a match never won
  bend((s) => (s.events.rio.won = 5));
  bend((s) => (s.events.rio.best = { score: [1, 1], pens: null }));
  bend((s) => (s.events.rio.best = { score: [3, 0], pens: null }));
  bend((s) => (s.events.kings.stars[1] = true));
  bend((s) => (s.events.final.won = 0));
  bend((s) => (s.at = 3));
  bend((s) => (s.events.rio = null));
  const trap = plain(done);
  Object.defineProperty(trap, 'events', { get: () => { throw new Error('boo'); }, enumerable: true });
  all.push(trap);
  let threw = 0;
  let passed = 0;
  for (const s of all) {
    try {
      if (ch.read(s) !== null) passed++;
      else if (ch.view(s, {}) !== null || ch.stars(s).got !== 0 || ch.cleared(s) || ch.summary(s) !== null || ch.helping(s) || ch.plan(s, {}, 'c1') !== null || ch.finish(s, {}, {}, {}, {}) !== null) passed++;
    } catch (e) {
      threw++;
    }
  }
  ok(!passed && !threw, passed + ' bad states passed, ' + threw + ' threw');
  section('tampered states are turned down, and nothing throws');
}

console.log(failed ? failed + ' of ' + asked + ' FAILED' : 'all ' + asked + ' checks passed');
process.exitCode = failed ? 1 : 0;
