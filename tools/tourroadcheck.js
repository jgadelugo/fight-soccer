'use strict';
// The Legend Tour from the career's side: what it gives, once, whatever happens on the way;
// who may play it; and people who join late. Everything through the real career and real
// matches, with the score settled by hand so that it is quick.
//   node tools/tourroadcheck.js
// The Tour's own rules and screens are tools/tourcheck.js and tools/tourviewcheck.js.
const K = require('./w3kit.js');
const saves = require('./w3careers.json'); // made by tools/w3careers.js
const ROOKIE = 'fightsoccer.career.rookie';
const STOPS = ['rio', 'kings', 'encore', 'revenge', 'final'];
const BONUS = { encore: 50, revenge: 60, final: 80 };

// ---------------------------------------------------------------- one job per thread
const jobs = {};
function check() {
  const out = { bad: [], n: 0 };
  out.ok = (what, yes, more) => {
    out.n++;
    if (!yes) out.bad.push(what + (more === undefined ? '' : ': ' + (JSON.stringify(more) || '').slice(0, 260)));
  };
  return out;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
// before: a save from before this wave, which knew neither plans nor habits.
function game(name, o) {
  o = o || {};
  let save = saves[name].save;
  if (o.before) {
    const s = JSON.parse(save);
    delete s.tactics;
    delete s.emblem;
    for (const m of s.meetings) { delete m.habits; delete m.tactic; }
    save = JSON.stringify(s);
  }
  const g = K.open({ seed: o.seed || 5, store: { [ROOKIE]: save } });
  g.end = { won: true };
  g.run = again(g);
  return g;
}
// The same store read by a new page.
function again(g) {
  const run = K.career(g, {
    style: 'normal', help: false,
    play: () => ({
      style: 'normal',
      each(m, i) {
        if (i < 40 || i % 20 || m.phase !== 'play') return;
        const w = g.end.won ? 0 : 1;
        if (m.score[w] <= m.score[1 - w]) m.score[w] = m.score[1 - w] + 1;
        m.clock = Math.min(m.clock, 0.05);
      },
    }),
  });
  return run;
}
const raw = (g) => JSON.parse(g.store[ROOKIE]);
const doneOf = (g) => ((g.run.view().chapters.find((q) => q.id === 'tour') || {}).done);
const win = (g, won) => { g.end.won = won !== false; g.run.chores(); return g.run.match(); };
const count = (list, f) => list.filter(f).length;

jobs.prizes = () => {
  const t = check();
  const g = game('champion', { before: true });
  const { c } = g.run;
  const was = raw(g);
  t.ok('an old career that won Paris may go', c.view().chapters.some((q) => q.id === 'tour' && q.state === 'open'), c.view().chapters.map((q) => q.id + ':' + q.state));
  t.ok('and Paris still says it is won', c.view().stage === 'cleared');
  t.ok('it goes', c.travel('tour'));
  t.ok('on arrival nothing is given', same(raw(g).claimed, was.claimed) && raw(g).packs.length === was.packs.length && raw(g).badges.length === was.badges.length);
  let given = [];
  STOPS.forEach((e, i) => {
    g.run.chores();
    const s0 = raw(g);
    // Left halfway: nothing, and nothing lost.
    const c = g.run.c;
    const p = c.own.begin('tour', { e });
    t.ok(e + ': it can be played', !!p, p);
    if (!p) return;
    c.quit(p.attempt);
    let s1 = raw(g);
    t.ok(e + ': leaving gives nothing', same(s1.people, s0.people) && same(s1.chem, s0.chem) && same(s1.claimed, s0.claimed));
    if (i < 4) t.ok(e + ': the next one waits its turn', !c.own.begin('tour', { e: STOPS[i + 1] }));
    // Only the final has to be won: lost, it gives its match XP and no prize.
    if (e === 'final') {
      const lost = win(g, false);
      s1 = raw(g);
      t.ok('final: lost, and no prize', lost && !lost.won && !s1.claimed.some((k) => k.startsWith('tour:final:')), s1.claimed.filter((k) => k.startsWith('tour')));
      t.ok('final: lost, and still here', doneOf(g) === i, doneOf(g));
      t.ok('final: lost, and some XP for playing', lost.four.every((k) => lost.xp[k] > 0), lost.xp);
    }
    // Another page, then won.
    g.run = again(g);
    g.run.chores();
    const s2 = raw(g);
    // The second one is lost on purpose: it moves on all the same.
    const l = win(g, e !== 'kings');
    const s3 = raw(g);
    t.ok(e + ': on to the next', l && l.won === (e !== 'kings') && doneOf(g) === i + 1, doneOf(g));
    const bonus = l.four.map((k) => l.xp[k] - l.from[k]);
    t.ok(e + ': the bonus is what it says, apart from the match XP', bonus.every((n) => n >= (BONUS[e] || 0)), [bonus, l.from]);
    if (BONUS[e]) t.ok(e + ': and one bonus, not two', bonus.every((n) => n < BONUS[e] * 2), bonus);
    const mine = s3.claimed.filter((k) => k.startsWith('tour:' + e + ':'));
    t.ok(e + ': something first', mine.length > 0, mine);
    given = given.concat(mine);
    t.ok(e + ': bonds go on in a fresh match', Object.keys(s3.chem.you).some((k) => s3.chem.you[k].n > ((s2.chem.you[k] || {}).n || 0)));
    if (e === 'kings') t.ok('kings: a training pack', count(s3.packs, (q) => q.kind === 'training') > count(s2.packs, (q) => q.kind === 'training'), s3.packs);
    const meets = s3.meetings.length - s2.meetings.length;
    t.ok(e + ': a meeting with your rival or not', meets === (e === 'revenge' ? 1 : 0), meets);
  });
  const s = raw(g);
  t.ok('the cup, once', count(s.badges, (b) => b.id === 'tour-cup') === 1, s.badges.map((b) => b.id));
  t.ok('the emblem goes on by itself the first time', s.emblem === 'tour' && c.sync !== undefined && again(g).c.emblems().length === 1, s.emblem);
  t.ok('every prize once', new Set(s.claimed).size === s.claimed.length);
  t.ok('two trophies more, and no more than that', count(s.badges, () => true) === was.badges.length + 2, s.badges.map((b) => b.id));
  // Replays, on a page of their own.
  g.run = again(g);
  g.run.chores();
  STOPS.forEach((e) => {
    const s0 = raw(g);
    const p = { e };
    g.end.won = true;
    const l = g.run.match(p);
    const s1 = raw(g);
    t.ok(e + ' again: it counts as a replay', l && l.replay, l && l.replay);
    if (!l) return;
    t.ok(e + ' again: no prize', same(s1.claimed, s0.claimed) && s1.packs.length === s0.packs.length && s1.badges.length === s0.badges.length && l.four.every((k) => l.xp[k] === l.from[k]), l.xp);
    t.ok(e + ' again: some XP', l.four.every((k) => l.xp[k] > 0 && l.xp[k] < 45), l.xp);
    t.ok(e + ' again: no bond', Object.keys(s0.chem.you).length > 3 && same(s1.chem.you, s0.chem.you), s1.chem.you);
    t.ok(e + ' again: no meeting', s1.meetings.length === s0.meetings.length && same(s1.totals, s0.totals));
  });
  const S = g.FS.CareerSave;
  const once = plain(S.read(raw(g)));
  t.ok('the save can be read, and reading it again changes nothing', once && same(plain(S.read(plain(once))), once));
  t.ok('nothing of it is lost', once && same([once.claimed, once.badges, once.emblem, once.chapters, once.tactics, once.chem.you, once.meetings.length], [s.claimed, s.badges, s.emblem, raw(g).chapters, s.tactics, raw(g).chem.you, s.meetings.length]));
  return t;
};

jobs.twice = () => {
  const t = check();
  // The same result handed in twice, and by two tabs.
  const g = game('final');
  const { FS, w } = g;
  g.run.chores();
  const a = g.run.c;
  const b = FS.Career.create({ slot: 'rookie', storage: w.localStorage, random: () => 0.3 });
  b.load();
  const pa = a.own.begin('tour', { e: 'final' });
  b.sync();
  const pb = b.own.begin('tour', { e: 'final' });
  t.ok('both tabs may start it', !!pa && !!pb);
  const play = (plan) => {
    const m = FS.CareerMatch.start(plan, { fight: 0 });
    const ch = FS.CareerChapters.get('tour');
    if (ch.dress) ch.dress(m, plan);
    K.drive(FS, m, 'normal');
    K.play(m, (q, i) => { if (i > 40 && q.phase === 'play') { if (q.score[0] <= q.score[1]) q.score[0] = q.score[1] + 1; q.clock = Math.min(q.clock, 0.05); } });
    const r = plain(FS.CareerMatch.result(m));
    const facts = ch.report(m);
    FS.CareerMatch.end();
    return [r, facts];
  };
  const ra = play(pa);
  const rb = play(pb);
  t.ok('one of them counts', !!a.own.finish(ra[0], ra[1]));
  const s = g.store[ROOKIE];
  t.ok('told again: nothing', a.own.finish(ra[0], ra[1]) === null && g.store[ROOKIE] === s);
  t.ok('the other tab is told no', b.own.finish(rb[0], rb[1]) === null);
  const n = raw(g);
  t.ok('one cup, one bonus', count(n.badges, (q) => q.id === 'tour-cup') === 1 && new Set(n.claimed).size === n.claimed.length, n.claimed.filter((k) => k.startsWith('tour')));
  // A store that will not write: the game goes on, and nothing is given twice later.
  const h = game('final');
  h.run.chores();
  const before = h.store[ROOKIE];
  h.w.breakStore = true;
  const l = win(h);
  t.ok('blocked storage: the match is still told', l && l.won);
  t.ok('blocked storage: the old save is whole', h.store[ROOKIE] === before);
  h.w.breakStore = false;
  // A backup from before the final, put back after it was won.
  const k = game('final');
  k.run.chores();
  const copy = k.store[ROOKIE];
  win(k);
  k.store[ROOKIE] = copy;
  k.run = again(k);
  t.ok('a backup from before: the final is to be won again', doneOf(k) === 4);
  t.ok('and the emblem is still in the album', k.run.c.emblems().length === 1, k.run.c.emblems());
  win(k);
  const z = raw(k);
  t.ok('and gives its prize once in that career', count(z.badges, (q) => q.id === 'tour-cup') === 1 && new Set(z.claimed).size === z.claimed.length);
  return t;
};

jobs.late = () => {
  const t = check();
  const g = game('latecomer');
  const { FS } = g;
  const G = FS.CareerGrowth;
  const s0 = raw(g);
  const id = s0.signing.you;
  const level = (s, k) => G.levelOf(s.people[k].xp).level;
  const four = ['captain', s0.team.gk].concat(s0.team.out);
  const mean = Math.round(four.reduce((a, k) => a + level(s0, k), 0) / 4);
  t.ok('somebody new is about one level below', Math.abs(level(s0, id) - (mean - 1)) <= 0, [level(s0, id), mean]);
  const star = FS.STARS.find((q) => q.id === id);
  const goes = star.pos === 'gk' ? s0.team.gk : s0.team.out[0];
  const crew = star.pos === 'gk' ? { gk: id, out: s0.team.out } : { gk: s0.team.gk, out: [id, s0.team.out[1]] };
  t.ok('he can start in the middle of the Tour', g.run.c.lineup(crew));
  const bond = (s) => plain(FS.CareerSave.read(s).chem);
  const b0 = bond(raw(g));
  const l = win(g);
  const s1 = raw(g);
  t.ok('he plays and grows', l.four.includes(id) && l.xp[id] > 0, l.xp);
  t.ok('who sits keeps all he has', s1.people[goes].xp >= s0.people[goes].xp && same(s1.people[goes].picks, s0.people[goes].picks), [s0.people[goes].xp, s1.people[goes].xp]);
  const mine = Object.keys(bond(s1).you || {}).filter((k) => k.split('|').includes(id));
  t.ok('a bond with everybody he played with', mine.length === 3, mine);
  t.ok('and there was none before', !Object.keys(b0.you || {}).some((k) => k.split('|').includes(id)), Object.keys(b0.you || {}));
  // Let go, and signed again later: as good as he left, and never behind the crew.
  g.run.chores();
  const s2 = raw(g);
  t.ok('back to the bench', g.run.c.lineup({ gk: s0.team.gk, out: s0.team.out }));
  t.ok('and off it', g.run.c.drop(id) && !raw(g).team.bench.includes(id));
  t.ok('what he was is kept', raw(g).people[id].xp === s2.people[id].xp);
  const p = raw(g);
  p.packs.push({ id: 'k' + ++p.packN, kind: 'scout', must: false, ch: 'tour', fx: null, themes: null, theme: null, offer: [id] });
  g.store[ROOKIE] = JSON.stringify(p);
  g.run = again(g);
  t.ok('signed again', !!g.run.c.choose(id, p.packs[p.packs.length - 1].id, undefined));
  const s3 = raw(g);
  t.ok('with everything he had learned', s3.people[id].xp >= s2.people[id].xp && same(s3.people[id].picks, s2.people[id].picks), [s2.people[id].xp, s3.people[id].xp]);
  t.ok('and his bonds', same(Object.keys(bond(s3).you || {}).filter((k) => k.split('|').includes(id)).sort(), mine.sort()));
  t.ok('the Tour is where it was', doneOf(g) === 3, doneOf(g));
  return t;
};

jobs.gate = () => {
  const t = check();
  for (const name of ['rematch', 'paris', 'pigeon']) {
    const g = game(name, { before: true });
    const c = g.run.c;
    const s = g.store[ROOKIE];
    const q = c.view().chapters.find((x) => x.id === 'tour');
    t.ok(name + ': the Tour is not open yet', !q || q.state === 'locked', q);
    t.ok(name + ': nor is it by asking', c.travel('tour') === false && c.own.begin('tour', { e: 'rio' }) === null && !c.own.act('tour', { a: 'help' }) && g.store[ROOKIE] === s);
  }
  // Paris is won now.
  const g = game('pigeon');
  const l = win(g);
  t.ok('Lady Pigeon beaten: Paris is won', l.won && g.run.view().stage === 'cleared', g.run.view().stage);
  t.ok('and the road ends as it did', g.run.view().summary !== undefined && count(raw(g).badges, (b) => b.id === 'tour-cup') === 0);
  t.ok('the Tour is open', g.run.view().chapters.some((q) => q.id === 'tour' && q.state === 'open'));
  // The cities stay open on the way.
  g.run.chores();
  t.ok('there and back', g.run.c.travel('tour') && g.run.c.travel('rio') && g.run.c.travel('par') && g.run.view().stage === 'cleared');
  const p = g.run.c.passport();
  t.ok('the passport can be read', !!p);
  // A save from later than this game knows keeps what it does not know, or is left alone.
  const s = raw(g);
  s.chapters.tour = { state: { v: 99, what: 'later' }, cleared: false };
  g.store[ROOKIE] = JSON.stringify(s);
  const text = g.store[ROOKIE];
  let c2 = null;
  try { c2 = again(g).c; } catch (e) { c2 = null; }
  t.ok('a Tour that cannot be read breaks nothing else', !!c2 && c2.view().chapters.length >= 3 && !!c2.own.view('par'));
  t.ok('and is not written over by looking', g.store[ROOKIE] === text);
  return t;
};

const run = (name) => {
  const t = jobs[name]();
  return { name, bad: t.bad, n: t.n };
};
if (!K.serve(run) && require.main === module) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(jobs);
  K.pool(__filename, names, 4).then((all) => {
    let bad = 0;
    let n = 0;
    for (const q of all) {
      console.log((q.bad.length ? 'FAIL ' : 'ok   ') + q.name + ': ' + q.n);
      for (const b of q.bad.slice(0, 25)) console.log('  FAIL  ' + b);
      bad += q.bad.length;
      n += q.n;
    }
    console.log(bad ? 'FAILED: ' + bad + ' of ' + n : 'OK: ' + n);
    process.exitCode = bad ? 1 : 0;
  }, (e) => { console.error(e); process.exitCode = 1; });
}
