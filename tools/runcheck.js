'use strict';
// Headless check of a runner against a keeper, and of what the CPU may do with
// the ball: skill moves and runs in open play and in a shootout, shots from
// beside the goal, star specials at a keeper's feet, the CPU's own penalties, and that it cannot hop with the ball.
//   node tools/runcheck.js [part...] [--report]
// Parts: hops, beside, run, star, pens. --report: numbers only, never fails.
// GAME=folder tries another copy of the game's js folder.
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(process.env.GAME || path.join(__dirname, '..', 'js'), f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game', 'stars', 'legends', 'ending']) require(js(f + '.js'));

const FS = window.FS;
const STEP = 1 / 120;
const W = FS.PITCH.w;
const H = FS.PITCH.h;
const SHOT = FS.Match.SHOT;
const hyp = Math.hypot;
const args = process.argv.slice(2);
const report = args.includes('--report');
const parts = args.filter((a) => a[0] !== '-');
const wants = (p) => !parts.length || parts.includes(p);
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
// The same matches every time.
let seed = 1;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pc = (v) => Math.round(v * 100) + '%';
const LEVELS = ['beginner', 'easy', 'normal', 'hard'];
const SQUADS = [[0, 3, 6, 7], [1, 4, 9, 13]];
const levelOf = (d) => (d === 'stars' ? { squads: SQUADS } : { difficulty: d });
const inp = FS.Input.p[0];
const idle = () => Object.assign(inp, { mx: 0, my: 0, sprint: false, shoot: false, shootP: false, passP: false, punchP: false, jumpP: false, aim: null });

// One person against one keeper.
function alone(o, dist, y) {
  const m = new FS.Match(Object.assign({ venue: 'rio', humans: [0, null] }, o));
  m.phase = 'play';
  m.itemT = 1e9;
  for (const p of m.players) {
    if (p.role === 'gk' && p.team === 1) continue;
    p.state = 'bin';
    p.binT = 1e9;
  }
  const p = m.players[3];
  p.state = 'free';
  p.x = W - dist;
  p.y = y;
  m.give(p);
  idle();
  return { m, p, k: m.players.find((q) => q.team === 1 && q.role === 'gk') };
}
// The stick straight at the goal, and a skill move when the keeper is near.
function runAt(p, k, move, used) {
  if (move === 'charging') inp.shoot = inp.shootP = W - p.x < 170; // the bar held down all the way in
  const l = hyp(W + 40 - p.x, H / 2 - p.y) || 1;
  Object.assign(inp, { mx: (W + 40 - p.x) / l, my: (H / 2 - p.y) / l, sprint: true });
  if (used || move === 'run' || move === 'charging' || hyp(k.x - p.x, k.y - p.y) > 60) return used;
  inp.jumpP = true;
  if (move === 'roulette') Object.assign(inp, { mx: 0, my: p.y < H / 2 ? -1 : 1 });
  if (move === 'elastico') Object.assign(inp, { mx: 0, my: 0 });
  if (move === 'rainbow') Object.assign(inp, { mx: 1, my: 0 });
  return true;
}

if (wants('hops')) {
  console.log('the CPU with the ball at its feet:');
  for (const level of ['easy', 'normal', 'hard', 'stars']) {
    const n = 14;
    let hops = 0;
    let air = 0;
    let shots = 0;
    let goals = 0;
    for (let i = 0; i < n; i++) {
      const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 150, ending: 'draw' }, levelOf(level)));
      let special = false;
      const shoot = m.shoot;
      m.shoot = function (p, power, aim, err, strike) {
        shots++;
        if (!strike && p.z > 5 && !(p.eff.star > 0)) air++;
        return shoot.apply(this, arguments);
      };
      for (let t = 0; t < 120 * 900 && !m.done; t++) {
        const o = m.ball.owner;
        const low = o && o.role !== 'gk' && o.z <= 0 && o.vz <= 0;
        special = !!o && (o.eff.star > 0 || o.trick === 5);
        m.update(STEP);
        if (low && !special && m.phase === 'play' && m.ball.owner === o && o.state === 'free' && !(o.eff.star > 0) && o.trick !== 5 && o.vz > 300) hops++;
      }
      goals += m.score[0] + m.score[1];
    }
    check(hops === 0 && air / n < 0.3, level.padEnd(7) + ' hops with the ball a match: ' + (hops / n).toFixed(2) + ', shots let go in the air: ' + (air / n).toFixed(2) + ' of ' + (shots / n).toFixed(1) + ', goals ' + (goals / n).toFixed(1));
  }
}

if (wants('beside')) {
  console.log('from beside the goal (both sides), how often it goes in:');
  const spots = [];
  for (const dist of [20, 50, 90, 160, 220]) for (const y of [30, 90, H - 90, H - 30]) spots.push([dist, y]);
  for (const level of LEVELS) {
    const n = 50;
    const out = {};
    let worst = 0;
    for (const kind of ['chip', 'shot', 'volley']) {
      let goals = 0;
      for (const [dist, y] of spots) {
        let here = 0;
        for (let i = 0; i < n; i++) {
          const { m, p } = alone({ difficulty: level }, dist, y);
          for (let t = 0; t < 120; t++) m.update(STEP);
          const aim = (i % 5) / 2 - 1;
          if (kind === 'volley') m.shoot(p, 0.85, aim, 20, true);
          else {
            inp.aim = aim;
            inp.shoot = inp.shootP = true;
            for (let t = 0; t < (kind === 'chip' ? 0.12 : 0.79) * SHOT.time; t += STEP) {
              m.update(STEP);
              inp.shootP = false;
            }
            inp.shoot = false;
          }
          for (let t = 0; t < 260 && m.phase === 'play' && !(m.ball.owner && m.ball.owner.role === 'gk'); t++) m.update(STEP);
          if (m.phase === 'goal') here++;
        }
        goals += here;
        if (kind === 'chip') worst = Math.max(worst, here / n);
      }
      out[kind] = goals / n / spots.length;
    }
    const top = level === 'beginner' ? 0.4 : 0.2;
    check(out.chip < top && worst < top + (level === 'beginner' ? 0.25 : 0.15) && out.shot < top && out.volley < top + 0.1, level.padEnd(9) + ' chip ' + pc(out.chip) + ' (best spot ' + pc(worst) + '), full shot ' + pc(out.shot) + ', first-time ' + pc(out.volley));
  }
}

if (wants('run')) {
  const KINDS = ['run', 'roulette', 'elastico', 'rainbow', 'charging']; // charging: ends in a shot from very near
  console.log('open play, one against the keeper, walking it in:');
  for (const level of LEVELS) {
    const n = 120;
    const res = KINDS.map((move) => {
      let goals = 0;
      for (let i = 0; i < n; i++) {
        // Half of them from far out, half along the goal line.
        const side = i % 4 < 2 ? 1 : -1;
        const { m, p, k } = i % 2 ? alone({ difficulty: level }, 420, H / 2 + (Math.random() - 0.5) * 200) : alone({ difficulty: level }, 40, H / 2 + side * 230);
        let used = false;
        for (let t = 0; t < 120 * 7 && m.phase === 'play' && m.ball.owner !== k; t++) {
          idle();
          if (m.ball.owner !== p && m.ball.lastKicker !== p) break;
          used = runAt(p, k, move, used);
          m.update(STEP);
        }
        if (m.phase === 'goal') goals++;
      }
      return goals / n;
    });
    const top = level === 'beginner' ? 0.5 : 0.15;
    check(res.every((r, i) => r <= top || (KINDS[i] === 'charging' && r < 0.75)), level.padEnd(9) + KINDS.map((v, i) => ' ' + v + ' ' + pc(res[i])).join(','));
  }
}

if (wants('star')) {
  // With every script of the game: specials that carry the ball past people.
  console.log('a star right in front of the keeper, ball at his feet:');
  const S = require('./headless.js')({ store: {} }).FS;
  const lost = (id, use) => {
    let early = 0;
    let used = 0;
    for (let i = 0; i < 40; i++) {
      const m = new S.Match({ venue: 'rio', teams: [0, 1], humans: [0, null], duration: 200, squads: SQUADS });
      m.phase = 'play';
      m.itemT = 1e9;
      const p = m.players[3];
      const k = m.players.find((o) => o.team === 1 && o.role === 'gk');
      for (const o of m.players) if (o !== p && o !== k) Object.assign(o, { state: 'bin', binT: 1e9 });
      p.sig = S.Moves.arm(S.STARS.find((s) => s.id === id.split('.')[0]), id).sig;
      Object.assign(p, { state: 'free', x: S.PITCH.w - 100, y: S.PITCH.h / 2 });
      Object.assign(k, { x: S.PITCH.w - 70, y: S.PITCH.h / 2 });
      m.give(p);
      m.meter[0] = 1;
      if (use && m.canSignature(p) && m.signature(p, 0, 0)) used++;
      for (let t = 0; t < 120; t++) {
        m.update(STEP);
        if (m.ball.owner === k) {
          early++;
          break;
        }
      }
    }
    return { early: early / 40, used: used / 40 };
  };
  for (const id of ['pulga.firefly', 'juancho.midnight', 'dinho.carnival', 'rainha.parade']) {
    const a = lost(id, false);
    const b = lost(id, true);
    check(b.used === 1 && a.early > 0.8 && b.early < 0.1, id.padEnd(17) + ' the keeper has the ball within a second: ' + pc(a.early) + ', with the special ' + pc(b.early));
  }
}

if (wants('pens')) {
  // A person's runs, all of one kind, against the CPU's. Shots: from how far out,
  // standing still, into alternate corners. Chips: over a keeper who has come out.
  const KINDS = { roulette: 0, elastico: 0, rainbow: 0, 'shot 380': 0.79, 'shot 340': 0.79, 'shot 300': 0.79, 'chip 330': 0.15 };
  console.log('shootouts, a person against the CPU, runs scored:');
  const theirs = {};
  for (const level of [...LEVELS, 'stars']) {
    let cpu = 0;
    let cpuN = 0;
    const got = {};
    for (const kind of Object.keys(KINDS)) {
      const power = KINDS[kind];
      const from = Number(kind.split(' ')[1]);
      let goals = 0;
      let runs = 0;
      for (let i = 0; i < 20; i++) {
        const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [0, null], duration: 90, ending: 'pens' }, levelOf(level)));
        idle();
        m.startPens();
        let run = -1;
        let used = false;
        for (let t = 0; t < 120 * 400 && !m.done; t++) {
          idle();
          const q = m.pens;
          if (m.phase === 'play' && q.team === 0 && m.ball.owner === q.p) {
            const p = q.p;
            const k = m.players.find((o) => o.team === 1 && o.role === 'gk');
            if (run !== q.m[0].length) {
              run = q.m[0].length;
              used = false;
            }
            if (!power) used = runAt(p, k, kind, used);
            else if (W - p.x > from) runAt(p, k, 'run', false);
            else {
              inp.aim = run % 2 ? 1 : -1;
              inp.shootP = !p.charging;
              inp.shoot = !p.charging || p.charge / SHOT.time < power;
            }
          }
          m.update(STEP);
        }
        goals += m.pens.n[0];
        runs += m.pens.m[0].length;
        cpu += m.pens.n[1];
        cpuN += m.pens.m[1].length;
      }
      got[kind] = goals / runs;
    }
    theirs[level] = cpu / cpuN;
    const skills = ['roulette', 'elastico', 'rainbow'];
    check(skills.every((s) => got[s] < 0.2), level.padEnd(9) + ' skill moves: ' + skills.map((s) => s + ' ' + pc(got[s])).join(', '));
    const best = Math.max(got['shot 380'], got['shot 340'], got['shot 300'], got['chip 330']);
    check(best > 0.3 && best < 0.95, level.padEnd(9) + ' shooting:    ' + Object.keys(KINDS).filter((s) => KINDS[s]).map((s) => s + ' ' + pc(got[s])).join(', '));
  }
  check(theirs.easy > 0.35 && theirs.easy < 0.55 && theirs.normal > 0.47 && theirs.normal < 0.67 && theirs.hard > 0.54 && theirs.hard < 0.76 && theirs.beginner < theirs.easy && theirs.easy < theirs.normal, 'the CPU scores: ' + Object.keys(theirs).map((l) => l + ' ' + pc(theirs[l])).join(', '));
}

console.log(report ? 'numbers only' : bad ? 'FAILED (' + bad + ')' : 'OK');
process.exit(bad && !report ? 1 : 0);
