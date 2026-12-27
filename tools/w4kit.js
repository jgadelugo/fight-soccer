'use strict';
// The balance bench of Wave 4A: seeded CPU matches, the same facts from each, and how sure
// the numbers are. Not a check itself. How to measure: docs/legends/wave-4a-method.md
//   const B = require('./w4kit.js');
//   const g = B.open();                                  // the game, once for each thread
//   B.match(g, { plan, seed, you, foe, each })           // one match of a career plan -> a record
//   B.match(g, { options, seed, you, foe })              // the same for a plain FS.Match
//   B.seeds('tune', n) / B.seeds('hold', n)              // seeds to try things on, seeds to confirm with
//   B.pool(__filename, jobs) and B.serve(fn)             // several threads, at low priority
//   B.rate(wins, n), B.mean(list), B.diff(after, before) // { v, lo, hi, n }: 95% intervals
//   B.args(), B.done(name, data)                         // the command line, and --json FILE
//   node tools/w4kit.js [matches]                        // a fingerprint: did play change at all?
// FS_ROOT=folder measures another checkout of the game with this bench.
// W4_THREADS: how many threads (4). W4_STEP: steps a second (120, the game's own).
process.env.W3_STEP = process.env.W4_STEP || '120';
const fs = require('fs');
const os = require('os');
const path = require('path');
const K = require('./w3kit.js');

const THREADS = Number(process.env.W4_THREADS) || 4;

// ---------------------------------------------------------------- seeds
// Try things on 'tune', settle them, then ask 'hold' once. A change that only works on
// the seeds it was made with has not worked.
const BLOCK = { tune: 10000, hold: 5000000 };
const seeds = (block, n) => {
  if (!BLOCK[block]) throw new Error('no seeds called ' + block);
  return Array.from({ length: n }, (_, i) => BLOCK[block] + i);
};

// ---------------------------------------------------------------- the game
function open(o) {
  const g = K.open(Object.assign({ seed: 1, console: { log() {}, warn() {}, info() {}, error: console.error } }, o));
  g.px = require('./powerfixture.js')(g.FS);
  return g;
}

const hyp = Math.hypot;
const side = () => ({ goals: 0, own: 0, shots: 0, target: 0, saves: 0, blocks: 0, passes: 0, passed: 0, slides: 0, slidesWon: 0, steals: 0, smothers: 0, fightsWon: 0, yellow: 0, red: 0, skills: 0, specials: 0, ball: 0, duos: 0 });

// Listens and draws no dice, so a match plays out the same with it.
function watch(m) {
  const r = { team: [side(), side()], shots: [], uses: [] };
  const of = (p) => r.team[p.team];
  const at = (p) => m.players.indexOf(p);
  const key = (p) => (p.look && (p.look.legend ? 'captain' : p.look.id)) || p.role;
  const live = () => m.phase === 'play' && !m.pens;
  let shot = null; // the one in the air
  let pass = null;
  const slid = m.players.map(() => null);
  const settle = (how) => {
    if (shot && !shot.how) shot.how = how;
  };
  const wrap = (name, f) => {
    const real = m[name];
    if (real) m[name] = function (...a) { return f.call(this, real, a); };
  };
  wrap('credit', function (real, a) {
    const [p, what, info] = a;
    if (p && !m.pens) {
      const s = of(p);
      if (what === 'shot') {
        const q = info || {};
        const g = m.goal(1 - p.team);
        const keeper = m.players.find((k) => k.team !== p.team && k.role === 'gk');
        settle('off');
        s.shots++;
        shot = {
          team: p.team, who: key(p), d: Math.round(hyp(g.x - m.ball.x, g.cy - m.ball.y)), wide: Math.round(Math.abs(m.ball.y - g.cy)), out: Math.round(Math.abs(keeper.x - g.x)),
          kind: q.special ? 'special' : p.eff.star > 0 ? 'star' : q.fire ? 'fire' : q.chip ? 'chip' : q.strike ? (q.air ? 'air' : 'volley') : q.sweet ? 'sweet' : 'plain',
          mv: q.special || p.eff.star > 0 ? (p.mv && p.mv.id) || (p.sig && p.sig.k) || '' : '', kick: m.ball.kickId + (q.special ? 0 : 1), how: '',
        };
        r.shots.push(shot);
      } else if (what === 'save') {
        s.saves++;
        if (shot && shot.team !== p.team && !shot.how) {
          shot.how = 'saved';
          r.team[shot.team].target++;
        }
      } else if (what === 'block') {
        s.blocks++;
        settle('blocked');
      } else if (what === 'goal') {
        if (info && info.own) s.own++;
        else {
          s.goals++;
          if (shot && shot.team === p.team && m.ball.kickId === shot.kick) {
            if (shot.how !== 'saved') of(p).target++;
            shot.how = 'goal';
          }
        }
        shot = null;
      } else if (what === 'steal') s.steals++;
      else if (what === 'skill') s.skills++;
      else if (what === 'special') {
        s.specials++;
        r.uses.push({ team: p.team, who: key(p), mv: (p.mv && p.mv.id) || '', k: p.sig.k, t: Math.round(m.time * 10) / 10 });
      } else if (what === 'fight') s.fightsWon++;
      else if (what === 'card') {
        s.yellow++;
        if (info && info.red) s.red++;
      }
    }
    return real.apply(this, a);
  });
  wrap('pass', function (real, a) {
    const p = a[0];
    const out = real.apply(this, a);
    if (live()) {
      of(p).passes++;
      pass = { team: p.team, i: at(p), kick: m.ball.kickId };
    }
    return out;
  });
  wrap('give', function (real, a) {
    const p = a[0];
    const kick = m.ball.kickId;
    const from = m.ball.owner;
    const out = real.apply(this, a);
    if (!live()) return out;
    if (pass && pass.kick === kick && p.team === pass.team && at(p) !== pass.i) of(p).passed++;
    pass = null;
    settle('off');
    const s = slid[at(p)];
    if (s && m.time - s.t < 0.7 && (!from || from.team !== p.team)) {
      of(p).slidesWon++;
      slid[at(p)] = null;
    }
    return out;
  });
  wrap('startSlide', function (real, a) {
    const out = real.apply(this, a);
    if (live() && a[0].state === 'slide') {
      of(a[0]).slides++;
      slid[at(a[0])] = { t: m.time };
    }
    return out;
  });
  wrap('smother', function (real, a) {
    const out = real.apply(this, a);
    if (out) of(a[0]).smothers++;
    return out;
  });
  // A keeper's special goes off by itself.
  wrap('keeperSignature', function (real, a) {
    const p = a[0];
    const was = p.cdSig;
    const out = real.apply(this, a);
    if (p.cdSig !== was) r.uses.push({ team: p.team, who: key(p), mv: (p.mv && p.mv.id) || '', k: p.sig.k, t: Math.round(m.time * 10) / 10, auto: true });
    return out;
  });
  return {
    r,
    step(dt) {
      if (live() && m.ball.owner) r.team[m.ball.owner.team].ball += dt;
    },
    end: () => settle('off'),
  };
}

// q: { plan | options, seed, you: a style of w3kit for team 0, foe: a difficulty for team 1,
//      dress(m, g): the chapter's own rules, each(m, i): every step, setup(m, g): before the first }
// -> { seed, won: 1 | 0 | 0.5 for team 0, reg: the same before a shootout, score, pens, secs, team, shots, uses, moves }
// secs: played. stuck: never finished. nan: something was no number.
function match(g, q) {
  const { FS } = g;
  g.dice(q.seed);
  let m;
  if (q.plan) {
    m = FS.CareerMatch.start(q.foe ? Object.assign({}, q.plan, { difficulty: q.foe }) : q.plan, { fight: 0, replay: false });
    if (!m) throw new Error('the match would not start');
  } else m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 90, ending: 'pens', difficulty: q.foe || 'normal' }, q.options));
  if (q.dress) q.dress(m, g);
  K.drive(FS, m, q.you || 'normal');
  const w = watch(m);
  if (q.setup) q.setup(m, g);
  const dt = 1 / Number(process.env.W3_STEP);
  let nan = false;
  let i = 0;
  for (; i < 900 / dt && !m.done; i++) {
    m.update(dt);
    w.step(dt);
    if (q.each) q.each(m, i);
    if (i % 60 === 0) nan = nan || !Number.isFinite(m.ball.x + m.ball.y + m.ball.z) || m.players.some((p) => !Number.isFinite(p.x + p.y + p.z));
  }
  w.end();
  const reg = m.pens ? 0.5 : m.score[0] === m.score[1] ? 0.5 : m.score[0] > m.score[1] ? 1 : 0;
  const out = {
    seed: q.seed, won: m.winner === 0 ? 1 : m.winner === 1 ? 0 : 0.5, reg, score: m.score.slice(), pens: m.pens ? { n: m.pens.n.slice(), of: m.pens.m.map((x) => x.length) } : null,
    secs: Math.round(m.time), team: w.r.team, shots: w.r.shots, uses: w.r.uses, moves: null, stuck: m.done ? 0 : 1, nan: nan ? 1 : 0,
  };
  if (q.plan) {
    const res = m.done ? FS.CareerMatch.result(m) : null;
    out.moves = (res && res.moves) || null;
    FS.CareerMatch.end();
  }
  return out;
}

// ---------------------------------------------------------------- how sure
const Z = 1.96;
// Wilson's interval: right for a rate near 0 or 1, and for few matches.
function rate(k, n) {
  if (!n) return { v: NaN, lo: NaN, hi: NaN, n: 0 };
  const p = k / n;
  const d = 1 + (Z * Z) / n;
  const c = (p + (Z * Z) / (2 * n)) / d;
  const h = (Z * Math.sqrt((p * (1 - p)) / n + (Z * Z) / (4 * n * n))) / d;
  return { v: p, lo: Math.max(0, c - h), hi: Math.min(1, c + h), n };
}
// One number for each seed. Two matches on one seed are one number: their average.
function mean(a) {
  const n = a.length;
  if (!n) return { v: NaN, lo: NaN, hi: NaN, n: 0 };
  const v = a.reduce((x, y) => x + y, 0) / n;
  const sd = n > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - v) * (y - v), 0) / (n - 1)) : 0;
  const h = (Z * sd) / Math.sqrt(n);
  return { v, lo: v - h, hi: v + h, n };
}
// After minus before, seed by seed. The lists have to be in the same order.
function diff(after, before) {
  if (after.length !== before.length) throw new Error('not the same seeds');
  return mean(after.map((x, i) => x - before[i]));
}
const sure = (d) => d.lo > 0 || d.hi < 0; // the interval leaves 0 out
const pct = (q) => (q.n ? Math.round(q.v * 100) + '% [' + Math.round(q.lo * 100) + ', ' + Math.round(q.hi * 100) + ']' : '-');
const num = (q, k) => (q.n ? q.v.toFixed(k === undefined ? 2 : k) + ' [' + q.lo.toFixed(k === undefined ? 2 : k) + ', ' + q.hi.toFixed(k === undefined ? 2 : k) + ']' : '-');
const pts = (d) => (d.n ? (d.v >= 0 ? '+' : '') + (d.v * 100).toFixed(1) + ' [' + (d.lo * 100).toFixed(1) + ', ' + (d.hi * 100).toFixed(1) + ']' + (sure(d) ? ' *' : '') : '-');

// ---------------------------------------------------------------- several threads
function calm() {
  try {
    os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // other work on this computer goes first
  } catch (e) { /* not allowed here: fine */ }
}
const pool = (file, jobs, threads) => {
  calm();
  return K.pool(file, jobs, Math.min(threads || THREADS, THREADS));
};

// node tools/x.js part 200 --seeds hold --json out.json --only a,b
function args(argv) {
  const list = (argv || process.argv.slice(2)).slice();
  const o = { _: [] };
  while (list.length) {
    const a = list.shift();
    if (a.slice(0, 2) !== '--') o._.push(a);
    else o[a.slice(2)] = list.length && list[0].slice(0, 2) !== '--' ? list.shift() : true;
  }
  return o;
}
// The numbers as a file, with what they were measured on.
function done(name, data, o) {
  const file = (o || args()).json;
  if (typeof file !== 'string') return;
  fs.writeFileSync(file, JSON.stringify({ name, root: path.basename(process.env.FS_ROOT || path.join(__dirname, '..')), step: Number(process.env.W3_STEP), data }, null, 1) + '\n');
}

// ---------------------------------------------------------------- did anything change?
// Matches of every kind the bench knows, boiled down to one number. The same number: the
// same play, to the last random number.
function print(n) {
  const g = open();
  const D = ['beginner', 'easy', 'normal', 'hard'];
  const four = g.FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
  let h = 2166136261;
  for (const [i, seed] of seeds('tune', n).entries()) {
    const at = (k) => four[(i * 4 + k) % four.length];
    const r = i % 3 === 2
      ? match(g, { seed, foe: D[i % 4], options: { venue: g.FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 1) % 6] } })
      : match(g, { seed, foe: D[i % 4], plan: g.px.plan({ sides: [{ gk: 'loco', out: [at(0), at(1)], level: 1 + (i % 10) }, { gk: 'dibu', out: [at(2), at(3)], level: 1 + (i % 10) }] }) });
    for (const c of JSON.stringify(r)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

module.exports = { open, match, watch, seeds, rate, mean, diff, sure, pct, num, pts, pool, serve: K.serve, args, done, print, STYLES: K.STYLES, seeded: K.seeded, THREADS };

if (require.main === module && require('worker_threads').isMainThread) {
  const n = Number(process.argv[2]) || 24;
  const t0 = Date.now();
  console.log(print(n) + '  ' + n + ' matches, ' + ((Date.now() - t0) / n).toFixed(0) + ' ms each');
}
