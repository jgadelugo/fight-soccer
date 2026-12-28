'use strict';
// The one room: lobby, captain, teams, draft, match and who is here. No sockets
// and no timers of its own: the server hands it connections and messages and
// calls step() with the real seconds gone by.
//
// A connection is { addr, home, send(text), backlog(), close(code) }.
const crypto = require('crypto');
const { FS, Sim, BUILD, TOP, freshCfg } = require('./sim');
const { parse } = require('./msg');
const { CodeGate } = require('./limit');

const D = FS.Draft;
const PEOPLE = 8;
const A_TEAM = 3;
const SLOW = 16 * 1024; // bytes waiting: skip snapshots until it clears
const STUCK = 512 * 1024; // bytes waiting: give the socket up
const BURST = 600; // messages at once
const RATE = 200; // and a second: a 120 Hz phone moving its stick
const CHANGES = 30; // lobby changes at once
const CHANGE_RATE = 10;
const KNOWN_KEYS = 128;
const RECORD = 150000; // bytes: a longer record is not taken by the statistics server either
// Seconds. Tests may shorten them.
const TIMES = {
  join: 10, // a socket that has not joined
  quiet: 1.5, // silence before the computer takes over
  dead: 60, // silence before the socket is closed
  captain: 10,
  place: 10, // between matches: how long a lost line keeps its place on a team
  offline: 120, // how long someone not in a match is remembered
  empty: 300, // nobody here: back to an empty lobby
  unjoined: 24, // how many sockets may wait to join (a count, not seconds)
};
const LOBBY_ONLY = ['name', 'crew'];
const CHANGE = ['name', 'team', 'set', 'crew', 'go', 'lobby', 'pause'];

const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');

class Room {
  // o: { code, gate, times, match: more Match options (tests), log(text): errors, note(text): who came and went }
  constructor(o) {
    this.code = o.code;
    this.times = Object.assign({}, TIMES, o.times);
    this.extra = o.match || null;
    this.log = o.log || ((s) => console.error(s));
    this.note = o.note || (() => {});
    this.gate = o.gate || new CodeGate();
    this.quit = false; // the last person here left on purpose
    this.conns = new Map(); // conn -> {opened, heard, sent, tokens, changes, at, who}
    this.people = new Map(); // id -> person, in the order they came
    this.known = new Set(); // hashes of keys given out this run
    this.cfg = freshCfg();
    this.t = 0;
    this.ids = 0;
    this.emptyFor = 0;
    this.cap = 0;
    this.clear();
  }

  clear() {
    this.forget();
    this.st = 'lobby';
    this.paused = false;
    this.tape = null; // the match being recorded: { rec, by: Map of id -> what they play with }
    this.sim = null;
    this.draft = null;
    this.lineup = []; // [{id, team, name, col}] for the draft and the match
    this.squads = null;
    this.startMsg = null;
    this.told = '';
    this.dirty = true;
    for (const p of this.people.values()) p.seat = -1;
  }

  // ------------------------------------------------------------ connections
  open(conn) {
    // Too many waiting: one goes, the oldest from whichever address has the most
    // there, so a stranger's crowd pushes out its own.
    const waiting = [...this.conns].filter(([, s]) => !s.who);
    if (waiting.length >= this.times.unjoined) {
      const n = new Map();
      for (const [c] of waiting) n.set(c.addr, (n.get(c.addr) || 0) + 1);
      const most = Math.max(...n.values());
      this.drop(waiting.find(([c]) => n.get(c.addr) === most)[0], 1013);
    }
    this.conns.set(conn, { opened: this.t, heard: this.t, sent: this.t, tokens: BURST, changes: CHANGES, at: this.t, who: null });
  }

  // The line is gone, or we are ending it. The person stays for a while.
  closed(conn) {
    const s = this.conns.get(conn);
    if (!s) return;
    this.conns.delete(conn);
    const p = s.who;
    if (p && p.conn === conn) {
      this.note(p.name + ' lost the line');
      p.conn = null;
      this.presence(p);
    }
    this.flush();
  }

  drop(conn, code) {
    conn.close(code);
    this.closed(conn);
  }

  // One message's worth of the limit. False: the socket was closed for talking too much.
  spend(conn) {
    const s = this.conns.get(conn);
    if (!s) return false;
    const dt = this.t - s.at;
    s.at = this.t;
    s.tokens = Math.min(BURST, s.tokens + dt * RATE) - 1;
    s.changes = Math.min(CHANGES, s.changes + dt * CHANGE_RATE);
    if (s.tokens < 0) {
      this.drop(conn, 1008);
      return false;
    }
    return true;
  }

  message(conn, text) {
    if (!this.spend(conn)) return;
    const s = this.conns.get(conn);
    const msg = parse(text);
    if (!msg) return this.drop(conn, 1008);
    const p = s.who;
    if (!p) {
      if (msg.t !== 'join') return this.drop(conn, 1008);
      this.join(conn, msg);
      return this.flush();
    }
    if (msg.t === 'join') return this.drop(conn, 1008);
    s.heard = this.t;
    if (msg.t === 'bye') {
      this.remove(p);
      this.drop(conn, 1000);
      return;
    }
    // Everyone is told when somebody goes, so that counts as a change too.
    if (msg.t !== 'away') p.away = false;
    else if (!p.away && s.changes >= 1) {
      s.changes--;
      p.away = true;
    }
    this.presence(p);
    if (CHANGE.includes(msg.t)) {
      if (s.changes < 1) return this.flush(); // too eager: ignored
      s.changes--;
      if (this.st !== 'lobby' && LOBBY_ONLY.includes(msg.t)) return this.flush();
    }
    this.act(p, msg);
    this.flush();
  }

  send(conn, text) {
    const s = this.conns.get(conn);
    if (!s) return;
    s.sent = this.t;
    conn.send(text);
  }

  // To everybody who has joined. skip: a slow line may miss this one.
  broadcast(text, skip) {
    for (const p of this.people.values()) {
      if (p.conn && !(skip && p.conn.backlog() > SLOW)) this.send(p.conn, text);
    }
  }

  // ------------------------------------------------------------ people
  // From the front door (rooms.js), which has read the message. starter: no code asked.
  enter(conn, msg, starter) {
    this.open(conn);
    this.join(conn, msg, starter);
    this.flush();
  }

  // Is this the key of somebody who is or was in this game?
  knows(key) {
    return !!key && this.known.has(hash(key));
  }

  // The game is over for everybody.
  shut() {
    for (const conn of [...this.conns.keys()]) this.drop(conn, 1001);
  }

  join(conn, msg, starter) {
    const no = (why) => {
      this.send(conn, JSON.stringify({ t: 'no', why }));
      this.drop(conn, 4002);
    };
    if (msg.v !== FS.ROOM_V) return no('version');
    let p = msg.key ? [...this.people.values()].find((q) => q.key === msg.key) : null;
    if (!p) {
      // A key we gave out earlier gets past the limit, but still needs the code.
      const trusted = starter || this.knows(msg.key);
      if (!trusted && !this.gate.open(conn.addr, conn.home, this.t)) {
        this.gate.note(conn.addr, this.t);
        return no('slow');
      }
      const a = Buffer.from(hash(starter ? this.code : msg.code));
      if (!crypto.timingSafeEqual(a, Buffer.from(hash(this.code)))) {
        this.gate.wrong(conn.addr, conn.home, this.t);
        this.gate.note(conn.addr, this.t);
        return no('code');
      }
      if (this.people.size >= PEOPLE && !this.makeRoom()) return no('full');
      p = this.add(msg.name);
      this.note(p.name + (starter ? ' started it, from ' : ' joined from ') + conn.addr);
    } else {
      this.note(p.name + ' is back, from ' + conn.addr);
      const old = p.conn;
      p.conn = null;
      if (old) this.drop(old, 4001); // the same person on a new line
      if (msg.name && this.st === 'lobby') p.name = msg.name;
    }
    const s = this.conns.get(conn);
    s.who = p;
    s.heard = this.t;
    p.conn = conn;
    p.away = false;
    if (this.st === 'lobby' || this.st === 'result') this.retake(p);
    this.send(conn, JSON.stringify({ t: 'hi', id: p.id, key: p.key, code: this.code, rec: 1 }));
    this.presence(p);
    if (!this.cap) this.cap = p.id;
    this.dirty = true;
    this.flush();
    // Came in while something is going on: catch them up.
    if (this.st === 'draft') this.send(conn, this.draftText());
    else if (this.sim) {
      this.send(conn, this.startFor(p));
      if (this.st === 'result') this.send(conn, this.final);
    }
  }

  add(name) {
    const id = ++this.ids;
    this.quit = false;
    // A colour nobody here has, and if possible nobody still on the pitch either.
    const here = new Set([...this.people.values()].map((q) => q.col));
    const used = new Set(this.st === 'lobby' ? [] : this.lineup.map((q) => q.col));
    const free = [...Array(PEOPLE).keys()].filter((c) => !here.has(c));
    const fresh = free.find((c) => !used.has(c));
    const col = fresh === undefined ? free[0] : fresh;
    const n = [this.count(0), this.count(1)];
    let team = n[1] < n[0] ? 1 : 0;
    if (n[team] >= A_TEAM) team = -1;
    const key = crypto.randomBytes(24).toString('base64url');
    this.known.add(hash(key));
    if (this.known.size > KNOWN_KEYS) this.known.delete(this.known.values().next().value);
    const p = { id, key, name: name || 'PLAYER ' + id, team, col, conn: null, away: false, shares: false, on: false, gone: this.t, seat: -1, left: -1 };
    this.people.set(id, p);
    return p;
  }

  // Lost their line between matches: the place is free for somebody who is here,
  // but still theirs if it is free when they are back, or at kick-off.
  yield(p) {
    p.left = p.team;
    p.team = -1;
    this.dirty = true;
  }

  retake(p) {
    if (p.left >= 0 && p.team < 0 && this.count(p.left) < A_TEAM) p.team = p.left;
    p.left = -1;
    this.dirty = true;
  }

  count(team) {
    let n = 0;
    for (const p of this.people.values()) if (p.team === team) n++;
    return n;
  }

  // Somebody in this match or draft keeps their place until it ends.
  seated(p) {
    return (this.st === 'match' || this.st === 'draft') && this.lineup.some((q) => q.id === p.id);
  }

  // The room is full: forget whoever has been gone longest, if anyone may be.
  makeRoom() {
    const gone = [...this.people.values()].filter((p) => !p.conn && !this.seated(p)).sort((a, b) => a.gone - b.gone)[0];
    if (gone) this.remove(gone, true);
    return !!gone;
  }

  // Leaving for good. keepKey: we are only tidying up, so their key still counts.
  remove(p, keepKey) {
    this.note(p.name + (keepKey ? ' was gone too long' : ' left'));
    if (!keepKey) this.known.delete(hash(p.key));
    if (p.conn) {
      const s = this.conns.get(p.conn);
      if (s) s.who = null;
      p.conn = null;
    }
    this.presence(p);
    this.people.delete(p.id);
    if (!keepKey && !this.people.size) this.quit = true;
    p.seat = -1;
    if (this.cap === p.id) this.cap = this.next();
    this.dirty = true;
  }

  next() {
    for (const p of this.people.values()) if (p.on) return p.id;
    return 0;
  }

  // Works out whether someone is here, and tells the match.
  presence(p) {
    const on = !!p.conn && !p.away;
    if (on === p.on) return;
    p.on = on;
    if (!on) p.gone = this.t;
    this.dirty = true;
    if (this.sim && p.seat >= 0) this.inMatch(() => this.sim.away(p.seat, !on));
  }

  // ------------------------------------------------------------ what people do
  act(p, msg) {
    const cap = p.id === this.cap;
    const calm = this.st === 'lobby' || this.st === 'result';
    switch (msg.t) {
      case 'name':
        if (msg.name && msg.name !== p.name) {
          p.name = msg.name;
          this.dirty = true;
        }
        break;
      case 'team':
        if (calm && msg.team !== p.team && (msg.team < 0 || this.count(msg.team) < A_TEAM)) {
          p.team = msg.team;
          p.left = -1;
          this.dirty = true;
        }
        break;
      case 'set':
        if (cap && calm) this.choose(msg.k, msg.v);
        break;
      case 'crew':
        if (p.team >= 0) {
          const k = p.team ? 't2' : 't1';
          const n = TOP[k] + 1;
          this.choose(k, (this.cfg[k] + msg.d + n) % n);
        }
        break;
      case 'go':
        if (cap && calm) this.go();
        break;
      case 'lobby':
        if (cap && this.st !== 'lobby') this.toLobby();
        break;
      case 'pause':
        if (cap && (this.st === 'match' || this.st === 'draft')) {
          this.paused = !this.paused;
          if (this.paused && this.sim) this.inMatch(() => this.idleAll());
          this.dirty = true;
        }
        break;
      case 'dpick':
        if (this.st === 'draft' && !this.held() && msg.n === this.draft.turn && p.id === this.picker()) D.pick(this.draft, msg.i, p.id);
        this.tellDraft();
        break;
      case 'i':
        if (this.st === 'match' && p.seat >= 0 && !this.held()) this.inMatch(() => this.sim.input(p.seat, msg.d));
        break;
      case 'rec':
        p.shares = msg.on;
        if (this.tape && this.tape.by.has(p.id)) {
          if (msg.by !== 'unknown') this.tape.by.set(p.id, msg.by);
          if (!msg.on) this.forget();
        }
        break;
      case 'k':
        if (msg.p !== undefined && p.conn) this.send(p.conn, '{"t":"k","p":' + msg.p + '}');
        break;
      case 'h':
        if (this.st === 'match' && p.seat >= 0 && !this.held()) this.inMatch(() => this.sim.tap(p.seat, msg.x, msg.at, msg.mv));
        break;
    }
  }

  // One setup choice. Two teams never wear the same crew: step past it.
  choose(k, v) {
    const c = this.cfg;
    if (k === 't1' || k === 't2') {
      const other = k === 't1' ? c.t2 : c.t1;
      const n = TOP[k] + 1;
      if (v === other) v = (v + (v === (c[k] - 1 + n) % n ? n - 1 : 1)) % n;
    }
    if (c[k] === v) return;
    c[k] = v;
    this.dirty = true;
  }

  idleAll() {
    for (let i = 0; i < this.sim.m.seats.length; i++) this.sim.idle(i);
  }

  held() {
    if (this.paused) return true;
    for (const p of this.people.values()) if (p.on) return false;
    return true;
  }

  // ------------------------------------------------------------ draft and match
  go() {
    for (const p of this.people.values()) this.retake(p);
    const list = [...this.people.values()].filter((p) => p.team >= 0).sort((a, b) => a.team - b.team || a.id - b.id);
    this.lineup = list.map((p) => ({ id: p.id, team: p.team, name: p.name, col: p.col }));
    this.sim = null;
    this.paused = false;
    this.squads = null;
    for (const p of this.people.values()) p.seat = -1;
    if (!this.cfg.stars) return this.start();
    this.st = 'draft';
    this.draft = D.fresh(this.cfg.stars === 2);
    this.told = '';
    this.dirty = true;
    this.flush();
    this.tellDraft();
  }

  // Whose pick it is: team-mates take turns, anyone away is passed over. Everyone
  // gets an outfield player of their own first (D.next). 0: the computer.
  picker() {
    const side = D.side(this.draft);
    if (side < 0) return 0;
    return D.next(this.draft, this.lineup.filter((q) => q.team === side && this.people.has(q.id) && this.people.get(q.id).on).map((q) => q.id));
  }

  draftText() {
    return JSON.stringify({ t: 'draft', d: D.pack(this.draft), who: this.picker() });
  }

  tellDraft() {
    if (this.st !== 'draft') return;
    const d = this.draft;
    const key = d.turn + ':' + Math.ceil(d.left) + ':' + (d.hold > 0) + ':' + this.picker();
    if (key === this.told) return;
    this.told = key;
    this.broadcast(this.draftText());
  }

  // own: who plays as whom, from the draft.
  start(squads, own) {
    this.lineup = this.lineup.filter((q) => this.people.has(q.id));
    if (own) {
      for (const q of this.lineup) q.own = own[q.team].indexOf(q.id);
      // Anyone who missed their turns gets one of the others.
      for (const q of this.lineup) if (q.own < 1) q.own = [1, 2, 3].find((s) => !this.lineup.some((k) => k.team === q.team && k.own === s));
    }
    this.squads = squads || null;
    this.draft = null;
    try {
      this.sim = new Sim(this.cfg, this.lineup, squads, this.extra);
    } catch (err) {
      return this.broke(err);
    }
    this.st = 'match';
    this.paused = false;
    this.listen();
    this.lineup.forEach((q, i) => {
      const p = this.people.get(q.id);
      p.seat = i;
      if (!p.on) this.inMatch(() => this.sim.away(i, true));
    });
    if (!this.sim) return;
    const msg = { t: 'start', c: Object.assign({}, this.cfg), seats: this.lineup, you: -1, seeds: this.sim.seeds() };
    if (squads) msg.squads = squads;
    this.startMsg = msg;
    this.dirty = true;
    this.flush();
    for (const p of this.people.values()) if (p.conn) this.send(p.conn, this.startFor(p));
  }

  // ------------------------------------------------------------ match statistics
  // Only when everybody who plays shares them: tools/wave5/online.md. The record goes back to
  // their own devices, which send it on; nothing is kept or sent from here. Whatever goes
  // wrong in this, the match plays on.
  listen() {
    const all = this.lineup;
    const shares = (q) => this.people.has(q.id) && this.people.get(q.id).shares;
    if (!all.length || !all.every(shares)) return;
    try {
      const rec = FS.PlayLog.watch(this.sim.m, {
        matchId: FS.PlayLog.newId(), build: BUILD, source: 'human-playtest', authority: 'server', pairing: null, mode: 'room',
        controls: [0, 1].map((t) => (all.some((q) => q.team === t) ? 'unknown' : 'cpu')),
      });
      if (rec) this.tape = { rec, by: new Map(all.map((q) => [q.id, 'unknown'])), team: new Map(all.map((q) => [q.id, q.team])) };
    } catch (err) {
      this.log('no match statistics: ' + (err && err.stack));
    }
  }

  forget() {
    if (this.tape) this.tape.rec.stop();
    this.tape = null;
  }

  // The match is over, or the captain ended it: to everybody who played and is still here.
  handOut(status) {
    const tape = this.tape;
    if (!tape) return;
    this.forget();
    try {
      const m = tape.rec.record(status);
      m.setup.sides.forEach((s, t) => {
        if (s.control === 'cpu') return;
        const kinds = new Set([...tape.by].filter(([id, by]) => tape.team.get(id) === t && by !== 'unknown').map((q) => q[1]));
        s.control = !kinds.size ? 'unknown' : kinds.size === 1 ? [...kinds][0] : 'mixed';
      });
      const text = JSON.stringify({ t: 'rec', m });
      if (Buffer.byteLength(text) > RECORD) return;
      for (const p of this.people.values()) if (p.conn && tape.by.has(p.id)) this.send(p.conn, text);
    } catch (err) {
      this.log('no match statistics: ' + (err && err.stack));
    }
  }

  startFor(p) {
    return JSON.stringify(Object.assign({}, this.startMsg, { you: p.seat }));
  }

  toLobby() {
    this.handOut('quit');
    this.clear();
    this.flush();
  }

  // Runs something that touches the match. If the match throws, it ends and the room lives on.
  inMatch(fn) {
    if (!this.sim) return;
    try {
      fn();
    } catch (err) {
      this.broke(err);
    }
  }

  broke(err) {
    this.log('the match broke and was ended: ' + (err && err.stack));
    this.clear();
    this.flush();
  }

  // ------------------------------------------------------------ time
  step(dt) {
    this.t += dt;
    const T = this.times;
    for (const [conn, s] of this.conns) {
      if (!s.who) {
        if (this.t - s.opened > T.join) this.drop(conn, 1008);
      } else if (this.t - s.heard > T.dead) this.drop(conn, 1001);
      else if (this.t - s.heard > T.quiet && !s.who.away) {
        s.who.away = true;
        this.presence(s.who);
      } else if (conn.backlog() > STUCK) this.drop(conn, 1008);
    }
    let here = 0;
    const calm = this.st === 'lobby' || this.st === 'result';
    for (const p of this.people.values()) {
      if (calm && !p.conn && p.team >= 0 && this.t - p.gone > T.place) this.yield(p);
      if (p.on) here++;
      else if (!p.conn && !this.seated(p) && this.t - p.gone > T.offline) this.remove(p, true);
    }
    const cap = this.people.get(this.cap);
    if (!cap || (!cap.on && this.t - cap.gone > T.captain)) {
      const id = this.next();
      if (id && id !== this.cap) {
        this.cap = id;
        this.dirty = true;
      }
    }
    this.emptyFor = here ? 0 : this.emptyFor + dt;
    if (this.emptyFor > T.empty && (this.people.size || this.st !== 'lobby')) {
      for (const p of [...this.people.values()]) {
        if (p.conn) this.drop(p.conn, 1001);
        this.remove(p, true);
      }
      this.clear();
    }

    if (this.st === 'draft') this.stepDraft(dt);
    else if (this.st === 'match') this.stepMatch(dt);
    this.flush();
    // Something at least every second, so a phone knows the line is up.
    for (const [conn, s] of this.conns) {
      if (s.who && this.t - s.sent >= 0.9 && conn.backlog() <= SLOW) this.send(conn, '{"t":"k"}');
    }
  }

  stepDraft(dt) {
    const d = this.draft;
    if (!this.held()) {
      D.step(d, Math.min(dt, 0.25), this.picker() ? -1 : D.side(d), this.picker());
      if (D.ready(d)) return this.start(d.squads, d.own);
    }
    this.tellDraft();
  }

  stepMatch(dt) {
    this.inMatch(() => {
      const held = this.held();
      const due = this.sim.advance(dt, held);
      if (this.sim.m.done) {
        this.st = 'result';
        this.paused = false;
        this.final = this.sim.snapshot(false);
        this.broadcast(this.final); // the last one: nobody skips it
        this.handOut('completed');
        this.dirty = true;
      } else if (due) this.broadcast(this.sim.snapshot(held), true);
    });
  }

  // Sends the lobby to everybody, if anything in it changed.
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    const p = [...this.people.values()].map((q) => ({ id: q.id, name: q.name, team: q.team, col: q.col, on: q.on }));
    const playing = this.st === 'match' || this.st === 'draft';
    this.broadcast(JSON.stringify({ t: 'room', st: this.st, cap: this.cap, paused: playing && this.held(), c: this.cfg, p }));
  }
}

module.exports = { Room };
