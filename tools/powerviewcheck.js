'use strict';
// Headless check of the Wave 2 screens (js/powerview.js, js/poweralbumview.js,
// js/powerart.js, the POWERS button of js/careerprofile.js and the POWER ALBUM
// button of js/careeralbum.js) with the made-up views of tools/powerfixture.js:
// every screen and state draws, no two buttons touch, words are big enough and
// stay off the buttons and off each other, keys alone reach everything, the
// screens ask FS.Road for the right things, and every move has its own picture.
//   node tools/powerviewcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const MIN = 20; // words, in the game's 1280x720
const HIGH = 60; // buttons

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}

// ------------------------------------------------------- a game with no screen
// Anything can be called or read on it, and it does nothing.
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
// The career a new one would take the place of, as js/road.js names it.
const OLD = 'your Barcelona Rookie career, captain level 4';
function device(less) {
  const boxes = []; // the typing boxes now on the page
  const el = () => ({ tag: '', style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [] });
  const make = (tag) => {
    const o = el();
    if (tag !== 'input') return o;
    const heard = {};
    Object.assign(o, {
      value: '',
      addEventListener: (type, f) => (heard[type] = f),
      setAttribute() {},
      focus() {
        w.document.activeElement = o;
        if (heard.focus) heard.focus();
      },
      blur() {
        if (w.document.activeElement !== o) return;
        w.document.activeElement = null;
        if (heard.blur) heard.blur();
      },
      remove: () => boxes.splice(boxes.indexOf(o), 1),
      write(text) {
        o.value = text.slice(0, o.maxLength);
        heard.input();
      },
      key(name) {
        heard.keydown({ key: name, stopPropagation() {}, preventDefault() {} });
      },
    });
    boxes.push(o);
    return o;
  };
  const w = {
    boxes,
    console,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    requestAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    performance: { now: () => 0 },
    navigator: {},
    location: { search: '', protocol: 'file:', origin: '', pathname: '' },
    matchMedia: () => ({ matches: !!less, addEventListener() {} }),
    localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: el, createElement: make, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa,
    atob,
  };
  w.window = w;
  vm.createContext(w);
  for (const f of SCRIPTS) new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }).runInContext(w);
  return w;
}

// A canvas that keeps track of where the words land, how big and how squeezed
// they are, and which button was being drawn.
function paper(owner) {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left', fill: '' };
  const stack = [];
  const words = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  // About what the two faces take per letter.
  const wide = (s) => Array.from(String(s)).length * px() * (st.font.includes('Impact') ? 0.52 : 0.48);
  const gradient = { addColorStop() {} };
  const o = {
    words,
    save: () => stack.push(Object.assign({}, st)),
    restore: () => (st = stack.pop() || st),
    translate(x, y) {
      st.x += x * st.sx;
      st.y += y * st.sy;
    },
    scale(x, y) {
      st.sx *= x;
      st.sy *= y;
    },
    set font(v) {
      st.font = v;
    },
    get font() {
      return st.font;
    },
    set textAlign(v) {
      st.align = v;
    },
    set fillStyle(v) {
      st.fill = v;
    },
    get fillStyle() {
      return st.fill;
    },
    // Dimming the whole screen for a question puts what was there out of play.
    fillRect(x, y, w, h) {
      if (w >= 1280 && h >= 720 && String(st.fill).startsWith('rgba(4,3,10,')) words.length = 0;
    },
    measureText: (s) => ({ width: wide(s) }),
    fillText(s, x, y) {
      const w = wide(s) * st.sx;
      const left = st.x + x * st.sx - (st.align === 'center' ? w / 2 : st.align === 'right' || st.align === 'end' ? w : 0);
      const mid = st.y + y * st.sy;
      const size = px() * st.sy;
      words.push({ s: String(s), left, right: left + w, top: mid - size / 2, bottom: mid + size / 2, size, squeeze: st.sx / st.sy, owner: owner && owner() });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  return new Proxy(o, {
    get: (t, k) => (k in t ? Reflect.get(t, k) : () => {}),
    set: (t, k, v) => {
      Reflect.set(t, k, v);
      return true;
    },
  });
}

const game = device();
const FS = game.FS;
const V = FS.CareerView;
const fx = require('./careerfixture.js')(FS);
const px = require('./powerfixture.js')(FS);

let sent = [];
V.on = (a) => sent.push(JSON.parse(JSON.stringify(a)));
let asked = [];
let equipped = null; // what equipMove answers with
FS.Road = {
  equipMove: (key, id) => (asked.push(['equip', key, id]), equipped),
  tryMove: (key, id) => asked.push(['try', key, id]),
  openPowers: (key) => asked.push(['powers', key]),
  openPowerAlbum: () => asked.push(['album']),
  powerSeen: () => asked.push(['seen']),
};
const took = () => {
  const a = asked.concat(sent.map((s) => [s.a]));
  asked = [];
  sent = [];
  return a;
};
const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 120);
const wait = (sec) => {
  for (let i = 0; i < sec * 120; i++) V.step(IDLE, 1 / 120);
};
const at = (id) => V.items().find((b) => b.id === id);
function tap(id) {
  const b = at(id);
  if (!b) throw new Error('no item ' + id + ' on ' + V.screen + ': ' + V.items().map((i) => i.id).join(' '));
  V.tap(b.x + b.w / 2, b.y + b.h / 2);
  wait(0.4);
}
// Which item has the ring: it is the last box drawn, with a radius of 19.
let last = null;
const realRr = FS.Render.rr;
FS.Render.rr = (ctx, x, y, w, h, r) => ((last = [x, y, w, h, r]), realRr(ctx, x, y, w, h, r));
function ringed() {
  last = null;
  V.draw(paper());
  if (!last || last[4] !== 19) return null;
  const b = V.items().find((i) => Math.abs(i.x - 7 - last[0]) < 1 && Math.abs(i.w + 14 - last[2]) < 1 && Math.abs(i.y - 7 - last[1]) < 9);
  return b ? b.id : null;
}
function walk(setup) {
  const paths = {};
  const queue = [[]];
  while (queue.length) {
    const keys = queue.shift();
    setup();
    V.tap(-9, -9);
    press('right');
    keys.forEach(press);
    const id = ringed();
    if (!id || paths[id]) continue;
    paths[id] = keys;
    for (const k of ['up', 'down', 'left', 'right']) queue.push(keys.concat(k));
  }
  return paths;
}

// ------------------------------------------------------------ the states
const LONG = {
  tip: 'Curls a pass around the nearest defender into the run of a teammate.',
  act: 'With the ball, when a teammate is running ahead',
  warn: 'A bright curved line shows on the ground before the kick',
  weak: 'The teammate who gets it must stop for a moment to trap it',
  beat: 'Stand next to the teammate who is going to get the pass',
  clue: 'Straight lines are for buses. This one goes round the corner.',
};
const stretch = (q) => {
  for (const k in LONG) if (q[k]) q[k] = LONG[k];
  return q;
};
function screen(name, v, extra, taps) {
  return () => {
    V.open('none');
    V.open(name, v, extra ? extra() : {});
    wait(0.5);
    for (const id of taps || []) tap(id);
    took();
  };
}
const rookie = () => Object.assign(fx.vm('long'), { powers: { got: 23, of: 110, mastered: 1, masters: 22, fresh: ['becks.corner'] } });
const cardOf = (key) => {
  if (key === 'captain') return { key, star: FS.Legends.star(px.legend('Abuela')), num: 9, pos: 'fwd' };
  const s = FS.STARS.find((q) => q.id === key);
  return { key, star: s, num: s.num, pos: s.pos };
};
const cases = [];
const add = (label, setup) => cases.push([label, setup]);
const powers = (key, state, taps, tune, more) =>
  screen('powers', rookie(), () => {
    const view = px.playerView(key, state);
    view.moves.forEach(stretch);
    view.moves.forEach((q) => (q.note = q.state === 'locked' ? 'Collected · Reach level ' + q.slot + ' this career' : ''));
    if (tune) tune(view);
    return Object.assign({ powers: view, card: cardOf(key) }, more);
  }, taps);
const KEYS = FS.MoveList.STARS.concat('captain');
for (const key of KEYS) {
  for (const state of ['new', 'mid', 'open', 'done']) {
    for (const q of FS.MoveList.of(key)) add('powers ' + key + ' ' + state + ' ' + q.id, powers(key, state, ['move:' + q.id]));
  }
}
for (const evo of ['none', 'pick', 'on', 'asleep']) {
  add('powers upgrade ' + evo, powers('becks', 'mid', [], (v) => Object.assign(v.evo, { state: evo, name: 'WHIP IT', text: 'The ball bends further and flies a good bit faster', works: evo === 'on' ? [v.equipped] : ['becks.bend', 'becks.satellite'] })));
}
for (const [state, by] of [['locked', ''], ['open', ''], ['banked', 'feat'], ['done', 'easy']]) {
  add('powers challenge ' + state, powers('loco', 'open', ['move:loco.circus'], (v) => Object.assign(v.challenge, { state, by, feat: { text: 'Regain a clearance that you banked off the wall', n: 1, need: 2 }, easy: { text: 'Make saves in your career matches', n: 2, need: 6 } })));
}
const albumView = (tune) => () => {
  const a = px.albumView();
  for (const s of a.stars) s.entries.forEach(stretch);
  if (tune) tune(a);
  return { powers: a };
};
const album = (taps, tune) => screen('powerAlbum', rookie(), albumView(tune), taps);
const full = (e) => Object.assign(e, { facts: { uses: 112, good: 80, goals: 31, assists: 22, saves: 19, wins: 14 }, story: { got: { ch: 'rio', foe: '' }, first: { ch: 'rio', foe: 'The Very Long Sardines' }, foil: { ch: 'rio', foe: 'The Very Long Sardines' } } });
add('album', album([]));
add('album fresh', album([], (a) => (a.stars[1].entries[0].fresh = true)));
for (const id of ['arana', 'loco', 'capitano', 'becks', 'oscar', 'migue']) {
  add('album star ' + id, album(['star:' + id]));
  for (let i = 0; i < 5; i++) add('album card ' + id + ' ' + i, album(['star:' + id, 'card:' + i], (a) => a.stars.forEach((s) => s.entries.forEach((e) => e.state !== 'hidden' && full(e)))));
}
const profile = (name, how, side) =>
  screen('profile', how(), () => {
    const data = fx.profile(name);
    data.card.move = { id: 'arana.thread', name: 'KING OF THE JUNGLE', icon: '👑', slot: 10, tip: '' };
    return { profile: data };
  }, side);
// A card with BEST BOND and RETRAIN along its bottom row too.
const bonded = () => {
  const key = fx.profile('full').card.key;
  const tier = { name: 'BEST OF FRIENDS', icon: '💛', color: '#ffd23a' };
  return Object.assign(rookie(), { chem: { pairs: [{ a: key, b: 'loco', who: [{ key, n: 'Tarzán' }, { key: 'loco', n: 'El Loco' }], tier }] } });
};
for (const name of ['full', 'keeper', 'story', 'empty']) {
  add('card front ' + name, profile(name, rookie, []));
  add('card back ' + name, profile(name, rookie, ['flip']));
}
add('card front with bonds', profile('full', bonded, []));
add('card front to retrain', screen('profile', bonded(), () => {
  const data = fx.profile('full');
  Object.assign(data.card, { pending: 0, retrain: true, move: { id: 'arana.arms', name: 'EIGHT ARMS', icon: '🕷️', slot: 1, tip: '' } });
  return { profile: data };
}));
add('star album with button', screen('album', rookie(), () => ({ album: fx.album() })));
add('star album prizes with button', screen('album', rookie(), () => ({ album: fx.album() }), ['group:prizes']));

// ------------------------------------------------------------ every state
const broke = [];
const small = [];
const squeezed = [];
const outside = [];
const onButton = [];
const buttons = [];
const onWords = [];
const cut = [];
const changed = [];
const onlySigns = (s) => /^[^\p{L}\p{N}]+$/u.test(s);
for (const [name, setup] of cases) {
  let p;
  let list;
  try {
    setup();
    const before = JSON.stringify(V.kit.S.extra);
    p = paper(() => V.painting);
    V.draw(p);
    list = V.items();
    if (JSON.stringify(V.kit.S.extra) !== before) changed.push(name);
  } catch (e) {
    broke.push(name + ': ' + e.message);
    continue;
  }
  const ours = /^(powers|album)/.test(name);
  p.words.forEach((t, i) => {
    if (t.size < MIN - 0.01 && !onlySigns(t.s)) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.squeeze < 0.7) squeezed.push(name + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
    if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) outside.push(name + ': ' + t.s);
    for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) onButton.push(name + ': "' + t.s + '" on ' + b.id);
    if (t.owner && !onlySigns(t.s)) {
      const b = list.find((q) => q.id === t.owner);
      if (b && (t.left < b.x - 4 || t.right > b.x + b.w + 4 || t.top < b.y - 14 || t.bottom > b.y + b.h + 4)) outside.push(name + ': ' + t.s + ' out of ' + b.id);
    }
    if (!ours) return;
    if (t.s.endsWith('…')) cut.push(name + ': ' + t.s);
    // A heading is drawn twice, the second over its own shadow.
    for (const q of p.words.slice(i + 1)) if (q.s !== t.s && !onlySigns(t.s) && !onlySigns(q.s) && t.left < q.right - 2 && t.right > q.left + 2 && t.top < q.bottom - 2 && t.bottom > q.top + 2) onWords.push(name + ': "' + t.s + '" on "' + q.s + '"');
  });
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) buttons.push(name + ': ' + b.id + ' ' + b.w + 'x' + b.h);
    for (const c of list) if (c !== b && c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y) buttons.push(name + ': ' + b.id + ' on ' + c.id);
  }
}
ok(cases.length + ' screens and states draw', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing it was given', !changed.length, changed.slice(0, 5));
ok('no words under ' + MIN, !small.length, small.slice(0, 8));
ok('no words squeezed out of shape', !squeezed.length, squeezed.slice(0, 8));
ok('no words off the screen or out of their button', !outside.length, outside.slice(0, 8));
ok('no words run onto a button that is not theirs', !onButton.length, onButton.slice(0, 8));
ok('no words over other words', !onWords.length, onWords.slice(0, 8));
ok('no words cut short on the new screens', !cut.length, cut.slice(0, 8));
ok('buttons are on screen, at least ' + HIGH + ' high and apart', !buttons.length, buttons.slice(0, 8));
cases.find((c) => c[0] === 'card front with bonds')[1]();
ok('the card front was checked with POWERS, BEST BOND and TRAIN all on it', !!(at('powers') && at('bonds') && at('train')), V.items().map((b) => b.id));
cases.find((c) => c[0] === 'card front to retrain')[1]();
ok('and with RETRAIN', !!(at('powers') && at('bonds') && at('retrain')), V.items().map((b) => b.id));

// ------------------------------------------------------ arrows reach everything
const lost = [];
const WALK = cases.filter(([name]) => !/^powers (?!becks mid|captain mid)/.test(name) && !/^album card (?!arana|migue)/.test(name));
for (const [name, setup] of WALK) {
  setup();
  const want = V.items().filter((b) => !b.off).map((b) => b.id);
  const got = walk(setup);
  for (const id of want) if (!got[id]) lost.push(name + ': ' + id);
}
ok('the arrows reach every button that does something, on ' + WALK.length + ' of them', !lost.length, lost.slice(0, 8));

// ------------------------------------------------------------ what they ask for
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function does(what, setup, steps, want) {
  for (const how of ['tap', 'keys']) {
    setup();
    for (const id of steps) {
      if (how === 'tap') tap(id);
      else {
        const paths = walk_from(id);
        paths.forEach(press);
        press('ok');
        wait(0.4);
      }
    }
    const got = took();
    ok(what + ' (' + how + ')', same(got, want), got);
  }
}
// The arrow presses from where the focus is now to that button, tried breadth first
// on the items' places, the way V.step moves.
function walk_from(id) {
  const items = V.items();
  if (!items.find((b) => b.id === id)) throw new Error('no ' + id);
  const start = items.find((b) => b.on).id;
  const S = V.kit.S;
  const keep = S.focus;
  const keys = S.keys;
  const queue = [[start, []]];
  const seen = new Set([start]);
  let found = null;
  while (queue.length && !found) {
    const [from, path] = queue.shift();
    if (from === id) found = path;
    else
      for (const k of ['up', 'down', 'left', 'right']) {
        S.focus = from;
        S.keys = true;
        press(k);
        const to = V.items().find((b) => b.on).id;
        if (!seen.has(to)) {
          seen.add(to);
          queue.push([to, path.concat(k)]);
        }
      }
  }
  S.focus = keep;
  S.keys = true;
  if (!found) throw new Error('arrows never reach ' + id + ' from ' + start);
  if (!keys) S.keys = true;
  return found;
}
const mid = powers('becks', 'mid');
does('EQUIP asks for the move being looked at', mid, ['move:becks.backspin', 'equip'], [['equip', 'becks', 'becks.backspin']]);
does('TRY IN PRACTICE works for a locked move', mid, ['move:becks.satellite', 'try'], [['try', 'becks', 'becks.satellite']]);
does('a locked move cannot be equipped', mid, ['move:becks.satellite'], []);
mid();
tap('move:becks.satellite');
ok('its EQUIP is off', at('equip').off);
mid();
ok('the equipped move is looked at first, and its EQUIP is off', at('equip').off && at('move:becks.corner').on);
does('BACK from the powers page', mid, ['back'], [['back']]);
mid();
press('back');
ok('escape goes back too', same(took(), [['back']]));
powers('becks', 'mid', [], null, { look: 'becks.backspin' })();
ok('coming back from practice looks at the move that was tried', !at('equip').off && at('move:becks.backspin').on);
// The lead's side may answer, or refresh the screen itself: either way the choice stays.
for (const refresh of [false, true]) {
  mid();
  tap('move:becks.backspin');
  const after = px.playerView('becks', 'mid');
  after.equipped = 'becks.backspin';
  after.moves[1].state = 'open';
  after.moves[2].state = 'on';
  equipped = after;
  if (refresh) FS.Road.equipMove = () => (V.refresh(rookie(), { powers: after, card: cardOf('becks') }), after);
  tap('equip');
  ok('after EQUIP the card says so and stays' + (refresh ? ', when the screen is refreshed' : ''), at('equip').off && at('equip').label === '✓ EQUIPPED' && at('move:becks.backspin').on, V.items().map((b) => b.id + (b.on ? '*' : '')));
  FS.Road.equipMove = (key, id) => (asked.push(['equip', key, id]), equipped);
  equipped = null;
}

const card = profile('full', rookie, []);
const key = fx.profile('full').card.key;
does('POWERS on the card opens that player', card, ['powers'], [['powers', key]]);
const starAlbum = screen('album', rookie(), () => ({ album: fx.album() }));
does('POWER ALBUM is beside the star album', starAlbum, ['powers'], [['album']]);
const top = album([]);
does('BACK leaves the album and marks it looked at', top, ['back'], [['seen'], ['back']]);
top();
tap('star:loco');
tap('card:1');
press('back');
ok('escape closes the card first', !!at('card:1') && same(took(), []));
wait(0.4);
press('back');
ok('then the star, which has been looked at', !!at('star:loco') && at('star:loco').on && same(took(), [['seen']]));
wait(0.4);
press('back');
ok('then the album', same(took(), [['seen'], ['back']]));
top();
tap('star:arana');
tap('prevstar');
tap('card:0');
tap('prevcard');
ok('the stars and the cards go round', V.draw(paper()) === undefined && !!at('nextcard'));
top();
tap('star:migue');
const names = () => {
  const p = paper();
  V.draw(p);
  return p.words.map((w) => w.s).join(' | ');
};
let said = names();
for (let i = 0; i < 5; i++) {
  tap('card:' + i);
  said += names();
  tap('back');
}
ok('a card not found gives a clue and never its name', /buses/.test(said) && /NOT FOUND/.test(said) && !FS.MoveList.of('migue').some((q) => said.includes(q.name)));
album(['star:arana', 'card:0'], (a) => (a.stars[0].entries[0].story = { got: { ch: 'rio', foe: '' }, first: { ch: 'nowhere', foe: '' }, foil: null }))();
said = names();
ok('a story says only what is known', /Got it: /.test(said) && !/against|First used|Mastered:|undefined|null/.test(said), said);

// ------------------------------------------------------------ a Classic career
const classic = fx.vm('long');
screen('profile', classic, () => ({ profile: fx.profile('full') }))();
ok('no POWERS button on a Classic card', !at('powers'));
screen('album', classic, () => ({ album: fx.album() }))();
ok('no POWER ALBUM button in a Classic career', !at('powers'));

// ------------------------------------------------------------ full time
const NEWS = ['seen', 'first', 'challenge', 'foil', 'earned'].map((k, i) => ({ k, key: 'becks', id: 'becks.corner', icon: '↪️', text: ['New move seen: Ricochet Rocket', 'Becks used Around the Corner for the first time', 'Becks won his challenge. Satellite Kick at level 10!', 'Pinball is now a foil card', 'Migueldinho can use Thunderhead 21 now'][i] }));
const strip = [];
for (const n of [1, 3, 5]) {
  for (const t of [0, 1.5, 2, 9]) {
    const p = paper();
    const list = NEWS.slice(0, n);
    const before = JSON.stringify(list);
    FS.PowerView.drawNews(p, t, list);
    if (JSON.stringify(list) !== before) strip.push('changed the news');
    for (const w of p.words) if (!onlySigns(w.s) && (w.left < -50 || w.right > 244 || w.top < 170 || w.bottom > 612 || w.size < MIN - 0.01 || w.s.endsWith('…'))) strip.push(n + ' at ' + t + ': ' + w.s);
    if (t === 9 && !p.words.length) strip.push('nothing drawn');
  }
}
FS.PowerView.drawNews(paper(), 2, null);
ok('the full-time news stays down the left side, clear of the box, the milestones and the buttons', !strip.length, strip.slice(0, 6));

// ------------------------------------------------------------ the pictures
// Everything a picture asks of the canvas, written down.
function tape() {
  const log = [];
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => (log.push(String(k) + ' ' + a.map((v) => (typeof v === 'number' ? v.toFixed(1) : typeof v === 'object' ? JSON.stringify(v) : v)).join(',')), { addColorStop() {} })),
    set: (o, k, v) => (log.push(String(k) + '=' + (typeof v === 'number' ? v.toFixed(2) : v)), (o[k] = v), true),
  });
  return { ctx, log };
}
const ids = FS.MoveList.ENTRIES.concat(FS.MoveList.of('captain').map((q) => q.id));
ok('110 entries and the captain’s ten', ids.length === 120 && new Set(ids).size === 120, ids.length);
ok('every one of them has a picture', ids.every((id) => FS.PowerArt.has(id)), ids.filter((id) => !FS.PowerArt.has(id)));
const drawn = {};
const failed = [];
for (const id of ids) {
  const got = [0, 0.9, 1.7].map((t) => {
    const q = tape();
    try {
      if (!FS.PowerArt.draw(q.ctx, id, 0, 0, 200, 110, t)) failed.push(id);
    } catch (e) {
      failed.push(id + ': ' + e.message);
    }
    return q.log.join(';');
  });
  if (got[0] === got[1] && got[1] === got[2]) failed.push(id + ' does not move');
  drawn[id] = got.join('|');
}
ok('every picture draws and moves', !failed.length, failed.slice(0, 6));
ok('no two pictures are the same', new Set(Object.values(drawn)).size === ids.length);
ok('an id nobody has gets no picture', ['becks.nothing', 'nobody.evo', 'captain.evo', '', 'toString', undefined].every((id) => FS.PowerArt.draw(tape().ctx, id, 0, 0, 10, 10, 0) === false));
const still = device(true).FS;
const frame = (t) => {
  const q = tape();
  still.PowerArt.draw(q.ctx, 'becks.bend', 0, 0, 200, 110, t);
  still.PowerArt.shine(q.ctx, 0, 0, 200, 110, t);
  return q.log.join(';');
};
ok('asked for less movement, pictures and foils stay still', frame(0) === frame(1.3));

console.log(bad ? '\n' + bad + ' FAILED' : '\nall ok');
process.exit(bad ? 1 : 0);
