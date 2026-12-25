'use strict';
// How hard is each Chapter 2 match? Every fixture many times over, a CPU on the
// player's side: a normal one, and an easy one standing in for a weaker human.
// Numbers only, nothing passes or fails. Each job has a process of its own.
//   node tools/buenosaires-balance.js [matches a job] [only: fixture]
const { fork } = require('child_process');
const { load, cpu, play } = require('./buenosaires-load.js');

// The plan the chapter would hand over, with the cast's own people and squads.
// o: { ctx, leg, help }
function makePlan(FS, fx, e, o) {
  const c = o.ctx;
  const p = fx.plan(e, { ctx: c, leg: o.leg });
  const C = FS.BueCast;
  if (p.foe !== 'rival') {
    const who = C.PEOPLE[p.foe];
    const want = e === 'scout' ? C.free(c)[0] : '';
    const q = C.squad(p.foe, { you: c.you, rival: c.rival, want });
    p.sides[1] = { name: who.n, short: who.short, full: who.crew, kit: Object.assign({}, who.kit), captain: C.legend(p.foe), gk: q.gk, out: q.out, boost: {} };
  }
  if (o.help) p.difficulty = 'easy';
  return p;
}
function start(FS, plan) {
  const fight = plan.fight ? FS.UI.FIGHTS.findIndex((f) => f.style === plan.fight) : 0;
  const m = FS.CareerMatch.start(plan, { fight, replay: false });
  if (m) FS.BueRules.apply(m, plan);
  return m;
}
module.exports = { makePlan, start };

// name, event, plan options
const JOBS = [
  ['1 dirt', 'dirt'], ['2 enforcers', 'enforcers'], ['3 scout', 'scout'], ['4 uninvited', 'uninvited'], ['5 short', 'short'],
  ['6 cup semi', 'cup', { leg: 'semi' }], ['6 cup final', 'cup', { leg: 'final' }], ['7 revenge', 'revenge'], ['8 moo', 'moo'], ['8 moo helped', 'moo', { help: true }],
];

function worker(job, level, n) {
  const w = load({ mem: {} });
  const FS = w.FS;
  const fx = require('./buenosaires-fixture.js')(FS);
  const [, e, o] = JOBS[job];
  const t = { n, won: 0, us: 0, them: 0, fights: 0, cards: 0, reds: 0, pens: 0, charges: 0, walls: 0, stuck: 0 };
  for (let i = 0; i < n; i++) {
    const m = start(FS, makePlan(FS, fx, e, Object.assign({ ctx: fx.ctx(fx.HOMES[i % 4]) }, o)));
    cpu(FS, m, level);
    play(m);
    const r = FS.CareerMatch.result(m);
    if (!r) t.stuck++;
    else {
      t.won += r.winner === 0 ? 1 : 0;
      t.us += r.score[0];
      t.them += r.score[1];
      t.pens += r.pens ? 1 : 0;
    }
    for (const s of m.stats) {
      t.fights += s.fights;
      t.cards += s.yellow;
      t.reds += s.red;
    }
    t.charges += m.bue.charges || 0;
    t.walls += m.bue.wall;
    FS.CareerMatch.end();
  }
  process.send(t, () => process.exit(0));
}

async function main() {
  const n = Number(process.argv[2]) || 40;
  const only = process.argv[3] || '';
  const list = [];
  JOBS.forEach((j, i) => {
    if (j[0].includes(only)) for (const level of ['normal', 'easy']) list.push({ job: i, level });
  });
  let next = 0;
  const one = async () => {
    while (next < list.length) {
      const q = list[next++];
      q.out = await new Promise((res) => {
        const c = fork(__filename, ['worker', String(q.job), q.level, String(n)]);
        let got = null;
        c.on('message', (m) => (got = m));
        c.on('exit', () => res(got));
      });
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(one));
  console.log(n + ' matches a line. Player side: a CPU at the level shown.');
  console.log('fixture         player  wins  for  against  fights  cards  reds  pens  charges  walls  stuck');
  const col = (v, k) => String(v).padStart(k);
  for (const q of list) {
    const t = q.out;
    if (!t) {
      console.log(JOBS[q.job][0] + ' ' + q.level + ': the process died');
      process.exitCode = 1;
      continue;
    }
    const per = (v) => (v / t.n).toFixed(1);
    console.log(JOBS[q.job][0].padEnd(16) + q.level.padEnd(8) + col(Math.round((t.won / t.n) * 100) + '%', 4) + col(per(t.us), 5) + col(per(t.them), 9) + col(per(t.fights), 8) + col(per(t.cards), 7) +
      col(per(t.reds), 6) + col(Math.round((t.pens / t.n) * 100) + '%', 6) + col(q.job >= 8 ? per(t.charges) : '', 9) + col(q.job >= 8 ? per(t.walls) : '', 7) + col(t.stuck, 7));
  }
}

if (require.main === module) {
  if (process.argv[2] === 'worker') worker(Number(process.argv[3]), process.argv[4], Number(process.argv[5]));
  else main();
}
