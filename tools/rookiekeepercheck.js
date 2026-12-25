'use strict';
// Headless check of the Rookie keeper curve, FS.CareerRules.KEEPER: rookie keepers
// against rookie shooters save about as often as today's keepers against today's
// stars. Directed shots, shootouts and whole CPU v CPU matches, seeded.
//   node tools/rookiekeepercheck.js                     the check, under a minute
//   node tools/rookiekeepercheck.js shots|pens|matches N [to step] [seed]
//     one measurement over every group, N shots / shootouts / matches each
const vm = require('vm');
const game = require('./headless.js');

const w = game({ console: { log() {}, warn() {}, error: console.error } });
const FS = w.FS;
const R = FS.CareerRules;
const G = FS.CareerGrowth.under('rookie');
const STEP = 1 / 120;

let dice = 1;
w.seed = () => {
  let t = (dice = (dice + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
vm.runInContext('Math.random = window.seed', w);
const rnd = (a, b) => a + w.seed() * (b - a);
const any = (list) => list[Math.floor(w.seed() * list.length)];

// ---------------------------------------------------------------- the players
// A star's rookie self, near enough for measuring: the same shape at rookie
// size, with the perks that are his own. The roster module makes the real one.
function rookieStar(s) {
  const mean = Object.values(s.stats).reduce((a, v) => a + v, 0) / Object.values(s.stats).length;
  const stats =
    s.pos === 'gk'
      ? ['ref', 'div', 'thr'].reduce((o, k) => ((o[k] = Math.round(Math.min(80, Math.max(72, 76 + (s.stats[k] - mean) * 0.6)))), o), {})
      : R.fit(s.stats);
  const was = { pos: s.pos, stats: s.stats, perk: {} };
  FS.rateStar(was);
  const perk = {};
  for (const [k, v] of Object.entries(s.perk)) {
    if (k === 'tough' || k === 'brawn') perk[k] = v - (was.perk[k] || 0);
    else if (k === 'speed' || k === 'power' || k === 'pass' || k === 'quick') {
      const own = v / (was.perk[k] || 1);
      if (Math.abs(own - 1) > 1e-6) perk[k] = own;
    } else if (!(k in was.perk)) perk[k] = v;
  }
  const c = Object.assign({}, s, { stats, perk, sig: Object.assign({}, s.sig) });
  R.rate(c);
  return c;
}
const rookies = FS.STARS.map(rookieStar);
const KEEPERS = FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos === 'gk');
const OUT = FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos !== 'gk');

// A group: who plays. level 0: today's stars. how: what training day is spent on.
// A few builds of each are enough, and choosing them is the slow part.
const made = new Map();
function grown(i, level, how) {
  const key = i + ':' + level + ':' + how + ':' + R.KEEPER.step;
  const list = made.get(key) || made.set(key, []).get(key);
  if (list.length >= 4) return any(list);
  list.push(build(i, level, how));
  return list[list.length - 1];
}
function build(i, level, how) {
  let p = Object.assign(G.fresh(), { xp: G.XP[level - 1] });
  let c;
  while ((c = G.choice(p, rookies[i]))) {
    const open = c.options.filter((o) => !o.off);
    const want = how === 'best' && open.find((o) => o.id === (rookies[i].pos === 'gk' ? 'ref' : 'sho'));
    p = G.pick(p, rookies[i], (want || any(open)).id);
  }
  return G.grow(rookies[i], p.picks, level);
}
const GROUPS = [
  { name: 'today', level: 0 },
  { name: 'rookie L1', level: 1 },
  { name: 'rookie L5', level: 5 },
  { name: 'rookie L10', level: 10 },
  { name: 'L10 sho v ref', level: 10, how: 'best' },
  // One side a long way ahead: not held to anything, only shown.
  { name: 'L10 keeper, L1', level: 1, keeper: 10 },
  { name: 'L1 keeper, L10', level: 10, keeper: 1 },
];
function put(m, n, group) {
  if (!group.level) return;
  const p = m.players[n];
  const i = FS.STARS.findIndex((s) => s.n === p.name);
  const star = grown(i, p.role === 'gk' ? group.keeper || group.level : group.level, group.how);
  m.teams[p.team].def.players[n % 4] = p.look = star;
  p.perk = star.perk;
  p.sig = star.sig;
}
function squads() {
  const out = OUT.slice();
  const take = () => out.splice(Math.floor(w.seed() * out.length), 1)[0];
  return [0, 1].map(() => [any(KEEPERS), take(), take(), take()]);
}
function match(group, n, o) {
  const q = squads();
  if (q[0][0] === q[1][0]) q[1][0] = KEEPERS[(KEEPERS.indexOf(q[0][0]) + 1) % KEEPERS.length];
  const m = new FS.Match(Object.assign({ venue: FS.VENUE_ORDER[n % 3], teams: [n % 6, (n + 1) % 6], squads: q, humans: [null, null], difficulty: 'normal', duration: 150, halfTime: false }, o));
  for (let k = 0; k < 8; k++) put(m, k, group);
  return m;
}
const toPlay = (m) => {
  for (let i = 0; i < 1200 && m.phase !== 'play'; i++) m.update(STEP);
};

// ---------------------------------------------------------------- directed shots
// One shooter, one keeper, everybody else out of it. No special moves: this is
// about what the ratings do.
const KINDS = {
  close: { d: [150, 300], power: [0.6, 0.72], aim: [0.75, 1] }, // one on one
  normal: { d: [250, 430], power: [0.6, 0.72], aim: [0.75, 1] },
  weak: { d: [200, 380], power: [0.3, 0.48], aim: [0.2, 0.9] },
  long: { d: [450, 620], power: [0.6, 0.75], aim: [0.6, 1] },
};
function shot(group, n, kind) {
  const m = match(group, n, { items: [] });
  toPlay(m);
  const q = KINDS[kind];
  const k = m.players[4];
  const p = m.players[1 + (n % 3)];
  const rest = m.players.filter((o) => o !== k && o !== p);
  const still = () => rest.forEach((o, i) => Object.assign(o, { frozen: 9, x: 40 + i * 8, y: 20 + (i % 2) * (FS.PITCH.h - 40), vx: 0, vy: 0 }));
  const g = m.goal(1);
  still();
  Object.assign(k, { x: g.x - 30, y: g.cy, vx: 0, vy: 0, state: 'free', cdSig: 1e9 });
  Object.assign(p, { x: g.x - rnd(q.d[0], q.d[1]), y: g.cy + rnd(-160, 160), vx: 0, vy: 0, state: 'free' });
  m.items = [];
  m.itemT = 99;
  m.give(p);
  // The keeper takes his place while the shooter winds up.
  p.frozen = 9;
  for (let i = 0; i < 72; i++) m.update(STEP);
  p.frozen = 0;
  const saves = m.stats[1].saves;
  m.shoot(p, rnd(q.power[0], q.power[1]), (k.y > g.cy ? -1 : 1) * rnd(q.aim[0], q.aim[1]), FS.DIFF.normal.err, false);
  p.frozen = 9;
  for (let i = 0; i < 360; i++) {
    m.update(STEP);
    if (m.score[0]) return 'goal';
    if (m.stats[1].saves > saves || m.ball.owner === k) return 'save';
  }
  return 'miss';
}
function shots(group, N, kind) {
  const c = { goal: 0, save: 0, miss: 0 };
  for (let n = 0; n < N; n++) c[shot(group, n, kind)]++;
  return c;
}

// ---------------------------------------------------------------- shootouts
function pens(group, N) {
  const c = { goal: 0, save: 0, miss: 0 };
  for (let n = 0; n < N; n++) {
    const m = match(group, n, { items: [], ending: 'pens' });
    toPlay(m);
    m.startPens();
    let seen = [0, 0];
    for (let s = 0; !m.done && s < 120 * 300; s++) {
      m.update(STEP);
      for (let t = 0; t < 2; t++) {
        while (seen[t] < m.pens.m[t].length) {
          if (m.pens.m[t][seen[t]++]) c.goal++;
          else if (m.pens.res === 'SAVED!' || m.pens.res === 'SMOTHERED!') c.save++;
          else c.miss++;
        }
      }
    }
  }
  return c;
}

// ---------------------------------------------------------------- whole matches
function matches(group, N) {
  const c = { n: 0, goal: 0, save: 0, shots: 0, sq: 0 };
  for (let n = 0; n < N; n++) {
    const m = match(group, n, { ending: 'draw' });
    for (let s = 0; !m.done && s < 120 * 600; s++) m.update(STEP);
    const goals = m.score[0] + m.score[1];
    c.n++;
    c.goal += goals;
    c.sq += goals * goals;
    c.save += m.stats[0].saves + m.stats[1].saves;
    c.shots += m.stats[0].shots + m.stats[1].shots;
  }
  return c;
}

// ---------------------------------------------------------------- telling
const pc = (v) => (100 * v).toFixed(1);
const rate = (c) => c.save / (c.save + c.goal || 1); // of what was on target
const err = (p, n) => 1.96 * Math.sqrt((p * (1 - p)) / (n || 1)); // about 95%
const line = (c) => {
  const n = c.goal + c.save + c.miss;
  const on = c.save + c.goal;
  return `saved ${pc(rate(c))}% ±${pc(err(rate(c), on))} of ${on} on target, goals ${pc(c.goal / n)}% of ${n}`;
};
function told(c) {
  const mean = c.goal / c.n;
  const sd = Math.sqrt(Math.max(0, c.sq / c.n - mean * mean));
  return `${mean.toFixed(2)} ±${((1.96 * sd) / Math.sqrt(c.n)).toFixed(2)} goals a match, saved ${pc(rate(c))}% ±${pc(err(rate(c), c.save + c.goal))}, ${(c.shots / c.n).toFixed(1)} shots, ${c.n} matches`;
}

const [what, N, to, step, seed] = process.argv.slice(2);
if (to !== undefined) R.KEEPER = { from: 80, to: Number(to), step: Number(step) };
// The curve is read when a rookie is rated.
rookies.forEach((c, i) => (rookies[i] = rookieStar(FS.STARS[i])));
dice = Number(seed) || 7;

if (what) {
  console.log(`KEEPER ${JSON.stringify(R.KEEPER)}, seed ${dice}`);
  for (const g of GROUPS) {
    if (what === 'shots') for (const kind of Object.keys(KINDS)) console.log(`${g.name.padEnd(15)} ${kind.padEnd(7)} ${line(shots(g, Number(N), kind))}`);
    else if (what === 'pens') console.log(`${g.name.padEnd(15)} ${line(pens(g, Number(N)))}`);
    else console.log(`${g.name.padEnd(15)} ${told(matches(g, Number(N)))}`);
  }
  process.exit(0);
}

// The check: a small sample with room to spare.
let bad = 0;
const ok = (yes, text) => {
  if (!yes) bad++;
  console.log((yes ? 'ok   ' : 'FAIL ') + text);
};
for (const i of KEEPERS) {
  const v = Object.values(rookies[i].stats);
  if (v.some((x) => x < 72 || x > 80)) ok(false, rookies[i].id + ' is not a rookie: ' + v);
}
const today = GROUPS[0];
const held = GROUPS.slice(1, 5);
const all = (g, N) => Object.keys(KINDS).reduce((c, kind) => {
  const q = shots(g, N, kind);
  for (const k in q) c[k] += q[k];
  return c;
}, { goal: 0, save: 0, miss: 0 });
const base = all(today, 600);
console.log('     today: shots ' + line(base));
for (const g of held) {
  const c = all(g, 600);
  ok(Math.abs(rate(c) - rate(base)) < 0.07, `${g.name}: shots ${line(c)}`);
}
// And the curve is what does it: without it, the same shots beat a level 1 keeper.
{
  const curve = R.KEEPER;
  const seed = dice;
  const with_ = all(GROUPS[1], 600);
  dice = seed; // the same shots again
  R.KEEPER = { from: 80, to: 80, step: 1 };
  rookies.forEach((c, i) => (rookies[i] = rookieStar(FS.STARS[i])));
  const without = all(GROUPS[1], 600);
  R.KEEPER = curve;
  rookies.forEach((c, i) => (rookies[i] = rookieStar(FS.STARS[i])));
  ok(rate(with_) - rate(without) > 0.04, `without the curve a rookie L1 keeper saves ${pc(rate(without))}%, with it ${pc(rate(with_))}%`);
}
const basePens = pens(today, 70);
console.log('     today: shootouts ' + line(basePens));
for (const g of held) {
  const c = pens(g, 70);
  ok(Math.abs(rate(c) - rate(basePens)) < 0.09, `${g.name}: shootouts ${line(c)}`);
}
const baseGames = matches(today, 30);
console.log('     today: ' + told(baseGames));
for (const g of [GROUPS[1], GROUPS[3]]) {
  const c = matches(g, 30);
  const ratio = c.goal / baseGames.goal;
  ok(ratio > 0.6 && ratio < 1.6 && Math.abs(rate(c) - rate(baseGames)) < 0.1, `${g.name}: ${told(c)}`);
}
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
