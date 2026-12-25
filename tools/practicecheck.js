'use strict';
// Headless check of practice mode: no browser. Tries every practice switch and
// fails if the match ends, a number goes bad, or a switch does not do its job.
//   node tools/practicecheck.js
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const quiet = new Proxy({}, { get: () => () => {} });

const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = quiet;
require(js('game.js'));
require(js('ending.js'));

const FS = window.FS;
FS.Input.learnTap = () => {};
FS.Input.tapFix = () => 0;
const STEP = 1 / 120;
const W = FS.PITCH.w;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const make = (practice) => new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, null], practice: practice || {} });
const inp = FS.Input.p[0];
const still = () => Object.assign(inp, { mx: 0, my: 0, shoot: false, pass: false, punch: false, jump: false, sprint: false });
const finite = (m) => {
  const nums = [m.ball.x, m.ball.y, m.ball.z, m.ball.vx, m.ball.vy, m.ball.vz];
  for (const p of m.players) nums.push(p.x, p.y, p.z, p.vx, p.vy);
  return nums.every(Number.isFinite);
};
// Runs the match for some seconds. each(step) can press buttons.
const run = (m, secs, each) => {
  for (let i = 0; i < secs * 120; i++) {
    if (each) each(i);
    m.update(STEP);
    FS.Input.clearEdges();
  }
};
const opp = (m) => m.players.filter((p) => p.team === 1 && p.role !== 'gk');
const keeper = (m) => m.players.find((p) => p.team === 1 && p.role === 'gk');
const me = (m) => m.teams[0].ctrl;

console.log('every kind of opponent, with a player who runs and shoots:');
for (let o = 0; o < 5; o++) {
  for (let k = 0; k < 2; k++) {
    const m = make({ opp: o, keeper: k });
    still();
    run(m, 25, (i) => {
      inp.mx = 1;
      inp.my = Math.sin(i / 90) * 0.6;
      inp.sprint = i % 400 < 200;
      const t = i % 300;
      inp.shoot = t > 100 && t < 190;
      if (t === 100) inp.shootP = true;
      if (i % 480 === 240) inp.jumpP = true;
      if (i % 700 === 350) inp.punchP = true;
    });
    still();
    check(finite(m) && !m.done && m.clock === m.duration && m.phase !== 'fulltime', 'opponents ' + o + ', keeper ' + (k ? 'gone' : 'in goal') + ': 25 s, no clock, score ' + m.score.join('-'));
  }
}

console.log('who is on the pitch:');
{
  const m = make({ opp: 4, keeper: 1 });
  check(m.players.filter((p) => p.team === 1).every((p) => p.state === 'bin' && p.away), 'NONE and no keeper: their whole team is off the pitch');
  check(m.players.filter((p) => p.team === 0).every((p) => p.state !== 'bin'), 'your team stays');
  m.prac.opp = 1;
  m.prac.keeper = 0;
  m.pracApply();
  check(m.players.every((p) => p.state !== 'bin' && !p.away), 'switched back: everyone returns');
  m.prac.opp = 3;
  m.pracApply();
  const at = opp(m).map((p) => [p.x, p.y]);
  still();
  run(m, 6, () => (inp.mx = 1));
  still();
  run(m, 3);
  check(opp(m).every((p, i) => p.dummy && Math.hypot(p.x - at[i][0], p.y - at[i][1]) < 12), 'dummies get shoved, then walk back to their spots');
  check(!m.ball.owner || !m.ball.owner.dummy, 'a dummy never has the ball');
}

console.log('the ball comes back:');
{
  const m = make({ opp: 1, keeper: 0, ret: 1 });
  still();
  run(m, 1);
  let worst = 0;
  let away = 0;
  run(m, 40, (i) => {
    if (i % 360 === 0 && m.ball.owner === me(m)) m.shoot(me(m), 0.5, 0, 0, false);
    const mine = m.ball.owner && m.ball.owner.team === 0;
    away = mine || m.phase !== 'play' || m.fight ? 0 : away + STEP;
    worst = Math.max(worst, away);
  });
  check(worst > 0 && worst < 2.6, 'longest wait for the ball: ' + worst.toFixed(2) + ' s');
  for (let i = 0; i < 3600 && m.fight; i++) m.update(STEP);
  m.ball.owner = null;
  m.ball.x = 200;
  check(m.pracBall() && m.ball.owner === me(m), 'NEW BALL puts it at your feet');
}

console.log('the target:');
{
  const m = make({ opp: 4, keeper: 1, targets: 1, best: 2 });
  const S = FS.Match.SHOT;
  const g = m.goal(1);
  const aimAt = (y) => (y - g.cy) / (g.y1 - g.cy - S.post);
  still();
  run(m, 1);
  const shot = (aim) => {
    const p = me(m);
    p.x = W - 260;
    p.y = 250;
    m.pracBall();
    m.shoot(p, 0.8, aim, 0, false);
    run(m, 3.5);
  };
  const first = m.prac.tgt.y;
  shot(aimAt(first));
  check(m.prac.hits === 1 && m.prac.streak === 1, 'a goal through the gold strip counts');
  check(Math.abs(m.prac.tgt.y - first) >= 32, 'then the strip moves');
  shot(aimAt(m.prac.tgt.y));
  shot(aimAt(m.prac.tgt.y));
  check(m.prac.streak === 3 && m.prac.best === 3, 'three in a row: streak 3, best 3');
  const y = m.prac.tgt.y;
  shot(aimAt(y > g.cy ? y - 50 : y + 50));
  check(m.prac.streak === 0 && m.prac.best === 3 && m.prac.tgt.y === y, 'a goal beside it ends the streak, keeps the best and leaves the strip');
  check(m.score[0] === 4 && !m.done, 'four goals, the match goes on');
}

console.log('fights:');
for (const style of ['timing', 'moves']) {
  for (const o of [1, 3, 4]) {
    const m = make({ opp: o, keeper: o === 4 ? 1 : 0 });
    m.fightStyle = style;
    still();
    run(m, 1);
    const ok = m.pracFight();
    const f = m.fight;
    const d = f && f.d;
    let secs = 0;
    while (m.fight && secs < 30) {
      m.update(STEP);
      secs += STEP;
    }
    const sat = m.players.filter((p) => p.state === 'bin' && !p.away).length;
    check(ok && !m.fight && sat === 0 && finite(m), style + ' fight, opponents ' + o + ': over in ' + secs.toFixed(1) + ' s, nobody sits out');
    if (o === 4) check(d.state === 'bin' && d.away, 'the opponent who came out for it is gone again');
    run(m, 3);
    for (let i = 0; i < 3600 && (m.fight || m.phase === 'goal'); i++) m.update(STEP);
    check(m.pracFight(), 'and another fight can start');
  }
}

console.log('power-ups and switches:');
{
  const m = make({ opp: 1 });
  still();
  run(m, 1);
  check(FS.ITEM_KEYS.every((k) => m.pracItem(k)), 'every power-up can be handed out');
  const p = me(m);
  check(p.eff.fuego > 0 && p.eff.turbo > 0 && p.eff.giant > 0 && p.eff.fist > 0 && m.bigGoal[1] > 0 && p.eff.shield > 0 && p.eff.banana > 0 && m.ball.beach > 0, 'and they all take effect');
  m.pracItem('gallina');
  check(m.ball.chicken > 0 && m.ball.beach <= 0, 'the ball is a chicken or a beach ball, never both');
  run(m, 12);
  check(finite(m), 'all of them at once: still fine');

  const a = make({ stamina: 1 });
  const b = make({});
  still();
  for (const x of [a, b]) run(x, 8, () => Object.assign(inp, { mx: -1, sprint: true }));
  still();
  check(me(a).stamina > 0.99 && !me(a).tired && me(b).stamina < 0.5, 'endless stamina: ' + me(a).stamina.toFixed(2) + ' against ' + me(b).stamina.toFixed(2));

  const s = make({ slow: 1 });
  run(s, 2);
  check(Math.abs(s.time - 1) < 0.02, 'slow motion runs at half speed');

  const air = (moon) => {
    const x = make({ moon, opp: 4, keeper: 1 });
    run(x, 1);
    const q = me(x);
    x.ball.owner = null;
    x.ball.x = 100;
    q.vz = 400;
    q.z = 1;
    let t = 0;
    while (q.z > 0 && t < 20) {
      x.update(STEP);
      t += STEP;
    }
    return t;
  };
  const earth = air(0);
  const moon = air(1);
  check(moon > earth * 2.5, 'moon gravity: a jump lasts ' + moon.toFixed(2) + ' s, not ' + earth.toFixed(2) + ' s');
}

console.log('a normal match is unchanged:');
{
  const m = new FS.Match({ venue: 'rio', teams: [0, 1], attract: true, duration: 20 });
  let steps = 0;
  while (!m.done && steps < 120 * 200) {
    m.update(STEP);
    steps++;
  }
  check(m.done && m.prac === null && m.gB === 1150, 'no practice switches, and it still reaches full time');
}

console.log(bad ? 'FAILED: ' + bad : 'OK');
process.exit(bad ? 1 : 0);
