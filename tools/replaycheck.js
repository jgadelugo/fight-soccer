'use strict';
// Headless check of the two match options: which power-ups drop, and the
// instant replay after a goal. No browser, so it checks the match phases and
// the replay tape, not the drawing.
//   node tools/replaycheck.js
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const quiet = new Proxy({}, { get: () => () => {} });

const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = quiet;
require(js('game.js'));
require(js('stars.js'));
require(js('legends.js'));
require(js('ending.js'));
require(js('replay.js'));

const FS = window.FS;
const STEP = 1 / 120;
const R = FS.Match.REPLAY;
const Rp = FS.Replay;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const inp = FS.Input.p[0];

console.log('which power-ups drop:');
{
  const drops = (items) => {
    const seen = {};
    for (let n = 0; n < 3; n++) {
      const m = new FS.Match({ venue: 'rio', teams: [0, 1], attract: true, duration: 240, items });
      const apply = m.applyItem.bind(m);
      m.applyItem = (t, p) => {
        seen[t] = (seen[t] || 0) + 1;
        apply(t, p);
      };
      let steps = 0;
      while (!m.done && steps++ < 120 * 600) {
        m.update(STEP);
        for (const it of m.items) seen[it.type] = seen[it.type] || 0;
      }
    }
    return Object.keys(seen).sort();
  };
  const all = drops(undefined);
  const usual = FS.ITEM_KEYS.filter((k) => k !== 'chocochita');
  check(all.join() === usual.slice().sort().join(), 'nothing chosen: all ' + usual.length + ' but Chocochita turn up (' + all.length + ' seen)');
  const noChicken = FS.ITEM_KEYS.filter((k) => k !== 'gallina');
  const got = drops(noChicken);
  check(!got.includes('gallina') && got.length === noChicken.length, 'chicken ball switched off: it never drops, the other ' + noChicken.length + ' do');
  check(drops(['turbo']).join() === 'turbo', 'only turbo chosen: only turbo drops');
  check(drops([]).length === 0, 'none chosen: no crates at all');
  check(drops(['turbo', 'nonsense']).join() === 'turbo', 'an unknown name is ignored');
}

// A match with one person playing, run until a goal has been scored.
const toGoal = (opts) => {
  for (let tries = 0; tries < 40; tries++) {
    const m = new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], humans: [0, null], duration: 150 }, opts));
    Rp.reset();
    let steps = 0;
    while (m.phase !== 'goal' && !m.done && steps++ < 120 * 200) {
      m.update(STEP);
      if (steps % 2 === 0) Rp.tick(m, STEP * 2);
    }
    if (m.phase === 'goal') return m;
  }
  throw new Error('no goal in 40 matches');
};
// Runs on from the goal and lists the phases it goes through, with how long each lasted.
const phases = (m, each) => {
  const out = [];
  let steps = 0;
  while (steps++ < 120 * 30 && !m.done) {
    if (each) each(steps);
    m.update(STEP);
    FS.Input.clearEdges();
    if (steps % 2 === 0) Rp.tick(m, STEP * 2);
    const last = out[out.length - 1];
    if (!last || last[0] !== m.phase) out.push([m.phase, STEP]);
    else last[1] += STEP;
    if (m.phase === 'play' || m.phase === 'fulltime') break;
  }
  return out;
};
const names = (list) => list.map((p) => p[0]).join(' > ');

console.log('the replay phase:');
{
  let m = toGoal({ replay: true });
  const clock = m.clock;
  const score = m.score.join('-');
  const ball = [m.ball.x, m.ball.y];
  let seq = phases(m);
  check(names(seq) === 'goal > replay > kickoff > play', 'after a goal: ' + names(seq));
  const rep = seq.find((p) => p[0] === 'replay');
  check(rep && Math.abs(rep[1] - R.len) < 0.05, 'the replay runs ' + (rep ? rep[1].toFixed(2) : '?') + ' s');
  check(m.clock === clock && m.score.join('-') === score, 'clock and score do not move during it');
  void ball;

  m = toGoal({ replay: false });
  seq = phases(m);
  check(names(seq) === 'goal > kickoff > play', 'switched off: ' + names(seq));

  m = toGoal({ replay: true });
  seq = phases(m, () => {
    if (m.phase === 'replay' && m.phaseT < R.len - 1) inp.shootP = true;
  });
  const cut = seq.find((p) => p[0] === 'replay');
  check(cut && cut[1] > 0.9 && cut[1] < 1.2, 'a button skips it: over after ' + (cut ? cut[1].toFixed(2) : '?') + ' s');

  m = toGoal({ replay: true });
  seq = phases(m, () => {
    if (m.phase === 'replay') inp.shootP = true;
  });
  const early = seq.find((p) => p[0] === 'replay');
  check(early && early[1] >= R.grace - 0.02 && early[1] < R.grace + 0.1, 'but not in its first ' + R.grace + ' s (' + (early ? early[1].toFixed(2) : '?') + ' s)');
  inp.shootP = false;

  m = toGoal({ replay: true });
  m.golden = true;
  seq = phases(m);
  check(names(seq) === 'goal > replay > fulltime', 'a golden goal: ' + names(seq));

  m = toGoal({ replay: true, practice: {} });
  check(!m.replays, 'practice has no replays');
  m = new FS.Match({ venue: 'rio', teams: [0, 1], attract: true, replay: true });
  check(!m.replays, 'nor does the match behind the title screen');
}

console.log('the tape:');
{
  const m = toGoal({ replay: true });
  const goalBall = m.ball.x;
  // Through the celebration, into the replay.
  let steps = 0;
  while (m.phase !== 'replay' && steps++ < 120 * 10) {
    m.update(STEP);
    if (steps % 2 === 0) Rp.tick(m, STEP * 2);
  }
  Rp.tick(m, STEP * 2);
  const f = Rp.frames;
  check(Rp.on && Rp.ok, 'there is something to show (' + f.length + ' frames, ' + (f[f.length - 1].tape - f[0].tape).toFixed(1) + ' s)');
  check(f.every((x, i) => !i || x.tape > f[i - 1].tape), 'frames are in order');
  const a = Rp.pos(0);
  const end = Rp.pos(99);
  check(a <= Rp.goalAt && Rp.goalAt - a <= R.lead + 0.01, 'it starts ' + (Rp.goalAt - a).toFixed(2) + ' s before the goal');
  check(end > Rp.goalAt && end - Rp.goalAt <= R.tail + 0.01, 'and ends ' + (end - Rp.goalAt).toFixed(2) + ' s after it');
  // The view at the goal has the ball at the goal line; the live match is left alone.
  const before = JSON.stringify([m.ball.x, m.ball.y, m.players.map((p) => [p.x, p.y, p.state])]);
  const v = Rp.view(m, Rp.goalAt);
  const P = FS.PITCH;
  check(v.ball.x < 30 || v.ball.x > P.w - 30, 'at the goal the ball is at a goal line (x ' + v.ball.x.toFixed(0) + ', live ' + goalBall.toFixed(0) + ')');
  check(v.players.length === 8 && v.players.every((p, i) => p !== m.players[i]) && v.teams[0].def === m.teams[0].def, 'it shows copies of the players, in the same kits');
  const v0 = Rp.view(m, a);
  const v1 = Rp.view(m, a + 1 / 240);
  check(Math.hypot(v1.ball.x - v0.ball.x, v1.ball.y - v0.ball.y) < 12, 'between frames it glides');
  check(JSON.stringify([m.ball.x, m.ball.y, m.players.map((p) => [p.x, p.y, p.state])]) === before, 'the real match is untouched');
  // Playback speed: full, then half.
  const d1 = Rp.pos(0.5) - Rp.pos(0.4);
  // The tape can start late: a fight or a magic shot just before the goal cuts it.
  const late = Math.max(0, Rp.goalAt - R.slowLead - a) + 0.1;
  const d2 = Rp.pos(late + 0.1) - Rp.pos(late);
  check((late < 0.6 || Math.abs(d1 - 0.1) < 0.001) && Math.abs(d2 - 0.1 * R.speed) < 0.001, 'full speed, then ' + R.speed + 'x around the goal');
  const len = R.lead - R.slowLead + (R.slowLead + R.tail) / R.speed;
  check(len <= R.len, 'the whole playback (' + len.toFixed(1) + ' s) fits in the ' + R.len + ' s the match waits');
}

console.log(bad ? 'FAILED: ' + bad : 'OK');
process.exit(bad ? 1 : 0);
