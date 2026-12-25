'use strict';
// Headless check of seats: up to three people a team, each with a player of
// their own (server/PROTOCOL.md). Plays whole matches with button mashing and
// people coming and going, tests each rule by itself, sends snapshots to a
// guest for every seat and a watcher, and runs fights from two remote seats.
//   node tools/seatcheck.js [matches per line-up]
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = { sfx() {}, crowd() {}, music() {} };
require(js('game.js'));
require(js('stars.js'));
require(js('ending.js'));
require(js('net.js'));

const FS = window.FS;
const Net = FS.Net;
const Match = FS.Match;
const STEP = 1 / 120;
const N = Number(process.argv[2]) || 3;
let bad = 0;
const fail = (why) => {
  if (bad++ < 15) console.log('  FAIL ' + why);
};
const check = (ok, what) => {
  console.log('  ' + (ok ? 'ok    ' : 'FAIL  ') + what);
  if (!ok) bad++;
};
// The same matches every run.
let seed = 1;
const reseed = (n) => {
  seed = n;
  Math.random = FS.rng(n);
};
FS.Input.learnTap = () => {};
FS.Input.tapFix = () => 0;

const KEYS = ['shoot', 'pass', 'punch', 'jump'];
const SQUADS = [[0, 4, 7, 8], [1, 5, 16, 13]];
const out = (p) => p.role !== 'gk' && p.state !== 'bin';
const press = (inp, k, on) => {
  inp[k + 'P'] = on !== false;
  inp[k] = on !== false;
};
const lift = (m) => {
  for (const s of m.seats) for (const k of KEYS) s.inp[k + 'P'] = false;
};
// A line-up: a seats on one side, b on the other.
function seats(a, b, remote) {
  const list = [];
  for (let i = 0; i < Math.max(a, b); i++) {
    if (i < a) list.push({ team: 0, name: 'A' + i, col: list.length, remote: remote && remote(list.length) });
    if (i < b) list.push({ team: 1, name: 'B' + i, col: list.length, remote: remote && remote(list.length) });
  }
  return list;
}
const make = (a, b, o) => new Match(Object.assign({ venue: 'rio', teams: [0, 1], seats: seats(a, b), items: [] }, o));
// Past the kick-off.
function playing(m) {
  while (m.phase === 'kickoff') m.update(STEP);
  return m;
}
// Gives the ball to a player by hand, everyone else out of the way.
function alone(m, p) {
  let n = 0;
  for (const q of m.players) {
    if (q === p) continue;
    q.x = 100 + 90 * n++;
    q.y = 20;
  }
  p.x = 620;
  p.y = 300;
  m.ball.x = p.x;
  m.ball.y = p.y;
  m.give(p);
}

// ---- what must hold after every step
function invariants(m, tag) {
  const held = new Set();
  for (const s of m.seats) {
    const p = s.ctrl;
    if (!p) continue;
    if (held.has(p)) fail(tag + 'two seats control ' + p.name);
    held.add(p);
    if (p.team !== s.team) fail(tag + 'seat ' + s.i + ' controls the other team');
    if (p.role === 'gk') fail(tag + 'seat ' + s.i + ' controls a keeper');
    if (p.state === 'bin' && !m.fight) fail(tag + 'seat ' + s.i + ' controls a binned player');
  }
  if (m.pens) {
    for (const s of m.seats) if (s.ctrl && s.ctrl !== m.pens.p) fail(tag + 'somebody but the runner is played in a shootout');
  } else if (!m.fight) {
    for (const s of m.seats) {
      if (s.away || s.ctrl) continue;
      if (m.players.some((p) => p.team === s.team && out(p) && !m.seatOf(p))) fail(tag + 'seat ' + s.i + ' waits while a player is free (' + m.phase + ')');
    }
  }
  if (m.fight) {
    m.fight.seats.forEach((k, i) => {
      if (k === null) return;
      const p = i ? m.fight.d : m.fight.a;
      if (m.seats[k].team !== p.team || m.seats[k].away) fail(tag + 'wrong seat in a fight');
    });
  }
  const nums = [m.ball.x, m.ball.y, m.ball.z, m.ball.vx, m.ball.vy, m.ball.vz, m.clock, m.phaseT];
  for (const p of m.players) nums.push(p.x, p.y, p.z, p.vx, p.vy, p.stamina, p.charge, p.aim);
  if (nums.some((n) => !Number.isFinite(n))) fail(tag + 'NaN');
}

// ---- whole matches with button mashing
console.log('whole matches:');
const LINEUPS = [[1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3]];
const seen = { fights: 0, personFights: 0, netTaps: 0, bins: 0, waits: 0, calls: 0, extra: 0, pens: 0, away: 0, stars: 0, replays: 0 };
for (const [a, b] of LINEUPS) {
  let steps = 0;
  let goals = 0;
  for (let i = 0; i < N; i++) {
    reseed(1000 + a * 100 + b * 10 + i);
    // Every other seat is a phone: its fight taps come through netTap.
    const m = new Match({ venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 2) % 6], seats: seats(a, b, (n) => n % 2 === 1), duration: 80, ending: ['extra', 'pens', 'golden'][i % 3], replay: i % 2 === 0, fightStyle: i % 2 ? 'moves' : 'timing', squads: i % 3 !== 2 ? SQUADS : undefined });
    m.net = { side: -1, seat: -1 };
    const tag = a + 'v' + b + ' match ' + i + ': ';
    const stick = m.seats.map(() => 0);
    let taps = 0;
    let fight = null;
    let binned = 0;
    let extra = false;
    let n = 0;
    for (; !m.done && n < 120 * 900; n++) {
      for (const s of m.seats) {
        const inp = s.inp;
        if (Math.random() < 0.03) {
          inp.mx = Math.floor(Math.random() * 3) - 1;
          inp.my = Math.floor(Math.random() * 3) - 1;
          inp.sprint = Math.random() < 0.3;
        }
        for (const k of KEYS) {
          if (Math.random() < (k === 'pass' ? 0.015 : 0.01)) {
            stick[s.i] = k === 'shoot' ? Math.random() * 1.2 : 0.1;
            inp[k] = inp[k + 'P'] = true;
          } else if (inp[k] && (stick[s.i] -= STEP) <= 0) inp[k] = false;
        }
        if (Math.random() < (s.away ? 0.004 : 0.0004)) {
          m.setAway(s.i, !s.away);
          seen.away++;
          invariants(m, tag + 'after setAway: ');
        }
      }
      const f = m.fight;
      if (f && f.phase === 'duel' && !f.res && f.id !== taps && f.rt > f.mid) {
        taps = f.id;
        for (const k of f.seats) {
          if (k === null || !m.isRemote(m.seats[k])) continue;
          m.netTap(k, f.id, f.mid + (Math.random() - 0.5) * 0.1, 'block');
          seen.netTaps++;
        }
      }
      // Level near the end, so that these always go to extra time.
      if (i % 3 === 0 && !m.period && m.phase === 'play' && m.clock > 0 && m.clock < 1) m.score[0] = m.score[1] = Math.max(...m.score);
      m.update(STEP);
      lift(m);
      invariants(m, tag);
      if (m.period === 1 || m.period === 2) extra = true;
      if (m.fight && m.fight !== fight) {
        seen.fights++;
        if (m.fight.seats.some((k) => k !== null)) seen.personFights++;
      }
      fight = m.fight;
      const now = m.players.filter((p) => p.state === 'bin').length;
      if (now > binned) seen.bins++;
      binned = now;
      if (!m.pens && m.seats.some((s) => !s.away && !s.ctrl)) seen.waits++;
      if (m.seats.some((s) => s.callT > m.time)) seen.calls++;
      if (bad > 40) break;
    }
    if (!m.done) fail(tag + 'never finished');
    steps += n;
    goals += m.score[0] + m.score[1];
    if (extra) seen.extra++;
    if (m.pens) seen.pens++;
    if (m.stars) seen.stars++;
    if (m.replays && m.score[0] + m.score[1]) seen.replays++;
  }
  console.log('  ' + a + 'v' + b + ': ' + N + ' matches, ' + Math.round(steps * STEP) + ' s of play, ' + goals + ' goals');
}
console.log('  met on the way: ' + Object.entries(seen).map(([k, v]) => k + ' ' + v).join(', '));
for (const k of ['personFights', 'netTaps', 'bins', 'waits', 'calls', 'away']) if (!seen[k]) fail('the matches never reached: ' + k);
if (N >= 3 && !(seen.pens && seen.extra)) fail('the matches never reached extra time and a shootout');

// ---- the rules one at a time
console.log('rules:');
reseed(7);
{
  const m = make(3, 3);
  check(new Set(m.seats.map((s) => s.ctrl)).size === 6 && m.seats.every((s) => s.ctrl && s.ctrl.role !== 'gk'), '1: six people start with six different outfield players');
  check(m.teams[0].human === 0 && m.teams[1].human === 1 && make(0, 1).teams[0].human === null, 'a team is a person team when it has a seat');
}
{
  const m = playing(make(2, 0));
  const [a, b] = m.seats;
  const free = m.players.find((p) => p.team === 0 && out(p) && !m.seatOf(p));
  const theirs = b.ctrl;
  m.ball.owner = null;
  press(a.inp, 'pass');
  m.update(STEP);
  lift(m);
  check(a.ctrl === free && b.ctrl === theirs && a.callT === 0, '2: SWITCH goes to the free team-mate, never to a person\'s');
}
{
  const m = playing(make(3, 0));
  const [a, b, c] = m.seats;
  alone(m, b.ctrl);
  const had = a.ctrl;
  press(a.inp, 'pass');
  m.update(STEP);
  lift(m);
  check(a.ctrl === had && a.callT > m.time, '2: with nobody free it is a call');
  const d = (s) => Math.hypot(s.ctrl.x - b.ctrl.x, s.ctrl.y - b.ctrl.y);
  const far = d(a) > d(c) ? a : c;
  far.callT = m.time + 2;
  (far === a ? c : a).callT = 0;
  check(m.passTarget(b.ctrl, 0, 0) === far.ctrl, "2: a person's no-direction pass picks the caller, however far");
}
{
  // A computer player with the ball (only the keeper can keep it for long).
  const m = playing(make(3, 0));
  const a = m.seats[0];
  const k = m.players[0];
  alone(m, k);
  a.ctrl.x = 300;
  a.ctrl.y = 300;
  a.callT = m.time + 5;
  let t = 0;
  while (m.ball.owner === k && t < 3) {
    m.update(STEP);
    t += STEP;
  }
  check(m.ball.passTo === a.ctrl && a.callT === 0 && t < Match.KEEPER.wait, '2: the computer keeper answers a call, after ' + t.toFixed(1) + ' s');
  // Not twice in a row.
  a.callT = m.time + 5;
  m.ball.passTo = null;
  m.ball.owner = k;
  k.state = 'free';
  check(!m.passToCaller(k), '2: no more than one answer every 1.5 s');
}
{
  const m = playing(make(2, 0));
  const [a, b] = m.seats;
  const free = () => m.players.find((p) => p.team === 0 && out(p) && !m.seatOf(p));
  const f = free();
  alone(m, a.ctrl);
  m.pass(a.ctrl, f);
  check(a.ctrl === f, '3: the one who passes to a computer player goes with the ball');
  const g = free();
  alone(m, a.ctrl);
  m.pass(a.ctrl, b.ctrl);
  const keep = a.ctrl;
  check(a.ctrl !== b.ctrl, '3: passing to a person changes nobody');
  m.give(g);
  check(a.ctrl === g && a.ctrl !== keep, '3: a computer player who cuts it out goes to whoever passed it');
  const h = free();
  m.ball.passSeat = null;
  a.ctrl.x = 100;
  b.ctrl.x = h.x = 900;
  b.ctrl.y = h.y = 300;
  m.give(h);
  check(b.ctrl === h, '3: a loose ball goes to the nearest person');
  m.give(a.ctrl);
  const was = a.ctrl;
  b.ctrl.x = was.x;
  m.give(was);
  check(a.ctrl === was && b.ctrl !== was, "3: a person's player is never taken");
}
{
  const m = playing(make(2, 0));
  const [a, b] = m.seats;
  const p = a.ctrl;
  const free = m.players.find((q) => q.team === 0 && out(q) && !m.seatOf(q));
  m.bin(p, 15);
  check(a.ctrl === free, '4: sent off, a person takes the free team-mate');
  const q = b.ctrl;
  m.bin(q, 15);
  check(b.ctrl === null && a.ctrl === free, '4: with nobody free they wait');
  q.binT = 0.01;
  m.update(STEP);
  m.update(STEP);
  check(b.ctrl === q, '4: and get the next one back');
}
{
  const keeper = (m) => {
    playing(m);
    alone(m, m.players[0]);
    for (let t = 0; t < Match.KEEPER.early + 0.05; t += STEP) m.update(STEP);
  };
  const m = make(2, 0);
  keeper(m);
  const [a, b] = m.seats;
  b.inp.mx = (b.ctrl.x - m.players[0].x) / 600;
  b.inp.my = (b.ctrl.y - m.players[0].y) / 600;
  a.ctrl.x = 900;
  a.ctrl.y = 500;
  b.ctrl.x = 400;
  b.ctrl.y = 100;
  b.inp.mx = 0.55;
  b.inp.my = -0.83;
  const mine = b.ctrl;
  press(b.inp, 'pass');
  m.update(STEP);
  lift(m);
  check(m.ball.passTo === mine, '5: whoever presses PASS throws, their own way');
  const n = make(3, 0);
  keeper(n);
  const before = n.seats.map((s) => s.ctrl);
  for (const s of n.seats) press(s.inp, 'pass');
  n.update(STEP);
  lift(n);
  check(!n.ball.owner && n.seats.every((s, i) => s.ctrl === before[i] && !s.callT), '5: everyone pressing at once makes one throw, no switches and no calls');
}
{
  const m = playing(make(2, 1));
  const [a, b, c] = m.seats;
  m.startFight(a.ctrl, b.ctrl);
  check(m.fight.seats.join() === '0,1', '6: the person at the fighter fights');
  m.fight = null;
  const free = m.players.find((p) => p.team === 0 && out(p) && !m.seatOf(p));
  free.x = c.ctrl.x + 40;
  free.y = c.ctrl.y;
  a.ctrl.x = 1100;
  c.ctrl.x = 200;
  free.x = 230;
  m.startFight(free, b.ctrl);
  check(m.fight.seats[0] === c.i, "6: the nearest person fights for a computer player");
  m.setAway(c.i, true);
  check(m.fight.seats[0] === null && m.fight.seats[1] === b.i, '6: if they go, the computer taps');
  m.setAway(c.i, false);
  check(m.fight.seats[0] === null, '6: for the rest of that exchange');
  while (m.fight.phase === 'intro') m.update(STEP);
  check(m.fight.seats[0] === c.i && m.fight.sides[0].plan === null, '6: and they are back for the next one');
  let t = 0;
  while (m.fight && t < 20) {
    m.update(STEP);
    t += STEP;
  }
  check(!m.fight, '6: the fight ends');
  const n = playing(make(1, 0));
  n.setAway(0, true);
  n.startFight(n.players[1], n.players[5]);
  check(n.fight.seats.join() === ',', '6: nobody there: computer against computer');
  const two = new Match({ venue: 'rio', teams: [0, 1], humans: [0, 1] });
  const early = two.seats.map((s) => two.isRemote(s)).join();
  two.net = { side: 0 };
  const late = two.seats.map((s) => two.isRemote(s)).join();
  two.net = { side: 0, seat: 0 };
  check(early === 'false,false' && late === 'false,true' && two.seats.map((s) => two.isRemote(s)).join() === late, 'two-player mode: only the friend is remote, seat number or not');
}
for (const [a, b, away, need] of [[1, 1, 0, 1], [2, 0, 0, 1], [3, 0, 0, 2], [3, 3, 0, 4], [3, 2, 2, 2], [3, 1, 2, 1]]) {
  const m = make(a, b, { replay: true });
  for (let i = 0; i < away; i++) m.setAway(i, true);
  const here = m.seats.filter((s) => !s.away);
  const skips = (n) => {
    m.goalInfo = { team: 0 };
    m.phase = 'replay';
    m.phaseT = Match.REPLAY.len - Match.REPLAY.grace - 0.1;
    m.votes.clear();
    for (let i = 0; i < n; i++) {
      press(here[i].inp, 'jump'); // one after another, not all together
      m.stepReplay(STEP);
      lift(m);
      if (m.phase !== 'replay') return true;
    }
    return false;
  };
  const enough = skips(need);
  const early = need > 1 && skips(need - 1);
  check(enough && !early, '7: ' + here.length + ' present: ' + need + ' skip' + (need > 1 ? ' and ' + (need - 1) + ' do not' : 's'));
}
{
  const m = make(3, 0);
  m.phase = 'break';
  m.brk = 'ht';
  m.votes.clear();
  m.phaseT = Match.ET.card.ht - Match.ET.grace - 0.1;
  press(m.seats[0].inp, 'shoot');
  m.stepBreak();
  const one = m.brk;
  press(m.seats[2].inp, 'shoot');
  m.stepBreak();
  check(one === 'ht' && m.brk === '', '7: break cards count the same way');
}
{
  const m = make(3, 2);
  m.startPens();
  const turns = [[], []];
  const runners = [[], []];
  for (let k = 0; k < 8; k++) {
    const q = m.pens;
    const s = m.seatOf(q.p);
    turns[q.team].push(s && s.name);
    runners[q.team].push(q.p.name);
    invariants(m, 'shootout: ');
    q.m[q.team].push(0);
    q.team = 1 - q.team;
    m.penSetup();
  }
  check(turns[0].join() === 'A0,A1,A2,A0' && turns[1].join() === 'B0,B1,B0,B1', '8: team-mates take turns to run (' + turns[0] + ' / ' + turns[1] + ')');
  const q = m.pens;
  const s = m.seatOf(q.p);
  m.setAway(s.i, true);
  check(!m.seatOf(q.p), '8: the computer runs for someone who has gone');
  m.setAway(s.i, false);
  check(m.seatOf(q.p) === s, '8: and they get the run back');
  const mate = m.teamSeats(q.team).find((k) => k !== s);
  m.setAway(s.i, true);
  m.setAway(mate.i, true);
  m.setAway(mate.i, false);
  check(!m.seatOf(q.p), '8: a team-mate coming back does not take the run');
  m.setAway(s.i, false);
  check(m.seatOf(q.p) === s, '8: it is still theirs');
}

console.log('coming and going:');
{
  // Out twice over: the first to wait is the first to play again.
  const m = playing(make(3, 0));
  const [a, b, c] = m.seats;
  const pc = c.ctrl;
  m.bin(pc, 15);
  m.update(STEP);
  m.time += 3;
  const pa = a.ctrl;
  m.bin(pa, 15);
  m.update(STEP);
  check(!a.ctrl && !c.ctrl && !!b.ctrl, 'two out: both wait');
  m.unbin(pc);
  m.update(STEP);
  check(c.ctrl === pc && !a.ctrl, 'the longest wait ends first');
}
{
  // A power bar half full when the computer or a person takes over.
  const m = playing(make(1, 0));
  const s = m.seats[0];
  m.give(s.ctrl);
  s.ctrl.charging = true;
  s.ctrl.charge = 0.5;
  m.setAway(0, true);
  const left = s.ctrl.charging;
  s.ctrl.charging = true;
  m.setAway(0, false);
  m.update(STEP);
  m.update(STEP);
  check(!left && !m.ball.shot && m.ball.owner === s.ctrl, 'no shot by itself when someone goes or comes back');
}
{
  const m = playing(make(2, 0));
  const [a, b] = m.seats;
  const p = a.ctrl;
  m.ball.owner = null; // with the ball, a team-mate would take him over
  m.setAway(0, true);
  check(!m.seatOf(p) && m.teams[0].human === 0, 'away: the computer has their player');
  const x = p.x;
  for (let i = 0; i < 120; i++) m.update(STEP);
  check(Math.abs(p.x - x) > 1 || p.ix !== 0 || p.iy !== 0 || m.seatOf(p) === b, 'away: and plays him');
  m.setAway(0, false);
  check(a.ctrl && m.seatOf(a.ctrl) === a && a.ctrl !== b.ctrl, 'back: they have a player of their own at once');
  m.setAway(0, true);
  const held = a.ctrl;
  m.ball.owner = null;
  m.ball.passSeat = null;
  m.setCtrl(b, held);
  m.setAway(0, false);
  check(b.ctrl === held && a.ctrl && a.ctrl !== held, 'back: without taking the one a team-mate picked up meanwhile');
  const solo = playing(make(1, 0));
  const q = solo.seats[0].ctrl;
  solo.setAway(0, true);
  solo.setAway(0, false);
  check(solo.seats[0].ctrl === q, 'back: the same player when nobody else wanted him');
}
{
  // A bending shot is steered by whoever kicked it.
  const m = playing(make(2, 0, { squads: SQUADS }));
  const [a, b] = m.seats;
  const p = a.ctrl;
  p.sig = { k: 'bend', name: 'BEND IT', time: 1 };
  alone(m, p);
  m.starShot(p);
  const free = m.players.find((q) => q.team === 0 && out(q) && !m.seatOf(q));
  m.setCtrl(a, free);
  a.inp.my = 1;
  b.inp.my = -1;
  const from = m.ball.curve.o;
  m.stepBall(STEP);
  check(m.ball.curve.o > from, 'a bending shot follows the kicker\'s stick, wherever they went');
}

// ---- snapshots to every seat and to a watcher
console.log('snapshots:');
{
  reseed(21);
  const opts = { venue: 'rio', teams: [0, 1], seats: seats(3, 2, () => true), squads: SQUADS, duration: 60, ending: 'pens' };
  const host = new Match(opts);
  host.net = { side: -1, seat: -1 };
  const guests = [-1, 0, 1, 2, 3, 4].map((seat) => {
    const g = new Match(opts);
    g.net = { side: seat < 0 ? 0 : g.seats[seat].team, seat };
    return g;
  });
  const lists = guests.map((g) => g.seats);
  let snaps = 0;
  let calls = 0;
  let aways = 0;
  let fights = 0;
  let wrong = '';
  for (let n = 0; !host.done && n < 120 * 600; n++) {
    for (const s of host.seats) {
      if (Math.random() < 0.02) s.inp.mx = Math.random() * 2 - 1;
      for (const k of KEYS) if (Math.random() < 0.012) s.inp[k] = s.inp[k + 'P'] = !s.inp[k];
      if (Math.random() < 0.0008) host.setAway(s.i, !s.away);
    }
    host.update(STEP);
    lift(host);
    if (n % 4 && !host.done) continue;
    const wire = JSON.stringify(Net.encode(host, false));
    snaps++;
    guests.forEach((g, k) => {
      Net.apply(g, JSON.parse(wire));
      const at = (m, p) => m.players.indexOf(p);
      host.seats.forEach((s) => {
        const q = g.seats[s.i];
        if (at(host, s.ctrl) !== at(g, q.ctrl)) wrong = 'control';
        if (s.away !== q.away) wrong = 'away';
        const c = !s.away && s.callT > host.time;
        if (c !== q.callT > g.time) wrong = 'calls';
        if (c && !k) calls++;
        if (s.away && !k) aways++;
      });
      if (g.seats !== lists[k]) wrong = 'the guest list changed';
      if (!!host.fight !== !!g.fight) wrong = 'fight';
      else if (host.fight) {
        if (host.fight.seats.join() !== g.fight.seats.join()) wrong = 'who is fighting';
        if (!k) fights++;
      }
      for (let i = 0; i < 4; i++) Net.mirror(g, STEP);
    });
    if (wrong) break;
  }
  check(!wrong && host.done && guests.every((g) => g.done), 'six screens agree on control, away, calls and fighters (' + snaps + ' snapshots' + (wrong ? '; wrong: ' + wrong : '') + ')');
  check(calls > 0 && aways > 0 && fights > 0, 'with calls, absences and fights among them');
}

// ---- fights between two phones
console.log('remote fights:');
for (const style of ['timing', 'moves']) {
  for (const delay of [0, 0.15, 0.5]) {
    reseed(31);
    const opts = { venue: 'rio', teams: [0, 1], seats: seats(3, 3, () => true), fightStyle: style, items: [] };
    const host = new Match(opts);
    host.net = { side: -1, seat: -1 };
    // Seats 4 and 5 fight (one a side); seat 0 only watches.
    const who = [4, 5, 0];
    const guests = who.map((seat) => {
      const g = new Match(opts);
      g.net = { side: g.seats[seat].team, seat };
      return g;
    });
    playing(host);
    const [s4, s5] = [host.seats[4], host.seats[5]];
    host.startFight(s4.ctrl, s5.ctrl);
    const f = host.fight;
    const toGuest = [];
    const toHost = [];
    const tapped = [0, 0, 0];
    let sent = 0;
    let strays = 0;
    let res = null;
    const grades = [];
    let now = 0;
    for (let step = 0; host.fight && step < 120 * 60; step++) {
      now = step * STEP;
      while (toHost.length && toHost[0][0] <= now) {
        const [, seat, h] = toHost.shift();
        host.netTap(seat, h.x, h.at, h.mv);
      }
      host.update(STEP);
      if (f.res && f.res !== res) {
        res = f.res;
        grades.push(f.sides.map((s) => s.grade).join());
      }
      if (step % 4 === 0) toGuest.push([now + delay, JSON.stringify(Net.encode(host, false))]);
      while (toGuest.length && toGuest[0][0] <= now) {
        const wire = toGuest.shift()[1];
        for (const g of guests) Net.apply(g, JSON.parse(wire));
      }
      guests.forEach((g, k) => {
        const d = g.fight;
        // Every screen's own button is pressed at the same moment; seat 0's must do nothing.
        const go = d && d.phase === 'duel' && !d.res && g.duel.id !== tapped[k] && d.rt >= d.mid + [0, 0.045, 0][k] - 1e-9;
        const inp = FS.Input.p[0];
        inp.punchP = !!go;
        if (go) tapped[k] = g.duel.id;
        Net.send = (msg) => {
          if (msg.t !== 'h') return;
          if (who[k] === 0) strays++;
          else sent++;
          toHost.push([now + delay, who[k], msg]);
        };
        Net.mirror(g, STEP);
        inp.punchP = false;
      });
    }
    const ok = !host.fight && f.seats.join() === '4,5' && grades.length > 0 && grades.every((g) => g === '2,1') && sent === grades.length * 2 && !strays;
    check(ok, style + ' at ' + delay * 2000 + ' ms there and back: both phones score their own tap (' + grades.join(' ') + ', ' + sent + ' taps)');
  }
}

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
