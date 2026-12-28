'use strict';
// Headless check that a game among friends wins nothing. Devices with a made-up career,
// shelf, album and ladder play every kind of friendly game, and what they have stored must
// be, byte for byte, what it was. Every write is watched by its key.
//   friendlies  a Bring Your Crew challenge: mirror, Level Field, Classic against Rookie,
//               penalties, rematch, return, quitting, reloading
//   keyboard    two players on one keyboard, with every kind of draft
//   online      two devices, the street crews and a Legends draft
//   room        a family match
//   leftovers   leaving a boss or a career match, then playing with others
//   counts      and the other way round: a win against the computer still counts
//   node tools/friendlycheck.js [part ...]     all of them unless told, about a minute
const game = require('./headless.js');
const peerkit = require('./peerkit.js');
const { house } = require('./roomfaircheck.js');

const TAPS = 'fightSoccerTapFix'; // how late this screen's taps are: the device's, not a career's
const SEAT = 'fightsoccer.room'; // the name, code and seat key of the family room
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
Math.random = random(1); // the family server's

// ------------------------------------------------------------------ somebody's device
const w0 = game();
const fx = require('./fairfixture.js')(w0.FS);
const cx = require('./crewfixture.js')(w0.FS);
const L0 = w0.FS.Legends;

// Two careers, a shelf of Legends, a ladder half climbed, an album and a setup.
function things() {
  const mem = Object.assign(cx.store('barcelona', 'classic'), fx.shelf(['veteran', 'loaded', 'rookie']));
  const shelf = JSON.parse(mem['fightsoccer.legends']);
  Object.assign(shelf, { beaten: ['salsa'], accs: ['patch'], streak: 2, best: 4 });
  mem['fightsoccer.legends'] = JSON.stringify(L0.cleanStore(shelf));
  const box = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = v), removeItem: (k) => delete mem[k] };
  w0.FS.Collection.open(box).add('cxbcn', [{ id: 'oscar', level: 7 }], null, []);
  mem['fightsoccer.practice'] = '{"best":7}';
  mem['fightsoccer.setup'] = '{"v":3,"items":3,"replay":0,"end":1,"side":0}';
  return mem;
}

// The device's storage, with every write and removal noted by key.
function watched(mem) {
  const writes = [];
  const store = new Proxy(mem, {
    set(t, k, v) {
      writes.push(k);
      t[k] = v;
      return true;
    },
    deleteProperty(t, k) {
      writes.push(k);
      delete t[k];
      return true;
    },
  });
  let before = null;
  return {
    mem,
    store,
    writes,
    // From here on, nothing may change.
    mark() {
      before = Object.assign({}, mem);
      writes.length = 0;
    },
    // Nothing but how late the taps are (and, in the family room, the seat).
    untouched(what, also) {
      const free = [TAPS].concat(also || []);
      const wrote = [...new Set(writes)].filter((k) => !free.includes(k));
      same(wrote, [], what + ': written to');
      const keys = [...new Set(Object.keys(before).concat(Object.keys(mem)))].filter((k) => !free.includes(k));
      same(keys.filter((k) => before[k] !== mem[k]), [], what + ': changed');
    },
  };
}

// Notes every way a match can give a career, the shelf or the ladder something.
function spy(w) {
  const calls = (w.calls = []);
  const wrap = (o, k, name, when) => {
    const real = o[k];
    o[k] = function (...a) {
      const got = real.apply(this, a);
      if (!when || when(got)) calls.push(name);
      return got;
    };
  };
  const { FS } = w;
  wrap(FS.Workshop, 'count', 'a run of wins counted', (got) => !!got);
  wrap(FS.Ladder, 'ended', 'a boss settled', (got) => !!got);
  wrap(FS.Legends, 'save', 'the shelf saved');
  wrap(FS.Legends, 'keepPower', 'a power kept');
  wrap(FS.Legends, 'result', 'a result recorded');
}
// The career's three doors, put in as the file is read: js/road.js keeps what it makes.
const DOORS = `;(function () {
  const C = window.FS.Career, make = C.create;
  C.create = (o) => {
    const c = make(o);
    for (const k of ['begin', 'finish', 'quit']) {
      const real = c[k];
      c[k] = (...a) => ((window.career = window.career || []).push(k), real.apply(c, a));
    }
    return c;
  };
})();`;
let change = (f, text) => text; // part 'broken' below
const source = (f, text) => change(f, f === 'js/career.js' ? text + DOORS : text);

// A page that is not the family server's: the title, and every mode behind it.
function device(box, o) {
  o = o || {};
  let clock = 0;
  const w = game({
    store: box.store, source, now: () => clock,
    browser(win) {
      win.location = { search: '', protocol: 'https:', origin: 'https://soccer.test', pathname: '/', hash: o.hash || '' };
      win.history = { replaceState() {} };
      win.navigator = {};
      const tab = o.tab || {};
      win.sessionStorage = { getItem: (k) => (k in tab ? tab[k] : null), setItem: (k, v) => (tab[k] = String(v)), removeItem: (k) => delete tab[k] };
    },
  });
  w.FS.Render.match = () => {};
  w.frames = (n) => {
    for (let i = 0; i < n; i++) w.FS.App.tick(1 / 30, (clock += STEP));
  };
  spy(w);
  w.frames(2);
  return w;
}
const key = (w, step, code) => {
  for (const e of ['keydown', 'keyup']) {
    w.fire(e, { code, key: code, repeat: false, preventDefault() {} });
    step(1);
  }
};

// Every career, album and shelf screen once: what only looking writes is written now.
function look(w, step) {
  const { FS } = w;
  for (const slot of ['classic', 'rookie']) {
    FS.Road.open(slot);
    step(6);
  }
  FS.Workshop.open();
  step(6);
  FS.App.toTitle();
  step(3);
}

// Full time, with this score, and on until the screen leaves the match.
function fullTime(w, step, a, b, until) {
  const m = w.FS.App.match;
  for (let i = 0; i < 600 && (m.phase !== 'play' || m.fight || m.magic); i++) {
    m.skipReplay();
    step(1);
  }
  Object.assign(m, { score: [a, b], golden: false, half: 2, clock: 0.2 });
  for (let i = 0; i < 30 * 200 && !(until ? until() : w.FS.App.state !== 'match'); i++) {
    m.skipReplay();
    step(1);
  }
  step(3);
  return m;
}
// A draft that runs itself: the clock picks for whoever is waited for.
function draft(w, step) {
  for (let i = 0; i < 2000 && w.FS.App.state === 'draft'; i++) {
    Object.assign(w.FS.App.draft, { hold: 0, left: 0, think: 0 });
    step(1);
  }
}

// ------------------------------------------------------------------ friendlies
const squadOf = (m) => m.players.map((p) => [p.name, p.look.ovr, p.look.stats, p.sig && p.sig.name, p.perk, p.mv ? p.mv.id : null]);
function friendlies() {
  const box = watched(things());
  const tab = {};
  let w = device(box, { tab });
  const step = (n) => w.frames(n);
  look(w, step);
  box.mark();
  w.calls.length = 0;
  w.career = [];
  const code = (name, o) => w.FS.CrewCode.encode(JSON.parse(json(cx.challenge(name, o))));
  const tell = (a) => w.FS.CrewView.on(a);
  const where = () => (w.FS.App.state === 'crew' ? w.FS.CrewView.screen : w.FS.App.state);
  const peek = () => w.FS.Crew.peek();
  const cases = [
    ['mirror, as trained', 'barcelona', { format: 'trained' }, 'trained'],
    ['level field', 'madrid', { format: 'level' }, 'level'],
    ['classic against rookie', 'classic', { format: 'trained' }, 'level'],
    ['as trained', 'mirror', { format: 'trained' }, 'trained'],
  ];
  for (const [what, name, o, format] of cases) {
    ok(w.FS.Crew.receive(code(name, o), 'title'), what + ': the challenge is read');
    step(3);
    if (name === 'classic') {
      tell({ a: 'slot', id: 'rookie' }); // bring the Rookie career against it
      step(3);
    }
    same([where(), peek().state.format], ['received', format], what);
    tell({ a: 'play' });
    step(3);
    let m = w.FS.App.match;
    ok(w.FS.App.state === 'match' && !!m.crew && !m.career && !m.boss, what + ': a friendly, nobody’s story');
    const kickoff = json(squadOf(m));
    if (name === 'barcelona') {
      same(squadOf(m).slice(0, 4), squadOf(m).slice(4), what + ': two equal sides, the same captain on both');
      ok(m.players.slice(0, 4).every((p, i) => p.look !== m.players[4 + i].look && p.look.stats !== m.players[4 + i].look.stats), what + ': and nothing shared between them');
    }
    if (format === 'level') ok(!m.chem || !m.chem.duos.length, what + ': no duos');
    // Whatever a match does to its players, the rematch starts from the kickoff copies.
    m.players[1].look.stats.spd = 1;
    fullTime(w, step, 1, 1); // level: the shootout
    same(where(), 'result', what + ': the result');
    ok(!!m.pens && m.winner >= 0, what + ': on penalties');
    tell({ a: 'rematch' });
    step(3);
    m = w.FS.App.match;
    same(json(squadOf(m)), kickoff, what + ': the rematch is the same two sides');
    // Quit while behind: it never happened.
    m.score = [0, 3];
    w.FS.App.togglePause();
    w.FS.App.quitMatch();
    step(3);
    same(where(), 'received', what + ': quitting goes back to the challenge');
    // Quit at full time: the score on the screen counts, for the screen.
    tell({ a: 'play' });
    step(3);
    m = w.FS.App.match;
    Object.assign(m, { score: [4, 0], phase: 'fulltime', winner: 0 });
    w.FS.App.quitMatch();
    step(3);
    same([where(), peek().last && peek().last.score], ['result', [4, 0]], what + ': quitting at the whistle shows the result');
    tell({ a: 'return' }); // send it back
    step(3);
    same(where(), 'poster', what + ': and it can be sent back');
    tell({ a: 'back' });
    step(2);
    tell({ a: 'done' });
    step(3);
    box.untouched(what);
  }
  // A reload in the middle of a friendly.
  w.FS.Crew.receive(code('madrid', { format: 'level' }), 'title');
  tell({ a: 'play' });
  step(3);
  w = device(box, { tab });
  step(10);
  same([where(), peek().state && peek().state.them.captain.n], ['received', cx.crew('madrid').captain.n], 'reloaded: the challenge is still there');
  box.untouched('reloaded');
  same([w.calls, w.career || []], [[], []], 'reloaded: nothing was given to anybody');
}

// ------------------------------------------------------------------ one keyboard
function keyboard() {
  const box = watched(things());
  const w = device(box);
  const step = (n) => w.frames(n);
  look(w, step);
  box.mark();
  w.calls.length = 0;
  const { FS } = w;
  const App = FS.App;
  for (const [stars, what] of ['street crews', 'star draft', 'cash draft', 'Legends draft'].entries()) {
    // The setup is set here, not tapped, so that nothing about it is stored.
    Object.assign(App.cfg, { mode: 1, stars, diff: 1, end: 3, items: FS.ITEMS_ON });
    App.kick();
    draft(w, step);
    step(2);
    ok(App.state === 'match' && !!App.match.teams[0].def, what + ': kick-off');
    same(App.match.teams.map((t) => t.human), [0, 1], what + ': two people');
    fullTime(w, step, 2, 0);
    same([App.state, App.news || null, FS.Workshop.note], ['result', null, null], what + ': the result, and nothing counted');
    step(30);
    key(w, step, 'Enter'); // rematch
    draft(w, step);
    step(2);
    same(App.state, 'match', what + ': rematch');
    App.match.score = [0, 2];
    App.togglePause();
    App.quitMatch();
    step(2);
    same(App.state, 'title', what + ': quit');
    box.untouched(what);
    same([w.calls, w.career || []], [[], []], what + ': nothing was given to anybody');
  }
}

// ------------------------------------------------------------------ online
function online() {
  const kit = peerkit();
  const boxes = [watched(things()), watched(things())];
  const [host, guest] = boxes.map((q, i) => kit.device({ store: q.store, source, seed: i + 2, name: ['host', 'guest'][i] }));
  const step = (n) => kit.frames(n, host, guest);
  for (const w of [host, guest]) {
    spy(w);
    step(2);
    look(w, step);
  }
  boxes.forEach((q) => q.mark());
  ok(kit.link(host, guest), 'the two devices meet');
  for (const w of [host, guest]) {
    w.calls.length = 0;
    w.career = [];
  }
  for (const [stars, what] of [[0, 'online, street crews'], [3, 'online, Legends draft'], [1, 'online, star draft']]) {
    Object.assign(host.FS.App.cfg, { stars, end: 3 });
    host.FS.App.kick();
    ok(kit.draft([host, guest]), what + ': both on the pitch');
    fullTime(host, step, 2, 0, () => host.FS.App.state === 'result' && guest.FS.App.state === 'result');
    same([host, guest].map((w) => [w.FS.App.state, w.FS.App.match.score, w.FS.App.match.winner]), [['result', [2, 0], 0], ['result', [2, 0], 0]], what + ': the same result');
    step(30);
    host.FS.App.tap(...middle(host, 'rematch'));
    ok(kit.draft([host, guest]), what + ': rematch');
    host.FS.App.match.score = [0, 2];
    host.FS.App.togglePause();
    host.FS.App.quitMatch();
    step(20);
    for (const [i, w] of [host, guest].entries()) {
      boxes[i].untouched(what + ', ' + w.device);
      same([w.calls, w.career || []], [[], []], what + ', ' + w.device + ': nothing was given to anybody');
    }
    guest.FS.App.toTitle();
    step(5);
    ok(kit.link(host, guest), what + ': they meet again');
  }
}
// Play Live: two careers' crews against each other, As Trained and on Level Field.
function live() {
  const kit = peerkit();
  const boxes = [watched(things()), watched(things())];
  const two = boxes.map((q, i) => kit.device({ store: q.store, source, seed: i + 2, name: ['host', 'guest'][i] }));
  const [host, guest] = two;
  const step = (n) => kit.frames(n, host, guest);
  for (const w of two) {
    spy(w);
    step(2);
    look(w, step);
  }
  boxes.forEach((q) => q.mark());
  for (const w of two) {
    w.calls.length = 0;
    w.career = [];
  }
  const tell = (w, a) => {
    w.FS.LiveView.on(a);
    step(10);
  };
  const clean = (what) => {
    for (const [i, w] of two.entries()) {
      boxes[i].untouched(what + ', ' + w.device);
      same([w.calls, w.career || []], [[], []], what + ', ' + w.device + ': nothing was given to anybody');
    }
  };
  for (const w of two) w.FS.Live.open('rookie', 'title');
  tell(host, { a: 'host' });
  tell(guest, { a: 'join' });
  kit.type(guest, host.FS.Net.code);
  step(20);
  for (const w of two) tell(w, { a: 'bring' });
  for (const format of ['trained', 'level']) {
    const what = 'Play Live, ' + format;
    tell(host, { a: 'format', id: format });
    for (const round of ['match', 'rematch']) {
      for (const w of two) tell(w, { a: 'ready', on: true });
      same(two.map((w) => [w.FS.App.state, !!(w.FS.App.match || {}).live]), [['match', true], ['match', true]], what + ', ' + round + ': both on the pitch');
      fullTime(host, step, 3, 0, () => two.every((w) => w.FS.App.state === 'live'));
      same(two.map((w) => w.FS.Live.peek().st.last.score), [[3, 0], [0, 3]], what + ', ' + round + ': the result');
      clean(what + ', ' + round);
    }
  }
  for (const w of two) tell(w, { a: 'ready', on: true });
  host.FS.App.togglePause();
  host.FS.App.quitMatch();
  step(20);
  same(two.map((w) => w.FS.App.state), ['live', 'live'], 'Play Live, a match somebody quits');
  clean('Play Live, a match somebody quits');
}
const middle = (w, name) => {
  const b = w.FS.UI.BTN[name];
  return [b[0] + b[2] / 2, b[1] + b[3] / 2];
};

// ------------------------------------------------------------------ family room
function newPhone(h, box, o) {
  const w = h.phone(Object.assign({ store: box.store, source, join: false }, o));
  spy(w);
  return w;
}
// Captain and friend play a whole match, a rematch and go back to the lobby.
function family(h, w, what) {
  const other = h.phone({});
  ok(w.FS.Room.on && w.FS.Room.status === 'in', what + ': in the room');
  const cap = w.FS.Room.isCap() ? w : other;
  for (const round of ['match', 'rematch']) {
    cap.send({ t: 'go' });
    h.frames(6);
    same(w.FS.App.state, 'match', what + ', ' + round);
    const m = h.room.sim.m;
    ok(!w.FS.App.match.career && !w.FS.App.match.crew && !w.FS.App.match.boss && !!w.FS.App.match.room, what + ': a family match is nobody’s story');
    h.until(() => m.phase === 'play' && !m.fight && !m.magic, 600);
    Object.assign(m, { score: w.me().team ? [0, 2] : [2, 0], golden: false, half: 2, clock: 0.2 });
    h.until(() => w.FS.App.state === 'result', 900);
    // W.note is what js/workshop.js draws over a result screen after a match that counted.
    same([w.FS.App.state, w.FS.Workshop.note], ['result', null], what + ', ' + round + ': won, and nothing counted or left over to cover it');
    h.frames(30);
  }
  cap.send({ t: 'lobby' });
  h.frames(6);
}
function room() {
  const h = house();
  const box = watched(things());
  const w = newPhone(h, box);
  const step = (n) => h.frames(n);
  step(2);
  look(w, step);
  box.mark();
  w.calls.length = 0;
  w.enter();
  family(h, w, 'family room');
  w.FS.App.toTitle();
  step(10);
  box.untouched('family room', [SEAT]);
  same([w.calls, w.career || []], [[], []], 'family room: nothing was given to anybody');
  same(Object.keys(JSON.parse(box.mem[SEAT])).sort(), ['code', 'in', 'key', 'name'], 'all the room keeps is the seat');
}

// ------------------------------------------------------------------ what is left over
// Into a match against the first boss.
function boss(w, step) {
  ok(w.FS.Ladder.fight('salsa'), 'the first boss can be met');
  draft(w, step);
  step(2);
  ok(w.FS.App.state === 'match' && w.FS.App.match.boss === 'salsa', 'a boss match');
}
function career(w, step) {
  w.FS.Road.open('rookie');
  step(6);
  w.FS.CareerView.on({ a: 'play' });
  step(3);
  ok(w.FS.App.state === 'match' && !!w.FS.App.match.career, 'a career match');
}
function leftovers() {
  // Each of these is something a device may have been doing just before.
  const ways = [
    ['left a boss match', (w, step) => {
      boss(w, step);
      w.FS.App.toTitle();
    }],
    ['left a boss draft', (w, step) => {
      w.FS.Ladder.fight('salsa');
      step(3);
      w.FS.App.toTitle();
    }],
    ['left a career match', (w, step) => {
      career(w, step);
      w.FS.App.toTitle();
    }],
    ['quit a career match', (w, step) => {
      career(w, step);
      w.FS.App.togglePause();
      w.FS.App.quitMatch();
      step(3);
      w.FS.App.toTitle();
    }],
    ['left a friendly', (w, step) => {
      w.FS.Crew.receive(w.FS.CrewCode.encode(JSON.parse(json(cx.challenge('madrid', { format: 'level' })))), 'title');
      w.FS.CrewView.on({ a: 'play' });
      step(3);
      w.FS.App.toTitle();
    }],
    ['beat a boss', (w, step) => {
      boss(w, step);
      fullTime(w, step, 3, 0);
      ok(w.calls.includes('a boss settled'), 'the boss paid');
      w.FS.App.toTitle();
    }],
  ];
  for (const [what, before] of ways) {
    // Online, on a device of each kind.
    const kit = peerkit();
    const boxes = [watched(things()), watched(things())];
    const two = boxes.map((q, i) => kit.device({ store: q.store, source, seed: i + 5 }));
    const step = (n) => kit.frames(n, ...two);
    for (const w of two) {
      spy(w);
      step(2);
      look(w, step);
      before(w, step);
      step(3);
      const m = w.FS.App;
      same([m.state, m.versus, m.cfg.mode === 2], ['title', null, false], what + ': back on the title, no boss waiting');
    }
    boxes.forEach((q) => q.mark());
    for (const w of two) {
      w.calls.length = 0;
      w.career = [];
    }
    const [host, guest] = two;
    ok(kit.link(host, guest), what + ': then online');
    Object.assign(host.FS.App.cfg, { stars: 0, end: 3 });
    host.FS.App.kick();
    kit.frames(5, host, guest);
    same([host.FS.App.match.boss, guest.FS.App.match.boss, !!host.FS.App.match.career, !!host.FS.App.match.crew], ['', '', false, false], what + ': the online match carries nothing over');
    fullTime(host, step, 2, 0, () => host.FS.App.state === 'result' && guest.FS.App.state === 'result');
    step(30);
    host.FS.App.toTitle();
    step(20);
    for (const [i, w] of two.entries()) {
      boxes[i].untouched(what + ', then online');
      same([w.calls, w.career || []], [[], []], what + ', then online: nothing was given to anybody');
    }
  }
  // The family room, reached by its link in the middle of things: no title screen on the way.
  const link = (w, step) => {
    w.location.hash = '#KTRWPQ';
    w.FS.Room.name = 'ANA';
    w.fire('hashchange', {});
    step(3);
    if (!w.FS.Room.on) w.FS.Room.join();
    step(6);
  };
  const midway = [
    ['a link in a boss match', (w, step) => boss(w, step)],
    ['a link in a boss draft', (w, step) => {
      w.FS.Ladder.fight('salsa');
      step(3);
    }],
    ['a link in a career match', (w, step) => career(w, step)],
    ['a link on a won boss’s result', (w, step) => {
      boss(w, step);
      fullTime(w, step, 3, 0);
    }],
    // A win that opens something: its news is up when the link arrives.
    ['a link on the result of a win', (w, step) => {
      Object.assign(w.FS.Legends.store, { forge: false, beaten: [], streak: w.FS.Legends.NEED - 1 });
      Object.assign(w.FS.App.cfg, { mode: 0, stars: 0, diff: 1 });
      w.FS.App.kick();
      step(3);
      fullTime(w, step, 3, 0);
      ok(!!w.FS.Workshop.note && w.FS.Workshop.note.news.includes('forge'), 'the win opened the forge');
    }],
  ];
  for (const [what, before] of midway) {
    const h = house();
    const box = watched(things());
    const w = newPhone(h, box);
    const step = (n) => h.frames(n);
    step(2);
    look(w, step);
    before(w, step);
    box.mark();
    w.calls.length = 0;
    w.career = [];
    link(w, step);
    family(h, w, what);
    w.FS.App.toTitle();
    step(10);
    box.untouched(what, [SEAT]);
    same([w.calls, w.career || []], [[], []], what + ': nothing was given to anybody');
  }
}

// ------------------------------------------------------------------ and the other way round
function counts() {
  const box = watched(things());
  const w = device(box);
  const step = (n) => w.frames(n);
  look(w, step);
  box.mark();
  w.calls.length = 0;
  const streak = () => JSON.parse(box.mem['fightsoccer.legends']).streak;
  Object.assign(w.FS.App.cfg, { mode: 0, stars: 0, diff: 1 });
  w.FS.App.kick();
  step(3);
  fullTime(w, step, 2, 0);
  same([streak(), w.calls.includes('a run of wins counted')], [3, true], 'a win against the computer counts');
  ok(box.writes.includes('fightsoccer.legends'), 'and the watching sees it written');
  w.FS.App.toTitle();
  w.calls.length = 0;
  const accs = () => JSON.parse(box.mem['fightsoccer.legends']).accs;
  boss(w, step);
  fullTime(w, step, 3, 0);
  step(30);
  same(w.calls.filter((c) => c === 'a boss settled').length > 0, true, 'a boss still pays');
  same(JSON.parse(box.mem['fightsoccer.legends']).beaten.includes('salsa') && accs().includes('patch'), true, 'and it is stored');
  w.FS.App.toTitle();
  step(3);
  w.career = [];
  career(w, step);
  same(w.career, ['begin'], 'a career match is begun');
  fullTime(w, step, 2, 0);
  same(w.career, ['begin', 'finish'], 'and finished');
  ok(box.writes.some((k) => k === w.FS.CareerSave.keyOf('rookie')), 'and saved');
}

// The checks above can fail: a family room that did write to the shelf is found out.
function broken() {
  const h = house();
  const box = watched(things());
  change = (f, text) => (f === 'js/room.js' ? text.replace('Room.on = true;', 'Room.on = true; FS.Legends.save(); localStorage.setItem("fightsoccer.legends", "{}");') : text);
  const w = newPhone(h, box);
  change = (f, text) => text;
  h.frames(2);
  box.mark();
  w.calls.length = 0;
  w.enter();
  ok(box.writes.includes('fightsoccer.legends') && box.mem['fightsoccer.legends'] === '{}' && w.calls.includes('the shelf saved'), 'a write in the room is seen');
}

const PARTS = { friendlies, keyboard, online, live, room, leftovers, counts, broken };
const want = process.argv.slice(2);
const t0 = Date.now();
for (const name of want.length ? want : Object.keys(PARTS)) {
  const n = bad;
  try {
    PARTS[name]();
  } catch (e) {
    ok(false, name + ' threw: ' + (e && e.stack));
  }
  console.log((bad === n ? 'ok    ' : 'FAIL  ') + name);
}
console.log(checks + ' checks in ' + Math.round((Date.now() - t0) / 1000) + ' s');
console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
