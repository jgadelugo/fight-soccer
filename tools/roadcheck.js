'use strict';
// Headless check of Road to Legend from end to end: the whole game with a
// pretend screen, driven by taps and keys, through js/road.js.
// 1. The way in, with no Legends and with a full shelf.
// 2. A whole career from each home, lost first and won first, with a reload
//    after every step, a quit, a repeated full time and a lost final.
// 3. A captain made in the creator, with a full shelf too, and one picked.
// 4. Nothing leaks: the ladder, the run of wins, the setup and ordinary matches.
// 5. Damaged saves, and a browser that will not save.
// 6. Two tabs at once: the newer progress always wins, and the player is told.
// 7. A chapter that runs itself: its screens, its matches, its rewards.
// 9. Every home, a home of your own, and the rivalry screen.
// 10. Revenge, dares, and a star of theirs on the line.
// 8. The album, packs, a full bench and scouting matches, into a second career.
//   node tools/roadcheck.js
const game = require('./headless.js');

const KEY = 'fightsoccer.career.v2';
const OLD = 'fightsoccer.career.v1';
const SHELF = 'fightsoccer.legends';

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 40) console.log('  FAIL ' + what);
};
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const same = (a, b, what) => ok(JSON.stringify(plain(a)) === JSON.stringify(plain(b)), what + ': ' + JSON.stringify(plain(a)) + ' / ' + JSON.stringify(plain(b)));

// mem: what localStorage holds, shared with the next device for a reload. deaf: it will not save.
function device(mem, deaf) {
  let clock = 0;
  const w = game({ store: mem, now: () => clock });
  const App = w.FS.App;
  w.breakStore = !!deaf;
  w.mem = mem;
  w.frames = (n) => {
    for (let i = 0; i < n; i++) {
      clock += 1000 / 30;
      App.tick(1 / 30, clock);
    }
  };
  w.key = (code) => {
    for (const e of ['keydown', 'keyup']) w.fire(e, { code, key: code, repeat: false, preventDefault() {} });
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
const where = (w) => (w.FS.App.state === 'career' ? (w.FS.RoadChapter.on ? 'own' : 'career/' + w.FS.CareerView.screen) : w.FS.App.state);
const at = (w, s, what) => ok(where(w) === s, (what || '') + ' expected ' + s + ', got ' + where(w));
const act = (w, q) => {
  w.frames(12);
  w.FS.CareerView.on(q);
  w.frames(2);
};
// A Classic career. The screens only start Rookie ones now, so it begins without them.
const classic = (w, q) => {
  w.FS.Road.open();
  w.FS.Career.lives.classic.start(q.origin, q.friend);
  w.FS.Road.open('classic');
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
// CONTINUE, what is new between the crew, and every training choice on the way: the first
// option that can be picked.
let bonded = 0; // how often there was something new
function onward(w, late) {
  w.press('rematch');
  for (let i = 0; i < 30 && ['career/train', 'career/chemnews'].includes(where(w)); i++) {
    if (where(w) === 'career/chemnews') {
      bonded++;
      act(w, { a: 'bonded' });
    } else if (late) act(w, { a: 'later' });
    else {
      const v = read(w);
      const key = v.training[0];
      const c = w.FS.Career.create({ storage: { getItem: (k) => (k in w.mem ? w.mem[k] : null), setItem() {} } });
      c.load();
      act(w, { a: 'train', key, id: c.choice(key).options.find((o) => !o.off).id });
    }
  }
}
const names = (m, t) => m.players.filter((p) => p.team === t).map((p) => p.name);
const play = (w) => act(w, { a: 'play' });
const ids = (list) => list.map((c) => c.id);
// A scout pack shows its players once a theme is picked: the first one.
function open(w) {
  const p = read(w).pack;
  if (p && !p.offer) act(w, { a: 'theme', pack: p.id, id: p.themes[0].id });
  return read(w).pack;
}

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
        const shown = w.FS.Render.ink(s.kit.c1) === '#ffffff' ? s.kit.c2 : s.kit.c1;
        ok(light(shown) > 0.45, s.name + ' cannot be read on a dark screen: ' + shown);
      }
      c.finish({ attempt: plan.attempt, score: [1, 0], pens: null, winner: 0, report: null });
      if (c.view().stage === 'pack') c.theme(null, c.view().pack.themes[0].id) && c.choose(c.view().pack.offer[0].id);
      if (c.view().stage === 'captain') c.captain(null);
    }
  }
  section('kits can be read');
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
  same([w.mem[KEY], w.mem[OLD]], [null, null], 'looking at the choices saved a career');
  section('the way in');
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
    classic(w, { origin });
    at(w, 'career/hub', tag);
    w = reload(w);
    let v = read(w);
    ok(v.origin.id === origin && v.rival.origin.id === foe, tag + ' pairing');
    const rival = v.rival.captain.n;
    const mine = v.team.captain.n;

    // Quit first: nothing happens.
    play(w);
    at(w, 'match', tag);
    ok(names(w.FS.App.match, 1).includes(rival) && names(w.FS.App.match, 0).includes(mine), tag + ' captains on the pitch');
    w.FS.App.match.score = [0, 3];
    w.FS.App.togglePause();
    w.press('quit');
    at(w, 'career/hub', 'after quitting');
    same([read(w).fixture.n, read(w).team.gk.xp], [1, 0], tag + ' quitting counted');

    // Closing the page in the middle of a match: the same.
    play(w);
    w.FS.App.match.score = [5, 0];
    w = reload(w);
    same([read(w).fixture.n, read(w).rival.record], [1, { w: 0, l: 0 }], tag + ' a closed page counted');

    play(w);
    finish(w, lose ? 1 : 2, lose ? 2 : 1);
    v = read(w);
    const xp = [v.team.gk, v.team.captain, v.team.out[0], v.team.out[1]].map((c) => c.xp);
    for (let i = 0; i < 3; i++) w.FS.Road.finished(w.FS.App.match);
    same([read(w).team.gk, read(w).team.captain, read(w).team.out[0], read(w).team.out[1]].map((c) => c.xp), xp, tag + ' XP once');
    ok(xp.every((n) => n >= (lose ? 20 : 30) && n <= (lose ? 45 : 55)), tag + ' XP for a first match: ' + xp);
    same(v.rival.record, lose ? { w: 0, l: 1 } : { w: 1, l: 0 }, tag + ' record');
    ok(v.stage === 'pack' && v.pack.offer === null && v.pack.themes.length === 3, tag + ' three scout packs to pick from');
    onward(w);
    at(w, 'career/pack', tag);

    // The offer survives a reload, and there is no way round it.
    const doors = ids(v.pack.themes);
    w = reload(w);
    same(ids(read(w).pack.themes), doors, tag + ' a reload changed the three packs');
    act(w, { a: 'go', to: 'pack' });
    act(w, { a: 'choose', id: w.FS.STARS[0].id });
    ok(read(w).pack && !read(w).signing, tag + ' nobody is signed from a closed pack');
    act(w, { a: 'go', to: 'pack' });
    act(w, { a: 'theme', pack: v.pack.id, id: doors[1] });
    at(w, 'career/pack', 'after picking a theme');
    const offer = ids(read(w).pack.offer);
    act(w, { a: 'theme', pack: v.pack.id, id: doors[2] });
    same(ids(read(w).pack.offer), offer, tag + ' a second theme');
    ok(offer.length === 3, tag + ' three to choose from: ' + offer);
    w = reload(w);
    same(ids(read(w).pack.offer), offer, tag + ' a reload rerolled the pack');
    play(w);
    at(w, 'career/hub', 'no match before the pack');
    act(w, { a: 'go', to: 'pack' });
    act(w, { a: 'back' });
    act(w, { a: 'go', to: 'pack' });
    const team = ids(v.team.out);
    w.FS.CareerView.on({ a: 'choose', id: offer[1] });
    w.FS.CareerView.on({ a: 'choose', id: offer[0] });
    v = read(w);
    ok(v.signing.you.id === offer[1] && offer.includes(v.signing.rival.id) && v.signing.rival.id !== offer[1], tag + ' signings');
    same([ids(v.team.out), ids(v.team.bench)], [team, [offer[1]]], tag + ' nobody was benched for him');
    signings.push(v.signing.you.n + '/' + v.signing.rival.n);
    act(w, { a: 'next' });
    at(w, 'career/lineup', 'who makes room');
    w = reload(w);
    same(read(w).signing, v.signing, tag + ' signings after a reload');
    const passed = v.signing.rival.n;

    // Swap the signing in and out.
    const all = ids(v.team.out);
    const keeper = v.signing.you.pos === 'gk';
    const want = keeper ? { gk: offer[1], out: all } : { gk: v.team.gk.id, out: [offer[1], all[1]] };
    act(w, Object.assign({ a: 'lineup' }, want));
    same([read(w).team.gk.id, ids(read(w).team.out)], [want.gk, want.out], tag + ' line-up');
    act(w, { a: 'lineup', gk: v.team.suggested.gk, out: v.team.suggested.out });
    same(ids(read(w).team.out).sort(), v.team.suggested.out.slice().sort(), tag + ' suggested');

    for (let n = 2; n <= 3; n++) {
      play(w);
      ok(!names(w.FS.App.match, 1).some((k) => k === passed || k === rival), tag + ' match ' + n + ' has the rival’s players');
      if (n === 3) same(w.FS.App.match.itemKeys, ['turbo'], 'the twist');
      finish(w, n, 1);
      onward(w, n === 2 && lose);
      at(w, 'career/hub', tag + ' after match ' + n);
      w = reload(w);
      same(read(w).fixture.n, n + 1, tag + ' moved on');
    }
    // The derby: the one passed up is really there. Won on penalties.
    ok(read(w).fixture.opponent.line !== '', 'the rival has something to say');
    play(w);
    ok(names(w.FS.App.match, 1).includes(passed) && names(w.FS.App.match, 1).includes(rival), tag + ' derby: ' + names(w.FS.App.match, 1) + ' without ' + passed);
    finish(w, 1, 1);
    v = read(w);
    same(v.rival.record, lose ? { w: 1, l: 1 } : { w: 2, l: 0 }, tag + ' record after the derby');
    same(v.rival.last.pens, [3, 2], tag + ' penalties remembered');
    onward(w);
    at(w, 'career/captain', tag);
    w = reload(w);
    play(w);
    at(w, 'career/hub', 'the captain comes first');
    act(w, { a: 'go', to: 'captain' });
    act(w, { a: 'captain', how: 'stay' });
    same(read(w).team.captain.n, mine, tag + ' stayed with the starter');

    // Salsa: lose, try again at once, win.
    play(w);
    ok(names(w.FS.App.match, 1).includes('Capt. Salsa'), 'Salsa is here');
    finish(w, 0, 1);
    ok(read(w).stage === 'match' && read(w).fixture.n === 5 && read(w).fixture.retry, tag + ' a lost final');
    const before = read(w).team.gk.xp;
    const first = w.FS.App.match.career;
    w.press('rematch'); // TRY AGAIN
    at(w, 'match', 'TRY AGAIN');
    ok(w.FS.App.match.career !== first, 'a retry has its own id');
    same(read(w).team.gk.xp, before, 'the retry kept its progress');
    finish(w, 2, 0);
    onward(w);
    at(w, 'career/summary', tag);
    w = reload(w);
    v = read(w);
    ok(v.stage === 'cleared' && !!v.summary && v.chapter.cleared, tag + ' cleared after a reload');
    act(w, { a: 'replay', fx: 'salsa' });
    finish(w, 4, 0);
    const u = read(w);
    const grown = (q) => [q.team.captain, q.team.gk].concat(q.team.out, q.team.bench).map((c) => [c.id, c.xp, c.stats]);
    same([grown(u), u.rival.record], [grown(v), v.rival.record], tag + ' the replay paid out');
    w.press('menu');
    at(w, 'career/hub', 'after a replay');

    // 4. Nothing of it touched the rest of the game.
    same(w.FS.App.cfg, cfg, tag + ' setup');
    same(w.FS.Legends.store, shelf, tag + ' Legends, ladder and run of wins');
    ok(w.FS.legendStars.every((s) => !s), tag + ' captains left behind');
  }
}
ok(bonded >= 8, 'a crew that plays together has something to celebrate: ' + bonded);
section('8 careers played. Signed/lost: ' + signings.join(', '));

// ------------------------------------------------------------ 3. your own captain
// A career waiting for its captain. full: no room on the shelf.
function waiting(full) {
  const w = device({});
  const L = w.FS.Legends;
  if (full) for (let i = 0; i < L.MAX; i++) L.store.list.push(Object.assign(L.fresh(), { n: 'Shelf ' + i }));
  L.save();
  w.FS.Road.open();
  classic(w, { origin: 'barcelona' });
  for (let n = 1; n <= 4; n++) {
    play(w);
    finish(w, 2, 1);
    onward(w);
    if (n === 1) {
      w.FS.CareerView.on({ a: 'choose', id: open(w).offer[0].id });
      act(w, { a: 'next' });
      act(w, { a: 'back' });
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
  w.hit('step4');
  w.hit('save');
  at(w, 'career/hub', 'the new captain, full shelf: ' + full);
  same(L.store.list.length, full ? had : had + 1, 'the shelf');
  const v = read(w);
  ok(v.team.captain.n === 'Abuela' && v.captain.custom && v.team.captain.xp === xp, 'the new captain keeps the XP');
  w = reload(w);
  play(w);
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
section('captains made, picked and kept');

// --------------------------------------------------------- 4. the modes next door
{
  const w = device({});
  const App = w.FS.App;
  w.FS.Road.open();
  classic(w, { origin: 'brazil' });
  play(w);
  App.togglePause();
  w.key('KeyQ');
  at(w, 'career/hub', 'Q');
  act(w, { a: 'go', to: 'lineup' });
  act(w, { a: 'profile', key: 'captain' });
  at(w, 'career/profile');
  act(w, { a: 'profile', key: 'loco' });
  act(w, { a: 'back' });
  at(w, 'career/lineup', 'BACK from a card goes where it was opened');
  act(w, { a: 'back' });
  at(w, 'career/hub');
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
  play(w);
  ok(App.match.boss === '' && App.match.diffKey === 'easy' && App.cfg.items === w.FS.ITEMS_ON, 'ladder rules in the career');
  for (let i = 0; i < 300; i++) w.frames(1);
  App.render();
  ok(App.state === 'match', 'ten real seconds of a career match: ' + App.state);
  section('the modes next door');
}

// ---------------------------------------------------------------- 5. bad storage
for (const key of [KEY, OLD]) {
  for (const s of ['{{{', 'null', '7', '[]', '{}', '{"v":99}', '{"v":1,"origin":"mars"}', '{"v":2,"origin":"mars"}']) {
    const w = device({ [key]: s, [SHELF]: s });
    w.key('KeyL');
    w.hit('road');
    at(w, 'career/origin', 'damaged save ' + s);
    classic(w, { origin: 'madrid' });
    at(w, 'career/hub', 'a new start after ' + s);
  }
}
{
  const w = device({}, true);
  w.FS.Road.open();
  classic(w, { origin: 'madrid' });
  at(w, 'career/hub', 'no storage');
  play(w);
  finish(w, 1, 0);
  w.press('menu');
  at(w, 'career/hub', 'no storage, after a match');
  w.FS.App.toTitle();
  w.FS.Road.open();
  at(w, 'career/hub', 'no storage: still there after the title screen');
  ok(/Barcelona|Madrid|madrid/.test(w.FS.Career.newest() || ''), 'no storage: there is something to back up');
  section('damaged saves, and a browser that will not save');
}

// ---------------------------------------------------------------- 6. two tabs
{
  const mem = {};
  const a = device(mem);
  a.FS.Road.open();
  classic(a, { origin: 'barcelona' });
  const b = device(mem);
  b.FS.Road.open();
  b.frames(2);
  // Tab b goes on; tab a is still looking at the first match.
  play(b);
  finish(b, 2, 1);
  onward(b);
  b.FS.CareerView.on({ a: 'choose', id: open(b).offer[0].id });
  const kept = mem[KEY];
  play(a);
  at(a, 'career/hub', 'the older tab does not start an old match');
  same(mem[KEY], kept, 'the older tab wrote over the newer one');
  play(a);
  at(a, 'match', 'it plays on from the newer progress');
  same(read(a).fixture.n, 2, 'two tabs');
  // Both play the same match: the first to finish counts, once.
  a.fire('storage', { key: KEY });
  b.FS.Road.open();
  play(b);
  finish(a, 3, 0);
  const done = read(a);
  finish(b, 0, 3);
  const v = read(b);
  same([v.fixture.n, v.fixtures[1].result.score, v.team.gk.xp], [3, [3, 0], done.team.gk.xp], 'the same match twice');
  b.press('rematch');
  at(b, 'career/hub', 'after a result that came too late');
  // A tab that is told catches up by itself.
  b.FS.Road.open();
  play(a);
  const m = a.FS.App.match;
  ok(!!m, 'one more');
  if (where(a) !== 'match') play(a);
  finish(a, 1, 0);
  b.fire('storage', { key: KEY });
  b.frames(3);
  same(b.FS.CareerView.screen, 'hub', 'the other tab');
  play(b);
  same(b.FS.App.match.score.length, 2, 'and goes on');
  section('two tabs');
}

// ---------------------------------------------------------------- 7. a chapter that runs itself
{
  const mem = {};
  let w = device(mem);
  const shown = [];
  const install = (dev) => {
    const ui = { open: (s, vm, x) => shown.push([(ui.screen = s), vm, x]), refresh() {}, step() {}, tap() {}, draw() {}, drawResult() {}, items: () => [] };
    const added = dev.FS.CareerChapters.add({
      id: 'own', v: 1, n: 2, name: 'OWN', city: 'Own Town', venue: 'par', after: 'rio', ui: () => ui, fresh: () => ({ v: 1, at: 0, sign: false }),
      read: (s) => (s && s.v === 1 ? { v: 1, at: s.at, sign: !!s.sign } : null),
      view: (s, x) => ({ at: s.at, you: x.origin.name, rival: x.rivalOrigin.name }),
      plan(s, x, attempt) {
        const rich = dev.FS.Career.origins()[0];
        return {
          v: 2, attempt, chapter: 'own', fixture: 'only', n: 1, kind: 'local', title: 'ONLY', replay: s.at > 0, venue: 'par', difficulty: 'easy', duration: 60, items: null, ending: 'pens', fight: null, start: null,
          sides: [
            { name: x.origin.name, short: x.origin.short, full: x.origin.crew, kit: x.origin.kit, captain: x.you.captain, gk: x.you.gk, out: x.you.out },
            { name: 'Them', short: 'THM', full: 'Them', kit: rich.rival.kit, captain: dev.FS.Legends.clean(Array.from(dev.FS.Rivals).find((r) => r.n === 'Profe Siesta')), gk: x.you.gk === 'arana' ? 'dibu' : 'arana', out: dev.FS.STARS.filter((q) => q.pos !== 'gk' && !x.you.owned.includes(q.id)).slice(0, 2).map((q) => q.id) },
          ],
        };
      },
      dress: (m) => (m.dressed = true), report: (m) => ({ dressed: !!m.dressed }),
      finish: (s, x, plan, r, f) => ({
        state: { v: 1, at: s.at + 1, sign: false }, outcome: { attempt: plan.attempt, won: r.winner === 0, next: 'offer', dressed: f.dressed },
        grants: [{ key: 'own:cup', kind: 'trophy', id: 'owncup', name: 'THE OWN CUP', icon: '🏆', text: 'Yours.' }, { key: 'own:power', kind: 'power', power: dev.FS.Ladder.BOSSES[0].legend.power }, { key: 'own:xp', kind: 'xp', who: 'captain', amount: 30 }],
      }),
      act: (s, x, q) => (q.a === 'sign' && !s.sign ? { state: { v: 1, at: s.at, sign: true }, grants: [{ key: 'own:sign', kind: 'recruit', star: q.id }], passed: [] } : null),
      stars: (s) => ({ got: s.at, max: 1 }), cleared: (s) => s.at > 0,
    });
    ok(added, 'the chapter goes in');
    return ui;
  };
  let ui = install(w);
  const own = (q) => {
    ui.on(q);
    w.frames(2);
  };
  w.FS.Road.open();
  classic(w, { origin: 'madrid' });
  act(w, { a: 'travel', id: 'own' });
  at(w, 'career/hub', 'it is locked until Rio is won');
  for (let i = 0; i < 5; i++) {
    play(w);
    finish(w, 2, 0);
    onward(w);
    const v = read(w);
    if (v.stage === 'pack') act(w, { a: 'go', to: 'pack' }), act(w, { a: 'choose', id: open(w).offer[0].id });
    if (v.stage === 'captain') act(w, { a: 'captain', how: 'stay' });
    w.FS.Road.open();
  }
  const row = () => w.FS.Career.live.view().chapters.find((q) => q.id === 'own');
  same(row().state, 'open', 'Rio opens it');
  act(w, { a: 'travel', id: 'own' });
  at(w, 'own', 'on its map');
  same([ui.screen, shown[shown.length - 1][1].rival], ['map', 'Barcelona'], 'its map and the same rival');
  own({ a: 'open', e: 'only' });
  same(ui.screen, 'event', 'its event');
  own({ a: 'crew' });
  at(w, 'career/lineup', 'the shared line-up');
  act(w, { a: 'back' });
  at(w, 'own', 'and back to the map');
  own({ a: 'play', e: 'only' });
  at(w, 'match', 'its match');
  w.FS.App.match.score = [0, 1];
  w.FS.App.togglePause();
  w.press('quit');
  at(w, 'own', 'quitting goes back to the map');
  const xp = w.FS.Career.live.view().team.captain.xp;
  own({ a: 'play', e: 'only' });
  ok(w.FS.App.match.dressed, 'dressed');
  finish(w, 2, 1, true);
  const powers = w.FS.Legends.store.powers.length;
  ok(powers === 1, 'the power is in the forge box, once: ' + powers);
  onward(w);
  at(w, 'own', 'its paper');
  same(ui.screen, 'paper', 'its paper');
  const o = shown[shown.length - 1][2].outcome;
  ok(o.gains.length === 4 && o.dressed, 'the outcome, with what everybody earned');
  own({ a: 'next' });
  at(w, 'career/report', 'what it did for the career');
  act(w, { a: 'next' });
  for (let i = 0; i < 20 && where(w) === 'career/train'; i++) act(w, { a: 'later' });
  same(ui.screen, 'offer', 'where the chapter wanted to go');
  // Somebody in neither crew, as the game has it. The save names stars for many reasons (packs,
  // the album, who was passed over), and now and then it has named every one of them.
  const held = JSON.parse(w.mem[KEY]);
  const crews = [held.team.gk, held.rival.gk].concat(held.team.out, held.team.bench, held.rival.out, held.rival.bench);
  const free = w.FS.STARS.find((s) => s.pos !== 'gk' && !crews.includes(s.id)).id;
  own({ a: 'sign', id: free });
  own({ a: 'sign', id: free });
  const v = w.FS.Career.live.view();
  ok(v.team.bench.some((c) => c.id === free), 'signed ' + free);
  ok(v.team.captain.xp >= xp + 30 + 30, 'XP for the match and the grant: ' + xp + ' → ' + v.team.captain.xp);
  ok(v.badges.filter((b) => b.name === 'THE OWN CUP').length === 1, 'one trophy');
  own({ a: 'back' });
  at(w, 'career/hub', 'out to the career');
  // The save goes on without the chapter, and has it again when it is back.
  w = device(mem);
  w.FS.Road.open();
  at(w, 'career/hub', 'without the chapter');
  act(w, { a: 'travel', id: 'rio' });
  act(w, { a: 'go', to: 'lineup' });
  act(w, { a: 'lineup', gk: read(w).team.gk.id, out: ids(read(w).team.out).reverse() });
  w = device(mem);
  ui = install(w);
  w.FS.Road.open();
  act(w, { a: 'travel', id: 'own' });
  same(shown[shown.length - 1][1].at, 1, 'its progress was kept');
  section('a chapter that runs itself');
}

// ---------------------------------------------------------------- 8. the album, packs and scouting
{
  const mem = {};
  let w = device(mem);
  const live = () => w.FS.Career.live;
  const view = () => live().view();
  const album = () => plain(live().album());
  const crew = () => ids([view().team.gk].concat(view().team.out, view().team.bench));
  const theirs = () => { const r = JSON.parse(mem[KEY]).rival; return [r.gk].concat(r.out, r.bench); };
  const twice = () => {
    const all = crew().concat(theirs());
    ok(new Set(all).size === all.length, 'somebody plays for both: ' + all);
  };
  // Opens every waiting pack through the screens. Who makes room when the bench is full: the first one there.
  function packs() {
    for (let i = 0; i < 12 && view().packs > 0; i++) {
      w.FS.Road.open();
      act(w, { a: 'go', to: 'packs' });
      const list = plain(view().packList);
      act(w, { a: 'open', pack: list[list.length - 1].id });
      at(w, 'career/pack', 'a pack from the list');
      if (!view().pack.offer) act(w, { a: 'theme', pack: view().pack.id, id: view().pack.themes[0].id });
      if (!view().pack) continue;
      const p = plain(view().pack);
      const had = view().team.bench.length;
      const out = view().team.full && p.kind !== 'training' ? view().team.bench[0].id : undefined;
      if (out) {
        act(w, { a: 'choose', pack: p.id, id: p.offer[0].id });
        ok(!crew().includes(p.offer[0].id), 'a full bench took one more');
        w.FS.Road.open();
        act(w, { a: 'open', pack: p.id });
      }
      act(w, { a: 'choose', pack: p.id, id: p.offer[0].id, leaves: out });
      if (p.kind === 'training') {
        for (let k = 0; k < 9 && where(w) === 'career/train'; k++) act(w, { a: 'later' });
        at(w, 'career/hub', 'after a training pack');
        same(view().team.bench.length, had, 'a training pack signed somebody');
      } else {
        at(w, 'career/news', 'after ' + p.kind);
        ok(crew().includes(p.offer[0].id), p.kind + ' signed nobody');
        ok(!out || !crew().includes(out), 'nobody left for ' + p.offer[0].id);
      }
      ok(view().team.bench.length <= 6, 'the bench: ' + view().team.bench.length);
      twice();
    }
    w.FS.Road.open();
    same(view().packs, 0, 'packs left');
  }
  w.FS.Road.open();
  classic(w, { origin: 'argentina' });
  act(w, { a: 'go', to: 'album' });
  at(w, 'career/album');
  same(album().got, 4 - 1, 'the first three in the album');
  act(w, { a: 'card', id: 'rei' });
  act(w, { a: 'back' });

  // Scouting: pick somebody, lose, try again, win him over.
  play(w);
  finish(w, 2, 0);
  onward(w);
  packs();
  const free = () => w.FS.STARS.map((q) => q.id).filter((id) => !crew().concat(theirs()).includes(id));
  let wins = 0;
  const got = [];
  // Always somebody the album does not have yet, until only the rival's own are left.
  const wanted = () => free().filter((id) => !album().stars.find((q) => q.id === id).got);
  while (wanted().length && wins < 40) {
    const id = wanted()[0];
    w.FS.Road.open();
    act(w, { a: 'go', to: 'album' });
    act(w, { a: 'go', to: 'scouting' });
    at(w, 'career/scouting');
    act(w, { a: 'target', id });
    at(w, 'career/scouting', 'after picking');
    const story = view().fixture && view().fixture.id;
    act(w, { a: 'scout' });
    at(w, 'match', 'scouting ' + id);
    ok(names(w.FS.App.match, 1).includes(w.FS.STARS.find((q) => q.id === id).n), id + ' plays in his own scouting match: ' + names(w.FS.App.match, 1));
    if (!wins) {
      finish(w, 0, 1);
      ok(!crew().includes(id), 'a lost scouting match signed ' + id);
      w.press('rematch'); // TRY AGAIN
      at(w, 'match', 'TRY AGAIN after scouting');
    }
    // A plain 3-0 is not every mission. After three tries a win is enough, whoever it is.
    for (let k = 0; ; k++) {
      finish(w, 3, 0, true);
      if (view().scouting === null || k === 4) break; // won over: nobody is being scouted now
      w.press('rematch'); // TRY AGAIN
      at(w, 'match', 'another try at ' + id);
    }
    wins++;
    same(view().fixture && view().fixture.id, story, 'scouting moved the story on');
    onward(w, true);
    w = reload(w);
    packs();
    if (album().stars.find((q) => q.id === id).got) got.push(id);
    else ok(false, id + ' was won over and is not in the album');
    twice();
    if (view().team.full && wanted().length) act(w, { a: 'drop', id: view().team.bench[0].id });
  }
  const left = album().stars.filter((q) => !q.got).map((q) => q.id);
  ok(left.every((id) => theirs().includes(id)), 'no way to win ' + left + ' while the rival has ' + theirs());
  ok(got.length === wins, 'every won scouting match brings its star: ' + got.length + ' of ' + wins);

  // Nobody plays against himself, whoever is scouted from whichever home.
  for (const { origin } of w.FS.Career.origins()) {
    const c = w.FS.Career.create({ storage: { getItem: () => null, setItem() {} } });
    c.start(origin.id);
    for (const q of w.FS.STARS) {
      if (!c.target(q.id)) continue;
      const plan = c.begin({ scout: true });
      const [a, b] = plan.sides.map((s) => s.captain.n);
      ok(a !== b && b !== c.view().rival.captain.n, origin.name + ' scouting ' + q.id + ': ' + a + ' against ' + b);
      ok(w.FS.CareerChapters.apart(plan.sides[0].kit.c1, plan.sides[1].kit.c1) >= 150, origin.name + ' and ' + b + ' wear the same colours');
      c.quit(plan.attempt);
    }
  }

  // The rival signs somebody you passed up, but never the one you are scouting.
  for (let i = 0, n = 0; n < 12 && i < 200; i++) {
    const c = w.FS.Career.create({ storage: { getItem: () => null, setItem() {} } });
    c.start('brazil');
    const plan = c.begin();
    c.finish({ attempt: plan.attempt, score: [1, 0], pens: null, winner: 0, report: null });
    c.theme(null, c.view().pack.themes[i % 3].id);
    const offer = ids(c.view().pack.offer.filter((q) => q.pos !== 'gk'));
    if (offer.length < 3) continue; // the rival never signs a keeper from a pack
    n++;
    const best = offer.slice().sort((a, b) => w.FS.STARS.find((q) => q.id === b).ovr - w.FS.STARS.find((q) => q.id === a).ovr);
    c.target(best[0]);
    const s = c.choose(best[2]);
    ok(s.rival && s.rival.id === best[1], 'the rival signed ' + (s.rival && s.rival.id) + ' while you scout ' + best[0]);
    ok(c.missions()[0].state === 'on' && c.missions()[0].star.id === best[0], 'the scouting target was lost');
  }

  // A new career: the crew starts again, the album does not.
  const had = album();
  act(w, { a: 'go', to: 'origin' });
  const friend = live().friends()[0].id;
  classic(w, { origin: 'madrid', friend });
  at(w, 'career/hub', 'with a friend');
  ok(crew().includes(friend) && crew().length === 4, 'the friend came along: ' + crew());
  ok(had.stars.every((q) => !q.got || album().stars.find((k) => k.id === q.id).got), 'a new career took something out of the album');
  ok(album().got >= had.got, 'the album shrank');
  w = reload(w);
  same(album().got, had.got, 'the album after a reload');
  section('the album, packs and scouting: ' + album().got + ' of ' + album().of + ' after ' + wins + ' scouting wins');
}

// ---------------------------------------------------------------- 9. every home, and one of your own
{
  const mine = { name: 'Alba', crew: 'Roof Cats', kit: 0, rival: 'Soto', rivalCrew: 'Pond Ducks', rivalKit: 3 };
  const homes = Array.from(device({}).FS.Career.origins(), (o) => o.origin.id);
  same([homes.length, new Set(homes).size], [14, 14], 'fourteen homes');
  for (const origin of homes.concat({ custom: mine })) {
    const tag = origin.custom ? 'a home of your own' : origin;
    let w = device({});
    w.FS.Road.open();
    classic(w, { origin });
    at(w, 'career/hub', tag);
    act(w, { a: 'go', to: 'rivalry' });
    at(w, 'career/rivalry', tag);
    act(w, { a: 'back' });
    play(w);
    at(w, 'match', tag);
    const v0 = read(w);
    ok(names(w.FS.App.match, 1).includes(v0.rival.captain.n) && names(w.FS.App.match, 0).includes(v0.team.captain.n), tag + ': captains');
    finish(w, 1, 2, true);
    w = reload(w);
    const v = read(w);
    same([v.rival.record, v.origin.name, v.rival.origin.name], [{ w: 0, l: 1 }, v0.origin.name, v0.rival.origin.name], tag + ': the rival after a reload');
    if (origin.custom) same([v.origin.name, v.rival.origin.name], ['Alba', 'Soto'], 'names of your own');
    act(w, { a: 'go', to: 'rivalry' });
    const r = plain(w.FS.Career.live.rivalry());
    same([r.record, r.goals, r.matches.length], [{ w: 0, l: 1 }, [1, 2], 1], tag + ': the rivalry');
  }
  section('fourteen homes, and one of your own');
}

// ---------------------------------------------------------------- 10. the rival dares you
{
  const mem = {};
  let w = device(mem);
  const live = () => w.FS.Career.live;
  const view = () => live().view();
  const crew = () => ids([view().team.gk].concat(view().team.out, view().team.bench));
  const theirs = () => ((r) => [r.gk].concat(r.out, r.bench))(JSON.parse(mem[KEY]).rival);
  const settle = () => {
    onward(w, true);
    for (let i = 0; i < 9 && view().packs > 0; i++) {
      w.FS.Road.open();
      act(w, { a: 'open', pack: view().packList[0].id });
      if (view().pack && !view().pack.offer) act(w, { a: 'theme', pack: view().pack.id, id: view().pack.themes[0].id });
      if (view().pack) act(w, { a: 'choose', pack: view().pack.id, id: view().pack.offer[0].id, leaves: view().team.full ? view().team.bench[0].id : undefined });
    }
    if (view().stage === 'captain') act(w, { a: 'captain', how: 'stay' });
    w.FS.Road.open();
  };
  w.FS.Road.open();
  classic(w, { origin: 'colombia' });
  const kinds = {};
  let sworn = null; // a star of theirs we go for
  let won = 0;
  let easy = 0;
  for (let i = 0; i < 60 && (won < 2 || !kinds.dare || !kinds.revenge); i++) {
    const ch = view().rivalry.challenge;
    if (!ch) {
      // A story match, or one again when the story is over. Some are lost.
      if (view().stage === 'cleared') act(w, { a: 'replay', fx: i % 2 ? 'first' : 'rematch' });
      else play(w);
      at(w, 'match', 'round ' + i);
      if (i % 3) finish(w, 2, 0);
      else finish(w, 0, 2);
      settle();
      continue;
    }
    kinds[ch.kind] = (kinds[ch.kind] || 0) + 1;
    act(w, { a: 'go', to: 'rivalry' });
    at(w, 'career/rivalry', 'a ' + ch.kind);
    if (ch.kind === 'stake' && !ch.star) {
      act(w, { a: 'challenge' });
      ok(where(w) !== 'match', 'a stake with nobody named was played');
      w.FS.Road.open();
      act(w, { a: 'go', to: 'rivalry' });
      const stakes = ids(live().rivalry().stakes);
      ok(stakes.length > 0 && stakes.every((id) => theirs().includes(id)), 'stakes: ' + stakes);
      sworn = stakes[0];
      act(w, { a: 'stake', id: sworn });
      at(w, 'career/rivalry', 'after naming somebody');
      w = reload(w);
      same(view().rivalry.challenge.star.id, sworn, 'the name after a reload');
    }
    act(w, { a: 'challenge' });
    at(w, 'match', 'the ' + ch.kind);
    ok(names(w.FS.App.match, 1).includes(view().rival.captain.n), 'their captain takes up his own ' + ch.kind);
    if (w.FS.App.match.diffKey === 'easy') easy++;
    const before = [view().rival.record.w + view().rival.record.l, crew().length, view().fixture && view().fixture.id];
    const lose = kinds[ch.kind] % 2 === 1;
    finish(w, lose ? 0 : 3, lose ? 1 : 0, true);
    same(view().rival.record.w + view().rival.record.l, before[0] + 1, 'the ' + ch.kind + ' counts once in the record');
    same(view().fixture && view().fixture.id, before[2], 'a ' + ch.kind + ' moved the story on');
    ok(!lose || crew().length === before[1], 'losing a ' + ch.kind + ' cost a player');
    if (ch.kind === 'stake' && !lose) {
      settle();
      ok(!theirs().includes(sworn), sworn + ' still plays for them');
      ok(crew().includes(sworn), sworn + ' was won and is not here');
      won++;
    } else settle();
    ok(new Set(crew().concat(theirs())).size === crew().length + theirs().length, 'somebody plays for both');
    w = reload(w);
  }
  ok(kinds.revenge && kinds.dare && kinds.stake && won >= 2, 'all three kinds, and two stars won: ' + JSON.stringify(kinds) + ' ' + won);
  const r = plain(live().rivalry());
  ok(r.matches.length >= 5 && r.moments.length > 0 && r.level.name !== '', 'a rivalry with a past');
  section('the rival’s challenges: ' + JSON.stringify(kinds) + ', ' + won + ' of theirs won, heat ' + r.heat + ' ' + r.level.name + ', ' + r.record.w + '-' + r.record.l);
}

console.log(bad ? bad + ' PROBLEMS' : 'road: all good');
process.exit(bad ? 1 : 0);
