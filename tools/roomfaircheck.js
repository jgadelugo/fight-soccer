'use strict';
// Headless check that the family room is fair and that every screen sees the same match.
// Phones are the whole game (tools/headless.js) on a pretend line to one Room with skipped
// time; the server itself, on a port of its own, only where a real socket matters.
//   rules     the setup a game starts with, the same rules for both teams, the limits
//   gates     no Legend, career or crew gets in by any message
//   drafts    who picks, and who plays as whom
//   match     every phone builds the server's match and ends with its score
//   seats     passing between people, coming back, rematches, a new captain
//   controls  keys, thumbs and a pad say the same things on the wire
//   wire      another version, and a changed phone, on a real socket
//   node tools/roomfaircheck.js [part ...]     all of them unless told, about a minute
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const game = require('./headless.js');
const { Room } = require('../server/room');
const { Rooms } = require('../server/rooms');
const { createServer } = require('../server/server');
const { parse } = require('../server/msg');
const sim = require('../server/sim');

const FS = sim.FS;
const root = path.join(__dirname, '..');
const CODE = 'KTRWPQ';
const STEP = 1000 / 30;

let bad = 0;
let checks = 0;
const ok = (yes, what) => {
  checks++;
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
  return !!yes;
};
const json = (v) => JSON.stringify(v === undefined ? null : v);
const same = (a, b, what) => ok(json(a) === json(b), what + ': ' + json(a).slice(0, 250) + ' / ' + json(b).slice(0, 250));
const random = (n) => {
  let s = 1 + ((n * 7919) % 2147483000);
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};
const reseed = (n) => (Math.random = random(n));

// ------------------------------------------------------------------ phones and their line
// One room and the phones on it. Everything sent arrives at the next frame, in order.
function house(o) {
  const h = { t: 0, phones: [], post: [], log: [], made: 0 };
  h.logs = [];
  h.room = new Room(Object.assign({ code: CODE, log: (s) => h.logs.push(s) }, o));
  const deliver = () => {
    while (h.post.length) h.post.shift()();
  };
  h.frames = (n) => {
    for (let i = 0; i < n; i++) {
      h.t += STEP;
      deliver();
      h.room.step(STEP / 1000);
      deliver();
      for (const p of h.phones) if (!p.asleep) p.FS.App.tick(STEP / 1000, h.t);
      if (h.each) h.each();
    }
    deliver();
  };
  h.until = (yes, max) => {
    for (let i = 0; i < max && !yes(); i++) h.frames(1);
    return !!yes();
  };
  // o: { name, store, source, join: false to stay on the title }
  h.phone = (q) => phone(h, q || {});
  return h;
}

// A browser on the family server's page, with js/room.js and js/lobby.js loaded as main.js asks.
function phone(h, o) {
  const name = o.name || 'P' + ++h.made;
  let timers = 0;
  const w = game({
    store: o.store || {},
    source: o.source,
    now: () => h.t,
    browser(win) {
      win.document.body.dataset.room = '1';
      win.document.head.appendChild = (el) => {
        if (!el.src) return;
        const text = fs.readFileSync(path.join(root, el.src), 'utf8');
        vm.runInContext(o.source ? o.source(el.src, text) : text, win, { filename: el.src });
        if (el.onload) el.onload();
      };
      win.location = { search: '', protocol: 'http:', host: 'game.test', origin: 'http://game.test', pathname: '/', hash: '' };
      win.history = { replaceState() {} };
      win.pads = [];
      win.navigator = { getGamepads: () => win.pads };
      win.setTimeout = () => ++timers;
      win.WebSocket = class {
        constructor() {
          const ws = this;
          ws.readyState = 0;
          const conn = (ws.conn = {
            addr: '192.168.1.' + (20 + h.phones.length),
            home: true,
            send: (text) => h.post.push(() => ws.readyState === 1 && ws.onmessage && ws.onmessage({ data: text })),
            backlog: () => 0,
            close: (code) => h.post.push(() => {
              if (ws.readyState === 3) return;
              ws.readyState = 3;
              if (ws.onclose) ws.onclose({ code });
            }),
          });
          h.post.push(() => {
            if (ws.readyState !== 0) return;
            ws.readyState = 1;
            h.room.open(conn);
            if (ws.onopen) ws.onopen();
          });
          win.ws = ws;
        }
        send(text) {
          if (this.readyState !== 1) return;
          h.log.push({ from: name, msg: JSON.parse(text) });
          h.post.push(() => h.room.message(this.conn, text));
        }
        close() {
          if (this.readyState === 3) return;
          this.readyState = 3;
          h.post.push(() => h.room.closed(this.conn));
        }
      };
    },
  });
  vm.runInContext('Math', w).random = random(100 + h.phones.length);
  w.FS.Render.match = () => {};
  w.device = name;
  w.send = (msg) => w.FS.Room.send(msg);
  w.key = (code, down) => w.fire(down ? 'keydown' : 'keyup', { code, key: code, repeat: false, preventDefault() {} });
  w.me = () => h.room.people.get(w.FS.Room.id);
  h.phones.push(w);
  // In by the title's button, as a person who typed the code would be.
  w.enter = () => {
    const b = w.FS.UI.BTN.online;
    w.FS.App.tap(b[0] + b[2] / 2, b[1] + b[3] / 2);
    w.FS.Room.name = name;
    w.FS.Room.code = CODE;
    w.FS.Room.join();
    h.frames(4);
    return w;
  };
  // The line goes without a goodbye; the page finds its own way back.
  w.cut = () => {
    w.ws.readyState = 3;
    h.room.closed(w.ws.conn);
    if (w.ws.onclose) w.ws.onclose({ code: 1006 });
    w.asleep = true;
  };
  w.wake = () => {
    w.asleep = false;
    w.FS.Room.join();
    h.frames(6);
  };
  if (o.join !== false) w.enter();
  return w;
}

// Everything about a match that both ends build for themselves, and that decides how it plays.
function built(m) {
  return {
    venue: m.venueKey, size: m.size, duration: m.duration, ending: m.ending, items: m.itemKeys,
    fights: [m.fightStyle, m.wideZones], replay: m.replays, stars: m.stars,
    teams: m.teams.map((t) => [t.human, t.def.name, t.def.full, t.def.c1, t.def.c2, t.def.shorts, t.def.gk]),
    players: m.players.map((p) => [p.team, p.role, p.name, p.num, p.look.id || null, p.look.ovr || null, p.look.stats || null, p.look.look || null, p.look.skin, p.look.hair, p.sig ? [p.sig.k, p.sig.name] : null, p.perk, p.seed, p.look.legend || false, p.mv || null]),
    seats: m.seats.map((s) => [s.i, s.team, s.name, s.col, s.own]),
  };
}
const theirs = (w) => w.FS.App.match;
const ended = (m) => ({ done: m.done, score: m.score, winner: m.winner, pens: m.pens ? m.pens.n : null, stats: m.stats });

// What each of these screens shows must be what the server has.
function agree(h, phones, what) {
  const m = h.room.sim.m;
  const want = json(built(m));
  for (const w of phones) ok(json(built(theirs(w))) === want, what + ': ' + w.device + ' built another match ' + firstDiff(built(theirs(w)), built(m)));
}
function firstDiff(a, b, at = '') {
  if (json(a) === json(b)) return '';
  if (!a || !b || typeof a !== 'object') return at + ': ' + json(a) + ' / ' + json(b);
  for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) {
    const d = firstDiff(a[k], b[k], at + '.' + k);
    if (d) return d;
  }
  return '';
}

// Hands on keys: each phone runs, shoots, passes and punches as it pleases.
function mash(phones, seed) {
  const r = random(seed);
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'ShiftLeft'];
  return () => {
    for (const w of phones) {
      if (r() < 0.2) w.key(keys[Math.floor(r() * keys.length)], r() < 0.55);
    }
  };
}
// Nobody sits on the same player as somebody else, and keepers are nobody's.
function seatsSound(h, what) {
  const m = h.room.sim && h.room.sim.m;
  if (!m) return;
  const held = m.seats.map((s) => s.ctrl).filter(Boolean);
  ok(new Set(held).size === held.length && held.every((p) => p.role !== 'gk'), what + ': two people on one player, or a keeper');
}

// Full time, with this score.
function finish(h, a, b) {
  const m = h.room.sim.m;
  h.room.paused = false;
  h.until(() => !h.room.sim || (m.phase === 'play' && !m.fight && !m.magic), 600);
  m.score = [a, b];
  m.golden = false;
  m.half = 2;
  m.clock = 0.2;
  return h.until(() => h.room.st === 'result', 900);
}
function lobby(h, cap) {
  cap.send({ t: 'lobby' });
  h.frames(4);
}
const set = (h, cap, k, v) => {
  cap.send({ t: 'set', k, v });
  h.frames(2);
};
const onTeam = (h, t) => [...h.room.people.values()].filter((p) => p.team === t).length;

// ------------------------------------------------------------------ rules
function rules() {
  const h = house();
  const w = h.phone({ join: false });
  const page = w.FS.App.cfg;
  const room = h.room.cfg;
  for (const k of Object.keys(room)) if (k !== 'mode') same(room[k], page[k], 'a new game and a new page: ' + k);
  same(Object.keys(room).sort(), Object.keys(page).sort(), 'the same setup fields');
  same([sim.TOP.stars, sim.PLAYERS, w.FS.UI.PLAYERS.length, w.FS.UI.DRAFTS.length], [2, 3, 3, 4], 'the room stops short of the Legends draft');
  ok(!FS.Legends && !FS.Career && !FS.Crew && !FS.Moves && !FS.Chemistry, 'the server does not even load Legends, careers, crews or moves');

  // One person against the computer, and three against two: nobody's team has rules of its own.
  reseed(2);
  w.enter();
  const two = h.phone();
  set(h, w, 'diff', 2);
  w.send({ t: 'go' });
  h.frames(4);
  const m = h.room.sim.m;
  same([m.teams[0].human, m.teams[1].human], [0, 1], 'both teams have a person');
  same(m.teams.map((t) => m.speedOf(Object.assign({}, m.players[t.idx * 4 + 2], { eff: {}, perk: {}, charging: false, trick: 0, dizzy: 0, slowT: 0, mvK: 0 }), 0)).map(Math.round), [212, 212], 'a team with a person gets no help from the CPU level');
  lobby(h, w);
  two.send({ t: 'team', team: -1 });
  h.frames(2);
  w.send({ t: 'go' });
  h.frames(4);
  same(h.room.sim.m.teams.map((t) => t.human), [0, null], 'a team without people is the CPU');
}

// ------------------------------------------------------------------ the door
function door() {
  reseed(3);
  const h = house();
  const all = [];
  const where = [];
  for (let i = 0; i < 8; i++) {
    all.push(h.phone());
    where.push(all[i].me().team);
  }
  same(where, [0, 1, 0, 1, 0, 1, -1, -1], 'the smaller team first, three a team, then watching');
  const nine = h.phone();
  same([nine.FS.Room.status, nine.FS.Room.why, h.room.people.size], ['refused', 'full', 8], 'the ninth is told the game is full');
  all[6].send({ t: 'team', team: 0 });
  h.frames(3);
  same([all[6].me().team, onTeam(h, 0), onTeam(h, 1)], [-1, 3, 3], 'no fourth player on a team');
  all[1].send({ t: 'team', team: -1 });
  h.frames(3);
  all[6].send({ t: 'team', team: 1 });
  h.frames(3);
  same([all[6].me().team, onTeam(h, 1)], [1, 3], 'a freed place can be taken');
  all[0].send({ t: 'go' });
  h.frames(4);
  same([h.room.sim.m.seats.length, h.room.sim.m.size > 1], [6, true], 'six seats on a bigger pitch');
  same(all[1].FS.App.match.net.seat, -1, 'a watcher has no seat');
  agree(h, all, 'six playing, two watching');

  // Three games at once, and no fourth.
  const rooms = new Rooms({ log: () => {} });
  const knock = (addr) => {
    const c = { addr, home: true, said: [], code: null, send: (t) => c.said.push(JSON.parse(t)), backlog: () => 0, close: (code) => (c.code = code) };
    rooms.open(c);
    rooms.message(c, json({ t: 'new', v: sim.FS.ROOM_V, name: 'X' }));
    return c.said[0];
  };
  same([knock('a').t, knock('b').t, knock('c').t], ['hi', 'hi', 'hi'], 'three games');
  same(knock('d'), { t: 'no', why: 'busy' }, 'and no fourth');
}

// ------------------------------------------------------------------ gates
function gates() {
  reseed(4);
  // Each message alone on a fresh game: dropped with its sender, or read without the extra.
  const carry = { legend: { n: 'X', stats: { spd: 99 } }, career: { id: 'x' }, crew: { v: 1 }, squads: [[100, 1, 2, 3], [101, 4, 5, 6]], c: { stars: 3 }, l: ['L1', 'L2'] };
  const shut = [
    { t: 'set', k: 'stars', v: 3 }, { t: 'set', k: 'stars', v: 4 }, { t: 'set', k: 'mode', v: 1 }, { t: 'set', k: 'squads', v: 0 }, { t: 'set', k: 'legend', v: 1 },
    { t: 'set', k: '__proto__', v: 0 }, { t: 'dpick', i: 100, n: 0 }, { t: 'dpick', i: 101, n: 0 }, { t: 'dpick', i: FS.STARS.length, n: 0 },
    { t: 'legend', c: 'L1' }, { t: 'cfg', c: { stars: 3 } }, { t: 'start', c: { stars: 3 } }, { t: 's' }, { t: 'hello', v: 18 }, { t: 'draft', d: {} }, { t: 'crew', d: 2 }, { t: 'team', team: 2 },
  ];
  for (const msg of shut) ok(parse(json(msg)) === null, 'not a message of the room: ' + json(msg));
  for (const msg of [{ t: 'go' }, { t: 'lobby' }, { t: 'name', name: 'A' }, { t: 'team', team: 1 }, { t: 'crew', d: 1 }, { t: 'pause' }, { t: 'dpick', i: 1, n: 0 }, { t: 'i', d: [0, 0, 0, 0, null, -1] }, { t: 'h', x: 1, at: 1 }, { t: 'k' }, { t: 'join', v: 8, code: CODE, name: 'A', key: '' }, { t: 'set', k: 'stars', v: 2 }]) {
    const read = parse(json(Object.assign({}, msg, carry, { c: msg.k ? undefined : carry.c })));
    ok(read && !Object.keys(carry).some((k) => k in read), 'the extra does not come through with ' + msg.t);
  }

  const h = house();
  const a = h.phone();
  const b = h.phone();
  // Through the door: the sender of nonsense is put out, and nothing changed.
  const before = json(h.room.cfg);
  b.ws.send(json({ t: 'set', k: 'stars', v: 3 }));
  h.frames(3);
  same([json(h.room.cfg), h.room.conns.has(b.ws.conn)], [before, false], 'a Legends draft cannot be chosen');
  a.ws.send(json(Object.assign({ t: 'go' }, carry)));
  h.frames(4);
  const m = h.room.sim.m;
  ok(!h.room.squads && !m.stars && m.players.every((p) => !p.look.legend && !p.mv && !p.sig), 'go with a squad and a Legend on it: the street crews walk out');
  ok(Object.keys(h.room.startMsg).every((k) => ['t', 'c', 'seats', 'you', 'seeds', 'squads'].includes(k)) && h.room.startMsg.c.stars === 0, 'and start says nothing of it');
  // Every star in every draft the room has: never a Legend's number.
  for (const stars of [1, 2]) {
    lobby(h, a);
    set(h, a, 'stars', stars);
    a.send({ t: 'go' });
    h.until(() => h.room.draft && h.room.draft.hold <= 0, 200);
    for (const i of [sim.FS.LEGEND, sim.FS.LEGEND + 1]) ok(!sim.FS.Draft.can(h.room.draft, i), 'a Legend cannot be picked, draft ' + stars);
    h.until(() => {
      if (h.room.draft) h.room.draft.left = 0;
      return h.room.st === 'match';
    }, 900);
    ok(h.room.squads.every((s) => s.every((i) => Number.isInteger(i) && i >= 0 && i < FS.STARS.length)), 'draft ' + stars + ': only stars');
    ok(h.room.sim.m.players.every((p) => !p.look.legend && !p.mv), 'draft ' + stars + ': no Legend, no switched move on the pitch');
    agree(h, [a], 'draft ' + stars);
  }
}

// ------------------------------------------------------------------ drafts
function drafts() {
  for (const stars of [1, 2]) {
    const what = stars === 1 ? 'star draft' : 'cash draft';
    reseed(5 + stars);
    const h = house();
    const cap = h.phone();
    const rest = [1, 2, 3, 4].map(() => h.phone());
    const all = [cap].concat(rest);
    const watch = h.phone();
    watch.send({ t: 'team', team: -1 });
    h.frames(3);
    set(h, cap, 'stars', stars);
    cap.send({ t: 'go' });
    h.frames(8);
    same(h.room.st, 'draft', what);
    const id = (w) => w.FS.Room.id;
    const picked = [];
    let wrong = false;
    for (let n = 0; n < 2000 && h.room.st === 'draft'; n++) {
      const d = h.room.draft;
      if (d.hold > 0 || sim.FS.Draft.side(d) < 0) {
        h.frames(1);
        continue;
      }
      const who = h.room.picker();
      const side = sim.FS.Draft.side(d);
      const turn = d.turn;
      // Everybody else tries first, with the right number: nothing happens.
      for (const w of all.concat(watch)) {
        if (id(w) === who) continue;
        w.send({ t: 'dpick', i: sim.FS.Draft.any(d), n: turn });
      }
      h.frames(2);
      if (d.turn !== turn) wrong = true;
      const hand = all.find((w) => id(w) === who);
      ok(!!hand && hand.me().team === side, what + ': the picker is on the team whose turn it is');
      same(hand.FS.App.draftView().mine, [side], what + ': only their screen picks');
      ok(all.filter((w) => w !== hand).every((w) => !w.FS.App.draftView().mine.length), what + ': nobody else’s does');
      hand.send({ t: 'dpick', i: sim.FS.Draft.any(d), n: turn + 1 }); // not this pick
      h.frames(2);
      if (d.turn !== turn) wrong = true;
      for (const w of all.concat(watch)) same([w.FS.App.draft.turn, w.FS.App.draft.squads, w.FS.App.draft.own, w.FS.App.draft.cash], [d.turn, d.squads, d.own, d.cash], what + ': ' + w.device + ' sees the draft');
      hand.send({ t: 'dpick', i: sim.FS.Draft.any(d), n: turn });
      h.frames(2);
      same(d.turn, turn + 1, what + ': their own pick counts');
      picked.push(who);
    }
    ok(!wrong, what + ': only the person whose turn it is picks, and only for this turn');
    h.until(() => h.room.st === 'match', 300);
    h.frames(4);
    const m = h.room.sim.m;
    for (let t = 0; t < 2; t++) {
      const mine = m.seats.filter((s) => s.team === t);
      const own = mine.map((s) => s.own);
      ok(own.every((s) => s > t * 4 && s < t * 4 + 4) && new Set(own).size === own.length, what + ': everybody has an outfield player of their own, team ' + t + ' ' + own);
      ok(picked.filter((q) => h.room.lineup.some((k) => k.id === q && k.team === t)).length === 4, what + ': four picks a team');
    }
    if (stars === 2) ok(m.teams.every((t) => t.def.players.reduce((a, p) => a + p.price, 0) <= sim.FS.Draft.fresh(true).cash), what + ': both teams within the same purse');
    agree(h, all.concat(watch), what);
  }
}

// ------------------------------------------------------------------ the match
function match() {
  reseed(10);
  const h = house();
  const a = h.phone({ name: 'ANA' });
  const b = h.phone({ name: 'BEA' });
  const c = h.phone({ name: 'CAT' });
  const d = h.phone({ name: 'DAN' });
  const watch = h.phone({ name: 'EVE' });
  watch.send({ t: 'team', team: -1 });
  h.frames(3);
  set(h, a, 'fight', 3);
  set(h, a, 'items', (1 << sim.FS.ITEM_KEYS.length) - 1);
  set(h, a, 'venue', 2);
  set(h, a, 'len', 0);
  set(h, a, 'end', 1); // penalties
  a.send({ t: 'go' });
  h.frames(4);
  const players = [a, b, c, d];
  agree(h, players.concat(watch), 'kick-off');
  same(players.map((w) => theirs(w).net.seat).sort(), [0, 1, 2, 3], 'a seat each');

  const hands = mash(players, 11);
  h.each = () => {
    hands();
    seatsSound(h, 'playing');
  };
  h.frames(400);
  const late = h.phone({ name: 'FIN' });
  agree(h, [late], 'joined late');
  same(theirs(late).net.seat, -1, 'joined late: watches');
  const seat = b.me().seat;
  b.cut();
  h.frames(60);
  same([h.room.sim.m.seats[seat].away, h.room.people.get(b.FS.Room.id).seat], [true, seat], 'a lost line: the computer plays that seat, which is kept');
  b.wake();
  same([b.FS.Room.status, theirs(b).net.seat, h.room.sim.m.seats[seat].away, h.room.people.size], ['in', seat, false, 6], 'back with the key: the same seat, nobody new');
  agree(h, [b], 'came back');
  c.send({ t: 'away' });
  c.asleep = true;
  h.frames(10);
  ok(h.room.sim.m.seats[c.me().seat].away, 'a hidden page: away');
  c.asleep = false;
  h.frames(10);
  ok(!h.room.sim.m.seats[c.me().seat].away, 'and back');
  h.frames(400);
  h.each = null;
  for (const w of players) for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'ShiftLeft']) w.key(k, false);

  const everyone = players.concat(watch, late);
  // Level at full time: penalties, with everybody tapping.
  const m = h.room.sim.m;
  let n = 0;
  h.each = () => {
    if (++n % 9 === 0) for (const w of players) w.key('KeyJ', (n / 9) % 2 === 1);
  };
  h.until(() => m.phase === 'play' && !m.fight && !m.magic, 900);
  m.score = [1, 1];
  m.half = 2;
  m.clock = 0.2;
  ok(h.until(() => !!m.pens, 900), 'level at full time: a shootout');
  h.frames(90);
  agree(h, everyone, 'in the shootout');
  for (const w of everyone) same(theirs(w).pens && theirs(w).pens.n, m.pens.n, w.device + ' sees the shootout');
  // Three scored and three missed already, so that it is over in a kick or two.
  Object.assign(m.pens, { n: [3, 0], m: [[1, 1, 1], [0, 0, 0]] });
  ok(h.until(() => h.room.st === 'result', 30 * 90), 'the shootout ends');
  h.each = null;
  h.frames(8);
  ok(!!m.pens && m.winner >= 0, 'decided on penalties: ' + json(ended(m)));
  for (const w of everyone) {
    same(w.FS.App.state, 'result', w.device + ' is on the result screen');
    same(ended(theirs(w)), ended(m), w.device + ' ends with the server’s score, winner, penalties and figures');
  }
  // After the whistle: a phone that lost the line, and one that was never here.
  d.cut();
  h.frames(30);
  d.wake();
  const after = h.phone({ name: 'GUS' });
  h.frames(8);
  for (const w of [d, after]) {
    same(w.FS.App.state, 'result', w.device + ' comes to the result screen');
    same(ended(theirs(w)), ended(m), w.device + ' sees the same result afterwards');
  }
  agree(h, [d, after], 'after the whistle');
  same(h.logs, [], 'the match never broke');

  // The comparison can fail: a phone whose game is a little different is found out.
  reseed(12);
  const g = house();
  g.phone();
  const odd = g.phone({ source: (f, text) => (f === 'js/main.js' ? text.replace('own: q.own, remote: true', 'remote: true') : f === 'js/data.js' ? text.replace("n: '", "n: 'X") : text) });
  set(g, g.phones[0], 'stars', 1);
  g.phones[0].send({ t: 'go' });
  g.until(() => {
    if (g.room.draft) g.room.draft.left = 0;
    return g.room.st === 'match';
  }, 900);
  g.frames(4);
  ok(json(built(theirs(odd))) !== json(built(g.room.sim.m)) && json(built(theirs(g.phones[0]))) === json(built(g.room.sim.m)), 'a changed phone is noticed');
}

// ------------------------------------------------------------------ seats
function seats() {
  reseed(20);
  const h = house();
  const a = h.phone({ name: 'ANA' });
  const b = h.phone({ name: 'BEA' });
  const c = h.phone({ name: 'CAT' });
  const d = h.phone({ name: 'DAN' });
  c.send({ t: 'team', team: 0 });
  d.send({ t: 'team', team: 0 });
  h.frames(3);
  same([onTeam(h, 0), onTeam(h, 1)], [3, 1], 'three against one');
  a.send({ t: 'go' });
  h.frames(4);
  // Three people, three outfield players: SWITCH has nobody free, so it is a call.
  const m = h.room.sim.m;
  h.until(() => m.phase === 'play', 300);
  const mine = m.seats.filter((s) => s.team === 0);
  const who = (w) => m.seats[w.me().seat];
  ok(mine.every((s) => s.ctrl), 'all three have a player');
  m.ball.owner = who(a).ctrl;
  const park = () => {
    for (const p of m.players) if (p.team === 1) Object.assign(p, { x: 60, y: 40, vx: 0, vy: 0, stamina: 0, cdPunch: 9, cdSlide: 9 });
  };
  park();
  h.frames(3);
  b.key('KeyK', true);
  h.frames(1);
  b.key('KeyK', false);
  h.frames(1);
  c.key('KeyK', true);
  h.frames(3);
  c.key('KeyK', false);
  h.frames(2);
  ok(who(c).callT > m.time, 'asking for the ball with no free player calls for it');
  ok(theirs(a).seats[who(c).i].callT > theirs(a).time, 'and the others see the call');
  m.ball.owner = who(a).ctrl;
  park();
  const caller = who(c).ctrl;
  a.key('KeyK', true);
  h.until(() => !m.ball.owner || m.ball.owner !== who(a).ctrl, 10);
  a.key('KeyK', false);
  same(m.ball.passTo ? m.players.indexOf(m.ball.passTo) : m.players.indexOf(m.ball.owner), m.players.indexOf(caller), 'a pass with no direction goes to the one who called');
  h.each = () => seatsSound(h, 'after the pass');
  h.frames(90);
  h.each = null;
  seatsSound(h, 'three people');

  // Rematch: the same seats unless somebody chose otherwise between.
  finish(h, 2, 0);
  h.frames(4);
  const teams = () => h.room.lineup.map((q) => [q.name, q.team]).sort();
  const first = teams();
  a.send({ t: 'go' });
  h.frames(6);
  same(teams(), first, 'rematch: everybody where they were');
  agree(h, [a, b, c, d], 'rematch');
  finish(h, 0, 1);
  d.send({ t: 'team', team: 1 });
  h.frames(3);
  b.send({ t: 'set', k: 'len', v: 2 }); // not the captain
  a.send({ t: 'go' });
  h.frames(6);
  same(teams(), [['ANA', 0], ['BEA', 1], ['CAT', 0], ['DAN', 1]], 'rematch: a new side is taken');
  same(h.room.cfg.len, 1, 'only the captain sets up');
  agree(h, [a, b, c, d], 'rematch with a new side');

  // Somebody who is not the captain cannot send everyone back.
  b.send({ t: 'lobby' });
  h.frames(3);
  same(h.room.st, 'match', 'only the captain ends the match');
  a.cut();
  h.frames(30 * 11);
  same(h.room.cap, b.FS.Room.id, 'the captain is gone: the next one takes over');
  ok(b.FS.Room.isCap(), 'and knows it');
  b.send({ t: 'lobby' });
  h.frames(4);
  same([h.room.st, b.FS.App.state, c.FS.App.state], ['lobby', 'room', 'room'], 'the new captain brings everyone to the lobby');
  a.wake();
  same([a.me().team, a.FS.Room.isCap(), h.room.people.size], [0, false, 4], 'the old captain is back in the old place, as a player');
  // Leaving on purpose gives the seat up: nobody else's moves.
  b.send({ t: 'go' });
  h.frames(6);
  const seat = c.me().seat;
  d.FS.App.toTitle();
  h.frames(30);
  same([c.me().seat, c.FS.App.match.net.seat, h.room.people.size], [seat, seat, 3], 'a goodbye moves nobody else');
}

// ------------------------------------------------------------------ controls
function controls() {
  reseed(30);
  const h = house();
  const a = h.phone();
  const b = h.phone();
  a.send({ t: 'go' });
  h.frames(10);
  const said = (w, act, undo) => {
    h.frames(6);
    h.log.length = 0;
    act();
    h.frames(6);
    const got = h.log.filter((q) => q.from === w.device && q.msg.t === 'i').map((q) => q.msg);
    undo();
    h.frames(6);
    return got;
  };
  const inp = () => h.room.sim.m.seats[a.me().seat].inp;
  let server;
  const look = (w, act, undo) => said(w, () => {
    act();
    h.frames(3);
    const i = inp();
    server = [i.mx, i.my, i.shoot, i.sprint];
  }, undo);
  const pad = (axes, down) => [{ connected: true, axes, buttons: Array.from({ length: 16 }, (q, i) => ({ pressed: down.includes(i) })) }];
  const ways = {
    keys: [() => ['KeyD', 'KeyJ', 'ShiftLeft'].forEach((k) => a.key(k, true)), () => ['KeyD', 'KeyJ', 'ShiftLeft'].forEach((k) => a.key(k, false))],
    'arrows and keys': [() => ['ArrowRight', 'KeyJ', 'ShiftLeft'].forEach((k) => a.key(k, true)), () => ['ArrowRight', 'KeyJ', 'ShiftLeft'].forEach((k) => a.key(k, false))],
    pad: [() => (a.pads = pad([1, 0], [2, 5])), () => (a.pads = [])],
    touch: [
      () => {
        const T = a.FS.Touch;
        Object.assign(T, { on: true, mx: 1, my: 0, sprint: true });
        T.held.shoot = T.edge.shoot = true;
      },
      () => {
        const T = a.FS.Touch;
        Object.assign(T, { on: false, mx: 0, my: 0, sprint: false, aim: null });
        T.held.shoot = false;
      },
    ],
  };
  const seen = {};
  for (const [name, [on, off]] of Object.entries(ways)) {
    const got = look(a, on, off);
    ok(got.length > 0 && got.every((q) => json(Object.keys(q).sort()) === '["a","d","t"]' && q.d.length === 6), name + ': the wire has t, d and a');
    ok(got.some((q) => q.d[0] === 1 && q.d[1] === 0 && q.d[2] === 17), name + ': right, shooting and running: ' + json(got.map((q) => q.d)));
    seen[name] = server;
  }
  for (const name of Object.keys(ways)) same(seen[name], [1, 0, true, true], name + ': the server has the same controls');
  // A diagonal is no faster than straight, whatever a changed phone says.
  b.ws.send(json({ t: 'i', d: [1, 1, 16, 0, null, -1] }));
  h.frames(1);
  const i = h.room.sim.m.seats[b.me().seat].inp;
  ok(Math.hypot(i.mx, i.my) <= 1.02, 'a changed phone’s diagonal is cut to a full stick: ' + [i.mx, i.my]);
  const honest = parse(json({ t: 'i', d: [0.71, 0.71, 0, 0, null, -1] }));
  same(honest.d.slice(0, 2), [0.71, 0.71], 'a real diagonal is left as sent');
  same(parse(json({ t: 'i', d: [-9, 0, 0, 0, 5, 99] })).d, [-1, 0, 0, 0, 1, 10], 'wild numbers are cut down');
}

// ------------------------------------------------------------------ a real socket
async function wire() {
  reseed(40);
  const app = createServer({ code: CODE, port: 0, log: () => {} });
  const port = await app.listen();
  const open = (msg) => new Promise((resolve) => {
    const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws', { headers: { origin: 'http://127.0.0.1:' + port } });
    const said = [];
    const done = () => {
      clearTimeout(timer);
      resolve({ said, ws });
    };
    const timer = setTimeout(done, 1500);
    ws.onopen = () => ws.send(json(msg));
    ws.onmessage = (e) => {
      said.push(JSON.parse(e.data));
      if (said[said.length - 1].t === 'no') ws.onclose = done;
      else done();
    };
    ws.onerror = () => {};
    ws.onclose = done;
  });
  const V = sim.FS.ROOM_V;
  same(V, 8, 'the protocol version has not moved');
  for (const v of [V - 1, V + 1]) {
    for (const msg of [{ t: 'new', v, name: 'A' }, { t: 'join', v, code: CODE, name: 'A', key: '' }]) {
      same((await open(msg)).said, [{ t: 'no', why: 'version' }], msg.t + ' from version ' + v);
    }
  }
  const good = await open({ t: 'join', v: V, code: CODE, name: 'A', key: '', career: { id: 'x' } });
  same(good.said[0] && good.said[0].t, 'hi', 'the right version is let in');
  good.ws.close();
  await app.close();
  // And what an old page does about it.
  const h = house();
  const old = h.phone({ source: (f, text) => (f === 'js/core.js' ? text.replace('FS.ROOM_V = ' + V, 'FS.ROOM_V = ' + (V - 1)) : text) });
  same([old.FS.Room.status, old.FS.Room.why, h.room.people.size], ['refused', 'version', 0], 'an old page is told to reload, and takes no place');
}

async function main() {
  const PARTS = { rules, door, gates, drafts, match, seats, controls, wire };
  const want = process.argv.slice(2);
  const t0 = Date.now();
  for (const name of want.length ? want : Object.keys(PARTS)) {
    const n = bad;
    try {
      await PARTS[name]();
    } catch (e) {
      ok(false, name + ' threw: ' + (e && e.stack));
    }
    console.log((bad === n ? 'ok    ' : 'FAIL  ') + name);
  }
  console.log(checks + ' checks in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
}

module.exports = { house }; // tools/friendlycheck.js borrows the phones
if (require.main === module) main();
