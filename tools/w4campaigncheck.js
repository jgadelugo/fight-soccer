// Wave 4A, the campaign: a quick guard on what was fixed and on what must stay true.
//   node tools/w4campaigncheck.js
// Seeded real matches, so the same code gives the same answer. The bounds are wide: they
// break when the game changes, not when the dice do. The numbers behind them come from
// tools/w4campaign.js. W4_THREADS sets the threads (4 at most here).
const B = require('./w4kit.js');
const K = require('./w3kit.js');
const bench = require('./w4campaign.js');

const EVENTS = { derbi: 'beat', foto: 'block', pase: 'save' };
const counted = { beat: (f) => f.tactic_beaten, block: (f) => f.photo.saved + f.photo.blocked, save: (f) => f.saves };

// One Venezuela match on a saved trip, played and recorded the way the game does it.
function starJob(q) {
  const g = K.open({ seed: q.seed });
  const FS = g.FS;
  g.store[FS.CareerSave.ROOKIE] = q.save;
  let live = null;
  let facts = null;
  // What the match told the chapter, as it told it.
  const ch = FS.CareerChapters.get('ven');
  const report = ch.report;
  ch.report = (m) => (facts = report.call(ch, m));
  const run = K.career(g, { style: 'normal', each: (l, x) => (live = Object.keys(x.m.ven.got)) });
  run.chores();
  if (!run.match({ e: q.e })) throw new Error('no match at ' + q.e);
  const after = JSON.parse(g.store[FS.CareerSave.ROOKIE]).chapters.ven.state.events[q.e].stars;
  return { count: counted[EVENTS[q.e]](facts), live: live.includes(EVENTS[q.e]), after };
}

const work = (job) => (job.part === 'star' ? starJob(job) : bench.work(job));

let failed = 0;
const ok = (cond, what) => {
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) failed++;
};
const flat = (a) => [].concat(...a);
const share = (a, f) => a.filter(f).length / a.length;
const pct = (v) => Math.round(v * 100) + '%';

async function main() {
  const t0 = Date.now();
  const threads = Math.min(4, Number(process.env.W4_THREADS) || 4);
  const g = K.open({ seed: 1 });
  const FS = g.FS;

  // ---- the counted stars, on paper
  const need = FS.VenezuelaTrack.NEEDS;
  ok(need.beat === 3 && need.block === 3 && need.save === 4, 'the stars that came free take 3, 3 and 4');

  // ---- the rival's plans: one clear habit or none
  const habits = (o) => Object.assign({ v: 1, goals: 0, assisted: 0, shots: 0, long: 0, longGoals: 0, fights: 0, breaks: 0, specials: 0, by: {} }, o);
  const planFor = (h) => FS.CareerRival.plan({ meetings: [{ habits: habits(h) }, { habits: habits(h) }], seed: 'x', team: { out: [] }, levels: {} });
  const sound = FS.RivalTrack.sound(habits({}));
  ok(sound, 'the made-up habits are the shape the game keeps');
  ok((planFor({ goals: 2, assisted: 2 }) || {}).id === 'receiver', 'two games of set-up goals are a habit');
  ok(planFor({ goals: 1 }) === null, 'one goal is not');
  ok(planFor({ goals: 2, assisted: 2, shots: 5, long: 5 }) === null, 'two habits as strong as each other are no plan');

  // ---- real matches
  const trip = bench.work({ part: 'trip', i: 0, seed: 7 });
  const jobs = [];
  for (const e of Object.keys(EVENTS)) {
    const save = trip.find((q) => q.e === e).save;
    for (let i = 0; i < 8; i++) jobs.push({ part: 'star', e, save, seed: 100 + i });
  }
  const salsa = [['none', 'easy'], ['beginner', 'easy'], ['beginner', 'child']];
  for (const [coach, style] of salsa) for (let from = 0; from < 24; from += 8) jobs.push({ part: 'salsa', coach, style, seed: 1, from: 10000 + from, to: 10000 + from + 8 });
  for (let i = 0; i < 12; i++) jobs.push({ part: 'final', style: 'easy', way: false, off: false, save: ['champion', 'struggler', 'explorer', 'final'][i % 4], seed: 10000, from: i, to: i + 1 });
  for (const id of ['lane', 'deep']) jobs.push({ part: 'weakness', id, role: 'answers', on: true, career: 'derby', base: 0, from: 0, to: 12 });
  const got = await B.pool(__filename, jobs, threads);
  const of = (f) => got.filter((_, i) => f(jobs[i]));

  for (const e of Object.keys(EVENTS)) {
    const id = EVENTS[e];
    const fresh = of((j) => j.part === 'star' && j.e === e);
    const k = e === 'derbi' ? 1 : e === 'foto' ? 1 : 2; // where that star sits
    const seen = fresh.map((x) => x.count).join(' ');
    ok(fresh.every((x) => x.live === x.count >= need[id]), e + ': the pitch gives "' + id + '" at ' + need[id] + ' and not before (counts ' + seen + ')');
    ok(fresh.every((x) => x.after[k] === x.count >= need[id]), e + ': the save gets the same');
    const s = share(fresh, (x) => x.count >= need[id]);
    ok(s < 1 && fresh.some((x) => x.count >= 1), e + ': not free any more, and it still happens (' + pct(s) + ')');
  }

  const won = (coach, style) => share(flat(of((j) => j.part === 'salsa' && j.coach === coach && j.style === style)), (x) => x.won);
  const alone = won('none', 'easy');
  const coached = won('beginner', 'easy');
  const child = won('beginner', 'child');
  ok(coached >= 0.8 && coached - alone >= 0.4, 'Capt. Salsa: the coached try is a big help (' + pct(alone) + ' to ' + pct(coached) + ' for an easy player)');
  ok(child >= 0.3 && child <= 0.85, 'Capt. Salsa: for a slower head it is still a match (' + pct(child) + ')');

  const finals = flat(of((j) => j.part === 'final'));
  const by6 = share(finals, (x) => x.tries && x.tries <= 6);
  ok(by6 >= 0.6, 'the Legend Final: an easy player gets through with the help (' + pct(by6) + ' within 6 tries)');
  ok(share(finals, (x) => x.first) <= 0.5, 'the Legend Final: it is not given away (' + pct(share(finals, (x) => x.first)) + ' first time)');

  for (const id of ['lane', 'deep']) {
    const q = of((j) => j.part === 'weakness' && j.id === id)[0];
    ok(q.won / q.n >= 0.15, 'the "' + id + '" plan can be beaten by doing what it says (' + q.won + ' of ' + q.n + ')');
  }

  console.log('\n' + (failed ? failed + ' FAILED' : 'all good') + ' in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  process.exit(failed ? 1 : 0);
}

if (require.main === module && !B.serve(work)) main();
