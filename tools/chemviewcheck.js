'use strict';
// Headless check of the chemistry screens (js/chemview.js) with the sample data in
// tools/chemfixture.js: every screen and state draws, words are big enough for a
// phone, stay on the screen and off the buttons, buttons are big and apart, taps
// and keys reach all of them and send the right action once, and the crew, card and
// rivalry screens keep every button they had.
//   node tools/chemviewcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const shape = require('./careershape.js');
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
function device() {
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [] });
  const w = {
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
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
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
const cf = require('./chemfixture.js')(FS, fx);

let sounds = [];
FS.Audio.sfx = (n) => sounds.push(n);
let sent = [];
V.on = (a) => sent.push(JSON.parse(JSON.stringify(a)));
const said = () => {
  const a = sent;
  sent = [];
  return a;
};
const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 120);
const wait = (sec) => {
  for (let i = 0; i < sec * 60; i++) V.step(IDLE, 1 / 60);
};
const at = (id) => V.items().find((b) => b.id === id);
function tap(id) {
  const b = at(id);
  if (!b) throw new Error('no item ' + id + ' on ' + V.screen + ': ' + V.items().map((i) => i.id).join(' '));
  V.tap(b.x + b.w / 2, b.y + b.h / 2);
}
const ids = () => V.items().map((b) => b.id);
const words = () => {
  const p = paper();
  V.draw(p);
  return p.words.map((w) => w.s).join(' | ');
};

// Which item has the ring: it is the last box drawn with that corner.
let ring = null;
const rr = FS.Render.rr;
FS.Render.rr = (ctx, x, y, w, h, r) => {
  if (r === 19) ring = [x, y, w, h];
  rr(ctx, x, y, w, h, r);
};
function ringed() {
  ring = null;
  V.draw(paper());
  if (!ring) return null;
  const b = V.items().find((i) => Math.abs(i.x - 7 - ring[0]) < 1 && Math.abs(i.w + 14 - ring[2]) < 1 && Math.abs(i.y - 7 - ring[1]) < 9);
  return b ? b.id : null;
}
// From a fresh screen, the arrow presses that put the ring on each item.
function walk(setup) {
  const go = (keys) => {
    setup();
    V.tap(-9, -9); // a tap on nothing hides the ring
    press('right'); // the first arrow only shows it
    keys.forEach(press);
    return ringed();
  };
  const paths = {};
  const queue = [[]];
  while (queue.length) {
    const keys = queue.shift();
    const id = go(keys);
    if (!id || paths[id]) continue;
    paths[id] = keys;
    for (const k of ['up', 'down', 'left', 'right']) queue.push(keys.concat(k));
  }
  return paths;
}

// A screen with its sample, after tapping through `taps`.
function screen(name, v, extra, taps) {
  const setup = () => {
    V.open('none');
    V.open(name, v, extra || {});
    wait(0.5);
    for (const id of taps || []) {
      tap(id);
      wait(0.4);
    }
    said();
  };
  setup.data = [v, extra];
  return setup;
}

// ------------------------------------------------------------ the samples
const wrong = [];
const prove = (what, found) => found.length && wrong.push(what + ': ' + found[0]);
for (const [n, how] of [['signed', 'some'], ['long', 'some'], ['new', 'new'], ['long', 'max'], ['twist', 'some']]) prove('vm ' + n + ' ' + how, shape.vm(cf.vm(n, how)));
cf.news().forEach((n, i) => prove('news ' + i, shape.chemnews(n)));
['full', 'quiet', 'empty'].forEach((n) => prove('done ' + n, shape.chemdone(cf.done(n))));
ok('the samples have the shapes in careershape.js', !wrong.length, wrong.slice(0, 5));

// ------------------------------------------------------------ every screen and state
const cases = [];
const add = (name, ...a) => cases.push([name, screen(...a)]);
const long = cf.vm('long', 'some');
const max = cf.vm('long', 'max');
const fresh = cf.vm('new', 'new');
const signed = cf.vm('signed', 'some');
for (const [n, v] of [['signed', signed], ['long', long], ['new', fresh], ['maxed', max]]) {
  add('bonds ' + n, 'bonds', v);
  add('bonds ' + n + ', crew', 'bonds', v, {}, ['tab:crew']);
  add('bonds ' + n + ', rival', 'bonds', v, {}, ['tab:rival']);
}
add('bonds long, crew page two', 'bonds', long, {}, ['tab:crew', 'more']);
for (const p of long.chem.pairs) add('bonds on ' + p.key, 'bonds', long, { key: p.key });
for (const p of max.chem.pairs) add('bonds maxed on ' + p.key, 'bonds', max, { key: p.key });
for (const n of [0, 1, 2, 3]) add('chemnews ' + n, 'chemnews', long, { news: cf.news().slice(n) });
for (const [n, v] of [['signed', signed], ['long', long], ['new', fresh], ['maxed', max]]) add('lineup ' + n, 'lineup', v);
add('lineup, swapping', 'lineup', long, {}, ['bench:migue']);
add('lineup, swapping keepers', 'lineup', long, {}, ['bench:dibu']);
add('lineup, a new signing', 'lineup', signed, { fresh: 'becks' });
for (const who of ['full', 'keeper', 'empty']) add('profile ' + who, 'profile', who === 'full' ? long : max, { profile: fx.profile(who) });
add('profile, flipped', 'profile', long, { profile: fx.profile('full') }, ['flip']);
for (const [n, v] of [['long', long], ['maxed', max], ['new', fresh]]) add('rivalry ' + n, 'rivalry', v, { rivalry: fx.rivalry() }, ['tab:crew']);

const broke = [];
const small = [];
const squeezed = [];
const outside = [];
const onButton = [];
const buttons = [];
const changed = [];
const overlap = [];
// The ones this check answers for; the rest of the shared screens has its own.
const MINE = /chem|bonds/i;
for (const [name, setup] of cases) {
  try {
    setup();
    wait(3);
    const before = JSON.stringify(setup.data);
    const p = paper(() => V.painting);
    V.draw(p);
    if (JSON.stringify(setup.data) !== before) changed.push(name);
    const list = V.items();
    for (const t of p.words) {
      const sign = /^[^\p{L}\p{N}]+$/u.test(t.s);
      if (t.size < MIN - 0.01 && !sign) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
      if (t.squeeze < 0.7) squeezed.push(name + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
      if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) outside.push(name + ': ' + t.s);
      for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) onButton.push(name + ': "' + t.s + '" on ' + b.id);
      if (t.owner && !sign && (MINE.test(name) || MINE.test(t.owner))) {
        const b = list.find((i) => i.id === t.owner);
        if (b && (t.left < b.x - 4 || t.right > b.x + b.w + 4 || t.top < b.y - 14 || t.bottom > b.y + b.h + 4)) outside.push(name + ': ' + t.s + ' out of ' + b.id);
      }
    }
    // Words over words, on the two screens that are all mine.
    if (MINE.test(name)) {
      const read = p.words.filter((t) => !/^[^\p{L}\p{N}]+$/u.test(t.s));
      for (let i = 0; i < read.length; i++) {
        for (let j = i + 1; j < read.length; j++) {
          const a = read[i];
          const b = read[j];
          // A heading and its own shadow are one thing.
          if (a.s !== b.s && a.left < b.right - 4 && a.right > b.left + 4 && a.top < b.bottom - 4 && a.bottom > b.top + 4) overlap.push(name + ': "' + a.s + '" and "' + b.s + '"');
        }
      }
    }
    for (const b of list) {
      if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) buttons.push(name + ': ' + b.id + ' ' + b.w + 'x' + b.h);
      for (const c of list) if (c !== b && c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y) buttons.push(name + ': ' + b.id + ' on ' + c.id);
    }
  } catch (e) {
    broke.push(name + ': ' + e.message);
  }
}
ok(cases.length + ' screens and states draw', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing', !changed.length, changed.slice(0, 5));
ok('words are ' + MIN + ' px or more', !small.length, small.slice(0, 5));
ok('no word is squeezed below 0.7', !squeezed.length, squeezed.slice(0, 5));
ok('nothing leaves the screen or its button', !outside.length, outside.slice(0, 5));
ok('no words lie on a button that is not theirs', !onButton.length, onButton.slice(0, 5));
ok('no words lie on other words', !overlap.length, overlap.slice(0, 5));
ok('buttons are ' + HIGH + ' or more each way and apart', !buttons.length, buttons.slice(0, 5));

// ------------------------------------------------------------ keys and taps
const lost = [];
for (const [name, setup] of cases.filter((c) => !/ on |maxed|signed/.test(c[0]))) {
  setup();
  wait(2);
  const want = V.items().filter((b) => !b.off).map((b) => b.id);
  const again = () => (setup(), wait(2));
  const got = walk(again);
  const missing = want.filter((id) => !got[id]);
  if (missing.length) lost.push(name + ': ' + missing.join(' '));
}
ok('arrows reach every button', !lost.length, lost.slice(0, 5));

// Once by tap and once by Enter, and nothing more on a second go.
function sends(what, setup, id, want) {
  const results = [];
  for (const by of ['tap', 'keys']) {
    const path = by === 'keys' ? walk(setup)[id] : null;
    setup();
    if (by === 'tap') {
      tap(id);
      wait(0.4);
      if (at(id)) tap(id);
    } else {
      V.tap(-9, -9);
      press('right');
      (path || []).forEach(press);
      press('ok');
      press('ok');
    }
    results.push(said());
  }
  ok(what, results.every((r) => JSON.stringify(r) === JSON.stringify([want])), results);
}
const mineOf = (v, id) => v.chem.pairs.find((p) => p.story.filter((s) => s.open && s.id !== 'friends').length > 1 && (!id || p.key === id));
const two = mineOf(max);
const other = two.story.find((s) => s.open && s.id !== 'friends' && s.id !== two.duo);
sends('PLAY THIS DUO sends duo', screen('bonds', max, { key: two.key }), 'duo:' + other.id, { a: 'duo', key: two.key, id: other.id });
const waiting = max.chem.pairs.find((p) => p.duo && !max.chem.duos.some((d) => d.key === p.key && d.id === p.duo) && p.who.every((c) => [max.team.gk, max.team.captain].concat(max.team.out).some((q) => q.key === c.key)));
sends('LEAD WITH THIS ONE sends duo', screen('bonds', max, { key: waiting.key }), 'lead', { a: 'duo', key: waiting.key, id: waiting.duo });
sends('BACK sends back', screen('bonds', long), 'back', { a: 'back' });
sends('the crew screen opens the bonds', screen('lineup', long), 'bonds', { a: 'bonds' });
sends('and while somebody waits', screen('lineup', long, {}, ['bench:migue']), 'bonds', { a: 'bonds' });
sends('the card opens the bonds of its player', screen('profile', long, { profile: fx.profile('full') }), 'bonds', { a: 'bonds', who: fx.profile('full').card.key });

// ------------------------------------------------------------ the bonds screen
screen('bonds', long)();
const start = [long.team.captain, long.team.out[0], long.team.out[1], long.team.gk];
ok('your four have six lines and four players', ids().filter((i) => i.startsWith('bond:')).length === 6 && ids().filter((i) => i.startsWith('who:')).length === 4, ids());
const line = ids().filter((i) => i.startsWith('bond:'))[3];
const lined = long.chem.pairs.find((p) => 'bond:' + p.key === line);
tap(line);
wait(0.4);
ok('a line picks its bond', words().includes(lined.who[0].n.toUpperCase() + ' + ' + lined.who[1].n.toUpperCase()));
const who = start[1];
const seen = new Set();
for (let i = 0; i < 3; i++) {
  tap('who:' + who.key);
  wait(0.4);
  seen.add(words().match(/\| ([^|]+ \+ [^|]+) \|/)[1]);
}
ok('a player goes through their three bonds', seen.size === 3 && [...seen].every((s) => s.includes(who.n.toUpperCase())), [...seen]);
const benched = long.chem.pairs.find((p) => p.who.some((c) => !start.some((q) => q.key === c.key)));
screen('bonds', long, { key: benched.key })();
ok('a bench bond opens on THE CREW', ids().includes('bond:' + benched.key) && !ids().some((i) => i.startsWith('who:')), ids());
screen('bonds', long, { who: 'loco' })();
ok('who opens on their strongest of the six', /EL LOCO/.test(words().split('|').find((s) => s.includes(' + ') && s.includes('EL LOCO')) || ''));
ok('an open duo that waits says why', /Not playing: /.test((screen('bonds', max, { key: waiting.key })(), words())));
screen('bonds', long, {}, ['tab:crew'])();
const picked = ids().filter((i) => i.startsWith('bond:'))[2];
tap(picked);
wait(0.4);
V.refresh(long, { key: null });
ok('a refresh keeps the tab and the choice', ids().includes(picked) && words().includes(long.chem.pairs.find((p) => 'bond:' + p.key === picked).who[1].n.toUpperCase()));
screen('bonds', fresh, {}, ['tab:rival'])();
ok('a rival with no duo says so', /None yet/.test(words()));
screen('bonds', max, {}, ['tab:rival'])();
ok('their duos come with how to stop them', (words().match(/HOW TO STOP IT/g) || []).length === 2);
const none = fx.vm('signed');
screen('bonds', none)();
ok('with no chemistry at all there is only BACK', ids().join() === 'back', ids());

// ------------------------------------------------------------ the news
const list = cf.news();
const news = screen('chemnews', long, { news: list });
V.open('none');
sounds = [];
V.open('chemnews', long, { news: list });
ok('no button at first', !ids().length, ids());
wait(0.5);
ok('one sound for the news', sounds.filter((s) => s === 'star').length === 1, sounds);
ok('it counts them', words().includes('1 / 4'));
V.tap(640, 300);
ok('a tap brings the button', ids().join() === 'next', ids());
tap('next');
ok('the same finger does not press it', words().includes('1 / 4') && !said().length);
wait(2);
ok('the button comes by itself', ids().join() === 'next');
for (let i = 2; i <= 4; i++) {
  tap('next');
  ok('on to ' + i + ' of 4', words().includes(i + ' / 4') && !said().length);
  wait(2);
}
tap('next');
tap('next');
ok('after the last, bonded once', JSON.stringify(said()) === '[{"a":"bonded"}]');
news();
said();
for (let i = 0; i < 6; i++) {
  press('back');
  wait(0.1);
}
ok('back carries on, and bonded once', JSON.stringify(said()) === '[{"a":"bonded"}]');
news();
for (let i = 0; i < 4; i++) {
  press('ok'); // skips
  wait(0.4);
  press('ok');
  wait(0.4);
}
ok('Enter alone gets through them', JSON.stringify(said()) === '[{"a":"bonded"}]');
V.open('none');
V.open('chemnews', long, { news: list });
ok('it starts again from the first', words().includes('1 / 4'));

// ------------------------------------------------------------ the screens that were there
const bare = (v) => {
  const c = Object.assign({}, v);
  delete c.chem;
  return c;
};
const shared = [
  ['lineup', long, {}],
  ['lineup', long, {}, ['bench:migue']],
  ['lineup', long, {}, ['bench:dibu']],
  ['lineup', signed, { fresh: 'becks' }],
  ['lineup', long, {}, ['bench:migue', 'drop']],
  ['profile', long, { profile: fx.profile('full') }],
  ['profile', long, { profile: fx.profile('full') }, ['flip']],
  ['rivalry', long, { rivalry: fx.rivalry() }, ['tab:crew']],
  ['rivalry', long, { rivalry: fx.rivalry() }],
];
const gone = [];
const extra = [];
for (const [name, v, ex, taps] of shared) {
  screen(name, bare(v), ex, taps)();
  const was = V.items();
  const text = words();
  if (ids().includes('bonds') || /THEIR DUOS|TEAM CHEMISTRY/.test(text)) extra.push(name + ' without chemistry');
  screen(name, v, ex, taps)();
  const now = V.items();
  for (const b of was) {
    const n = now.find((q) => q.id === b.id);
    if (!n || JSON.stringify(n) !== JSON.stringify(b)) gone.push(name + ' ' + (taps || []).join() + ': ' + b.id);
  }
}
ok('without vm.chem they are as they were', !extra.length, extra);
ok('with it every button is where it was', !gone.length, gone);
screen('lineup', long, {}, ['bench:migue'])();
ok('a held-up player shows what each swap does', /\+.*TWIN ENGINES/.test(words()) && /-.*BRICK WALL/.test(words()) && /[▲▼]\d+/.test(words()), words());
screen('lineup', long)();
ok('and nothing when nobody is held up', !/[▲▼]\d+/.test(words()));
screen('rivalry', long, { rivalry: fx.rivalry() }, ['tab:crew'])();
ok('their crew shows their duos', /THEIR DUOS/.test(words()));
// The swap itself still works with the strip under the cards.
screen('lineup', long, {}, ['bench:migue'])();
tap('swap:tarzan');
ok('a swap is still a swap', said().some((a) => a.a === 'lineup' && a.out.includes('migue')));

// ------------------------------------------------------------ full time
function result(done, t) {
  const p = paper();
  FS.ChemView.drawResult(p, t, done);
  return p.words;
}
ok('full time: nothing for null or an empty one', !result(null, 3).length && !result(cf.done('empty'), 3).length);
const full = [result(cf.done('full'), 0), result(cf.done('full'), 3), result(cf.done('quiet'), 3)];
const off = [].concat(...full).filter((t) => t.left < 0 || t.right > 1280 || t.top < 693 || t.bottom > 720 || t.size < MIN - 0.01 || t.squeeze < 0.7);
ok('full time: one strip under the buttons, readable', !off.length, off.slice(0, 5));
const strip = full[1].map((t) => t.s).join(' | ');
ok('full time: the two best gains and both sides’ duos', /\+13/.test(strip) && /\+9/.test(strip) && !/\+4( |$)/.test(strip) && /DUOS/.test(strip) && /THEIRS/.test(strip), strip);
const crossed = full.some((l) => l.some((a) => l.some((b) => a !== b && a.left < b.right - 2 && a.right > b.left + 2)));
ok('full time: nothing on top of anything', !crossed);

console.log(bad ? bad + ' FAILED' : 'all ok');
process.exit(bad ? 1 : 0);
