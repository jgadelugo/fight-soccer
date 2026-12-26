'use strict';
// Headless check of the screen where a nickname is chosen (js/careertitleview.js), with the
// views a made-up career really gives: every state draws, no two buttons touch, words are big
// enough and stay off the buttons and off each other, keys alone reach everything, and a press
// asks for the right thing. The harness is tools/powerviewcheck.js's.
//   node tools/titleviewcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const B = require('./w3bfixture.js');
const careers = require('./w3careers.js').read();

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

let sent = [];
V.on = (a) => sent.push(JSON.parse(JSON.stringify(a)));
const took = () => {
  const a = sent;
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
// What a career really gives the screen.
function made(save, key, wear, tune) {
  const q = B.open(tune ? B.patch(save, tune) : save);
  if (wear) q.c.title(key, wear);
  return { titles: q.c.titles(key), card: q.c.profile(key).card };
}
const striker = (s) => {
  Object.assign(s.people.becks.st, { goals: 63, fights: 18, assists: 71 });
};
const STATES = {
  'a striker wearing one': made(careers.toured.save, 'becks', 'goals', striker),
  'a striker without': made(careers.toured.save, 'becks', null, striker),
  'a keeper, five of them': made(careers.toured.save, 'loco'),
  'a captain, counting late': made(careers.explorer.save, 'captain', 'rival'),
  'a new player': made(careers.rematch.save, 'tarzan'),
  'a long name': made(careers.toured.save, 'captain', 'immortal', (s) => {
    s.captain = { kind: 'custom', legend: { n: 'Bartholomew', num: 9, pos: 'fwd', stats: { spd: 80, pwr: 80, sht: 80, skl: 80, bal: 80 }, power: { base: 'rocket', name: 'WWWWWWWWWWWW' }, look: {} } };
  }),
};
// One earned somewhere else, and huge numbers.
const elsewhere = JSON.parse(JSON.stringify(STATES['a striker without']));
Object.assign(elsewhere.titles.list[0], { state: 'open', got: false, n: 0, since: '' });
Object.assign(elsewhere.titles.list[1], { n: 1000000, since: 'Counting since nicknames arrived.' });
STATES['earned in another career'] = elsewhere;
STATES['nothing to show'] = { titles: null };

const screen = (state) => () => {
  V.open('none');
  V.open('titles', fx.vm('long'), JSON.parse(JSON.stringify(STATES[state])));
  wait(0.5);
  took();
};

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
for (const name of Object.keys(STATES)) {
  let p;
  let list;
  try {
    screen(name)();
    const before = JSON.stringify(V.kit.S.extra);
    p = paper(() => V.painting);
    V.draw(p);
    list = V.items();
    if (JSON.stringify(V.kit.S.extra) !== before) changed.push(name);
  } catch (e) {
    broke.push(name + ': ' + e.message);
    continue;
  }
  p.words.forEach((t, i) => {
    if (t.size < MIN - 0.01 && !onlySigns(t.s)) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.squeeze < 0.7) squeezed.push(name + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
    if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) outside.push(name + ': ' + t.s);
    for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) onButton.push(name + ': "' + t.s + '" on ' + b.id);
    if (t.owner && !onlySigns(t.s)) {
      const b = list.find((q) => q.id === t.owner);
      if (b && (t.left < b.x - 4 || t.right > b.x + b.w + 4 || t.top < b.y - 14 || t.bottom > b.y + b.h + 4)) outside.push(name + ': ' + t.s + ' out of ' + b.id);
    }
    if (t.s.endsWith('…')) cut.push(name + ': ' + t.s);
    // A heading is drawn twice, the second over its own shadow.
    for (const q of p.words.slice(i + 1)) if (q.s !== t.s && !onlySigns(t.s) && !onlySigns(q.s) && t.left < q.right - 2 && t.right > q.left + 2 && t.top < q.bottom - 2 && t.bottom > q.top + 2) onWords.push(name + ': "' + t.s + '" on "' + q.s + '"');
  });
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) buttons.push(name + ': ' + b.id + ' ' + b.w + 'x' + b.h);
    for (const c of list) if (c !== b && c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y) buttons.push(name + ': ' + b.id + ' on ' + c.id);
  }
}
ok(Object.keys(STATES).length + ' states draw', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing it was given', !changed.length, changed.slice(0, 5));
ok('no words under ' + MIN, !small.length, small.slice(0, 8));
ok('no words squeezed out of shape', !squeezed.length, squeezed.slice(0, 8));
ok('no words off the screen or out of their button', !outside.length, outside.slice(0, 8));
ok('no words run onto a button that is not theirs', !onButton.length, onButton.slice(0, 8));
ok('no words over other words', !onWords.length, onWords.slice(0, 8));
ok('no words cut short', !cut.length, cut.slice(0, 8));
ok('buttons are on screen, at least ' + HIGH + ' high and apart', !buttons.length, buttons.slice(0, 8));

// ------------------------------------------------------ arrows reach everything
const lost = [];
for (const name of Object.keys(STATES)) {
  screen(name)();
  const want = V.items().filter((b) => !b.off).map((b) => b.id);
  const got = walk(screen(name));
  for (const id of want) if (!got[id]) lost.push(name + ': ' + id);
}
ok('the arrows reach every button', !lost.length, lost.slice(0, 8));

// ------------------------------------------------------------ what they ask for
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function does(what, state, id, want) {
  screen(state)();
  tap(id);
  const got = took();
  ok(what, same(got, want), got);
}
does('an earned one asks to be worn', 'a striker without', 'title:immortal', [{ a: 'title', key: 'becks', id: 'immortal' }]);
does('NO NICKNAME asks for none', 'a striker wearing one', 'none', [{ a: 'title', key: 'becks', id: null }]);
does('a locked one asks for nothing', 'a striker without', 'title:street', []);
does('one from another career can be worn', 'earned in another career', 'title:goals', [{ a: 'title', key: 'becks', id: 'goals' }]);
screen('a striker without')();
tap('back');
ok('BACK asks to go back', took().some((a) => a.a === 'back'));
screen('a striker without')();
tap('title:immortal');
tap('title:immortal');
ok('one press, one answer: a second before it is back does nothing', took().length === 1);

// What is told by colour is told by a word or a sign too.
const read = (name) => {
  screen(name)();
  const p = paper(() => V.painting);
  V.draw(p);
  return p.words.map((w) => w.s).join(' | ');
};
const words = read('a striker wearing one');
ok('worn, to wear and locked are each said in words', /★ WEARING/.test(words) && /WEAR ▶/.test(words) && /LOCKED/.test(words));
ok('the numbers are written out', /18 \/ 25/.test(words) && /71 \/ 100/.test(words));
ok('counting since is said', /Counting since/.test(words));

console.log(bad ? '\n' + bad + ' FAILED' : '\nall ok');
process.exit(bad ? 1 : 0);
