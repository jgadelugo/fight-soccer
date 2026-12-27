'use strict';
// Headless check of half time and of how a tied match ends: extra time, the
// shootout, the golden goal and the draw. Also measures how often a shootout run scores.
//   node tools/endcheck.js [shootouts]
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game', 'stars', 'legends', 'ending', 'net']) require(js(f + '.js'));

const FS = window.FS;
const Net = FS.Net;
const N = Number(process.argv[2]) || 300;
const STEP = 1 / 120;
const W = FS.PITCH.w;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const finite = (m) => [m.ball, ...m.players].every((o) => [o.x, o.y, o.z, o.vx, o.vy, o.vz].every(Number.isFinite));
const inp = FS.Input.p[0];
const SQUADS = [[0, 3, 6, 7], [1, 4, 9, 13]];
const make = (o) => new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], duration: 90 }, o));

// Runs a match, levelling the score while `tie` says so. Returns the phases seen.
function run(m, tie, each) {
  const seq = [];
  let steps = 0;
  while (!m.done && steps++ < 120 * 1500) {
    if (tie(m) && m.phase === 'play' && !m.pens) m.score = [1, 1];
    m.update(STEP);
    const at = m.phase === 'break' ? m.brk : m.phase;
    if (seq[seq.length - 1] !== at) seq.push(at);
    if (each && each(m, steps) === 'stop') break;
  }
  return seq;
}
const only = (seq) => seq.filter((s) => ['extra', 'half', 'pens', 'fulltime'].includes(s)).join(' > ');

console.log('which way a match goes:');
{
  const yes = () => true;
  let m = make({ ending: 'extra' });
  const clocks = {};
  let binned = 0;
  let seq = run(m, yes, (q) => {
    if (q.period === 1 || q.period === 2) clocks[q.period] = Math.max(clocks[q.period] || 0, q.clock);
    if (q.pens && q.players.some((p) => p.state === 'bin')) binned++;
  });
  check(m.done && only(seq) === 'extra > half > pens > fulltime', 'tied all the way: ' + only(seq));
  check(near(clocks[1] + clocks[2], 90 * 0.4, 0.05) && near(clocks[1], clocks[2], 0.05), 'extra time is 40% of the match, in two equal halves: ' + clocks[1].toFixed(0) + ' + ' + clocks[2].toFixed(0) + ' s of 90');
  check(m.winner >= 0 && m.score.join() === '1,1' && binned === 0, 'the shootout finds a winner, the score stays 1-1, nobody is in the bin');

  m = make({ ending: 'extra' });
  seq = run(m, (q) => q.period === 0, (q) => {
    if (q.period === 1 && q.phase === 'play') q.score = [2, 1];
    if (q.period === 2 && q.phase === 'play') q.score = [2, 1];
  });
  check(only(seq) === 'extra > half > fulltime' && m.winner === 0, 'ahead in extra time: the second half is still played, no shootout');
  m = make({ ending: 'extra' });
  seq = run(m, () => false, (q) => q.phase === 'play' && (q.score = [3, 1]));
  check(only(seq) === 'fulltime' && m.period === 0, 'not tied: straight to full time');
  m = make({ ending: 'pens' });
  check(only(run(m, yes)) === 'pens > fulltime' && m.winner >= 0, 'straight to penalties');
  m = make({ ending: 'draw' });
  check(only(run(m, yes)) === 'fulltime' && m.winner === -1, 'it is a draw');
  m = make({ ending: 'golden' });
  seq = run(m, (q) => !q.golden);
  check(only(seq) === 'fulltime' && m.golden && m.winner >= 0, 'golden goal');
}

console.log('half time:');
{
  const count = (seq, k) => seq.filter((s) => s === k).length;
  // A plain match: one break, at the middle.
  let m = make({ ending: 'draw' });
  const kick0 = m.kick0;
  let at = -1;
  let kicker = -1;
  let fresh = false;
  let crates = -1;
  let binBefore = -1;
  let binAfter = -1;
  let yellowAfter = -1;
  const sinner = m.players[5];
  let seq = run(m, () => false, (q) => {
    if (q.half === 1 && q.phase === 'play' && q.clock < 50 && sinner.state !== 'bin' && binBefore < 0) {
      q.bin(sinner, 30);
      sinner.yellow = 1;
    }
    if (q.phase === 'break' && q.brk === 'ht') {
      if (at < 0) {
        at = q.clock;
        // He may have served his time by now, or lost the yellow to a red.
        if (sinner.state !== 'bin') q.bin(sinner, 10);
        sinner.yellow = 1;
        binBefore = sinner.binT;
      }
      for (const p of q.players) p.stamina = 0.2; // so the refill shows
      q.items.push({ x: 300, y: 300, z: 0, key: FS.ITEM_KEYS[0], t: 0 });
    }
    if (q.half === 2 && kicker < 0) {
      kicker = q.ball.owner ? q.ball.owner.team : -2;
      fresh = q.players.every((p) => p.stamina === 1);
      crates = q.items.length;
      binAfter = sinner.binT;
      yellowAfter = sinner.yellow;
    }
  });
  check(count(seq, 'ht') === 1 && m.done, 'one break in a match, and the match still ends');
  check(at <= 45 && at > 45 - FS.Match.HALF.wait - 0.1, 'it comes at the middle of a 1:30 match: ' + at.toFixed(1) + ' left');
  check(kicker === 1 - kick0, 'the team that did not kick off the match kicks off the second half');
  check(fresh && crates === 0, 'everyone has their breath back and the crates are gone');
  check(binBefore > 0 && near(binAfter, binBefore, 0.02) && yellowAfter === 1, 'sin-bin time and yellow cards carry over: ' + binBefore.toFixed(1) + ' s before and after');

  // A shot on its way holds the whistle; a goal from it counts, and the break follows.
  m = make({ ending: 'draw', humans: [null, null] });
  run(m, () => false, (q) => (q.phase === 'play' && q.clock < 46 ? 'stop' : 0));
  let sawGoal = false;
  let order = '';
  m.clock = 45.02;
  const sh = m.players.find((p) => p.team === 0 && p.role === 'fwd');
  for (const p of m.players) if (p !== sh) Object.assign(p, { x: 80, y: 40, dummy: true });
  Object.assign(sh, { x: W - 120, y: FS.PITCH.h / 2 });
  m.give(sh);
  m.shoot(sh, 0.8, 0, 0, false);
  const score = m.score[0];
  for (let i = 0; i < 120 * 20 && m.phase !== 'break'; i++) {
    m.update(STEP);
    const ph = m.phase === 'break' ? m.brk : m.phase;
    if (!order.endsWith(ph)) order += ' ' + ph;
    if (m.phase === 'goal') sawGoal = true;
  }
  check(sawGoal && m.score[0] === score + 1 && /goal.* ht$/.test(order) && !/kickoff/.test(order), 'a shot on its way at the whistle still scores, then the break:' + order);

  // Where there is no half time.
  for (const [name, o] of [['practice', { practice: {}, humans: [0, null] }], ['the title screen match', { attract: true }], ['a match told to skip it', { halfTime: false }]]) {
    m = make(Object.assign({ ending: 'draw' }, o));
    let seen = false;
    for (let i = 0; i < 120 * 100 && !m.done; i++) {
      m.update(STEP);
      if (m.phase === 'break') seen = true;
    }
    check(!seen && m.half === 1, 'none in ' + name);
  }

  // Any button skips the card, after a moment.
  m = make({ ending: 'draw', humans: [0, null] });
  m.clock = 45.01;
  let n = 0;
  while (m.phase !== 'break' && n++ < 120 * 30) m.update(STEP);
  const card = FS.Match.ET.card.ht;
  inp.shootP = true;
  m.update(STEP);
  const early = m.phase === 'break';
  inp.shootP = false;
  for (let i = 0; i < 120 * (FS.Match.ET.grace + 0.1); i++) m.update(STEP);
  inp.shootP = true;
  m.update(STEP);
  inp.shootP = false;
  check(early && m.phase === 'kickoff' && m.half === 2 && card > FS.Match.ET.grace + 1, 'a button skips the card, but not in its first second');
}

console.log('when a shootout is settled:');
{
  const m = make({ ending: 'pens' });
  const won = (a, b) => {
    const n = (l) => l.reduce((s, x) => s + x, 0);
    m.pens = { m: [a, b], n: [n(a), n(b)] };
    return m.penWinner();
  };
  check(won([1, 1, 1], [0, 0, 0]) === 0, '3-0 after three each: over');
  check(won([1, 1, 1], [0, 0]) === -1, '3-0 with three to come: not over');
  check(won([0, 1, 1, 1, 1], [1, 1, 1, 1]) === -1, '4-4 with one to come: not over');
  check(won([0, 1, 1, 1, 0], [1, 1, 1, 1]) === 1, '3-4 and the first side is done: over');
  check(won([1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1]) === -1, 'sudden death: the other side still gets its turn');
  check(won([1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 0]) === 0, 'sudden death: one ahead with the same number taken');
}

console.log('shootouts between CPU teams:');
for (const [name, o] of [['beginner', { difficulty: 'beginner' }], ['easy', { difficulty: 'easy' }], ['normal', {}], ['hard', { difficulty: 'hard' }], ['stars', { squads: SQUADS }]]) {
  const n = Math.round(N / 4);
  let goals = 0;
  let kicks = 0;
  let longest = 0;
  let time = 0;
  let first = 0;
  const res = {};
  let broken = '';
  for (let i = 0; i < n; i++) {
    const m = make(Object.assign({ ending: 'pens' }, o));
    m.score = [2, 2];
    m.clock = 0.01;
    m.players[2].state = 'bin';
    m.players[2].binT = 20;
    let starter = -1;
    let was = '';
    let t = 0;
    while (!m.done && t++ < 120 * 600) {
      m.update(STEP);
      if (!m.pens) continue;
      time += STEP;
      if (starter < 0) starter = m.pens.team;
      if (!finite(m)) broken = 'a number went bad';
      if (m.fight) broken = 'a fight started';
      if (m.phase === 'miss' && was !== 'miss') res[m.pens.res] = (res[m.pens.res] || 0) + 1;
      was = m.phase;
    }
    if (!m.done) broken = 'one never finished';
    else {
      const q = m.pens;
      if (m.winner < 0 || q.n[m.winner] <= q.n[1 - m.winner]) broken = 'wrong winner';
      if (Math.abs(q.m[0].length - q.m[1].length) > 1) broken = 'the sides did not take turns';
      if (m.score.join() !== '2,2') broken = 'the match score moved';
      if (m.winner === starter) first++;
      goals += q.n[0] + q.n[1];
      kicks += q.m[0].length + q.m[1].length;
      longest = Math.max(longest, q.m[0].length);
    }
  }
  const rate = goals / kicks;
  check(!broken, name + ': ' + (broken || n + ' finished') + ', ' + Math.round(rate * 100) + '% scored, ' + (kicks / n).toFixed(1) + ' runs and ' + Math.round(time / n) + ' s each, longest ' + longest + ' rounds, first side won ' + Math.round((first / n) * 100) + '%, misses ' + JSON.stringify(res));
  check(rate > 0.3 && rate < 0.75, name + ': neither side of it is hopeless');
}

console.log('a person shooting:');
{
  const free = () => Object.assign(inp, { mx: 0, my: 0, shoot: false, shootP: false, passP: false, punchP: false, jumpP: false, sprint: false });
  // plan(m, p, t): works the buttons. Returns how often it scored.
  const attempt = (plan, n) => {
    let goals = 0;
    let bads = 0;
    const res = {};
    for (let i = 0; i < n; i++) {
      const m = make({ ending: 'pens', humans: [0, null] });
      m.score = [1, 1];
      m.startPens();
      m.pens.team = 0;
      m.penSetup();
      const me = m.pens.p;
      if (m.teams[0].ctrl !== me) bads++;
      let s = 0;
      while (m.pens.m[0].length === 0 && s++ < 120 * 12) {
        free();
        if (m.phase === 'play') plan(m, me);
        m.update(STEP);
        if (m.teams[0].ctrl !== me || m.fight) bads++;
      }
      if (m.pens.n[0]) goals++;
      else res[m.pens.res] = (res[m.pens.res] || 0) + 1;
    }
    free();
    return { rate: goals / n, bads, res };
  };
  const show = (r) => Math.round(r.rate * 100) + '% ' + JSON.stringify(r.res);
  let r = attempt(() => {}, 20);
  check(r.rate === 0 && r.res['TIME UP!'] === 20 && !r.bads, 'stands still: time runs out every time');
  r = attempt((m) => ((inp.mx = 1), (inp.sprint = true)), 200);
  check(r.rate < 0.25 && !r.bads, 'only runs straight at the keeper: ' + show(r));
  r = attempt((m, p) => {
    inp.mx = 1;
    if (W - p.x > 330 || !(m.ball.owner === p)) return;
    inp.shootP = !p.charging;
    inp.shoot = p.charge < FS.Match.SHOT.time * 0.78;
    inp.my = p.charging ? -1 : 0;
  }, 200);
  check(r.rate > 0.3 && r.rate < 0.96 && !r.bads, 'a well-timed shot into the corner: ' + show(r));
  r = attempt((m, p) => {
    const k = m.players[4];
    inp.mx = 1;
    if (Math.hypot(k.x - p.x, k.y - p.y) < 62 && !p.trick && k.dizzy <= 0) {
      inp.jumpP = true;
      inp.my = -1;
    } else inp.my = k.x < p.x + 30 && p.y < 230 ? 0.4 : 0;
  }, 200);
  check(r.rate < 0.2 && !r.bads, 'a skill move almost never gets round the keeper: ' + show(r));
  r = attempt((m, p) => ((inp.passP = inp.punchP = true)), 20);
  check(!r.bads, 'pass and punch do nothing');

  // The keeper plays himself: the person defending cannot move anybody.
  const m = make({ ending: 'pens', humans: [0, null] });
  m.startPens();
  m.pens.team = 1;
  m.penSetup();
  check(m.teams[0].ctrl === null, 'the other side shoots: nobody to control, the keeper is automatic');
  m.startBreak('pens');
  for (let i = 0; i < 60; i++) m.update(STEP);
  m.skipReplay();
  check(m.phaseT > 0, 'a card cannot be skipped at once by a stray button');
  for (let i = 0; i < 90; i++) m.update(STEP);
  inp.shootP = true;
  m.update(STEP);
  free();
  check(m.phase === 'kickoff', 'after a second any button skips it');
}

console.log('what the other player sees online:');
{
  let wrong = '';
  const seen = {};
  for (let i = 0; i < 4; i++) {
    const o = { ending: 'extra', humans: [null, 0], duration: 90, squads: i % 2 ? SQUADS : undefined };
    const host = make(o);
    const guest = make(o);
    host.net = { side: 0 };
    guest.net = { side: 1 };
    Net.watch(host);
    run(host, () => true, (m, s) => {
      if (s % 4 && !m.done) return;
      Net.rec = true;
      const snap = JSON.parse(JSON.stringify(Net.encode(m, false)));
      Net.rec = false;
      Net.apply(guest, snap);
      const at = m.phase === 'break' ? m.brk : m.pens ? 'pen ' + m.phase : '';
      if (at) seen[at] = 1;
      if (guest.phase !== m.phase || guest.period !== m.period || guest.brk !== m.brk || guest.half !== m.half) wrong = 'phase';
      if (!guest.pens !== !m.pens) wrong = 'shootout';
      if (m.pens && (guest.pens.n.join() !== m.pens.n.join() || JSON.stringify(guest.pens.m) !== JSON.stringify(m.pens.m) || guest.pens.res !== m.pens.res || guest.pens.team !== m.pens.team)) wrong = 'kicks';
      if (m.players.indexOf(m.teams[1].ctrl) !== guest.players.indexOf(guest.teams[1].ctrl)) wrong = 'who is controlled';
    });
    if (guest.winner !== host.winner || !guest.done) wrong = 'the winner';
  }
  check(!wrong, wrong ? 'differs: ' + wrong : 'the same cards, kicks and winner (' + Object.keys(seen).join(', ') + ')');
}

console.log(bad ? '\n' + bad + ' FAILED' : '\nall fine');
process.exit(bad ? 1 : 0);
