'use strict';
// Headless check of online play's snapshots: a "host" match plays CPU vs CPU,
// every snapshot goes through JSON to a "guest" stand-in match, and the two are
// compared. Fails if they drift apart, a snapshot is too big, or anything throws.
// Then a pretend guest fights the host over a slow line: the same tap must score
// the same at any delay, and lost, late or repeated messages must do no harm.
//   node tools/netcheck.js [matches]
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = () => {};
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
let sounds = 0;
window.FS.Audio = { sfx: () => sounds++, crowd() {}, music() {} };
require(js('game.js'));
require(js('stars.js'));
require(js('legends.js'));
require(js('ending.js'));
require(js('net.js'));

const FS = window.FS;
const Net = FS.Net;
const N = Number(process.argv[2]) || 3;
const STEP = 1 / 120;
let bad = 0;
let bytes = 0;
let biggest = 0;
let snaps = 0;
let events = 0;
let charges = 0;
const fail = (why) => {
  if (bad++ < 12) console.log('  FAIL ' + why);
};
const near = (a, b, tol, what) => {
  if (!(Math.abs(a - b) <= tol)) fail(what + ': host ' + a + ', guest ' + b);
};

for (let i = 0; i < N; i++) {
  const opts = { venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 2) % 6], attract: true, duration: 90, items: FS.ITEM_KEYS };
  if (i % 2 === 0) opts.squads = [[i % 4 ? 0 : 2, i % 4 ? 3 : 6, 7, 8 + (i % 4)], [1, 4, 16 - (i % 4), 13 - (i % 4)]]; // a star draft
  const host = new FS.Match(opts);
  const guest = new FS.Match(opts);
  host.net = guest.net = { side: 0 }; // online fights, as in a real match
  Net.watch(host);
  let heard = 0;
  let steps = 0;
  while (!host.done && steps < 120 * 600) {
    Net.rec = true;
    host.update(STEP);
    Net.rec = false;
    steps++;
    if (steps % 4 && !host.done) continue; // 30 snapshots a second, plus the last one
    const wire = JSON.stringify(Net.encode(host, false));
    bytes += wire.length;
    biggest = Math.max(biggest, wire.length);
    snaps++;
    const s = JSON.parse(wire);
    events += s.e ? s.e.length : 0;
    const before = sounds;
    Net.apply(guest, s);
    heard += sounds - before;
    // Right after a snapshot the guest must match the host.
    host.players.forEach((p, k) => {
      const q = guest.players[k];
      if (p.state !== q.state) fail('player ' + k + ' state: host ' + p.state + ', guest ' + q.state);
      near(p.yellow, q.yellow, 0, 'player ' + k + ' yellow');
      near(p.trick, q.trick, 0, 'player ' + k + ' skill move');
      if (p.charging !== q.charging) fail('player ' + k + ' charging');
      if (p.charging) {
        charges++;
        near(p.charge, q.charge, 0.006, 'player ' + k + ' power bar');
        near(p.aim, q.aim, 0.006, 'player ' + k + ' aim');
      }
      near(p.binT, q.binT, 0.06, 'player ' + k + ' bin timer');
      near(p.eff.star, q.eff.star, 0.06, 'player ' + k + ' special');
      near(p.fooled, q.fooled, 0.06, 'player ' + k + ' fooled');
      near(p.eff.giant, q.eff.giant, 0.06, 'player ' + k + ' giant');
      near(p.x, q._tx, 0.06, 'player ' + k + ' x');
      near(p.y, q._ty, 0.06, 'player ' + k + ' y');
      near(p.z, q._tz, 0.06, 'player ' + k + ' z');
    });
    near(host.ball.x, guest.ball._tx, 0.06, 'ball x');
    near(host.ball.z, guest.ball._tz, 0.06, 'ball z');
    if (host.players.indexOf(host.ball.owner) !== guest.players.indexOf(guest.ball.owner)) fail('ball owner');
    if (host.phase !== guest.phase) fail('phase');
    if (host.score.join() !== guest.score.join()) fail('score');
    if (!!host.fight !== !!guest.fight) fail('fight on/off');
    if (host.fight && host.fight.phase === 'duel') {
      const a = host.fight;
      const b = guest.fight;
      if (a.id !== b.id || a.mid !== b.mid || a.gold !== b.gold || !!a.res !== !!b.res) fail('exchange differs');
      if (a.res) a.sides.forEach((q, k) => q.grade !== b.sides[k].grade && fail('grade: host ' + q.grade + ', guest ' + b.sides[k].grade));
      else if (b.sides[0].at !== null || b.sides[1].move) fail('a tap leaked to the guest before the reveal');
    }
    if (host.fight && host.players.indexOf(host.fight.a) !== guest.players.indexOf(guest.fight.a)) fail('fighter');
    if (host.items.length !== guest.items.length) fail('items');
    host.items.forEach((q, k) => {
      if (guest.items[k] && (q.type !== guest.items[k].type || !!q.up !== !!guest.items[k].up)) fail('power-up ' + q.type);
    });
    if (host.peels.length !== guest.peels.length || host.peels.some((q, k) => q.team !== guest.peels[k].team)) fail('banana skins');
    if (!!host.dog !== !!guest.dog || (host.dog && (host.dog.mood !== guest.dog.mood || host.dog.team !== guest.dog.team))) fail('Kenta');
    if (host.dog) near(host.dog.x, guest.dog._tx, 0.06, 'Kenta x');
    if (host.ball.beach > 0 !== guest.ball.beach > 0) fail('beach ball');
    host.players.forEach((q, k) => {
      if (q.eff.shield > 0 !== guest.players[k].eff.shield > 0) fail('bubble shield');
      if (q.eff.banana > 0 !== guest.players[k].eff.banana > 0) fail('banana trail');
    });
    near(host.meter[0], guest.meter[0], 0.006, 'star meter');
    near(host.meter[1], guest.meter[1], 0.006, 'star meter');
    if (host.goalInfo && host.phase === 'goal' && host.goalInfo.star !== guest.goalInfo.star) fail('special goal');
    near(host.clock, guest.clock, 0.06, 'clock');
    // Then it glides for four steps, like a real guest between snapshots.
    for (let k = 0; k < 4; k++) Net.mirror(guest, STEP);
    for (const q of guest.players) if (!Number.isFinite(q.x + q.y + q.z + q.anim)) fail('guest player went NaN');
    if (!Number.isFinite(guest.ball.x + guest.ball.y + guest.ball.z)) fail('guest ball went NaN');
    if (guest.parts.length > 520) fail('guest particles piling up: ' + guest.parts.length);
  }
  if (!host.done) fail('host match did not finish');
  if (!guest.done) fail('guest never saw full time');
  if (JSON.stringify(host.stats) !== JSON.stringify(guest.stats)) fail('stats differ at full time');
  if (guest.winner !== host.winner) fail('winner differs');
  console.log('match ' + (i + 1) + ': ' + host.score.join('-') + ', ' + host.fightCount + ' fights, guest heard ' + heard + ' sounds');
}
const avg = Math.round(bytes / snaps);
console.log('snapshots: ' + snaps + ', average ' + avg + ' bytes, biggest ' + biggest + ' bytes, ' + (events / snaps).toFixed(1) + ' events each, about ' + Math.round((avg * 30) / 1024) + ' KB a second');
if (biggest > 12000) fail('a snapshot is over 12 KB');
if (charges === 0) fail('nobody was ever seen charging a shot');
if (sounds === 0) fail('no sounds were relayed');

// ---- a guest fighting over a slow line
FS.Input.tapFix = () => 0;
FS.Input.learnTap = () => {};
const inp = FS.Input.p[0]; // host and guest share this process, so it is set before each one steps
const press = (key) => {
  inp.shootP = inp.passP = inp.punchP = inp.jumpP = false;
  if (key) inp[key] = true;
};
// delay: seconds each way. off: how far from the middle the guest taps, or null
// for never. trick: what goes wrong on the way.
function netFight(delay, off, style, trick) {
  const opts = { venue: 'rio', teams: [0, 1], humans: [0, 1], fightStyle: style };
  const host = new FS.Match(opts);
  const guest = new FS.Match(opts);
  host.net = { side: 0 };
  guest.net = { side: 1 };
  const toGuest = [];
  const toHost = [];
  let now = 0;
  let sent = 0;
  Net.send = (msg) => {
    if (msg.t !== 'h') return;
    sent++;
    if (trick === 'lost') return;
    const wire = JSON.stringify(msg);
    toHost.push([now + delay, wire]);
    if (trick === 'twice') toHost.push([now + delay + 0.2, wire], [now + delay + 0.9, JSON.stringify({ t: 'h', x: msg.x, at: 0.01, mv: 'dodge' })]);
  };
  Net.stalled = false;
  host.phase = 'play';
  host.startFight(host.players[2], host.players[6]);
  const f = host.fight;
  const got = [];
  let res = null;
  let held = 0;
  let paused = false;
  let first = 0;
  let tapped = 0;
  for (let step = 0; host.fight && step < 120 * 60; step++) {
    now = step * STEP;
    while (toHost.length && toHost[0][0] <= now) {
      const h = JSON.parse(toHost.shift()[1]);
      host.netTap(1, h.x, h.at, h.mv);
    }
    // Hold the match once, in the middle of the first exchange.
    if (trick === 'pause' && !paused && f.phase === 'duel' && f.rt > 0.3) {
      paused = true;
      first = f.id;
      held = 1;
    }
    Net.stalled = held > 0;
    press(null);
    if (held > 0) {
      held -= STEP;
      host.duelRestart();
    } else {
      if (f.phase === 'duel' && !f.res && f.rt >= f.mid + 0.05) press('punchP'); // the host: a plain hit
      host.update(STEP);
    }
    if (f.res && f.res !== res) {
      res = f.res;
      got.push({ id: f.id, grade: f.sides[1].grade, off: f.sides[1].at === null ? null : f.sides[1].off, move: f.sides[1].move });
    }
    if (step % 4 === 0) toGuest.push([now + delay, JSON.stringify(Net.encode(host, false))]);
    while (toGuest.length && toGuest[0][0] <= now) Net.apply(guest, JSON.parse(toGuest.shift()[1]));
    const g = guest.fight;
    const go = off !== null && g && g.phase === 'duel' && !g.res && guest.duel.id !== tapped && g.rt >= g.mid + off - 1e-9;
    press(go ? 'passP' : null);
    if (go) tapped = guest.duel.id;
    Net.mirror(guest, STEP);
    press(null);
  }
  Net.stalled = false;
  if (host.fight) fail('online fight never ended (' + trick + ', ' + delay + ' s)');
  return { got, sent, first, bar: f.bar };
}
for (const style of ['timing', 'moves']) {
  for (const delay of [0, 0.05, 0.15, 0.4, 0.8]) {
    const tag = style + ' at ' + delay * 2000 + ' ms there and back: ';
    for (const [off, grade] of [[0, 2], [0.045, 1], [-0.045, 1], [0.2, 0], [null, 0]]) {
      for (const trick of ['', 'twice']) {
        for (const q of netFight(delay, off, style, trick).got) {
          if (q.grade !== grade) fail(tag + 'a tap ' + off + ' s from the middle scored ' + q.grade + ', not ' + grade);
          if (off !== null && Math.abs(q.off - off) > 0.009) fail(tag + 'tap landed at ' + q.off + ', not ' + off);
          if (off !== null && style === 'moves' && q.move !== 'block') fail(tag + 'move was ' + q.move);
        }
      }
    }
  }
  const p = netFight(0.1, 0, style, 'pause');
  if (!p.got.length || p.got[0].id === p.first) fail(style + ': a pause did not start the exchange over');
  if (p.got.some((q) => q.grade !== 2)) fail(style + ': a tap after the pause was judged wrong');
  const l = netFight(0.1, 0, style, 'lost');
  if (l.got.some((q) => q.grade)) fail(style + ': a lost tap scored');
}
console.log('online fights: same score for the same tap from 0 to 1600 ms of delay; repeats, losses and pauses checked');
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
