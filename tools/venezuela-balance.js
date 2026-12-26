'use strict';
// Venezuela's matches measured: real CPU matches, seeded, each case with its rules
// and again with none (same plan, same seeds). Your side plays as a normal CPU.
// Numbers only, nothing passes or fails.
//   node tools/venezuela-balance.js [matches a case] [only: part of a name] [threads]
//   TUNE='{"cabina":{"slide":0.4}}' node ...   the same with other numbers, to try them out
const vm = require('vm');
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

// name, event, tactic, coach
const CASES = [['patio', 'patio'], ['town:cabina', 'cabina'], ['town:rayo', 'rayo'], ['town:viento', 'viento'], ['foto', 'foto'], ['pase', 'pase'], ['derbi:rayo', 'derbi', 'rayo'], ['derbi:cabina', 'derbi', 'cabina'], ['derbi:viento', 'derbi', 'viento'], ['salto', 'salto'], ['salto coach', 'salto', null, true]];
const CHUNK = 20;

// Math.random of the game's own world, from a number.
const seed = (w, n) => vm.runInContext('{let s=' + ((n * 7919 + 17) % 2147483647 || 1) + ';Math.random=()=>(s=(s*48271)%2147483647)/2147483647;}', w);

function one(w, job, i) {
  const FS = w.FS;
  const { cpu, play } = require('./venezuela-load.js');
  const [, e, tactic, coach] = CASES[job.c];
  seed(w, i + 1);
  const plan = w.fx.plan(e, { tactic, coach, ctx: w.fx.ctx(w.fx.HOMES[i % 4]), attempt: 'b' + i });
  const m = FS.CareerMatch.start(plan, { fight: 0 });
  FS.VenezuelaTrack.watch(m, plan);
  if (job.rules) FS.VenezuelaRules.apply(m, plan);
  cpu(FS, m);
  let nan = false;
  let k = 0;
  // Does it pay? A goal of yours within 6 s of beating it, against any other time you get the ball.
  const seen = m.venSeen;
  const marks = () => (e === 'patio' ? seen.escapes : e === 'salto' ? seen.seq.cut : seen.tactic_beaten);
  let was = 0;
  let goals = 0;
  let side = 0;
  const after = []; // [beaten it, until when]
  const pay = [0, 0, 0, 0]; // times and goals: after beating it, any other ball won
  const done = play(m, () => {
    const scored = m.score[0] > goals && !m.pens;
    goals = m.score[0];
    const beat = marks() > was;
    was = marks();
    const won = m.ball.owner && m.ball.owner.team === 0 && side === 1;
    if (m.ball.owner) side = m.ball.owner.team;
    if (scored) {
      for (const a of after) if (m.time <= a[1]) pay[a[0] ? 1 : 3]++;
      after.length = 0;
      side = 1;
    } else if (beat || won) {
      pay[beat ? 0 : 2]++;
      after.push([beat, m.time + 6]);
    }
    if (k++ % 60 === 0) nan = nan || m.players.some((p) => !Number.isFinite(p.x + p.y)) || !Number.isFinite(m.ball.x + m.ball.y);
  });
  const f = FS.VenezuelaTrack.facts(m);
  FS.CareerMatch.end();
  const mine = f.goals.filter((g) => g.team === 0 && !g.own);
  const stars = {
    patio: [mine.some((g) => g.assist), new Set(mine.map((g) => g.by)).size > 1],
    cabina: [mine.some((g) => g.cross), mine.some((g) => g.def)],
    rayo: [f.kept >= w.FS.VenezuelaTrack.KEEPS, mine.some((g) => g.quick)],
    viento: [mine.some((g) => g.switch), mine.some((g) => g.chip)],
    foto: [f.photo.saved + f.photo.blocked > 0, mine.some((g) => g.late)],
    pase: [mine.some((g) => g.relay), f.saves > 0],
    derbi: [f.tactic_beaten > 0, f.conceded === 0],
    salto: [f.seq.cut > 0, mine.some((g) => g.trio)],
  }[e];
  // Without rules nothing is beaten or cut: those two cannot be measured there.
  return {
    n: 1, stuck: done ? 0 : 1, nan: nan ? 1 : 0, win: f.winner === 0 ? 1 : 0, us: f.score[0], them: f.score[1], pens: f.pens ? 1 : 0,
    s2: stars[0] ? 1 : 0, s3: stars[1] ? 1 : 0,
    kept: f.kept, esc: f.escapes, runs: f.tactic_runs, beat: f.tactic_beaten, hole: f.goals.filter((g) => g.tactic).length,
    sq: f.seq.runs, full: f.seq.full, cut: f.seq.cut, shots: f.seq.shots, saved: f.seq.saved, sgoals: f.seq.goals,
    ptaken: f.photo.taken, prush: f.photo.rushed, psaved: f.photo.saved, pblock: f.photo.blocked, pgoals: f.photo.goals, saves: f.saves,
    beats: pay[0], paid: pay[1], others: pay[2], otherPaid: pay[3],
  };
}

function add(a, b) {
  for (const k of Object.keys(b)) a[k] = (a[k] || 0) + b[k];
  return a;
}

if (!isMainThread) {
  const { load } = require('./venezuela-load.js');
  const w = load({ mem: {} });
  // Folded into the numbers of this worker's own copy.
  const fold = (to, from) => {
    for (const k of Object.keys(from)) if (from[k] && typeof from[k] === 'object') fold(to[k], from[k]);
      else to[k] = from[k];
  };
  if (process.env.TUNE) fold(w.FS.VenezuelaRules.TUNING, JSON.parse(process.env.TUNE));
  parentPort.on('message', (job) => {
    if (!job) return process.exit(0);
    const t = {};
    for (let i = job.from; i < job.to; i++) add(t, one(w, job, i));
    parentPort.postMessage({ job, t });
  });
  parentPort.postMessage(null);
} else if (require.main === module) {
  const n = Number(process.argv[2]) || 120;
  const only = process.argv[3] || '';
  const rulesToo = process.env.TUNE ? [true] : [true, false]; // trying numbers out: without rules nothing changes
  const threads = Math.max(1, Math.min(Number(process.argv[4]) || 12, os.cpus().length));
  const jobs = [];
  const total = {};
  CASES.forEach((c, i) => {
    if (!c[0].includes(only)) return;
    for (const rules of rulesToo) for (let from = 0; from < n; from += CHUNK) jobs.push({ c: i, rules, from, to: Math.min(n, from + CHUNK) });
  });
  let next = 0;
  const start = Date.now();
  Promise.all(
    Array.from({ length: threads }, () =>
      new Promise((res, rej) => {
        const t = new Worker(__filename, { workerData: 1 });
        t.on('message', (msg) => {
          if (msg) {
            const key = msg.job.c + (msg.job.rules ? 'a' : 'b');
            add(total[key] || (total[key] = {}), msg.t);
          }
          t.postMessage(jobs[next++] || null);
        });
        t.on('error', rej);
        t.on('exit', res);
      })
    )
  ).then(() => report(n, total, (Date.now() - start) / 1000));
}

function report(n, total, secs) {
  console.log(n + ' matches a line, seeds 1 to ' + n + ', your side a normal CPU. Stars 2 and 3: patio assist / two scorers, Mérida cross / defender assist, lake keep / quick, El Yaque switch / chip, rooftop block / late, river relay / save, derbi beat / clean, salto cut / trio. ' + secs.toFixed(0) + ' s');
  console.log('case          rules  win%   for against pens%  star2%  star3%');
  const col = (v, k) => String(v).padStart(k);
  const lines = [];
  CASES.forEach(([name, e], i) => {
    for (const r of ['a', 'b']) {
      const t = total[i + r];
      if (!t) continue;
      const per = (v) => (v / t.n).toFixed(2);
      const pc = (v) => Math.round((v / t.n) * 100);
      const blind = r === 'b' && e !== 'patio' && e !== 'cabina';
      console.log(name.padEnd(14) + (r === 'a' ? 'on ' : 'off') + col(pc(t.win), 8) + col(per(t.us), 6) + col(per(t.them), 8) + col(pc(t.pens), 6) +
        col(blind ? '-' : pc(t.s2), 8) + col(blind && e === 'rayo' ? '-' : pc(t.s3), 8) + (t.stuck ? '  STUCK ' + t.stuck : '') + (t.nan ? '  NaN ' + t.nan : ''));
      if (r !== 'a') continue;
      const rate = (g, of) => (of ? Math.round((g / of) * 100) : 0) + '% of ' + of;
      const pays = 'you score within 6 s of beating it: ' + rate(t.paid, t.beats) + '; of any other ball won: ' + rate(t.otherPaid, t.others);
      let what = '';
      if (e === 'salto') what = 'a match: sequences ' + per(t.sq) + ', full ' + per(t.full) + ', cut ' + per(t.cut) + ', her shots ' + per(t.shots) + ', saved ' + per(t.saved) + ', scored ' + per(t.sgoals) + '; goals through the open side ' + per(t.hole);
      else if (name === 'patio') what = 'a match: presses broken ' + per(t.esc) + ', goals through the gap ' + per(t.hole);
      else if (e === 'foto') what = 'a match: photos ' + per(t.ptaken) + ', hurried ' + per(t.prush) + ', saved ' + per(t.psaved) + ', blocked ' + per(t.pblock) + ', scored ' + per(t.pgoals) + '; beaten ' + per(t.beat) + ', goals after it ' + per(t.hole);
      else what = 'a match: tried ' + per(t.runs) + ', beaten ' + per(t.beat) + ', kept ' + per(t.kept) + ', goals through the hole ' + per(t.hole);
      lines.push(name.padEnd(14) + what + '\n' + ' '.repeat(14) + pays);
    }
  });
  console.log('\n' + lines.join('\n'));
}
