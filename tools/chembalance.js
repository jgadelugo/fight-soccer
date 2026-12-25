'use strict';
// What is a signature duo worth? A CPU against a CPU, over and over. Numbers only,
// nothing passes or fails.
//   node tools/chembalance.js [matches a row] [only: parts of row names, comma between]
// The default takes about a minute and is only a first look: 3000 a row takes many
// minutes and is what it takes to tell three points apart.
//
// Mirrored rows: two crews of the same strength. Which of them has the duos and
// which end it starts at both take turns, so a crew with nothing wins half of them.
const { fork } = require('child_process');
const os = require('os');
const game = require('./headless.js');
const { planner, quiet } = require('./careermatchcheck.js');

const DEFAULT = 96;
const CHUNK = 250; // matches a process takes at a time

// [gk, the captain's mate up front, the one behind], and who captains
const A = { captain: 'DJ Mareo', gk: 'loco', out: ['chipi', 'tarzan'] };
const B = { captain: 'Tía Chancla', gk: 'dibu', out: ['oscar', 'bala'] };

const PAIRS = {
  engines: (c) => ['captain', c.out[0]],
  magic: (c) => ['captain', c.out[0]],
  wall: (c) => [c.gk, c.out[1]],
  force: (c) => ['captain', c.out[0]],
};

// duos: [id, tier]. weak: the crew with the duos is always the weaker one.
// done: a CPU plays few one-twos and hardly ever strings two skill moves together, so
// what sets the duo off is done for it whenever it has the ball and the duo is ready.
// Nobody is that good at it: this is the most the duo could ever be worth.
const ROWS = [{ name: 'no duos', duos: [] }];
for (const id of Object.keys(PAIRS)) for (const t of [1, 2, 3]) ROWS.push({ name: id + ' ' + t, duos: [[id, t]] });
for (const id of ['engines', 'magic', 'force']) for (const t of [1, 2, 3]) ROWS.push({ name: 'wall+' + id + ' ' + t, duos: [['wall', t], [id, t]] });
for (const id of ['engines', 'force']) ROWS.push({ name: 'stronger foe, wall+' + id + ' 3', duos: [['wall', 3], [id, 3]], weak: true });
for (const id of ['engines', 'magic', 'force']) for (const t of [1, 3]) ROWS.push({ name: id + ' ' + t + ', done for them', duos: [[id, t]], done: true });
ROWS.push({ name: 'stronger foe, no duos', duos: [], weak: true });
for (const id of ['engines', 'force']) ROWS.push({ name: 'easy CPU, wall+' + id + ' 3', duos: [['wall', 3], [id, 3]], level: 'easy' });
ROWS.push({ name: 'easy CPU, no duos', duos: [], level: 'easy' });

// The game's own Math, made to repeat itself: every row plays the same dice.
function dice(w, vm) {
  vm.runInContext('window.seed = (n) => { let a = n >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }', w);
}

// Both sides to the CPU, each at its own level.
function cpu(FS, m, levels) {
  for (const s of m.seats) s.ctrl = null;
  m.seats.length = 0;
  m.teams[0].human = null;
  const base = m.diff;
  for (const name of ['speedOf', 'aiOutfield', 'aiKeeper', 'aiPen', 'duelPlan']) {
    const real = m[name];
    m[name] = function (...a) {
      const p = name === 'duelPlan' ? a[1] : a[0];
      m.diff = FS.DIFF[levels[p.team]];
      const out = real.apply(this, a);
      m.diff = base;
      return out;
    };
  }
}

// The weakest and the strongest stars there are, for "does selection still matter".
function crews(FS) {
  const by = (keeper) => FS.STARS.slice(0, FS.LEGEND || FS.STARS.length).filter((s) => s && (s.pos === 'gk') === keeper && s.ovr).sort((a, b) => a.ovr - b.ovr);
  const gk = by(true);
  const out = by(false);
  const top = out.slice(-2);
  return {
    common: { captain: A.captain, gk: gk[0].id, out: [out[0].id, out[1].id] },
    best: { captain: B.captain, gk: gk[gk.length - 1].id, out: [top[0].id, top[1].id] },
  };
}

// The duo's own trigger, with nobody having moved.
function setOff(m, d) {
  if (d.id === 'force') return void (d.pending = d.b);
  if (d.id === 'magic') return m.credit(d.a, 'skill'), m.credit(d.b, 'skill');
  const b = m.ball;
  const was = [b.passTo, b.passAt];
  b.passAt = m.time;
  for (const [p, from] of [[d.a, d.b], [d.b, d.a]]) {
    b.passTo = p;
    m.credit(p, 'touch', from);
  }
  [b.passTo, b.passAt] = was;
}

function worker(row, from, n) {
  const w = game({ console: quiet });
  const vm = require('vm');
  dice(w, vm);
  const FS = w.FS;
  const C = FS.CareerMatch;
  const P = planner(w);
  const R = ROWS[row];
  const strength = crews(FS);
  const base = P.plan(1);
  const captain = (name) => FS.Legends.clean(Array.from(FS.Rivals).find((r) => r.n === name));
  const t = { n: 0, won: 0, side: [[0, 0], [0, 0]], gd: 0, sq: 0, stuck: 0, fired: {}, most: {}, total: 0, both: 0, skills: 0, fights: 0, steals: 0 };
  for (let i = from; i < from + n; i++) {
    w.seed(90000 + i * 7);
    const at = i & 1; // the side the crew with the duos starts on
    const which = R.weak ? 0 : (i >> 1) & 1;
    const mine = R.weak ? strength.common : which ? B : A;
    const theirs = R.weak ? strength.best : which ? A : B;
    const side = (i2, crew) => Object.assign({}, base.sides[i2], { captain: captain(crew.captain), gk: crew.gk, out: crew.out.slice() });
    const sides = [];
    sides[at] = side(at, mine);
    sides[1 - at] = side(1 - at, theirs);
    sides[at].duos = R.duos.map(([id, tier]) => {
      const [a, b] = PAIRS[id](mine);
      return { id, a, b, tier };
    });
    const levels = ['normal', 'normal'];
    levels[at] = R.level || 'normal';
    const m = C.start(Object.assign({}, base, { difficulty: 'normal', items: null, start: null, fight: null, sides }), { fight: 0, replay: false });
    cpu(FS, m, levels);
    const duo = R.done && m.chem.duos[0];
    for (let s = 0; !m.done && s < 120 * 900; s++) {
      m.update(1 / 120);
      const o = m.ball.owner;
      if (duo && !duo.wait && m.phase === 'play' && !m.fight && !m.pens && o && o.team === at) setOff(m, duo);
    }
    const r = C.result(m);
    if (!r) t.stuck++;
    else {
      const won = r.winner === at ? 1 : 0;
      const gd = r.score[at] - r.score[1 - at];
      t.n++;
      t.won += won;
      t.side[at][0] += won;
      t.side[at][1]++;
      t.gd += gd;
      t.sq += gd * gd;
      let total = 0;
      for (const d of r.chem ? r.chem.duos : []) {
        t.fired[d.id] = (t.fired[d.id] || 0) + d.fired;
        t.most[d.id] = Math.max(t.most[d.id] || 0, d.fired);
        total += d.fired;
      }
      t.total = Math.max(t.total, total);
      t.skills += m.stats[at].skills;
      t.fights += m.stats[at].fights;
      t.steals += m.stats[at].steals;
    }
    C.end();
  }
  process.send(t, () => process.exit(0));
}

function add(a, b) {
  if (!a) return b;
  for (const k of ['n', 'won', 'gd', 'sq', 'stuck', 'skills', 'fights', 'steals']) a[k] += b[k];
  for (const s of [0, 1]) for (const i of [0, 1]) a.side[s][i] += b.side[s][i];
  for (const k in b.fired) {
    a.fired[k] = (a.fired[k] || 0) + b.fired[k];
    a.most[k] = Math.max(a.most[k] || 0, b.most[k]);
  }
  a.total = Math.max(a.total, b.total);
  return a;
}

async function main() {
  const n = Number(process.argv[2]) || DEFAULT;
  const only = process.argv[3] || '';
  const rows = ROWS.map((r, i) => i).filter((i) => only.split(',').some((q) => ROWS[i].name.includes(q)));
  const jobs = [];
  for (const row of rows) for (let from = 0; from < n; from += CHUNK) jobs.push({ row, from, n: Math.min(CHUNK, n - from) });
  const out = {};
  let next = 0;
  const one = async () => {
    while (next < jobs.length) {
      const q = jobs[next++];
      const got = await new Promise((res) => {
        const c = fork(__filename, ['worker', String(q.row), String(q.from), String(q.n)]);
        let t = null;
        c.on('message', (m) => (t = m));
        c.on('exit', () => res(t));
      });
      if (got) out[q.row] = add(out[q.row], got);
      else {
        console.log(ROWS[q.row].name + ': a process died');
        process.exitCode = 1;
      }
    }
  };
  const began = Date.now();
  const width = Math.max(1, Math.min(16, os.cpus().length - 2, jobs.length));
  await Promise.all(Array.from({ length: width }, one));
  const col = (v, k) => String(v).padStart(k);
  console.log(n + ' matches a row, CPU against CPU. Wins are the crew with the duos; ± is one standard error.');
  console.log('A difference between two rows needs about 2.8 of those to mean anything.');
  console.log('row                               wins     ±  end0  end1   goals+-     fired a match (most in one)     all  stuck');
  for (const row of rows) {
    const t = out[row];
    if (!t || !t.n) continue;
    const p = t.won / t.n;
    const pc = (v) => (v * 100).toFixed(1);
    const gd = t.gd / t.n;
    const se = Math.sqrt(Math.max(0, t.sq / t.n - gd * gd) / t.n);
    const fired = ROWS[row].duos.map(([id]) => id + ' ' + ((t.fired[id] || 0) / t.n).toFixed(2) + ' (' + (t.most[id] || 0) + ')').join(', ');
    console.log(ROWS[row].name.padEnd(32) + col(pc(p), 6) + col(pc(Math.sqrt((p * (1 - p)) / t.n)), 6) + col(Math.round((t.side[0][0] / t.side[0][1]) * 100), 6) + col(Math.round((t.side[1][0] / t.side[1][1]) * 100), 6) +
      col((gd >= 0 ? '+' : '') + gd.toFixed(2) + '±' + se.toFixed(2), 11) + '  ' + fired.padEnd(32) + col(t.total, 3) + col(t.stuck, 7));
  }
  const all = out[rows[0]];
  if (all && all.n) console.log('One crew a match, in ' + ROWS[rows[0]].name + ': ' + (all.skills / all.n).toFixed(2) + ' skill moves that beat somebody, ' + (all.fights / all.n).toFixed(2) + ' fights won, ' + (all.steals / all.n).toFixed(2) + ' steals.');
  console.log(((Date.now() - began) / 1000).toFixed(0) + 's');
}

if (process.argv[2] === 'worker') worker(Number(process.argv[3]), Number(process.argv[4]), Number(process.argv[5]));
else main();
