'use strict';
// Fight Soccer — the family room: the connection to the server (server/PROTOCOL.md)
// and what it says about the room. The screens are in js/lobby.js.
// The socket sits under FS.Net as a joiner's connection, so the two-player code
// that draws snapshots and sends controls works here too.
(function () {
  const FS = window.FS;
  const N = FS.Net;
  const KEY = 'fightsoccer.room';
  const BEAT = 0.4; // seconds between "still here"
  const QUIET = 1.5; // seconds of silence before the trouble note
  const DEAD = 6; // seconds of silence before the socket is given up
  const SLOW_WAIT = 61; // after too many wrong codes

  const Room = (FS.Room = {
    on: false, // joining or in the room
    status: 'off', // off | connecting | in | lost | refused
    why: '', // the server's reason for refusing
    name: '',
    code: '',
    link: false, // the code came with a link and has not been used yet
    key: '',
    id: 0, // our id in the room
    data: null, // the last 'room' message
    in: false, // was in this game and did not leave: a reload goes back
    fresh: false, // starting a game: the server will say its code
    trouble: false,
    retryIn: 0, // seconds until the next try, for the screen
    seen: 0, // the newest snapshot drawn
    hears: null, // this line's server takes our word about recording: a new object for each line
    onRecord: null, // set by js/playtest.js: a match the server has recorded
    onMessage: null, // set by js/main.js
  });

  // The letters and numbers a code is made of: LETTERS in server/rooms.js.
  const LETTERS = 'CDFGHJKMNPQRTVWXY34679';
  // What was typed or pasted, tidied: from a whole link, or a message with one, what is after the #.
  Room.clean = (s) => [...s.slice(s.lastIndexOf('#') + 1).toUpperCase()].filter((c) => /[A-Z0-9]/.test(c)).slice(0, 6).join('');
  Room.isCode = (s) => s.length === 6 && [...s].every((c) => LETTERS.includes(c));

  try {
    const o = JSON.parse(localStorage.getItem(KEY)) || {};
    if (typeof o.name === 'string') Room.name = o.name.slice(0, 12);
    if (typeof o.code === 'string' && Room.isCode(o.code)) Room.code = o.code;
    if (typeof o.key === 'string') Room.key = o.key;
    Room.in = !!(o.in && Room.code && Room.key);
  } catch (e) {
    // nothing saved, or private browsing
  }
  Room.save = function () {
    try {
      localStorage.setItem(KEY, JSON.stringify({ name: Room.name, code: Room.code, key: Room.key, in: Room.in }));
    } catch (e) {
      // private browsing: type it again next time
    }
  };

  let ws = null;
  let gen = 0; // bumped for every socket so an old one's events are ignored
  let tries = 0;
  let timer = null;
  let heard = 0; // clock time of the last message
  let beatAt = 0;
  let ping = 0; // the number waiting for its answer, 0 when none is
  let pings = 0;
  let pingAt = 0;
  let lastTick = 0;
  let retryAt = 0;
  let joined = false; // this attempt has been let in
  const now = () => performance.now();

  function raw(msg) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  }
  const SENDS = ['name', 'team', 'set', 'crew', 'go', 'lobby', 'pause', 'dpick', 'i', 'h', 'k', 'away', 'rec'];
  // The code, as it is shown: KTR 4WP.
  Room.spaced = (c) => [c.slice(0, 3), c.slice(3, 6)].filter(Boolean).join(' ');
  // What FS.Net sends through. A goodbye gives up the seat, so only LEAVE may
  // say it: FS.Net also says it when the page is closed or reloaded.
  const line = {
    open: true,
    send(msg) {
      // the server drops the line on anything else, so the two-player mode's
      // messages stay here ('bye' is Room.leave's alone)
      if (!SENDS.includes(msg.t)) return;
      // any message means 'back', so a hidden page sends no controls
      if (msg.t === 'i' && document.hidden) return;
      if (msg.t === 'i' || msg.t === 'k') msg.a = Room.seen;
      raw(msg);
    },
  };
  Room.send = (msg) => line.send(msg);

  function drop() {
    gen++;
    clearTimeout(timer);
    timer = null;
    retryAt = 0;
    const old = ws;
    ws = null;
    if (old) {
      old.onopen = old.onmessage = old.onclose = old.onerror = null;
      try {
        old.close();
      } catch (e) {
        // already gone
      }
    }
  }

  function again(seconds) {
    drop();
    retryAt = now() + seconds * 1000;
    timer = setTimeout(connect, seconds * 1000);
  }
  function lost() {
    Room.status = 'lost';
    N.stalled = true;
    N.hold = 1;
    again(Math.min(8, 0.5 * Math.pow(2, tries++)));
  }

  function connect() {
    drop();
    const my = gen;
    joined = false;
    if (Room.status !== 'lost') Room.status = 'connecting';
    heard = now();
    let s;
    try {
      s = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    } catch (e) {
      lost();
      return;
    }
    ws = s;
    s.onopen = () => {
      if (my !== gen) return;
      heard = now();
      if (Room.fresh) raw({ t: 'new', v: FS.ROOM_V, name: Room.name });
      // back: by itself, on the key alone, so it never counts as a wrong code
      else raw({ t: 'join', v: FS.ROOM_V, code: Room.code, name: Room.name, key: Room.key, back: Room.in });
    };
    s.onmessage = (e) => {
      if (my !== gen) return;
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch (err) {
        return;
      }
      if (msg) take(msg);
    };
    s.onclose = (e) => {
      if (my !== gen || !Room.on || Room.status === 'refused') return;
      // 4001: the same seat was taken up somewhere else, most likely a second
      // tab. Coming back would only throw that one out, and so on for ever.
      if (e.code === 4001) take({ t: 'no', why: 'elsewhere' });
      else lost();
    };
    // A page that never hears back must not wait for ever.
    timer = setTimeout(() => my === gen && !joined && lost(), 8000);
  }

  function take(msg) {
    heard = now();
    switch (msg.t) {
      case 'hi':
        joined = true;
        clearTimeout(timer);
        tries = 0;
        Room.status = 'in';
        Room.why = '';
        Room.id = msg.id;
        Room.key = String(msg.key || '');
        Room.code = String(msg.code || Room.code);
        Room.in = true;
        Room.fresh = Room.link = false;
        Room.hears = msg.rec === 1 ? {} : null;
        Room.save();
        N.stalled = false;
        N.hold = 0;
        if (document.hidden) raw({ t: 'away' }); // the line came back, the person has not
        break;
      case 'no':
        Room.status = 'refused';
        Room.why = String(msg.why);
        Room.data = null;
        N.stalled = false;
        N.hold = 0;
        if (Room.why === 'slow') again(SLOW_WAIT);
        else {
          drop();
          // Another tab has the seat now, and shares what is stored here.
          if (Room.why !== 'elsewhere') {
            Room.in = false;
            Room.save();
          }
        }
        break;
      case 'room':
        Room.data = msg;
        break;
      case 'rec':
        if (Room.onRecord) Room.onRecord(msg.m);
        return;
      case 'k':
        if (msg.p === ping) { // our own number back: how long a round trip takes
          ping = 0;
          N.rtt = FS.clamp(N.rtt + ((now() - pingAt) / 1000 - N.rtt) * 0.25, 0.01, 0.5);
        }
        return;
    }
    if (Room.onMessage) Room.onMessage(msg);
  }

  // Join with what is in Room.name and Room.code; fresh: start a game instead.
  Room.join = function (fresh) {
    // A link can bring somebody here straight from the full time of a match against the
    // computer: its news must not lie over the room's result.
    if (FS.Workshop) FS.Workshop.note = null;
    Room.on = true;
    Room.fresh = !!fresh;
    if (fresh) Room.in = false;
    Room.status = 'connecting';
    Room.why = '';
    Room.data = null;
    tries = 0;
    lastTick = heard = now();
    N.role = 'guest';
    N.conn = line;
    N.stalled = false;
    N.hold = 0;
    Room.save();
    wake();
    connect();
  };

  Room.leave = function () {
    raw({ t: 'bye' });
    const s = ws;
    ws = null; // close it a moment later, so the goodbye gets out
    if (s) {
      s.onmessage = s.onclose = s.onerror = null;
      setTimeout(() => s.close(), 200);
    }
    drop();
    Room.on = false;
    Room.status = 'off';
    Room.data = null;
    Room.in = false;
    Room.fresh = false;
    Room.trouble = false;
    Room.save();
    N.role = null;
    N.conn = null;
    N.stalled = false;
    N.hold = 0;
    if (lock) lock.release().catch(() => {});
    lock = null;
  };

  // Once a drawn frame, in place of FS.Net.tick.
  Room.tick = function () {
    if (!Room.on) return;
    const t = now();
    if (t - lastTick > 1500) heard = Math.max(heard, t - 500); // this page slept: give the line a moment
    lastTick = t;
    Room.retryIn = retryAt ? Math.max(0, Math.ceil((retryAt - t) / 1000)) : 0;
    if (Room.status === 'refused') return;
    const quiet = (t - heard) / 1000;
    if (Room.status === 'in') {
      if (quiet > DEAD) lost();
      else if (!document.hidden && t - beatAt > BEAT * 1000) { // hidden: we said 'away'
        beatAt = t;
        pingAt = t;
        ping = ++pings;
        Room.send({ t: 'k', p: ping });
      }
    }
    Room.trouble = Room.status === 'lost' || (Room.status === 'in' && quiet > QUIET);
    N.stalled = Room.trouble;
    N.hold = Room.trouble ? 1 : 0;
    N.slow = false;
  };

  // Keeps a phone's screen on while it is in the room, where the browser can
  // (not over plain http on most phones).
  let lock = null;
  function wake() {
    if (!navigator.wakeLock || document.hidden || lock) return;
    navigator.wakeLock.request('screen').then((l) => {
      lock = l;
      l.addEventListener('release', () => (lock = null));
    }, () => {});
  }

  document.addEventListener('visibilitychange', () => {
    if (!Room.on) return;
    if (document.hidden) {
      Room.send({ t: 'away' });
      return;
    }
    wake();
    if (Room.status === 'lost') connect(); // no point waiting out the delay
    else if (Room.status === 'in') {
      heard = now();
      if (ws && ws.readyState === 1) Room.send({ t: 'k' });
      else lost();
    }
  });
  window.addEventListener('pointerdown', () => Room.on && wake());

  // ---- small helpers the screens share
  Room.person = (id) => (Room.data ? Room.data.p.find((q) => q.id === id) : null) || null;
  Room.me = () => Room.person(Room.id);
  Room.isCap = () => !!Room.data && Room.data.cap === Room.id;
  Room.capName = () => {
    const c = Room.data && Room.person(Room.data.cap);
    return c ? c.name : 'THE CAPTAIN';
  };
})();
