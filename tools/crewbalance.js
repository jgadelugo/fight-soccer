'use strict';
// How friendlies of Bring Your Crew come out, both sides to the computer. Not a check: it
// prints win rates (30 a row takes about a minute). Half of each row is played with the two crews the other way round, so
// "A wins" is about the crews and "team 0 wins" about the side of the pitch.
//   node tools/crewbalance.js [matches a row] [gaps]     gaps: only the rows for C.FAR
const { fork } = require('child_process');
const os = require('os');

const quiet = { log() {}, warn() {}, error: console.error };

function load() {
  const w = require('./crewgame.js')({ only: true, console: quiet });
  const cx = require('./crewfixture.js')(w.FS);
  return { w, cx };
}
// The same four at one level, the first thing on offer picked, no moves or duos.
function flat(cx, level, rules, name) {
  const o = Object.assign(cx.copy(cx.CAREERS[name || 'barcelona']), { rules: rules || 'rookie', level, lv: {}, mv: {}, duos: [] });
  return cx.crew(cx.make(o));
}

// [name, crew A, crew B, format]
function rows(cx, only) {
  const c = (n) => cx.crew(n);
  const gaps = [];
  for (const [a, b] of [[1, 1], [3, 1], [5, 1], [7, 1], [8, 1], [10, 1], [10, 4], [10, 7]]) gaps.push(['level ' + a + ' v level ' + b, flat(cx, a), flat(cx, b), 'trained']);
  if (only === 'gaps') return gaps;
  return [
    ['identical: barcelona v itself', c('barcelona'), c('barcelona'), 'trained'],
    ['identical: level 1 v itself', flat(cx, 1), flat(cx, 1), 'trained'],
    ['identical: classic v itself', c('classic'), c('classic'), 'trained'],
    ['barcelona v madrid', c('barcelona'), c('madrid'), 'trained'],
    ['barcelona v madrid', c('barcelona'), c('madrid'), 'level'],
    ['barcelona v its mirror', c('barcelona'), c('mirror'), 'trained'],
    ['strong: maxed v fresh', c('maxed'), c('fresh'), 'trained'],
    ['strong: maxed v fresh', c('maxed'), c('fresh'), 'level'],
    ['classic v barcelona (rookie)', c('classic'), c('barcelona'), 'level'],
    ['classictwo v maxed (rookie)', c('classictwo'), c('maxed'), 'level'],
  ].concat(gaps);
}

function playRow(FS, row, from, to) {
  const out = { a: 0, zero: 0, goalsA: 0, goalsB: 0, pens: 0, stuck: 0, played: 0 };
  const [, A, B, format] = row;
  for (let i = from; i < to; i++) {
    const swap = i % 2 === 1;
    const m = FS.CrewMatch.start({ you: swap ? B : A, them: swap ? A : B, format, venue: ['rio', 'bue', 'par'][i % 3], attempt: 'b' }, { humans: [null, null] });
    for (let s = 0; m && !m.done && s < 120 * 900; s++) m.update(1 / 120);
    const r = m && FS.CrewMatch.result(m);
    if (!r) out.stuck++;
    else {
      const mine = swap ? 1 : 0;
      out.played++;
      if (r.winner === mine) out.a++;
      if (r.winner === 0) out.zero++;
      if (r.pens) out.pens++;
      out.goalsA += r.score[mine];
      out.goalsB += r.score[1 - mine];
    }
    FS.CrewMatch.end();
  }
  return out;
}

if (process.argv[2] === 'worker') {
  const { w, cx } = load();
  const all = rows(cx, process.argv[3]);
  process.on('message', (job) => {
    if (!job) return process.exit(0);
    process.send({ row: job.row, out: playRow(w.FS, all[job.row], job.from, job.to) });
  });
  process.send({ ready: true });
  return;
}

const matches = Math.max(2, Number(process.argv[2]) || 30);
const only = process.argv[3] || '';
const { w, cx } = load();
const all = rows(cx, only);
const jobs = [];
for (let row = 0; row < all.length; row++) for (let from = 0; from < matches; from += 50) jobs.push({ row, from, to: Math.min(matches, from + 50) });
const total = all.map(() => null);
const workers = Math.max(1, Math.min(6, os.cpus().length - 1, jobs.length));
let next = 0;
let left = workers;

function report() {
  const pad = (s, n) => String(s).padEnd(n);
  const pct = (n, of) => String(Math.round((100 * n) / Math.max(1, of))).padStart(3) + '%';
  console.log(matches + ' matches a row, computer against computer (about ±' + Math.round(100 / Math.sqrt(matches)) + ' points)');
  console.log(pad('A v B', 32) + pad('format', 9) + pad('ratings', 9) + 'A wins  team 0  goals A-B  penalties');
  all.forEach((row, i) => {
    const q = total[i];
    const ovr = (c) => w.FS.CrewMatch.team(c, row[3]).ovr;
    console.log(
      pad(row[0], 32) + pad(row[3], 9) + pad(ovr(row[1]) + '-' + ovr(row[2]), 9) + pct(q.a, q.played) + '    ' + pct(q.zero, q.played) + '    ' +
        pad((q.goalsA / q.played).toFixed(1) + '-' + (q.goalsB / q.played).toFixed(1), 11) + pct(q.pens, q.played) + (q.stuck ? '  STUCK ' + q.stuck : '')
    );
  });
}

for (let i = 0; i < workers; i++) {
  const child = fork(__filename, ['worker', only]);
  child.on('message', (msg) => {
    if (!msg.ready) {
      const t = total[msg.row] || (total[msg.row] = {});
      for (const k of Object.keys(msg.out)) t[k] = (t[k] || 0) + msg.out[k];
    }
    child.send(jobs[next++] || null);
  });
  child.on('exit', (code) => {
    if (code) process.exitCode = 1;
    if (!--left) report();
  });
}
