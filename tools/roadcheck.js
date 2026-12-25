'use strict';
// Headless check of Road to Legend from end to end: the whole game with a
// pretend screen, driven by taps and keys, through js/road.js.
// 1. The way in, with no Legends and with a full shelf.
// 2. A whole career from each home, lost first and won first, with a reload
//    after every step, a quit, a repeated full time and a lost final.
// 3. A captain made in the creator, with a full shelf too, and one picked.
// 4. Nothing leaks: the ladder, the run of wins, the setup and ordinary matches.
// 5. Damaged saves, and a browser that will not save.
//   node tools/roadcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1));
const CODE = SCRIPTS.map((f) => new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const KEY = 'fightsoccer.career.v1';
const SHELF = 'fightsoccer.legends';

let bad = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const same = (a, b, what) => ok(JSON.stringify(plain(a)) === JSON.stringify(plain(b)), what + ': ' + JSON.stringify(plain(a)) + ' / ' + JSON.stringify(plain(b)));

// ------------------------------------------------------- a game with no screen
function blank() {
  const made = {};
  return new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'width' || k === 'height') return k in made ? made[k] : 10;
      if (!(k in made)) made[k] = blank();
      return made[k];
    },
    set(t, k, v) {
      made[k] = v;
      return true;
    },
    apply: () => blank(),
  });
}
// mem: what localStorage holds, shared with the next device for a reload. deaf: it will not save.
function device(mem, deaf) {
  const keys = {};
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [], blur() {}, focus() {} });
  let clock = 0;
  const w = {
    console, innerWidth: 1280, innerHeight: 720,
    addEventListener: (e, fn) => (keys[e] = (keys[e] || []).concat(fn)),
    requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    performance: { now: () => clock }, navigator: {},
    location: { search: '', hash: '', href: 'file:///index.html', protocol: 'file:', origin: '', pathname: '' },
    history: { replaceState() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: {
      getItem: (k) => (k in mem ? mem[k] : null),
      setItem: (k, v) => {
        if (deaf) throw new Error('no storage');
        mem[k] = String(v);
      },
      removeItem: (k) => delete mem[k],
    },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa, atob,
  };
  w.window = w;
  vm.createContext(w);
  for (const c of CODE) c.runInContext(w);
  const App = w.FS.App;
  w.mem = mem;
  w.frames = (n) => {
    for (let i = 0; i < n; i++) {
      clock += 1000 / 30;
      App.tick(1 / 30, clock);
    }
  };
  w.key = (code) => {
    for (const e of ['keydown', 'keyup']) for (const fn of keys[e] || []) fn({ code, key: code, repeat: false, preventDefault() {} });
    w.frames(1);
  };
  // Lets a screen settle, then taps the middle of one of its buttons.
  w.hit = (id) => {
    w.frames(12);
    const list = App.state === 'legends' ? w.FS.Workshop.walk.items() : w.FS.CareerView.items();
    const b = Array.from(list).find((q) => q.id === id);
    if (!b) return ok(false, 'no ' + id + ' on ' + where(w) + ': ' + Array.from(list, (q) => q.id).join(' '));
    App.tap(b.x + b.w / 2, b.y + b.h / 2);
    w.frames(1);
  };
  w.press = (name) => {
    w.frames(24);
    const b = w.FS.UI.BTN[name];
    App.tap(b[0] + b[2] / 2, b[1] + b[3] / 2);
    w.frames(1);
  };
  return w;
}
const where = (w) => (w.FS.App.state === 'career' ? 'career/' + w.FS.CareerView.screen : w.FS.App.state);
const at = (w, s, what) => ok(where(w) === s, (what || '') + ' expected ' + s + ', got ' + where(w));
const act = (w, q) => {
  w.frames(12);
  w.FS.CareerView.on(q);
  w.frames(2);
};
// What the rules say now, from the save alone.
function read(w) {
  const c = w.FS.Career.create({ storage: { getItem: (k) => (k in w.mem ? w.mem[k] : null), setItem() {} } });
  return c.load() === 'ok' ? plain(c.view()) : null;
}
const reload = (w) => {
  const n = device(w.mem);
  n.FS.Road.open();
  n.frames(2);
  at(n, 'career/hub', 'after a reload');
  return n;
};
// Ends the match now with this score. twice: full time comes again.
function finish(w, a, b, twice) {
  const m = w.FS.App.match;
  m.score = [a, b];
  if (a === b) m.pens = { team: 0, n: [3, 2], m: [[1, 1, 0, 1, 0], [1, 0, 1, 0, 0]], t: 0, p: null, res: '' };
  m.winner = a >= b ? 0 : 1;
  m.done = true;
  w.frames(2);
  at(w, 'result', 'full time');
  if (twice) for (let i = 0; i < 3; i++) w.FS.Road.finished(m);
  w.frames(30);
}
const names = (m, t) => m.players.filter((p) => p.team === t).map((p) => p.name);

// ---------------------------------------------------------------- 0. kits
// The game writes a team's name in its trim colour when the shirt is dark: that has to show on black.
{
  const w = device({});
  const light = (h) => (0.299 * parseInt(h.slice(1, 3), 16) + 0.587 * parseInt(h.slice(3, 5), 16) + 0.114 * parseInt(h.slice(5, 7), 16)) / 255;
  for (const { origin } of w.FS.Career.origins()) {
    const c = w.FS.Career.create({ storage: { getItem: () => null, setItem() {} } });
    c.start(origin.id);
    for (let n = 1; n <= 5; n++) {
      const plan = c.begin();
      for (const s of plan.sides) {
        const seen = w.FS.Render.ink(s.kit.c1) === '#ffffff' ? s.kit.c2 : s.kit.c1;
        ok(light(seen) > 0.45, s.name + ' cannot be read on a dark screen: ' + seen);
      }
      c.finish({ attempt: plan.attempt, score: [1, 0], pens: null, winner: 0 });
      if (n === 1) c.choose(c.view().offer[0].id);
      if (n === 4) c.captain(null);
    }
  }
}

// ---------------------------------------------------------------- 1. the way in
{
  const w = device({});
  w.key('KeyL');
  at(w, 'legends');
  w.hit('road');
  at(w, 'career/origin', 'from an empty save');
  act(w, { a: 'back' });
  at(w, 'legends', 'BACK with no career');
  const L = w.FS.Legends;
  for (let i = 0; i < L.MAX; i++) L.store.list.push(L.fresh());
  L.save();
  w.FS.Workshop.open();
  w.hit('road');
  at(w, 'career/origin', 'with a full shelf');
  same(w.mem[KEY], null, 'looking at the choices saved a career');
}

// ------------------------------------------------------------ 2. whole careers
const signings = [];
for (const [origin, foe] of [['barcelona', 'madrid'], ['madrid', 'barcelona'], ['brazil', 'argentina'], ['argentina', 'brazil']]) {
  for (const lose of [true, false]) {
    const tag = origin + (lose ? ' (lost first)' : ' (won first)');
    let w = device({});
    const cfg = plain(w.FS.App.cfg);
    const shelf = plain(w.FS.Legends.store);
    w.FS.Road.open();
    act(w, { a: 'start', origin });
    at(w, 'career/hub', tag);
    w = reload(w);
    let v = read(w);
    ok(v.origin.id === origin && v.rival.origin.id === foe, tag + ' pairing');
    const rival = v.rival.captain.n;
    const mine = v.team.captain.n;

    // Quit first: nothing happens.
    act(w, { a: 'play' });
    at(w, 'match', tag);
    ok(names(w.FS.App.match, 1).includes(rival) && names(w.FS.App.match, 0).includes(mine), tag + ' captains on the pitch');
    w.FS.App.match.score = [0, 3];
    w.FS.App.togglePause();
    w.press('quit');
    at(w, 'career/hub', 'after quitting');
    same(read(w).fixture.n, 1, tag + ' quitting moved on');
    same(read(w).team.gk.xp, 0, tag + ' quitting gave XP');

    // Closing the page in the middle of a match: the same.
    act(w, { a: 'play' });
    w.FS.App.match.score = [5, 0];
    w = reload(w);
    same([read(w).fixture.n, read(w).rival.record], [1, { w: 0, l: 0 }], tag + ' a closed page counted');

    act(w, { a: 'play' });
    finish(w, lose ? 1 : 2, lose ? 2 : 1, true);
    v = read(w);
    const xp = lose ? 20 : 30;
    same([v.team.gk.xp, v.team.captain.xp, v.team.out[0].xp], [xp, xp, xp], tag + ' XP once');
    same(v.rival.record, lose ? { w: 0, l: 1 } : { w: 1, l: 0 }, tag + ' record');
    ok(v.stage === 'signing' && v.offer.length === 3, tag + ' an offer is saved at the whistle');
    w.press('rematch'); // CONTINUE
    at(w, 'career/growth', tag);
    act(w, { a: 'next' });
    at(w, 'career/pack', tag);

    // The offer survives a reload, and there is no way round it.
    const offer = v.offer.map((c) => c.id);
    w = reload(w);
    same(read(w).offer.map((c) => c.id), offer, tag + ' a reload rerolled the pack');
    act(w, { a: 'play' });
    at(w, 'career/hub', 'no match before the pack');
    act(w, { a: 'go', to: 'pack' });
    act(w, { a: 'back' });
    act(w, { a: 'go', to: 'pack' });
    w.FS.CareerView.on({ a: 'choose', id: offer[1] });
    w.FS.CareerView.on({ a: 'choose', id: offer[0] });
    v = read(w);
    ok(v.signing.you.id === offer[1] && offer.includes(v.signing.rival.id) && v.signing.rival.id !== offer[1], tag + ' signings');
    signings.push(v.signing.you.n + '/' + v.signing.rival.n);
    w = reload(w);
    same(read(w).signing, v.signing, tag + ' signings after a reload');
    const passed = v.signing.rival.n;

    // Swap the signing in and out.
    const all = v.team.out.concat(v.team.bench).map((c) => c.id);
    act(w, { a: 'lineup', out: [all[0], all[1]] });
    same(read(w).team.out.map((c) => c.id), [all[0], all[1]], tag + ' line-up');
    act(w, { a: 'lineup', out: v.team.suggested });

    for (let n = 2; n <= 3; n++) {
      act(w, { a: 'play' });
      ok(!names(w.FS.App.match, 1).some((k) => k === passed || k === rival), tag + ' match ' + n + ' has the rival’s players');
      if (n === 3) same(w.FS.App.match.itemKeys, ['turbo'], 'the twist');
      finish(w, n, 1);
      w.press('rematch');
      act(w, { a: 'next' });
      at(w, 'career/hub', tag + ' after match ' + n);
      w = reload(w);
      same(read(w).fixture.n, n + 1, tag + ' moved on');
    }
    // The derby: the one passed up is really there. Won on penalties.
    ok(read(w).fixture.opponent.line !== '', 'the rival has something to say');
    act(w, { a: 'play' });
    ok(names(w.FS.App.match, 1).includes(passed) && names(w.FS.App.match, 1).includes(rival), tag + ' derby: ' + names(w.FS.App.match, 1) + ' without ' + passed);
    finish(w, 1, 1);
    v = read(w);
    same(v.rival.record, lose ? { w: 1, l: 1 } : { w: 2, l: 0 }, tag + ' record after the derby');
    same(v.rival.last.pens, [3, 2], tag + ' penalties remembered');
    w.press('rematch');
    act(w, { a: 'next' });
    at(w, 'career/captain', tag);
    w = reload(w);
    act(w, { a: 'play' });
    at(w, 'career/hub', 'the captain comes first');
    act(w, { a: 'go', to: 'captain' });
    act(w, { a: 'captain', how: 'stay' });
    same(read(w).team.captain.n, mine, tag + ' stayed with the starter');

    // Salsa: lose, try again at once, win.
    act(w, { a: 'play' });
    ok(names(w.FS.App.match, 1).includes('Capt. Salsa'), 'Salsa is here');
    finish(w, 0, 1);
    ok(read(w).stage === 'match' && read(w).fixture.n === 5, tag + ' a lost final');
    const before = read(w).team.gk.xp;
    const first = w.FS.App.match.career;
    w.press('rematch'); // TRY AGAIN
    at(w, 'match', 'TRY AGAIN');
    ok(w.FS.App.match.career !== first, 'a retry has its own id');
    same(read(w).team.gk.xp, before, 'the retry kept its progress');
    finish(w, 2, 0);
    w.press('rematch');
    act(w, { a: 'next' });
    at(w, 'career/summary', tag);
    w = reload(w);
    v = read(w);
    ok(v.stage === 'cleared' && !!v.summary, tag + ' cleared after a reload');
    act(w, { a: 'replay' });
    finish(w, 4, 0);
    const u = read(w);
    same([u.summary, u.team, u.rival.record], [v.summary, v.team, v.rival.record], tag + ' the replay paid out');
    w.press('menu');
    at(w, 'career/hub', 'after a replay');

    // 4. Nothing of it touched the rest of the game.
    same(w.FS.App.cfg, cfg, tag + ' setup');
    same(w.FS.Legends.store, shelf, tag + ' Legends, ladder and run of wins');
    ok(w.FS.legendStars.every((s) => !s), tag + ' captains left behind');
  }
}
console.log('8 careers played. Signed/lost: ' + signings.join(', '));

// ------------------------------------------------------------ 3. your own captain
// A career waiting for its captain. full: no room on the shelf.
function waiting(full) {
  const w = device({});
  const L = w.FS.Legends;
  if (full) for (let i = 0; i < L.MAX; i++) L.store.list.push(Object.assign(L.fresh(), { n: 'Shelf ' + i }));
  L.save();
  w.FS.Road.open();
  act(w, { a: 'start', origin: 'barcelona' });
  for (let n = 1; n <= 4; n++) {
    act(w, { a: 'play' });
    finish(w, 2, 1);
    w.press('rematch');
    act(w, { a: 'next' });
    if (n === 1) {
      w.FS.CareerView.on({ a: 'choose', id: read(w).offer[0].id });
      act(w, { a: 'next' });
    }
  }
  at(w, 'career/captain', 'after match 4');
  return w;
}
for (const full of [false, true]) {
  let w = waiting(full);
  const L = w.FS.Legends;
  const had = L.store.list.length;
  const xp = read(w).team.captain.xp;
  act(w, { a: 'captain', how: 'create' });
  at(w, 'legends', 'the creator');
  w.hit('back'); // out again, nothing made
  at(w, 'career/captain', 'out of the creator');
  act(w, { a: 'captain', how: 'create' });
  w.FS.Workshop.state.d.n = 'Abuela';
  w.hit('step3');
  w.hit('save');
  at(w, 'career/hub', 'the new captain, full shelf: ' + full);
  same(L.store.list.length, full ? had : had + 1, 'the shelf');
  let v = read(w);
  ok(v.team.captain.n === 'Abuela' && v.captain.custom && v.team.captain.xp === xp, 'the new captain keeps the XP');
  w = reload(w);
  act(w, { a: 'play' });
  ok(names(w.FS.App.match, 0).includes('Abuela') && names(w.FS.App.match, 1).includes('Capt. Salsa'), 'he plays the final');
  same(w.FS.Legends.store.streak, 0, 'a career match counted for the run');
  finish(w, 1, 0);
  same(w.FS.Legends.store.beaten, [], 'the career beat the ladder’s boss');
  same(w.FS.Legends.store.forge, false, 'the career opened the forge');
  ok(!w.FS.Ladder.after(w.FS.App.match), 'the ladder thinks it is his match');
}
{
  const w = waiting(true);
  act(w, { a: 'captain', how: 'shelf', i: 3 });
  same(read(w).team.captain.n, 'Shelf 3', 'one from the shelf');
  w.FS.Legends.store.list.splice(3, 1);
  w.FS.Legends.save();
  same(read(reload(w)).team.captain.n, 'Shelf 3', 'deleting him from the shelf took him out of the career');
  // Leaving the creator by the Legends home does not strand the career.
  act(w, { a: 'go', to: 'captain' });
  act(w, { a: 'captain', how: 'create' });
  w.FS.App.toTitle();
  w.FS.Workshop.open();
  w.hit('road');
  at(w, 'career/hub', 'back from the title');
}
console.log('captains made, picked and kept: checked');

// --------------------------------------------------------- 4. the modes next door
{
  const w = device({});
  const App = w.FS.App;
  w.FS.Road.open();
  act(w, { a: 'start', origin: 'brazil' });
  act(w, { a: 'play' });
  App.togglePause();
  w.key('KeyQ');
  at(w, 'career/hub', 'Q');
  act(w, { a: 'back' });
  at(w, 'legends');
  App.toTitle();
  App.cfg.stars = 0;
  App.startMatch();
  ok(!App.match.stars && !App.match.career && !w.FS.UI.after(App.match), 'a crew match after the career');
  same(App.match.teams.map((t) => t.def.name), [w.FS.TEAMS[0].name, w.FS.TEAMS[1].name], 'crew names');
  App.quitMatch();
  at(w, 'title', 'quitting a crew match');
  ok(w.FS.Ladder.fight('salsa') && App.state === 'draft', 'the ladder still opens');
  App.toTitle();
  // A ladder fight left half way does not follow you into the career.
  w.FS.Ladder.fight('salsa');
  w.FS.Road.open();
  act(w, { a: 'play' });
  ok(App.match.boss === '' && App.match.diffKey === 'easy' && App.cfg.items === w.FS.ITEMS_ON, 'ladder rules in the career');
  for (let i = 0; i < 300; i++) w.frames(1);
  App.render();
  ok(App.state === 'match', 'ten real seconds of a career match: ' + App.state);
}

// ---------------------------------------------------------------- 5. bad storage
for (const s of ['{{{', 'null', '7', '[]', '{}', '{"v":99}', '{"v":1,"origin":"mars"}']) {
  const w = device({ [KEY]: s, [SHELF]: s });
  w.key('KeyL');
  App_ok(w, s);
}
function App_ok(w, s) {
  w.hit('road');
  at(w, 'career/origin', 'damaged save ' + s);
  act(w, { a: 'start', origin: 'madrid' });
  at(w, 'career/hub', 'a new start after ' + s);
}
{
  const w = device({}, true);
  w.FS.Road.open();
  act(w, { a: 'start', origin: 'madrid' });
  at(w, 'career/hub', 'no storage');
  act(w, { a: 'play' });
  finish(w, 1, 0);
  w.press('menu');
  at(w, 'career/hub', 'no storage, after a match');
  act(w, { a: 'back' });
  w.hit('road');
  at(w, 'career/hub', 'no storage, opened again');
  act(w, { a: 'go', to: 'pack' });
  at(w, 'career/pack', 'no storage: the progress of this visit is kept');
}
console.log('damaged saves and no storage: checked');

console.log(bad ? 'FAILED: ' + bad : 'OK');
process.exit(bad ? 1 : 0);
