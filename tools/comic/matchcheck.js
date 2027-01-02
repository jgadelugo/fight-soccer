'use strict';
// Is a match the same match with the new drawings? The computer plays whole matches on both sides, from
// the same seeds, drawn the old way, with the live skeleton and with sprites. Every step has to come out
// the same: positions, ball, states, score, clock. Also: the drawing writes nothing into the match and asks
// for no luck of its own. With sprites, most figures really have to come out of kept frames: they are made
// between two pictures, as js/graphics.js does it, and stamped on the pitch.
//   node tools/comic/matchcheck.js [matches]     every seed and way of drawing in a process of its own,
//   at most six at once, so it takes as long as a few of them.
const { execFile } = require('child_process');
const crypto = require('crypto');
const headless = require('../headless.js');
const { root, COMIC, render } = require('./preview.js');

const MATCHES = process.argv[2] === '--one' ? 0 : Math.max(1, Math.floor(Number(process.argv[2]) || 4)); // one at least, or nothing is compared
let bad = 0;
const ok = (yes, what) => {
  if (!yes) bad++;
  console.log((yes ? '  ok   ' : '  FAIL ') + what);
};

// A canvas for the frames: it keeps no drawing, but something is on it, so that a frame is cut out, packed,
// unpacked and drawn like a real one. What a frame looks like is for framecheck.js, in a real browser.
class Sheet {
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.filled = false; // somebody has put an unpacked frame on it
  }
  getContext() {
    const rest = headless.blank();
    rest.getImageData = (x, y, w, h) => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let j = h >> 2; j < h - (h >> 2); j++) data.fill(200, (j * w + (w >> 2)) * 4, (j * w + w - (w >> 2)) * 4);
      return { data };
    };
    rest.putImageData = (d) => {
      if (d.data.some((v) => v)) this.filled = true;
    };
    return rest;
  }
}

function game() {
  return headless({
    scripts: headless.listed().concat(COMIC),
    source: (f, text) => (f === 'js/render.js' ? render() : text),
    browser: (w) => {
      w.Path2D = class { addPath() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} arc() {} ellipse() {} rect() {} };
      w.OffscreenCanvas = Sheet;
      w.ImageData = class { constructor(data, wide, high) { Object.assign(this, { data, width: wide, height: high }); } };
      w.DOMMatrix = class { translate() { return this; } scale() { return this; } rotate() { return this; } };
    },
  });
}
const LOOKS = { 1: { n: 'Oscar Alba', skin: 2, hair: 'mane', hc: '#2a1a0e' }, 2: { n: 'Pipoca', skin: 2, hair: 'mohawk', hc: '#f5e642' }, 6: { n: 'Chipi', skin: 1, hair: 'buns', hc: '#2b1a0e' } };

// What the match is at this step, in one string.
const PLAYER = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'dir', 'state', 'st', 'anim', 'stamina', 'charge', 'aim', 'trick', 'cdPunch', 'noBallT', 'binT', 'yellow'];
const BALL = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'shot', 'spin', 'kickId'];
const state = (m) => JSON.stringify([m.phase, m.clock, m.time, m.score, m.players.map((p) => PLAYER.map((k) => p[k])), BALL.map((k) => m.ball[k]), m.players.indexOf(m.ball.owner), m.items.length]);

function run(seed, how) {
  const w = game();
  const FS = w.FS;
  const luck = FS.rng(seed);
  const M = Math; // the page's own Math is another one inside the vm
  const vmMath = require('vm').runInContext('Math', w);
  vmMath.random = luck;
  const C = FS.Comic;
  if (how === 'old') C.set.on = false;
  else Object.assign(C.set, { mode: how, generic: true }); // everybody, as the game has it (js/graphics.js)
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], humans: [null, null], duration: 40, replay: true });
  for (const i in LOOKS) m.players[i].look = LOOKS[i];
  const ctx = w.document.createElement('canvas').getContext('2d');
  const sum = crypto.createHash('sha1');
  const seen = { asked: 0, wrote: 0, live: 0, cached: 0, blended: 0, old: 0, stamped: 0, replay: 0 };
  ctx.getTransform = () => ({ a: 1.6, b: 0, c: 0, d: 1.6, e: 0, f: 0 }); // the size of a player on a computer
  ctx.drawImage = (pic) => {
    if (pic instanceof Sheet && pic.filled) seen.stamped++;
  };
  const clips = {}; // who was drawn in what
  const live = C.live;
  C.live = (c, who, pal, clip, u, o) => {
    clips[who.id + ' ' + clip] = 1;
    return live(c, who, pal, clip, u, o);
  };
  let steps = 0;
  while (!m.done && steps < 120 * 240) {
    m.update(1 / 120);
    steps++;
    if (steps % 2 === 0) FS.Replay.tick(m, 1 / 60);
    if (steps % 6 === 0) {
      const before = state(m);
      vmMath.random = () => (seen.asked++, 0.5);
      C.count.clear();
      if (FS.Replay.draw(ctx, m)) seen.replay++;
      else FS.Render.match(ctx, m, {});
      for (const k of ['live', 'cached', 'blended', 'old']) seen[k] += C.count[k];
      if (how === 'cached') C.Frames.pump(3); // what was missed is made before the next picture
      vmMath.random = luck;
      if (state(m) !== before) seen.wrote++;
      sum.update(before);
    }
  }
  return Object.assign(seen, { made: C.Frames.stats().made, sum: sum.digest('hex'), steps, score: m.score.join('-'), fights: m.fightCount, clips });
}

// One match, told to the process that asked: node matchcheck.js --one seed how
if (process.argv[2] === '--one') {
  console.log(JSON.stringify(run(Number(process.argv[3]), process.argv[4])));
} else main();

async function main() {
  const jobs = [];
  for (let s = 1; s <= MATCHES; s++) for (const how of ['old', 'live', 'cached']) jobs.push({ s, how });
  const got = {};
  const next = async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      got[j.s + j.how] = await new Promise((go, no) => execFile(process.execPath, [__filename, '--one', j.s * 101, j.how], { maxBuffer: 1e7 }, (e, out) => (e ? no(e) : go(JSON.parse(out.trim().split('\n').pop())))));
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(next));
  console.log('Matches between the computer and itself, 40 s each');
  let replays = 0;
  for (let s = 1; s <= MATCHES; s++) {
    const old = got[s + 'old'];
    // What the others are measured against has to be a whole match drawn the old way, or nothing is shown.
    ok(old.steps > 120 * 40 && old.old > 1000 && !old.live && !old.cached && !old.stamped, 'seed ' + s + ' drawn the old way: ' + old.steps + ' steps, ' + old.old + ' figures');
    replays += old.replay;
    for (const how of ['live', 'cached']) {
      const now = got[s + how];
      ok(now.sum === old.sum && now.steps === old.steps, 'seed ' + s + ' ' + how + ': the same match, ' + now.steps + ' steps, ' + now.score + ', ' + now.fights + ' fights, ' + now.replay + ' pictures of replays');
      ok(now.asked === old.asked, '  asks for no luck of its own');
      ok(now.wrote === 0, '  writes nothing into the match');
      if (how === 'live') ok(now.clips['pipoca idle'] && now.clips['oscar brace'] && now.clips['chipi ready'] && !now.clips['oscar idle'] && !now.clips['chipi idle'], '  and everybody waits in a way of his own');
      const told = now.live + ' on the skeleton, ' + now.cached + ' out of ' + now.made + ' kept frames, ' + now.old + ' the old way';
      if (how === 'live') ok(now.live > 0 && !now.old && !now.cached && !now.stamped, '  and it was drawn on the skeleton: ' + told);
      else ok(!now.old && now.cached > now.live && now.made > 100 && now.stamped === now.cached, '  and most of it out of kept frames: ' + told + ', ' + now.stamped + ' stamped');
    }
  }
  ok(replays > 0, 'a replay was among what was drawn: ' + replays + ' pictures');
  console.log(bad ? bad + ' FAILED' : 'All good.');
  process.exitCode = bad ? 1 : 0;
}
