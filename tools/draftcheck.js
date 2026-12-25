'use strict';
// Headless check of the draft rules (a keeper and any three others), of people
// playing as the star they picked, of who you are after a pass to the computer,
// and of the fireball.
//   node tools/draftcheck.js
const path = require('path');
const { FS } = require(path.join(__dirname, '..', 'server', 'sim.js'));
const { Room } = require(path.join(__dirname, '..', 'server', 'room.js'));

const D = FS.Draft;
const STEP = 1 / 120;
const id = (k) => FS.STARS.findIndex((s) => s.id === k);
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + what);
};
const play = (m) => {
  for (let i = 0; i < 120 * 8 && m.phase !== 'play'; i++) m.update(STEP);
  return m;
};

console.log('who can be picked:');
{
  const d = D.fresh();
  const want = [['kyky', 'loco', 'oscar', 'juancho'], ['pulga', 'rei', 'diez', 'arana']].map((q) => q.map(id));
  const n = [0, 0];
  let ok = true;
  while (!D.over(d)) {
    d.hold = 0;
    const t = D.side(d);
    ok = D.pick(d, want[t][n[t]++]) && ok;
  }
  check(ok && FS.squadsOk(d.squads), 'two defenders and a forward, or three forwards');
  check(FS.STARS[d.squads[0][1]].pos === 'def', 'a defender lines up at the back');
  let wrong = 0;
  for (let i = 0; i < 3000; i++) {
    const q = D.fresh(i % 2 === 1);
    while (!D.over(q)) {
      q.hold = 0;
      const p = i % 3 ? D.any(q) : D.cpu(q);
      if (p === undefined || !D.pick(q, p)) break;
    }
    if (!D.over(q) || !FS.squadsOk(q.squads) || D.money(q, 0) < (q.cash ? 0 : -1e9)) wrong++;
  }
  check(!wrong, '3000 drafts, with and without money: always one keeper, nobody stuck');
  check(!FS.squadsOk([[0, 1, 7, 8], [2, 4, 9, 10]]) && !FS.squadsOk([[7, 4, 8, 9], [0, 5, 10, 11]]), 'two keepers or none is refused');
}

console.log('everybody gets somebody to play as:');
{
  let wrong = 0;
  for (let i = 0; i < 4000; i++) {
    const d = D.fresh(i % 2 === 1);
    const teams = [[11, 12, 13].slice(0, 1 + (i % 3)), [21, 22, 23].slice(0, 1 + ((i >> 2) % 3))];
    while (!D.over(d)) {
      d.hold = 0;
      const t = D.side(d);
      D.pick(d, D.any(d), D.next(d, teams[t]));
    }
    teams.forEach((ids, t) => ids.forEach((k) => d.own[t].indexOf(k) < 1 && wrong++));
    // Nobody picks twice more than a team-mate, keepers and all.
    teams.forEach((ids) => {
      const n = ids.map((k) => d.log.filter((v) => v === k).length);
      if (Math.max(...n) - Math.min(...n) > 1) wrong++;
    });
  }
  check(!wrong, '4000 drafts with one to three people a team' + (wrong ? ' (' + wrong + ' problems)' : ''));
}

const SQ = [[id('arana'), id('juancho'), id('kyky'), id('josedelu')], [id('loco'), id('oscar'), id('chipi'), id('caroloca')]];
const make = (own, o) => new FS.Match(Object.assign({ venue: 'rio', teams: [0, 1], duration: 150, items: [], squads: SQ, seats: own.map((q, i) => ({ team: q[0], own: q[1], name: 'P' + i, col: i, remote: true })) }, o));
const who = (m) => m.seats.map((s) => (s.ctrl ? s.ctrl.look.id : '-')).join(' ');

console.log('three against three:');
{
  const m = make([[0, 3], [0, 1], [0, 2], [1, 2], [1, 3], [1, 1]]);
  const want = 'josedelu juancho kyky chipi caroloca oscar';
  check(who(m) === want, 'everyone starts as their pick: ' + who(m));
  play(m);
  let off = 0;
  const kicks = new Set();
  for (let g = 0; g < 9; g++) {
    m.kickoff(0);
    kicks.add(m.ball.owner.look.id);
    for (let i = 0; i < 240; i++) {
      m.update(STEP);
      for (const s of m.seats) if (s.ctrl && s.ctrl !== m.players[s.own]) off++;
    }
  }
  check(!off && kicks.size === 3, 'and stays him; all three take kick-offs in turn');
  // Two sent off: whoever is back first goes to the person who picked him.
  const [a, b] = [m.players[m.seats[0].own], m.players[m.seats[1].own]];
  m.bin(a, 9);
  m.fixCtrl();
  m.time += 1;
  m.bin(b, 9);
  m.fixCtrl();
  m.unbin(b);
  m.fixCtrl();
  check(m.seats[1].ctrl === b && !m.seats[0].ctrl, 'back from the sin bin, he belongs to the person who picked him');
}

console.log('two people and a computer player:');
{
  let kept = 0;
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const m = play(make([[0, 2], [0, 3], [1, 2]]));
    const s = m.seats[0];
    const me = m.players[s.own];
    const cpu = m.players[1];
    m.setCtrl(s, me);
    me.x = 500; me.y = 200 + i * 3; cpu.x = 640; cpu.y = 300; m.players[3].x = 150;
    for (const p of m.players) if (p.team === 1) p.x = 1150;
    m.ball.x = me.x;
    m.ball.y = me.y;
    m.give(me);
    const dx = cpu.x - me.x;
    const dy = cpu.y - me.y;
    s.inp.mx = dx / Math.hypot(dx, dy);
    s.inp.my = dy / Math.hypot(dx, dy);
    s.inp.passP = true;
    m.update(STEP);
    s.inp.passP = false;
    if (m.ball.passTo !== cpu) continue;
    n++;
    const at = s.ctrl === cpu;
    for (let k = 0; k < 200 && m.ball.owner !== cpu; k++) m.update(STEP);
    if (at && s.ctrl === cpu && m.ball.owner === cpu) kept++;
  }
  check(n > 55 && kept === n, 'pass to the computer player and you are him (' + kept + ' of ' + n + ')');
  const m = play(make([[0, 2], [0, 3], [1, 2]]));
  m.setCtrl(m.seats[0], m.players[1]);
  m.kickoff(1);
  check(m.seats[0].ctrl === m.players[2], 'at the next kick-off you are your pick again');
}

console.log('a family room draft:');
{
  const room = new Room({ code: 'ABCDEF' });
  room.cfg.stars = 1;
  const ids = [1, 2, 3].map((k) => {
    room.people.set(k, { id: k, name: 'N' + k, team: 0, col: k, on: true, conn: null, seat: -1 });
    return k;
  });
  room.go();
  const picks = {};
  for (let i = 0; i < 400 && room.st === 'draft'; i++) {
    const p = room.picker();
    if (room.draft.hold <= 0 && p) {
      const k = D.any(room.draft);
      if (D.pick(room.draft, k, p) && FS.STARS[k].pos !== 'gk' && !picks[p]) picks[p] = k;
    }
    room.stepDraft(0.2);
  }
  const m = room.sim && room.sim.m;
  check(!!m && ids.every((k, i) => m.seats[i].ctrl && m.seats[i].ctrl.look === FS.STARS[picks[k]]), 'three people draft, and each kicks off as their first outfield pick');
}

console.log('the fireball:');
{
  const shot = (from, body) => {
    const m = play(new FS.Match({ venue: 'rio', teams: [0, 1], humans: [0, null], duration: 150, items: [] }));
    const p = m.players[2];
    const o = m.players[5];
    for (const q of m.players) if (q !== p && q.role !== 'gk') Object.assign(q, { dummy: true, x: 80, y: 40 });
    p.dummy = true;
    Object.assign(p, { x: FS.PITCH.w - from, y: 284, vx: 0, vy: 0 });
    if (body) Object.assign(o, { dummy: false, x: p.x + 60, y: 284, vx: 0, vy: 0 });
    m.give(p);
    m.update(STEP);
    p.eff.fuego = 5;
    m.shoot(p, 0.8, 0, 0, false);
    const fire = m.ball.fire;
    const left = p.eff.fuego;
    let out = false;
    for (let i = 0; i < 160 && m.phase === 'play'; i++) {
      m.update(STEP);
      if (body && o.state === 'down' && !m.ball.fire) out = true;
    }
    return { fire, left, out, goal: m.phase === 'goal' };
  };
  const near = Array.from({ length: 200 }, () => shot(300));
  const goals = near.filter((r) => r.goal).length;
  check(near.every((r) => r.fire) && goals > 60 && goals < 180, 'straight at the keeper from close: he beats some of them away (' + Math.round(goals / 2) + '% go in)');
  const far = shot(700);
  check(!far.fire && far.left > 0, 'from far out it is an ordinary shot, and the fire is kept');
  check(Array.from({ length: 20 }, () => shot(350, true)).every((r) => r.out), 'somebody in the way goes flying and puts it out');
  const m = play(new FS.Match({ venue: 'rio', teams: [0, 1], duration: 150, items: [] }));
  m.applyItem('fuego', m.players[2]);
  m.knock(m.players[2], 1);
  check(m.players[2].eff.fuego === 0, 'knocked down, he loses it');
  check(!(FS.ITEMS_ON & (1 << FS.ITEM_KEYS.indexOf('gallina'))) && FS.ITEMS_ON > 0, 'the chicken is off unless somebody turns it on');
}

console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
