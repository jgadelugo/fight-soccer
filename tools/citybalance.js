'use strict';
// How hard are Rio, Buenos Aires and Paris for a Rookie career? Whole careers from the
// first match to Lady Pigeon, played by the computer. Numbers only, nothing passes or
// fails (tools/citycheck.js does that).
//   node tools/citybalance.js                     // the styles below, 24 seeds each
//   node tools/citybalance.js 24 easy,passing     // seeds and styles
//   --json out.json    the raw numbers, to compare with later
//   --snap saves.json  the save as it was before the first try at every event
//   --diff old.json    prints the numbers of that file beside the new ones
// One match again and again, from the saves of --snap (help: with whatever help the
// save has coming, a coached try at Capt. Salsa too):
//   node tools/citybalance.js probe saves.json normal,easy par:night-mime,bue:moo [times]
// W3_STEP=120 plays at the game's own speed, W3_THREADS says how many threads (4).
const fs = require('fs');
const K = require('./w3kit.js');

const STYLES = ['easy', 'normal', 'strong', 'passing', 'combine', 'brawling', 'defensive'];
const ORIGINS = ['barcelona', 'madrid', 'brazil', 'argentina'];
const STUCK = 10; // tries at one event before the career is given up
const ORDER = ['rio:first', 'rio:pickup', 'rio:turbo', 'rio:rematch', 'rio:salsa', 'bue:dirt', 'bue:enforcers', 'bue:scout', 'bue:uninvited', 'bue:short', 'bue:cup-semi', 'bue:cup-final', 'bue:revenge', 'bue:moo',
  'par:train', 'par:critic', 'par:rush', 'par:roof', 'par:guests', 'par:duo', 'par:night-chef', 'par:night-mime', 'par:night-ourlet', 'par:pigeon'];
const MUST = ['rio:salsa', 'bue:moo', 'par:pigeon'];

// Whether somebody is being helped in the match about to be played.
function helped(run, plan) {
  if (plan.coached) return true;
  if (plan.chapter === 'rio') return false;
  const q = run.c.own.view(plan.chapter);
  const e = q && q.events.find((x) => x.e === plan.e);
  return !!(e && e.help);
}

// Plays one career from the first match. seen: (name, store) as before an event's first try.
function road(job, seen) {
  const g = K.open({ seed: job.seed });
  const tries = {};
  const lines = [];
  let help = false;
  let kept = null;
  const run = K.career(g, {
    style: job.style, origin: ORIGINS[job.seed % ORIGINS.length],
    play: (m, q) => { help = helped(run, q.plan); return null; },
    each: (l) => {
      if (l.replay) return;
      const fx = l.ch + ':' + l.fx;
      tries[fx] = (tries[fx] || 0) + 1;
      lines.push({ fx, won: l.won, try: tries[fx], help, score: l.score });
      if (kept && tries[fx] === 1 && seen) seen(fx, kept);
    },
  });
  let stuck = '';
  for (let i = 0; i < 120; i++) {
    run.chores();
    const v = run.view();
    if (v.chapter.id === 'par' && v.stage === 'cleared') break;
    kept = seen ? g.store[g.FS.CareerSave.ROOKIE] : null;
    if (!run.next()) break;
    const last = lines[lines.length - 1];
    if (last && !last.won && last.try >= STUCK) { stuck = last.fx; break; }
  }
  const stars = {};
  const state = run.state();
  stars.rio = ((state.chapters.rio || {}).goals || []).length;
  for (const id of ['bue', 'par']) {
    const q = state.chapters[id] && run.c.own.view(id);
    if (q) stars[id] = q.stars.got;
  }
  return { lines, stars, stuck };
}

// One match from a save.
function probe(job) {
  const g = K.open({ seed: job.seed });
  g.store[g.FS.CareerSave.ROOKIE] = job.save;
  let help = false;
  const run = K.career(g, { style: job.style, play: (m, q) => { help = helped(run, q.plan); return null; } });
  run.chores();
  const l = run.match();
  return { won: l.won, help, us: l.score[0], them: l.score[1] };
}

const work = (job) => {
  if (job.save) return probe(job);
  const snaps = {};
  const out = road(job, job.snap ? (fx, s) => (snaps[fx] = s) : null);
  if (job.snap) out.snaps = snaps;
  return out;
};

// ---------------------------------------------------------------- tables
const pc = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '-');
const col = (v, n) => String(v).padStart(n);
function tally(all) {
  const t = {};
  for (const { style, got } of all) {
    const s = (t[style] = t[style] || { n: 0, fx: {}, stars: {}, stuck: {} });
    s.n++;
    if (got.stuck) s.stuck[got.stuck] = (s.stuck[got.stuck] || 0) + 1;
    for (const k of Object.keys(got.stars)) (s.stars[k] = s.stars[k] || []).push(got.stars[k]);
    for (const l of got.lines) {
      const q = (s.fx[l.fx] = s.fx[l.fx] || { first: [0, 0], help: [0, 0], tries: [] });
      if (l.try === 1) { q.first[1]++; if (l.won) q.first[0]++; }
      if (l.help) { q.help[1]++; if (l.won) q.help[0]++; }
      if (l.won) q.tries.push(l.try);
    }
  }
  return t;
}
function print(t, styles, old) {
  const w = old ? 13 : 10;
  const row = (name, cell) => console.log(name.padEnd(18) + styles.map((s) => col((old ? cell(old, s) + ' > ' : '') + cell(t, s), w)).join(''));
  const head = 'event'.padEnd(18) + styles.map((s) => col(s, w)).join('');
  const get = (tt, s, fx) => tt[s] && tt[s].fx[fx];
  console.log('\nFirst try won' + (old ? ' (before > after)' : '') + '\n' + head);
  for (const fx of ORDER) row(fx, (tt, s) => { const q = get(tt, s, fx); return q ? pc(q.first[0], q.first[1]) : '-'; });
  row('ALL', (tt, s) => {
    const all = Object.values((tt[s] || { fx: {} }).fx);
    return pc(all.reduce((a, q) => a + q.first[0], 0), all.reduce((a, q) => a + q.first[1], 0));
  });
  console.log('\nWon with help / matches with help\n' + head);
  const helpOf = (tt, s, fx) => { const q = get(tt, s, fx); return q && q.help[1] ? pc(q.help[0], q.help[1]) + '/' + q.help[1] : '-'; };
  for (const fx of ORDER) if (styles.some((s) => helpOf(t, s, fx) !== '-' || (old && helpOf(old, s, fx) !== '-'))) row(fx, (tt, s) => helpOf(tt, s, fx));
  console.log('\nTries until won: mean/most\n' + head);
  for (const fx of MUST) row(fx, (tt, s) => { const q = get(tt, s, fx); return q && q.tries.length ? K.spread(q.tries).mean.toFixed(1) + '/' + Math.max(...q.tries) : '-'; });
  console.log('\nStars (mean), careers, given up after ' + STUCK + ' tries\n' + head);
  for (const k of ['rio', 'bue', 'par']) row('stars ' + k, (tt, s) => (tt[s] && tt[s].stars[k] ? K.spread(tt[s].stars[k]).mean.toFixed(1) : '-'));
  row('careers', (tt, s) => (tt[s] ? tt[s].n : '-'));
  for (const s of styles) if (Object.keys(t[s].stuck).length) console.log('  ' + s + ' given up: ' + Object.entries(t[s].stuck).map(([k, n]) => k + ' x' + n).join(', '));
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); return i < 0 ? '' : args.splice(i, 2)[1]; };
  const threads = Math.min(4, Number(process.env.W3_THREADS) || 4);
  const step = 'step 1/' + (Number(process.env.W3_STEP) || 60);
  if (args[0] === 'probe') {
    const [, file, styles, events, times] = args;
    const snaps = JSON.parse(fs.readFileSync(file, 'utf8'));
    const jobs = [];
    for (const fx of events.split(',')) {
      for (const style of styles.split(',')) {
        const from = snaps.filter((q) => q.fx === fx && q.style === style);
        for (let i = 0; i < (Number(times) || 48) && from.length; i++) jobs.push({ style, fx, save: from[i % from.length].save, seed: 1000 + i });
      }
    }
    const got = await K.pool(__filename, jobs, threads);
    const t = {};
    jobs.forEach((j, i) => {
      const q = (t[j.fx + ' ' + j.style] = t[j.fx + ' ' + j.style] || { n: 0, won: 0, us: 0, them: 0, help: 0 });
      q.n++;
      q.won += got[i].won ? 1 : 0;
      q.help += got[i].help ? 1 : 0;
      q.us += got[i].us;
      q.them += got[i].them;
    });
    console.log(step + '\n' + 'event and style'.padEnd(30) + ' wins   for against');
    for (const [k, q] of Object.entries(t)) console.log(k.padEnd(30) + col(pc(q.won, q.n), 5) + col((q.us / q.n).toFixed(1), 6) + col((q.them / q.n).toFixed(1), 8) + '  n=' + q.n + (q.help ? ', helped ' + q.help : ''));
    return;
  }
  const json = flag('--json');
  const snap = flag('--snap');
  const diff = flag('--diff');
  const seeds = Number(args[0]) || 24;
  const styles = args[1] ? args[1].split(',') : STYLES;
  const jobs = [];
  for (let seed = 1; seed <= seeds; seed++) for (const style of styles) jobs.push({ style, seed, snap: !!snap });
  const t0 = Date.now();
  const got = await K.pool(__filename, jobs, threads);
  const all = jobs.map((j, i) => ({ style: j.style, seed: j.seed, got: got[i] }));
  if (snap) {
    const rows = [];
    for (const q of all) for (const fx of Object.keys(q.got.snaps)) rows.push({ style: q.style, seed: q.seed, fx, save: q.got.snaps[fx] });
    fs.writeFileSync(snap, JSON.stringify(rows));
    for (const q of all) delete q.got.snaps;
  }
  if (json) fs.writeFileSync(json, JSON.stringify(all));
  console.log('Rookie careers: seeds 1 to ' + seeds + ' for each of ' + styles.join(', ') + '; ' + step + '; ' + Math.round((Date.now() - t0) / 1000) + ' s');
  print(tally(all), styles, diff ? tally(JSON.parse(fs.readFileSync(diff, 'utf8'))) : null);
}

if (!K.serve(work)) main().catch((e) => { console.error(e); process.exitCode = 1; });
