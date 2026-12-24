'use strict';
// The front door: people start a game and get a code for it, or join one with its
// code. Each game is a Room of its own; this only finds the right one, and closes
// those that everybody has left.
const crypto = require('crypto');
const { FS } = require('./sim');
const { Room } = require('./room');
const { CodeGate } = require('./limit');
const { parse } = require('./msg');

// Six of these: about 113 million codes. Nothing that looks like something else
// (O 0, I 1 L, S 5, B 8, Z 2) and no vowels, so that no code spells a word.
const LETTERS = 'CDFGHJKMNPQRTVWXY34679';
const LENGTH = 6;
const TIMES = {
  join: 10, // seconds for a socket to say what it wants
  waiting: 24, // how many sockets may be doing so (a count)
  empty: 600, // nobody here: the game ends
  left: 60, // the same, when the last person left on purpose
  spare: 60, // empty this long, it makes way for a new game
};
const STARTS = 5; // games one address may start at once, and then one a minute
const OWN = 2; // games one address may have going

class Rooms {
  // o: { max, code (tests: a game that is there from the start and stays), and what Room takes }
  constructor(o) {
    this.o = o;
    this.max = o.max || 3;
    this.times = Object.assign({}, TIMES, o.times);
    this.gate = new CodeGate();
    this.rooms = new Map(); // code -> Room
    this.waiting = new Map(); // conn -> {opened, n}: has not said what it wants yet
    this.at = new Map(); // conn -> Room
    this.starts = new Map(); // address -> [starts left, when]
    this.t = 0;
    this.count = 0;
    this.quiet = 0; // seconds with no game and nobody at the door
    this.first = o.code ? this.make(o.code, '', this.o.times) : null;
  }

  make(code, addr, times) {
    const n = ++this.count;
    const note = this.o.note;
    const room = new Room(Object.assign({}, this.o, {
      code,
      gate: this.gate,
      note: note && ((s) => note('game ' + n + ': ' + s)),
      times: times || Object.assign({}, this.o.times, { empty: Infinity }), // ending is ours to say
    }));
    room.n = n;
    room.from = addr;
    // A room's own clock starts at 0, and the limits are shared: one clock for all.
    room.t = this.t;
    this.rooms.set(code, room);
    return room;
  }

  end(room) {
    this.rooms.delete(room.code);
    room.shut();
    if (this.o.note) this.o.note('game ' + room.n + ' is over, ' + this.rooms.size + ' still open');
  }

  freshCode() {
    for (;;) {
      let code = '';
      for (let i = 0; i < LENGTH; i++) code += LETTERS[crypto.randomInt(LETTERS.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  // ------------------------------------------------------------ connections
  open(conn) {
    // Too many waiting: one goes, the oldest from whichever address has the most
    // there, so a stranger's crowd pushes out its own.
    if (this.waiting.size >= this.times.waiting) {
      const n = new Map();
      for (const c of this.waiting.keys()) n.set(c.addr, (n.get(c.addr) || 0) + 1);
      const most = Math.max(...n.values());
      this.drop([...this.waiting.keys()].find((c) => n.get(c.addr) === most), 1013);
    }
    this.waiting.set(conn, { opened: this.t, n: 0 });
  }

  closed(conn) {
    this.waiting.delete(conn);
    const room = this.at.get(conn);
    this.at.delete(conn);
    if (room) room.closed(conn);
  }

  drop(conn, code) {
    this.waiting.delete(conn);
    conn.close(code);
  }

  // A ping costs as much as a message.
  spend(conn) {
    const room = this.at.get(conn);
    if (room) return room.spend(conn);
    const w = this.waiting.get(conn);
    if (w && ++w.n > 20) this.drop(conn, 1008);
    return this.waiting.has(conn);
  }

  message(conn, text) {
    const room = this.at.get(conn);
    if (room) return room.message(conn, text);
    if (!this.waiting.has(conn)) return;
    const msg = parse(text);
    if (!msg || (msg.t !== 'join' && msg.t !== 'new')) return this.drop(conn, 1008);
    const no = (why) => {
      conn.send(JSON.stringify({ t: 'no', why }));
      this.drop(conn, 4002);
    };
    if (msg.v !== FS.ROOM_V) return no('version');
    if (msg.t === 'new') {
      const why = this.refuse(conn.addr);
      if (why) return no(why);
      return this.enter(conn, this.make(this.freshCode(), conn.addr), msg, true);
    }
    const found = this.rooms.get(msg.code);
    // Coming back by itself, on a key we gave out: not a guess, so it never counts as
    // one. The answer is the same whether the game or only the key is unknown.
    if (msg.back) return found && found.knows(msg.key) ? this.enter(conn, found, msg) : no('gone');
    if (found) return this.enter(conn, found, msg);
    if (!this.gate.open(conn.addr, conn.home, this.t)) {
      this.gate.note(conn.addr, this.t);
      return no('slow');
    }
    this.gate.wrong(conn.addr, conn.home, this.t);
    this.gate.note(conn.addr, this.t);
    return no('code');
  }

  enter(conn, room, msg, starter) {
    this.waiting.delete(conn);
    this.at.set(conn, room);
    room.enter(conn, msg, starter);
  }

  // Why this address may not start a game now, or ''.
  refuse(addr) {
    const q = this.starts.get(addr) || [STARTS, this.t];
    q[0] = Math.min(STARTS, q[0] + (this.t - q[1]) / 60);
    q[1] = this.t;
    if (q[0] < 1) return 'many';
    // Games nobody is in make way, the longest empty first.
    const spare = (list) => {
      const r = list.filter((x) => x !== this.first && !x.next() && x.emptyFor > this.times.spare).sort((a, b) => b.emptyFor - a.emptyFor)[0];
      if (r) this.end(r);
      return !!r;
    };
    const own = [...this.rooms.values()].filter((r) => r.from === addr);
    if (own.length >= OWN && !spare(own)) return 'many';
    if (this.rooms.size >= this.max && !spare([...this.rooms.values()])) return 'busy';
    q[0]--;
    this.starts.delete(addr);
    this.starts.set(addr, q);
    if (this.starts.size > 1000) this.starts.delete(this.starts.keys().next().value);
    return '';
  }

  // ------------------------------------------------------------ time
  step(dt) {
    this.t += dt;
    for (const [conn, w] of this.waiting) if (this.t - w.opened > this.times.join) this.drop(conn, 1008);
    const said = this.gate.report(this.t);
    if (said && this.o.note) this.o.note(said);
    for (const room of [...this.rooms.values()]) {
      try {
        room.step(dt);
      } catch (err) {
        (this.o.log || console.error)('game ' + room.n + ' error: ' + (err && err.stack));
      }
      if (room === this.first) continue;
      if (room.emptyFor > (room.quit ? this.times.left : this.times.empty)) this.end(room);
    }
    this.quiet = this.rooms.size || this.waiting.size ? 0 : this.quiet + dt;
  }
}

module.exports = { Rooms, LETTERS };
