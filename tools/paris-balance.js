'use strict';
// How hard is each Chapter 3 match? Every fixture many times over, a CPU on the
// player's side: a normal one, an easy one standing in for a weaker human, and a
// normal one with a trained crew. Numbers only, nothing passes or fails. Each
// job has a process of its own.
//   node tools/paris-balance.js [matches a job] [only: part of a name]
const { fork } = require('child_process');
const os = require('os');
const { load, cpu, play } = require('./paris-load.js');

const TRAINED = 5; // the level of a crew that has played two chapters
const LOOKS = ['', 'feet', 'boot', 'heart'];

// The plan the chapter would hand over. o: { ctx, leg, help, start, look }
function makePlan(FS, fx, e, o) {
  const what = o.leg || e;
  const q = { ctx: o.ctx, leg: o.leg, look: o.look, attempt: 'p' };
  if (what === 'guests') q.start = [25, 0];
  if (what === 'pigeon') q.start = [15, 0];
  if (o.help) Object.assign(q, { gain: 1.4, wants: 1 });
  const p = fx.plan(e, q);
  // Gérard has been bribed: easy, and the flocks take longer to arrive.
  if (o.help && e === 'pigeon') {
    p.difficulty = 'easy';
    p.rules.boss.warn = 2.6;
  }
  return p;
}
function start(FS, plan, bare) {
  const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
  if (!m) return null;
  if (!bare) FS.ParisTrack.watch(m, plan);
  FS.ParisRules.apply(m, plan);
  m.paint = FS.ParisHud;
  return m;
}
// Somebody trained up to a level, a bit of everything, starting at `which`.
function train(FS, plan, level, which) {
  const G = FS.CareerGrowth;
  const picks = (who) => {
    let p = G.fresh();
    p.xp = G.XP[level - 1];
    for (let i = 0, c; (c = G.choice(p, who)); i++) {
      const open = c.options.filter((o) => !o.off);
      p = G.pick(p, who, open[(i + which) % open.length].id); // spread about, as a person would
    }
    return p.picks;
  };
  const side = plan.sides[0];
  side.up = { captain: picks(FS.Legends.star(side.captain)) };
  for (const id of [side.gk].concat(side.out)) side.up[id] = picks(FS.STARS.find((s) => s.id === id));
}
module.exports = { makePlan, start, train };

// The second and third star of each event, out of its Facts.
const mine = (f) => f.goals.filter((g) => g.team === 0 && !g.own);
const STARS = {
  train: [(f) => f.rank >= 2, (f) => f.wants >= 1],
  critic: [(f) => mine(f).some((g) => g.trick), (f) => mine(f).some((g) => g.mark >= 8)],
  rush: [(f) => f.dodges >= 1, (f) => f.conceded <= 1],
  roof: [(f) => mine(f).some((g) => g.lit), (f) => f.ovations >= 1],
  guests: [(f) => f.style[0] > f.style[1], (f) => f.moves.length >= 7],
  duo: [(f) => mine(f).filter((g) => g.assist).length >= 2, (f) => mine(f).some((g) => g.chain)],
  night: [(f) => f.winner === 0, (f) => mine(f).some((g) => g.ovation)],
  pigeon: [(f) => f.mobbed >= 1 && !f.pecked, (f) => mine(f).some((g) => g.chicken)],
};

// name, event, leg
const JOBS = [
  ['1 train', 'train'], ['2 critic', 'critic'], ['3 rush', 'rush'], ['4 roof', 'roof'], ['5 guests', 'guests'], ['6 duo', 'duo'],
  ['7 chef', 'night', 'chef'], ['7 mime', 'night', 'mime'], ['7 ourlet', 'night', 'ourlet'], ['8 pigeon', 'pigeon'],
];
const KINDS = ['normal', 'easy', 'trained', 'helped'];

function worker(job, kind, n) {
  const w = load({ mem: {} });
  const FS = w.FS;
  const fx = require('./paris-fixture.js')(FS);
  const [, e, leg] = JOBS[job];
  const t = { n, won: 0, us: 0, them: 0, pens: 0, style: 0, theirs: 0, chic: 0, ova: 0, wants: 0, s2: 0, s3: 0, mobbed: 0, pecked: 0, dodges: 0, mark: 0, stuck: 0 };
  for (let i = 0; i < n; i++) {
    const plan = makePlan(FS, fx, e, { ctx: fx.ctx(fx.HOMES[i % 4]), leg, help: kind === 'helped', look: e === 'train' ? '' : LOOKS[i % 4] });
    if (kind === 'trained') train(FS, plan, TRAINED, i % 6);
    const m = start(FS, plan);
    cpu(FS, m, kind === 'easy' ? 'easy' : 'normal');
    play(m);
    const r = FS.CareerMatch.result(m);
    const f = FS.ParisTrack.facts(m);
    if (!r) t.stuck++;
    else {
      t.won += r.winner === 0 ? 1 : 0;
      t.us += r.score[0];
      t.them += r.score[1];
      t.pens += r.pens ? 1 : 0;
    }
    t.style += f.style[0];
    t.theirs += f.style[1];
    t.chic += f.rank >= 2 ? 1 : 0;
    t.ova += f.ovations ? 1 : 0;
    t.wants += f.wants;
    t.s2 += STARS[e][0](f) ? 1 : 0;
    t.s3 += STARS[e][1](f) ? 1 : 0;
    t.mobbed += f.mobbed;
    t.pecked += f.pecked;
    t.dodges += f.dodges;
    const marks = mine(f).map((g) => g.mark);
    t.mark += marks.length ? Math.max(...marks) : 0;
    FS.CareerMatch.end();
  }
  process.send(t, () => process.exit(0));
}

async function main() {
  const n = Number(process.argv[2]) || 60;
  const only = process.argv[3] || '';
  const list = [];
  JOBS.forEach((j, i) => {
    if (j[0].includes(only)) for (const kind of KINDS) list.push({ job: i, kind });
  });
  let next = 0;
  const one = async () => {
    while (next < list.length) {
      const q = list[next++];
      q.out = await new Promise((res) => {
        const c = fork(__filename, ['worker', String(q.job), q.kind, String(n)]);
        let got = null;
        c.on('message', (m) => (got = m));
        c.on('exit', () => res(got));
      });
    }
  };
  await Promise.all(Array.from({ length: Math.max(2, Math.min(24, os.cpus().length - 4)) }, one));
  console.log(n + ' matches a line. Player side: a CPU at the level shown (trained: normal, level ' + TRAINED + '; helped: what losing twice gives).');
  console.log('fixture     player    wins  for  against  pens  style  theirs  CHIC  ovation  wishes  star2  star3  mobbed  pecked  dodges  best mark');
  const col = (v, k) => String(v).padStart(k);
  for (const q of list) {
    const t = q.out;
    if (!t) {
      console.log(JOBS[q.job][0] + ' ' + q.kind + ': the process died');
      process.exitCode = 1;
      continue;
    }
    const per = (v) => (v / t.n).toFixed(1);
    const pc = (v) => Math.round((v / t.n) * 100) + '%';
    console.log(JOBS[q.job][0].padEnd(12) + q.kind.padEnd(8) + col(pc(t.won), 6) + col(per(t.us), 5) + col(per(t.them), 9) + col(pc(t.pens), 6) + col(Math.round(t.style / t.n), 7) +
      col(Math.round(t.theirs / t.n), 8) + col(pc(t.chic), 6) + col(pc(t.ova), 9) + col(per(t.wants), 8) + col(pc(t.s2), 7) + col(pc(t.s3), 7) + col(per(t.mobbed), 8) + col(per(t.pecked), 8) +
      col(per(t.dodges), 8) + col(per(t.mark), 11) + (t.stuck ? '  STUCK ' + t.stuck : ''));
  }
}

if (require.main === module) {
  if (process.argv[2] === 'worker') worker(Number(process.argv[3]), process.argv[4], Number(process.argv[5]));
  else main();
}
