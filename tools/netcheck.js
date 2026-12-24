'use strict';
// Headless check of online play's snapshots: a "host" match plays CPU vs CPU,
// every snapshot goes through JSON to a "guest" stand-in match, and the two are
// compared. Fails if they drift apart, a snapshot is too big, or anything throws.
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
  const opts = { venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 2) % 6], attract: true, duration: 90 };
  const host = new FS.Match(opts);
  const guest = new FS.Match(opts);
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
    if (host.fight && host.players.indexOf(host.fight.a) !== guest.players.indexOf(guest.fight.a)) fail('fighter');
    if (host.items.length !== guest.items.length) fail('items');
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
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
