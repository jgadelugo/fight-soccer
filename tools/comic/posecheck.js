'use strict';
// Checks how the comic players move: the skeleton, the clips and what is read from a match.
// No browser. It says nothing about beauty: look at the frames for that (tools/comic/shot.js).
//   node tools/comic/posecheck.js
// Runs in four processes side by side: the poses, and one whole match each for three seeds.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const game = require('../headless.js');

const SEEDS = [11, 12, 13];
const ONE = process.argv[2] === '--seed' ? +process.argv[3] : 0;
if (!ONE && process.argv[2] !== '--poses') {
  const { spawn } = require('child_process');
  const go = (args) => new Promise((yes) => {
    const c = spawn(process.execPath, [__filename, ...args]);
    let text = '';
    c.stdout.on('data', (d) => (text += d));
    c.stderr.on('data', (d) => (text += d));
    c.on('close', (code) => yes({ code, text }));
  });
  Promise.all([['--poses'], ...SEEDS.map((s) => ['--seed', s])].map(go)).then((all) => {
    let sum = 0;
    let wrong = 0;
    for (const r of all) {
      const m = /^RESULT (\d+) (\d+)$/m.exec(r.text);
      console.log(r.text.replace(/^RESULT .*$/m, '').trimEnd());
      if (m) { sum += +m[1]; wrong += +m[2]; }
      if (!m || !+m[1] || (r.code && !+m[2])) { wrong++; console.log('  FAIL a part of the check stopped early'); }
    }
    console.log('\n' + (wrong ? wrong + ' of ' + sum + ' FAILED' : 'All ' + sum + ' checks passed'));
    process.exitCode = wrong ? 1 : 0;
  });
  return;
}

const root = path.join(__dirname, '..', '..');
const { COMIC } = require('./preview.js');
const FILES = ['rig', 'clips', 'director', 'frames'].map((n) => 'js/comic/' + n + '.js');
let bad = 0;
let done = 0;
const ok = (is, what) => {
  done++;
  if (is) return;
  bad++;
  console.log('  FAIL ' + what);
};
const part = (s) => console.log('\n' + s);
const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// The whole game with no screen, chance under control, and the comic files after it.
function load(seed) {
  const w = game();
  const run = (text) => vm.runInContext(text, w);
  run('(() => { let a = ' + (seed || 1) + '; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })()');
  for (const f of FILES) run(fs.readFileSync(path.join(root, f), 'utf8'));
  return w;
}

const w = load(1);
const { Rig, Clips, Director, Frames } = w.FS.Comic;
const L = Clips.LIST;
const CAST = [
  { id: 'pipoca', build: 'pipoca' },
  { id: 'oscar', build: 'oscar', acts: { idle: 'brace' }, style: { lean: -3, crouch: 1, stance: 1.15 }, size: 0.9 },
  { id: 'chipi', build: 'chipi', acts: { idle: 'ready' }, style: { lean: 6 }, size: 1.03 },
  { id: 'magic', build: 'magic', acts: { idle: 'flourish' }, style: { lean: -3 }, size: 0.98 },
  { id: 'migue', build: 'migue', acts: { idle: 'storm' }, style: { stance: 1.05 }, size: 0.98 },
  { id: 'caroloca', build: 'caroloca', acts: { idle: 'hop' }, style: { lean: 5 }, size: 0.98 },
  { id: 'rainha', build: 'rainha', acts: { idle: 'samba' }, style: { lean: -2 }, size: 0.98 },
  { id: 'josedelu', build: 'josedelu', acts: { idle: 'call' }, style: {}, size: 0.98 },
  { id: 'juancho', build: 'juancho', acts: { idle: 'loom' }, style: { lean: 3, stance: 1.05 }, size: 0.94 },
  { id: 'bicho', build: 'bicho', acts: { idle: 'flex' }, style: { lean: -2, stance: 1.05 }, size: 0.96 },
  { id: 'dinho', build: 'dinho', acts: { idle: 'groove' }, style: { lean: -2 }, size: 0.98 },
  { id: 'pulga', build: 'pulga', acts: { idle: 'scuff' }, style: { lean: 3, stance: 0.95 }, size: 0.98 },
  { id: 'rei', build: 'rei', acts: { idle: 'court' }, style: { lean: -3 }, size: 0.96 },
  { id: 'diez', build: 'diez', acts: { idle: 'heart' }, style: { lean: 2 }, size: 0.98 },
  { id: 'zizou', build: 'zizou', acts: { idle: 'calm' }, style: { lean: -3 }, size: 0.95 },
  { id: 'kyky', build: 'kyky', acts: { idle: 'wait' }, style: { lean: 3 }, size: 0.95 },
  { id: 'becks', build: 'becks', acts: { idle: 'point' }, style: { lean: -2 }, size: 0.97 },
  { id: 'capitano', build: 'capitano', acts: { idle: 'line' }, style: { crouch: 1, stance: 1.05 }, size: 0.95 },
  { id: 'bala', build: 'bala', acts: { idle: 'fuse' }, style: { lean: 3 }, size: 0.97 },
  { id: 'tarzan', build: 'tarzan', acts: { idle: 'roar' }, style: { lean: 2, stance: 1.08 }, size: 0.92 },
  { id: 'arana', build: 'arana', acts: { idle: 'web' }, style: { stance: 1.05 }, size: 0.95 },
  { id: 'loco', build: 'loco', acts: { idle: 'heel' }, style: { lean: 2 }, size: 1 },
  { id: 'dibu', build: 'dibu', acts: { idle: 'tease' }, style: { stance: 1.05 }, size: 0.95 },
  { id: 'big', build: 'oscar', style: { lean: -4, crouch: 2, stance: 1.1, arms: 1.1 }, size: 1.05 },
];
const S = (B) => (B.thigh + B.shin + B.ankle) / (Rig.REF.thigh + Rig.REF.shin + Rig.REF.ankle);
const solve = (id, u, who) => Rig.solve(Clips.pose(id, u, who), Rig.BUILDS[who.build]);
const PTS = ['hip', 'neck', 'head', 'hipN', 'hipF', 'kneeN', 'kneeF', 'ankleN', 'ankleF', 'shN', 'shF', 'elbowN', 'elbowF', 'wristN', 'wristF'];
const LONGEST = 1.3;
const DRIFT = 3.8; // world units, between a pixel and two at match size on a phone
const TURNED = ['slide', 'down', 'dive', 'tuck', 'jump']; // off the ground, or the renderer turns the whole figure
const flat = (o) => JSON.stringify(o);

// What js/render.js gives to figure(), for player p of match m.
function asked(FS, m, p) {
  const pose = p.scared > 0 ? 'down' : poseOf(p, m);
  const el = FS.Match.PUNCH_TIME - p.st;
  return { p, m, look: p.look, pose, a: p.anim, t: m.time, seed: p.seed, gk: p.role === 'gk', ext: el > 0.08 && el < 0.27, angry: pose === 'punch', big: false, mane: 0 };
}
// The same decision as poseOf in js/render.js.
function poseOf(p, m) {
  const s = { down: 'down', slide: 'slide', dive: 'dive', punch: 'punch', kick: 'kick', celebrate: 'cheer' }[p.state];
  if (s) return s;
  if (p.trick) return ['', 'flick', 'spin', 'feint', 'tuck', 'cheer'][p.trick];
  if (p.z > 4) return 'jump';
  if (p.charging) return 'charge';
  if (m.ball.owner === p && p.role === 'gk') return 'hold';
  return p.moving ? 'run' : 'idle';
}

if (!ONE) {
part('Every clip on every build');
{
  // By name: a clip that goes away is not one clip less to check.
  const CLIPS = ['idle', 'brace', 'ready', 'flourish', 'storm', 'hop', 'samba', 'call', 'loom', 'flex', 'groove', 'scuff', 'court', 'heart', 'calm', 'wait', 'point', 'line', 'fuse', 'roar', 'web', 'heel', 'tease', 'sprint', 'dribble', 'shoot', 'punch', 'jog', 'windup', 'charged', 'pass', 'throw', 'jump', 'slide', 'down', 'dive', 'cheer', 'guard', 'feint', 'flick', 'spin', 'tuck', 'hold', 'scared'];
  const gone = CLIPS.filter((id) => !L[id]);
  ok(!gone.length, 'a clip is gone: ' + gone);
  let worst = [0, ''];
  let stretch = [1, ''];
  let sunk = [0, ''];
  let longest = [1, 'none'];
  for (const id in L) for (const who of CAST) {
    const B = Rig.BUILDS[who.build];
    for (let i = 0; i <= 200; i++) {
      const u = i / 200;
      const p = Clips.pose(id, u, who);
      const J = Rig.solve(p, B);
      if (PTS.some((k) => !J[k].every(Number.isFinite)) || /null|NaN/.test(flat(p))) {
        ok(false, id + ' ' + who.id + ' has a number missing at ' + u);
        break;
      }
      for (const n of ['N', 'F']) {
        const s = J['short' + n];
        if (s > worst[0]) worst = [s, id + ' ' + who.id + ' ' + u];
        const t = hyp(J['hip' + n], J['knee' + n]) / B.thigh;
        const h = hyp(J['knee' + n], J['ankle' + n]) / B.shin;
        ok(s > 0 || Math.abs(t - h) < 0.01, 'thigh and shin keep their proportion: ' + id + ' ' + who.id + ' ' + u);
        const a = (p['arm' + n][2] === undefined ? 1 : p['arm' + n][2]);
        ok(Math.abs(hyp(J['sh' + n], J['elbow' + n]) - B.upper * a) < 1e-6 && a > 0.6 && a < 1.15, 'the arm keeps its length: ' + id + ' ' + u);
        // A comic lunge may draw its bones longer (long), within a bound of its own.
        const long = p['long' + n] || 1;
        ok(long >= 1 && long <= LONGEST, 'a leg is drawn at most x' + LONGEST + ' longer: ' + id + ' ' + who.id + ' ' + u + ' ' + long);
        if (long > longest[0]) longest = [long, id + ' ' + who.id + ' ' + u];
        const st = Math.max(t, h) / long;
        if (st > stretch[0]) stretch = [st, id + ' ' + who.id + ' ' + u];
        // How far under the ground the lowest corner of the boot goes.
        if (!TURNED.includes(id)) for (const x of [B.heel, B.toe]) {
          const y = J['ankle' + n][1] + Rig.turn(x * B.boot, B.ankle, J['foot' + n].a)[1];
          if (y > sunk[0]) sunk = [y, id + ' ' + who.id + ' ' + u];
        }
      }
    }
    ok(flat(Clips.pose(id, 0.37, who)) === flat(Clips.pose(id, 0.37, who)), id + ' is the same twice');
    ok(L[id].secs > 0 && L[id].frames >= 1 && typeof L[id].loop === 'boolean', id + ' says how long and how many');
    if (L[id].loop) {
      const a = solve(id, 0, who);
      const b = solve(id, 0.9999, who);
      ok(PTS.every((k) => hyp(a[k], b[k]) < 0.15), id + ' ' + who.id + ' ends where it starts');
    }
  }
  ok(worst[0] < 1, 'no leg is asked to reach further than it can: ' + worst);
  ok(stretch[0] <= Rig.STRETCH + 1e-6, 'no leg stretches past ' + Rig.STRETCH + ': ' + stretch);
  ok(sunk[0] < 2.6, 'no boot digs into the ground: ' + sunk);
  console.log('  ' + Object.keys(L).length + ' clips, 3 builds and a bigger one. Furthest reach short by ' + worst[0].toFixed(2) + ' (' + worst[1] + '), longest leg x' + stretch[0].toFixed(3) + ' (' + stretch[1] + '), lowest sole ' + sunk[0].toFixed(2) + ' under (' + sunk[1] + ')');
  console.log('  bones drawn longer in a lunge: x' + longest[0].toFixed(2) + ' at most (' + longest[1] + ')');
}

part('No hand over a face');
for (const id of ['idle', 'ready', 'brace', 'sprint', 'dribble', 'jog', 'windup', 'shoot']) for (const who of CAST) {
  let near = [99, 0];
  for (let i = 0; i < 200; i++) {
    const J = solve(id, i / 200, who);
    const face = [J.head[0] + 4, J.head[1] - 4];
    for (const n of ['N', 'F']) for (const far of [0, 6]) { // the wrist, and the middle of the hand
      const d = hyp([J['wrist' + n][0] + Math.sin(J['hand' + n]) * far, J['wrist' + n][1] + Math.cos(J['hand' + n]) * far], face);
      if (d < near[0]) near = [d, i / 200];
    }
  }
  ok(near[0] > 8, id + ' ' + who.id + ': a hand comes within ' + near[0].toFixed(1) + ' of the middle of the face at ' + near[1]);
}

part('The standing foot of a shot, a pass and a punch');
for (const who of CAST) for (const [id, from] of [['shoot', 0], ['pass', 0], ['punch', 0]]) {
  const first = solve(id, from, who);
  let off = 0;
  for (let i = 0; i <= 200; i++) {
    const J = solve(id, i / 200, who);
    off = Math.max(off, hyp(J.ankleF, first.ankleF), Math.abs(J.footF.sole[1]), Math.abs(J.footF.a));
  }
  ok(off < 1e-9, id + ' ' + who.id + ': the far foot moved by ' + off);
}

part('The foot on the ground does not slide');
for (const who of CAST) for (const id of ['sprint', 'dribble', 'jog', 'windup']) {
  const go = Clips.STRIDE / (who.size || 1);
  for (const n of ['N', 'F']) {
    let slide = 0;
    let down = 0;
    let start = null;
    for (let i = 0; i <= 400; i++) {
      const u = i / 400;
      const J = solve(id, n === 'N' ? u : u + 0.5, who);
      const q = J['foot' + n].sole;
      if (q[1] < -0.02 || u > 0.45) {
        if (u > 0.1) break;
        continue;
      }
      down = u;
      const x = q[0] + go * u;
      if (start === null) start = x;
      slide = Math.max(slide, Math.abs(x - start));
    }
    ok(slide < 0.6, id + ' ' + who.id + ' ' + n + ' slides ' + slide.toFixed(2));
    // long enough to be seen standing on it: the body goes as far over it as a short leg can
      ok(down * Clips.STRIDE > 23, id + ' ' + who.id + ' ' + n + ' is on the ground for ' + down);
  }
}

// The same, in world units, as it is seen: live, and as kept frames at the real cuts, where the
// drawing stands still between two cuts while the player goes on (js/comic/frames.js).
part('Planted foot drift in one stance, world units: live, and from kept frames');
for (const who of CAST) {
  const size = who.size || 1;
  const world = 84 / 77.6; // world units for one unit of the drawing
  const line = [];
  for (const id of ['sprint', 'dribble', 'jog', 'windup']) {
    const cuts = Frames.cuts(id);
    const worst = { live: 0, kept: 0 };
    const few = { live: 1e9, kept: 1e9 };
    for (const [foot, from] of [['footN', 0], ['footF', 0.5]]) {
      const range = { live: [1e9, -1e9], kept: [1e9, -1e9] };
      const seen = { live: 0, kept: 0 };
      for (let i = 0; i <= 1000; i++) {
        const gone = i / 2000; // half a cycle from the moment this foot lands
        const u = (from + gone) % 1;
        if (solve(id, u, who)[foot].sole[1] < -0.02) continue;
        for (const [how, at] of [['live', u], ['kept', cuts[Frames.nearest(id, u)]]]) {
          const q = solve(id, at, who)[foot].sole;
          if (q[1] < -0.02) continue; // that frame shows the foot in the air
          seen[how]++;
          const x = (Clips.STRIDE * gone + size * q[0]) * world;
          range[how] = [Math.min(range[how][0], x), Math.max(range[how][1], x)];
        }
      }
      for (const how in worst) (worst[how] = Math.max(worst[how], range[how][1] - range[how][0])), (few[how] = Math.min(few[how], seen[how]));
    }
    ok(few.live > 100 && few.kept > 100, id + ' ' + who.id + ': the foot was on the ground to be measured: ' + few.live + ' and ' + few.kept + ' moments');
    ok(worst.live < 0.7, id + ' ' + who.id + ': the live foot drifts ' + worst.live.toFixed(2));
    ok(worst.kept < DRIFT, id + ' ' + who.id + ': in ' + cuts.length + ' kept frames the foot drifts ' + worst.kept.toFixed(2));
    line.push(id + ' ' + worst.live.toFixed(2) + ' / ' + worst.kept.toFixed(2));
  }
  console.log('  ' + who.id.padEnd(7) + line.join(', '));
}

// Smooth: how much the speed of a joint changes from one screen frame to the next, going flat out,
// all round the cycle and over its seam. A hitch shows here long before it shows as a jump.
part('No hitches: the change of speed from one 60 Hz frame to the next, at full speed');
{
  const SPEED = { sprint: 282, dribble: 190, jog: 110, windup: 133 };
  const MOST = { wrist: 7, ankle: 13, head: 3, hip: 3 };
  const JOINTS = ['wristN', 'wristF', 'ankleN', 'ankleF', 'head', 'hipN'];
  for (const id in SPEED) {
    const du = (SPEED[id] / 60) * (Clips.STRIDE / 84 / Clips.GAIT) / Clips.STRIDE; // cycles in one frame
    const worst = {};
    for (const who of CAST) {
      for (let i = 0; i < 600; i++) {
        const [a, b, c] = [-1, 0, 1].map((k) => solve(id, i / 600 + k * du, who));
        for (const j of JOINTS) {
          const v = Math.hypot(a[j][0] - 2 * b[j][0] + c[j][0], a[j][1] - 2 * b[j][1] + c[j][1]) * (who.size || 1);
          const kind = j.replace(/[NF]$/, '');
          if (!worst[kind] || v > worst[kind][0]) worst[kind] = [v, who.id, i / 600];
        }
      }
    }
    for (const k in MOST) ok(worst[k][0] < MOST[k], id + ': the ' + k + ' hitches by ' + worst[k][0].toFixed(1) + ' (' + worst[k][1] + ' ' + worst[k][2].toFixed(2) + ')');
    console.log('  ' + id.padEnd(8) + Object.keys(MOST).map((k) => k + ' ' + worst[k][0].toFixed(1)).join(', '));
  }
}

part('No jerks: how far a joint goes in one frame at 60 a second');
{
  const worst = {};
  for (const id in L) for (const who of CAST) {
    // A real shot jumps from the wind-up to the strike: that is the button, not the clip.
    const from = id === 'shoot' ? 0.5 : 0;
    const secs = id === 'shoot' ? 0.22 / 0.5 : L[id].secs;
    const step = 1 / 60 / secs;
    for (let u = from; u + step <= 1 + (L[id].loop ? 1 : 0); u += step / 3) {
      const a = solve(id, u, who);
      const b = solve(id, u + step, who);
      for (const k of PTS) {
        const d = hyp(a[k], b[k]);
        if (!worst[id] || d > worst[id][0]) worst[id] = [d, k, u];
      }
    }
  }
  const limit = (id) => ({ sprint: 14, dribble: 11, shoot: 22, pass: 16, punch: 30, throw: 27, flick: 14, windup: 13 })[id] || 11;
  for (const id in worst) ok(worst[id][0] < limit(id), id + ': ' + worst[id][1] + ' jumps ' + worst[id][0].toFixed(1) + ' at ' + worst[id][2].toFixed(2));
  console.log('  ' + ['idle', 'brace', 'sprint', 'dribble', 'shoot', 'punch'].map((id) => id + ' ' + worst[id][0].toFixed(1) + ' (' + worst[id][1] + ')').join(', '));
}

{
  const src = fs.readFileSync(path.join(root, 'js/render.js'), 'utf8');
  ok(src.includes("if (p.trick) return ['', 'flick', 'spin', 'feint', 'tuck', 'cheer'][p.trick];") && src.includes("if (p.z > 4) return 'jump';\n    if (p.charging) return 'charge';".replace(/\n/g, src.includes('\r\n') ? '\r\n' : '\n')), 'js/render.js still chooses poses the way this check does');
}

// One player on an empty pitch, with a person's controls.
function drill(seed, set) {
  const g = load(seed || 5);
  const FS = g.FS;
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, null], replay: true });
  m.phase = 'play';
  m.itemT = 1e9;
  const me = m.players[2];
  for (const p of m.players) if (p !== me) {
    p.state = 'bin';
    p.binT = 1e9;
  }
  me.x = 700;
  me.y = 284;
  m.teams[0].ctrl = me;
  m.give(me);
  if (set) set(m, me, FS);
  const inp = m.seats[0].inp;
  const log = [];
  const go = (sec, keys) => {
    Object.assign(inp, { mx: 0, my: 0, shoot: false, pass: false, punch: false, jump: false, sprint: false, aim: null }, keys);
    for (let i = 0; i < Math.round(sec * 120); i++) {
      m.update(1 / 120);
      for (const k of ['shootP', 'passP', 'punchP', 'jumpP']) inp[k] = false;
      const r = g.FS.Comic.Director.read(asked(FS, m, me));
      log.push(Object.assign({ state: me.state, st: me.st, charge: me.charge }, r));
    }
  };
  return { g, FS, m, me, go, log, read: (p) => g.FS.Comic.Director.read(asked(FS, m, p || me)) };
}
const seen = (log) => log.map((r) => r.clip).filter((c, i, a) => c !== a[i - 1]);

part('Reading a match: tap, charge, pass, punch, recovery');
{
  let d = drill();
  d.go(0.1, {});
  d.go(0.05, { shoot: true, shootP: true });
  ok(d.log[d.log.length - 1].clip === 'shoot' && d.log[d.log.length - 1].u > 0.05, 'a tap already goes into the load');
  d.go(0.4, {});
  let first = d.log.findIndex((r) => r.state === 'kick');
  ok(first > 0 && Math.abs(d.log[first].u - 0.5) < 0.03, 'a tap strikes the moment the ball leaves: ' + d.log[first].u);
  ok(d.log.slice(first).filter((r) => r.state === 'kick').every((r, i, a) => r.clip === 'shoot' && (!i || r.u > a[i - 1].u)), 'then follows through without going back');
  ok(!d.log.some((r) => r.clip === 'shoot' && r.u > 0.351 && r.u < 0.499), 'never between plant and strike in play');

  d = drill();
  d.go(0.1, {});
  d.go(0.8, { shoot: true, shootP: true });
  const c = d.log.filter((r) => r.clip === 'shoot');
  ok(c.every((r, i) => !i || r.u >= c[i - 1].u) && c[c.length - 1].u > 0.34 && c[c.length - 1].u <= 0.35, 'a charge goes down, up on the standing foot, and waits there');
  d.go(0.4, {});
  first = d.log.findIndex((r) => r.state === 'kick');
  ok(d.log[first].u >= 0.5 && d.log[first].u < 0.53 && d.log[first].clip === 'shoot', 'let go: strike');

  d = drill();
  d.go(0.1, {});
  d.go(1, { shoot: true, shootP: true });
  const held = d.log.filter((r) => r.clip === 'charged');
  ok(held.length > 20 && new Set(held.map((r) => r.u.toFixed(2))).size > 20, 'held charged, he trembles');
  ok(flat(d.read()) === flat(d.read()), 'and only the charge moves him');

  d = drill();
  d.go(0.3, { mx: 1 });
  ok(d.log[d.log.length - 1].clip === 'dribble', 'running with the ball is a dribble');
  d.go(0.4, { mx: 1, shoot: true, shootP: true });
  ok(d.log[d.log.length - 1].clip === 'windup', 'charging on the run keeps the feet going');
  d.go(0.08, { mx: 1 });
  ok(d.log[d.log.length - 1].clip === 'shoot' && d.log[d.log.length - 1].u >= 0.5, 'and strikes at once');
  // Cut the recovery short with whatever the match does next.
  d.me.state = 'down';
  ok(d.read().clip === 'down', 'a knock cuts the recovery short');
  d.me.state = 'free';
  d.me.z = 30;
  ok(d.read().clip === 'jump', 'so does a jump');

  d = drill(5, (m) => {
    const q = m.players[3];
    q.state = 'free';
    q.x = 900;
    q.y = 200;
  });
  d.go(0.1, {});
  d.go(0.3, { pass: true, passP: true });
  const k = d.log.filter((r) => r.state === 'kick');
  ok(k.length > 10 && k.every((r) => r.clip === 'pass'), 'a pass has its own shorter follow-through: ' + seen(k));
  ok(k[0].u < 0.1 && k[k.length - 1].u > 0.9, 'over the whole 0.16 s');

  for (const near of [false, true]) {
    d = drill(9, (m, me) => {
      const o = m.players[6];
      m.ball.owner = null;
      m.ball.x = 100;
      if (near) {
        o.state = 'free';
        o.x = me.x + 34;
        o.y = me.y;
        o.eff.shield = 10; // the bubble pops; without it the fight takes over the screen at once
      }
      m.players[5].state = 'bin';
      d = null;
    });
    d.me.dir = 1;
    if (near) d.m.players[6].dummy = true;
    d.go(0.34, { punch: true, punchP: true });
    const q = d.log.filter((r) => r.clip === 'punch');
    ok(q.length > 5 && q[0].u < 0.05, 'a punch starts at the start');
    ok(q.some((r) => r.hit) === near, near ? 'it says so when it lands' : 'a whiff never says it hit');
    if (!near) ok(q[q.length - 1].u > 0.9 && q.every((r, i) => !i || r.u > q[i - 1].u), 'a whiff plays to the end');
    const J = Rig.solve(Clips.pose('punch', 0.09 / 0.36, CAST[0]), Rig.BUILDS.pipoca);
    const E = Rig.solve(Clips.pose('punch', 0.24 / 0.36, CAST[0]), Rig.BUILDS.pipoca);
    ok(J.wristN[0] > 30 && E.wristN[0] > 30, 'the arm is out for as long as it can land');
  }

  d = drill();
  d.go(0.3, { mx: 1, sprint: true });
  d.m.ball.owner = null;
  ok(d.read().clip === 'sprint', 'running without the ball is a sprint');
  const frozen = flat(d.read());
  ok(flat(d.read()) === frozen, 'pause: the same moment is the same pose');
  d.me.vx = d.me.vy = 0;
  d.me.moving = false;
  ok(d.read().clip === 'sprint', 'turning round: no speed for a moment, but told to go, and he does not stand up');
  d.me.ix = d.me.iy = 0;
  ok(d.read().clip === 'idle', 'standing is an idle');
  for (const [v, clip] of [[25, 'idle'], [39, 'idle'], [50, 'jog'], [61, 'sprint']]) {
    d.me.vx = v;
    ok(d.read().clip === clip, 'easing off at ' + v + ' is ' + clip + ', got ' + d.read().clip);
  }
  d.me.vx = 0;
  d.g.FS.Comic.set = { calm: true };
  ok(d.read().u === 0, 'less movement: he stands still');
  ok(d.g.FS.Comic.Director.read(Object.assign(asked(d.FS, d.m, d.me), { mane: 0.5 })).live === true, 'a swelling mane is never a kept frame');
  for (const pose of ['idle', 'run', 'kick', 'charge', 'punch', 'cheer', 'guard', 'down', 'slide', 'jump', 'dive', 'hold', 'flick', 'spin', 'feint', 'tuck']) {
    const r = d.g.FS.Comic.Director.read({ look: d.me.look, pose, t: 3, seed: 2 });
    ok(r && L[r.clip] && Number.isFinite(r.u), 'a card can ask for ' + pose);
  }
  ok(d.g.FS.Comic.Director.read({ look: d.me.look, pose: 'sit', t: 1 }) === null, 'an unknown pose goes to the old drawing');
}

part('A star brings his own colours, never the team\'s');
{
  const g = load(1);
  g.Path2D = class {};
  for (const f of ['kit', 'heads', 'cast']) vm.runInContext(fs.readFileSync(path.join(root, 'js/comic/art/' + f + '.js'), 'utf8'), g);
  const { Kit, Cast } = g.FS.Comic;
  const TEAM = ['shirt', 'shirtShade', 'shirtLight', 'trim', 'trimShade', 'stripe', 'stripeShade', 'shorts', 'shortsShade', 'socks', 'socksShade'];
  for (const n of ['Pipoca', 'Oscar Alba', 'Chipi', 'Magic Juan', 'Migueldinho', 'Caroloca', 'A Rainha', 'Josedelu', 'Juancho', 'El Bicho', 'Dinho', 'La Pulga', 'O Rei', 'El Diez', 'Zizou', 'Kyky', 'Becks', 'Il Capitano', 'Hombre Bala', 'Tarzán', 'Black Spider', 'El Loco', 'Dibu']) {
    const look = { n, skin: 2, hair: 'short', hc: '#2a1a0e' };
    const who = Cast.of(look);
    ok(who && !who.generic, n + ' is found by name');
    ok(g.FS.TEAMS.length >= 2, 'there are teams to wear');
    for (const t of g.FS.TEAMS) {
      const plain = Kit.palette(look, t, false);
      const own = Cast.palette(who, look, t, false);
      ok(TEAM.filter((s) => s in plain).length >= 8, 'the colours of a shirt are there to be compared');
      const lost = TEAM.filter((s) => s in plain && plain[s] !== own[s]);
      ok(!lost.length, n + ' changes ' + lost.join(' ') + ' of the shirt');
    }
  }
}

// What the workshop offers, drawn: its own lists (js/legends.js) against what the drawings can do.
// The faces by name: nothing is tried only because it happens to be there.
const FACES = ['lanky', 'boxer', 'sharp', 'kid', 'veteran', 'fierce', 'sunny'];
part('Plain heads: every hair of the workshop and everything to wear, on every face');
{
  const g = load(1);
  // A path that remembers its own outline, so that two drawings can be told apart.
  g.Path2D = class {
    constructor(d) { this.ops = d === undefined ? [] : [String(d && d.ops ? d.ops.join(';') : d)]; }
  };
  for (const m of ['moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'closePath', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect']) g.Path2D.prototype[m] = function (...a) { this.ops.push(m + ' ' + a.map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join(',')); };
  g.Path2D.prototype.addPath = function (q) { this.ops.push(...q.ops); };
  for (const f of COMIC) if (!FILES.includes(f)) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), g, { filename: f });
  const { Kit, Heads, Plain, Cast, Body, Rig: R, Clips: K } = g.FS.Comic;
  const L = g.FS.Legends;
  g.FS.Comic.set.generic = true; // as the game has it: everybody
  // A context that writes down what it is asked to draw.
  const log = [];
  const colours = new Set();
  const say = (v) => (v && v.ops ? '[' + v.ops.join(';') + ']' : typeof v === 'number' ? v.toFixed(3) : String(v));
  // The opacity is kept as a real canvas keeps it: a drawing may take a part of what it is given.
  const saved = [];
  const pen = { globalAlpha: 1 };
  pen.save = () => (saved.push(pen.globalAlpha), log.push('save()'));
  pen.restore = () => ((pen.globalAlpha = saved.pop()), log.push('restore()'));
  const ctx = new Proxy(pen, {
    get: (o, k) => (k in o ? o[k] : (o[k] = (...a) => { log.push(k + '(' + a.map(say).join(' ') + ')'); return { addColorStop() {} }; })),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') colours.add(v); log.push(k + '=' + say(v)); o[k] = v; return true; },
  });
  const drawing = (fn) => {
    log.length = 0;
    colours.clear();
    saved.length = 0;
    pen.globalAlpha = 1;
    fn();
    return log.join('\n');
  };

  const HAIRS = L.HAIRS;
  const ACCS = Object.keys(L.ACCS);
  ok(HAIRS.length >= 15 && new Set(HAIRS).size === HAIRS.length, 'the workshop offers ' + HAIRS.length + ' hairs, each once: 15 at least');
  ok(ACCS.length >= 10 && ACCS.includes('none'), 'and ' + ACCS.length + ' things to wear, nothing among them: 10 at least');
  ok(flat(Object.keys(Plain.FACES).sort()) === flat(FACES.slice().sort()), 'the faces are the seven by name: ' + Object.keys(Plain.FACES));
  const missing = HAIRS.filter((h) => !Object.prototype.hasOwnProperty.call(Plain.HAIR, h));
  ok(!missing.length, 'a hair of the workshop has no drawing of its own (it would be drawn as short): ' + missing);

  const lookOf = (face, hair, acc) => ({ n: 'Nobody', face, hair, hc: '#2a1a0e', skin: 3, beard: '#3a2414', stache: true, acc: acc || 'none', ac: '#19e6ff' });
  const head = (look, expression, lod) => {
    const pal = Kit.palette(look, g.FS.TEAMS[0]);
    return drawing(() => { for (const layer of ['back', 'front']) Heads.draw(ctx, 'generic', pal, { layer, face: expression, lod, look }); });
  };
  const figure = (look, expression, lod) => {
    const who = Cast.of(look);
    const pal = Cast.palette(who, look, g.FS.TEAMS[0], false, false);
    const J = R.solve(K.pose(K.of(who, 'idle'), 0, who), R.BUILDS[who.build] || who.build);
    J.pose = Object.assign({}, J.pose, { face: expression });
    return drawing(() => Body.draw(ctx, J, who, pal, { lod }));
  };
  const twice = (list) => list.filter(([, d], i) => list.findIndex((q) => q[1] === d) !== i).map(([n, d]) => n + ' = ' + list.find((q) => q[1] === d)[0]);
  const wrong = { colour: '', numbers: '', same: '', words: '', wear: '', alike: '' };
  let heads = 0;
  let figures = 0;
  for (const face of FACES) for (const expression of ['set', 'react']) for (const lod of [0, 1]) {
    const at = [face, expression, lod].join(' ');
    const drawn = HAIRS.map((hair) => {
      const d = head(lookOf(face, hair), expression, lod);
      heads++;
      if (!colours.size || [...colours].some((c) => c === '#ff00ff' || !/^#[0-9a-f]{6}$/i.test(c))) wrong.colour = wrong.colour || at + ' ' + hair + ' ' + [...colours].join(' ');
      if (/NaN|undefined|Infinity/.test(d)) wrong.numbers = wrong.numbers || at + ' ' + hair;
      return [hair, d];
    });
    const same = twice(drawn);
    if (same.length) wrong.same = wrong.same || at + ': ' + same.join(', ');
    // A word the game does not know is short hair, and only such a word.
    const short = drawn.find((q) => q[0] === 'short');
    for (const word of ['tophat', 'rubbish', 'constructor', '', undefined]) {
      if (!short || head(lookOf(face, word), expression, lod) !== short[1]) wrong.words = wrong.words || at + ' ' + word;
    }
    for (const hair of HAIRS) {
      const worn = ACCS.map((acc) => {
        const d = figure(lookOf(face, hair, acc), expression, lod);
        figures++;
        if (/NaN|undefined|Infinity/.test(d)) wrong.numbers = wrong.numbers || at + ' ' + hair + ' ' + acc;
        return [acc, d];
      });
      const bare = worn.find((q) => q[0] === 'none');
      const alike = twice(worn);
      if (alike.length) wrong.alike = wrong.alike || at + ' ' + hair + ': ' + alike.join(', ');
      if (!bare || figure(lookOf(face, hair, 'rubbish'), expression, lod) === '') wrong.wear = wrong.wear || at + ' ' + hair;
    }
  }
  ok(heads === 7 * 2 * 2 * HAIRS.length && figures === 7 * 2 * 2 * HAIRS.length * ACCS.length, 'all of them were drawn: ' + heads + ' heads, ' + figures + ' figures');
  ok(!wrong.colour, 'a slot with no colour: ' + wrong.colour);
  ok(!wrong.numbers, 'a number missing in a drawing: ' + wrong.numbers);
  ok(!wrong.same, 'two hairs are one drawing: ' + wrong.same);
  ok(!wrong.words, 'an unknown word for the hair is not short hair: ' + wrong.words);
  ok(!wrong.alike, 'a thing to wear is not drawn, or is drawn as another is: ' + wrong.alike);
  ok(!wrong.wear, 'no drawing without anything worn: ' + wrong.wear);
  ok(g.FS.TEAMS.length >= 2 && g.FS.TEAMS.every((t) => new Set(t.players.map((p) => Plain.faceFor(p))).size > 2), 'the four of a team have at least three faces');
  console.log('  ' + heads + ' heads and ' + figures + ' figures: ' + HAIRS.join(' ') + ' | ' + ACCS.join(' '));
}

}

if (ONE) {
part('A whole match of the computer, with and without somebody reading it');
{
  const play = (seed, reads) => {
    const g = load(seed);
    const FS = g.FS;
    const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 60, replay: true });
    const D = g.FS.Comic.Director;
    const count = {};
    let wrong = '';
    let shown = 0;
    for (let i = 0; i < 120 * 130 && !m.done; i++) {
      m.update(1 / 120);
      if (i % 2 === 0) FS.Replay.tick(m, 1 / 60);
      if (!reads || i % 2) continue;
      for (const p of m.players) {
        if (p.state === 'bin') continue;
        const f = asked(FS, m, p);
        const r = D.read(f);
        if (!r || !g.FS.Comic.Clips.LIST[r.clip] || !(r.u >= 0 && r.u <= 1)) wrong = wrong || f.pose + ' ' + flat(r);
        else count[r.clip] = (count[r.clip] || 0) + 1;
        if (p.state === 'kick' && p.role !== 'gk' && m.ball.lastKicker === p && m.ball.shot && r.clip !== 'shoot') wrong = wrong || 'a shot read as ' + r.clip;
        if (p.state === 'kick' && p.role !== 'gk' && m.ball.lastKicker === p && m.ball.passTo && r.clip !== 'pass') wrong = wrong || 'a pass read as ' + r.clip + ' ' + (p.noBallT - p.st);
      }
      // The tape: a snapshot between two frames, as the replay shows it.
      const T = FS.Replay.frames;
      if (T.length > 400 && i % 240 === 0) {
        const v = FS.Replay.view(m, T[T.length - 20].tape + 0.004);
        for (const p of v.players) {
          if (p.state === 'bin') continue;
          const f = asked(FS, v, p);
          const r = D.read(f);
          if (!r) wrong = wrong || 'replay ' + f.pose;
          else if (f.pose === 'run' && p.role !== 'gk' && (v.ball.owner === p) !== (r.clip === 'dribble')) wrong = wrong || 'the replay loses who has the ball';
          shown++;
        }
      }
    }
    const end = flat([m.score, m.stats, m.clock, m.time, m.players.map((p) => [p.x, p.y, p.z, p.state, p.st, p.anim]), m.ball.x, m.ball.y, vm.runInContext('Math.random()', g)]);
    return { end, count, wrong, shown, score: m.score.join('-') };
  };
  for (const seed of [ONE]) {
    const a = play(seed, false);
    const b = play(seed, true);
    const all = Object.values(b.count).reduce((n, v) => n + v, 0);
    ok(all > 5000 && Object.keys(b.count).length > 10, 'seed ' + seed + ': enough was read: ' + all + ' figures in ' + Object.keys(b.count).length + ' clips');
    ok(a.end === b.end, 'seed ' + seed + ': the same match, to the last number');
    ok(!b.wrong, 'seed ' + seed + ': ' + b.wrong);
    ok(b.shown > 20, 'seed ' + seed + ': the replay was read');
    console.log('  seed ' + seed + ' ' + b.score + '  ' + Object.keys(b.count).map((k) => k + ' ' + b.count[k]).join(', '));
  }
}

}
console.log('RESULT ' + done + ' ' + bad);
process.exitCode = bad ? 1 : 0;
