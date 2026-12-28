'use strict';
// The match, run here without a screen: loads the game's own files the way
// tools/netcheck.js does, steps at a fixed 1/120 s on the real clock and makes
// the snapshots.
const fs = require('fs');
const path = require('path');

globalThis.window = globalThis;
window.addEventListener = window.addEventListener || (() => {});
const js = (f) => path.join(__dirname, '..', 'js', f);
require(js('core.js'));
require(js('data.js'));
window.FS.Audio = window.FS.Audio || { sfx() {}, crowd() {}, music() {} };
require(js('game.js'));
require(js('stars.js'));
require(js('ending.js'));
require(js('net.js'));
require(js('draft.js'));
require(js('playlog.js')); // the recorder of match statistics: only listens

const FS = window.FS;
const Net = FS.Net;
// Which version of the game this is: the number index.html puts behind its scripts.
const BUILD = (() => {
  try {
    const v = /js\/game\.js\?v=([A-Za-z0-9._-]{1,30})"/.exec(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'));
    return v ? 'v' + v[1] : 'dev';
  } catch (e) {
    return 'dev';
  }
})();
const STEP = 1 / 120;
const SEND_EVERY = 1 / 30;
const HELD_EVERY = 0.2; // a few a second are enough while nothing moves
const MOST = 0.25; // seconds made up at once after a stall, never more

// The setup's choices. js/ui.js needs a browser, so these are copies;
// tools/roomcheck.js fails if they drift apart.
const LENS = [90, 150, 240];
const DIFFS = ['easy', 'normal', 'hard', 'beginner'];
const PLAYERS = 3; // street crews, star draft, cash draft
const FIGHTS = [
  { style: 'timing', wide: false },
  { style: 'moves', wide: false },
  { style: 'timing', wide: true },
  { style: 'moves', wide: true },
];
const ENDS = ['extra', 'pens', 'golden', 'draw'];
const KEYS = ['shoot', 'pass', 'punch', 'jump'];

// Highest value of each setup choice.
const TOP = {
  venue: FS.VENUE_ORDER.length - 1,
  t1: FS.TEAMS.length - 1,
  t2: FS.TEAMS.length - 1,
  diff: DIFFS.length - 1,
  len: LENS.length - 1,
  fight: FIGHTS.length - 1,
  stars: PLAYERS - 1,
  items: (1 << FS.ITEM_KEYS.length) - 1,
  replay: 1,
  end: ENDS.length - 1,
};
const freshCfg = () => ({ mode: 2, venue: 0, t1: 0, t2: 1, diff: 1, len: 1, fight: 0, stars: 0, items: FS.ITEMS_ON, replay: 1, end: 0 });

// Puts a seat's controls back to nothing, keeping the same object.
function rest(inp) {
  Object.assign(inp, FS.Input.blank());
}

class Sim {
  // seats: [{team, name, col}]. extra: more Match options, for tests.
  constructor(c, seats, squads, extra) {
    const m = (this.m = new FS.Match(Object.assign({
      venue: FS.VENUE_ORDER[c.venue],
      teams: [c.t1, c.t2],
      difficulty: DIFFS[c.diff],
      fightStyle: FIGHTS[c.fight].style,
      wideZones: FIGHTS[c.fight].wide,
      duration: LENS[c.len],
      squads: squads || undefined,
      items: FS.ITEM_KEYS.filter((k, i) => c.items & (1 << i)),
      replay: !!c.replay,
      ending: ENDS[c.end],
      seats: seats.map((s) => ({ team: s.team, name: s.name, col: s.col, own: s.own, remote: true })),
    }, extra)));
    if (!Array.isArray(m.seats) || m.seats.length !== seats.length) throw new Error('js/game.js did not make the seats');
    m.net = { side: -1, seat: -1 };
    Net.watch(m);
    this.acc = 0;
    this.sendT = 0;
  }

  seeds() {
    return this.m.players.map((p) => p.seed);
  }

  // Moves the match on by dt seconds of real time. held: paused. Returns true
  // when a snapshot is due.
  advance(dt, held) {
    const m = this.m;
    FS.setPitch(m.size);
    this.acc += Math.min(dt, MOST);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      if (m.done) continue;
      if (held) {
        m.duelRestart();
        continue;
      }
      Net.rec = true;
      try {
        m.update(STEP);
      } finally {
        Net.rec = false;
      }
      // A press counts for one step, as it does in the browser.
      for (const s of m.seats) {
        const i = s.inp;
        i.shootP = i.passP = i.punchP = i.jumpP = false;
        i.tapAt = i.lead = 0;
      }
    }
    const every = held ? HELD_EVERY : SEND_EVERY;
    this.sendT += dt;
    if (this.sendT < every - 1e-6) return false;
    this.sendT = Math.min(this.sendT - every, every);
    return true;
  }

  snapshot(held) {
    FS.setPitch(this.m.size);
    Net.hold = 0;
    Net.slow = false;
    return JSON.stringify(Net.encode(this.m, held));
  }

  // d: [mx, my, held bits, press bits, aim, power bar], already checked.
  input(i, d) {
    const inp = this.m.seats[i].inp;
    inp.mx = d[0];
    inp.my = d[1];
    KEYS.forEach((k, n) => {
      inp[k] = !!(d[2] & (1 << n));
      if (d[3] & (1 << n)) inp[k + 'P'] = true;
    });
    inp.sprint = !!(d[2] & 16);
    inp.aim = d[4];
    inp.seen = d[5];
  }

  // Lets go of everything. A shot being wound up is dropped, not taken.
  idle(i) {
    const s = this.m.seats[i];
    rest(s.inp);
    if (s.ctrl && !s.away) s.ctrl.charging = false;
  }

  tap(i, id, at, move) {
    FS.setPitch(this.m.size);
    this.m.netTap(i, id, at, move);
  }

  away(i, on) {
    FS.setPitch(this.m.size);
    rest(this.m.seats[i].inp);
    this.m.setAway(i, on);
  }
}

module.exports = { FS, Sim, BUILD, LENS, DIFFS, PLAYERS, FIGHTS, ENDS, TOP, freshCfg };
