'use strict';
// Headless check of Road to Legend's screens (js/careerview.js) with the sample
// data in tools/careerfixture.js: every screen draws in every stage, buttons are
// big and apart, taps and keys alone send the right actions, once, and drawing
// changes nothing.
//   node tools/careerviewcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1));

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

// A canvas that keeps track of where the words land and how big they are.
function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left' };
  const stack = [];
  const words = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  const wide = (s) => Array.from(String(s)).length * px() * 0.52;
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
    measureText: (s) => ({ width: wide(s) }),
    fillText(s, x, y) {
      const w = wide(s) * st.sx;
      const left = st.x + x * st.sx - (st.align === 'center' ? w / 2 : st.align === 'right' || st.align === 'end' ? w : 0);
      words.push({ s: String(s), left, right: left + w, y: st.y + y * st.sy, size: px() * st.sy });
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
const said = () => {
  const a = sent;
  sent = [];
  return a;
};
const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 120);
const wait = (sec) => {
  for (let i = 0; i < sec * 120; i++) V.step(IDLE, 1 / 120);
};
const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const at = (id) => V.items().find((b) => b.id === id);
function tap(id) {
  const b = at(id);
  if (!b) throw new Error('no item ' + id + ' on ' + V.screen + ': ' + V.items().map((i) => i.id).join(' '));
  V.tap(...middle(b));
}

// Which item has the ring: it is the last box drawn.
let last = null;
const rr = FS.Render.rr;
FS.Render.rr = (ctx, x, y, w, h, r) => {
  last = [x, y, w, h, r];
  rr(ctx, x, y, w, h, r);
};
function ringed() {
  last = null;
  V.draw(paper());
  if (!last || last[4] !== 19) return null;
  const b = V.items().find((i) => Math.abs(i.x - 7 - last[0]) < 1 && Math.abs(i.w + 14 - last[2]) < 1 && Math.abs(i.y - 7 - last[1]) < 9);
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
// Keys only: walk to the item and press OK.
function choose(setup, id) {
  const paths = walk(setup);
  if (!paths[id]) throw new Error('arrows never reach ' + id);
  setup();
  V.tap(-9, -9);
  press('right');
  paths[id].forEach(press);
  said();
  press('ok');
}

// ------------------------------------------------------------ the screens
const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
function screen(name, v, extra, sec) {
  return () => {
    V.open(name, v, extra);
    wait(sec === undefined ? 3 : sec);
  };
}
const LONG = () => {
  const v = fx.vm('retry');
  v.saved = false;
  v.captain.custom = true;
  v.team.captain.n = 'WWWWWWWWWWWW';
  v.team.captain.special.name = 'WWWWWWWWWWWWWWWWWW';
  v.rival.captain = fx.captain('nonna');
  v.rival.signed = fx.card('bala');
  v.team.out[1] = fx.card('migue', 130);
  return v;
};
const SHELF = () => ['nonna', 'beto', 'iman', 'siesta', 'chancla', 'mareo'].map((id) => fx.captain(id));
const STAGES = ['new', 'signing', 'signed', 'twist', 'derby', 'captain', 'boss', 'retry', 'cleared'];

const cases = [
  ['origin', screen('origin', null, { origins: fx.origins() })],
  ['origin, replacing', screen('origin', null, { origins: fx.origins(), replace: true })],
  ['origin, broken save', screen('origin', null, { origins: fx.origins(), broken: true })],
];
for (const s of STAGES) {
  cases.push(['hub ' + s, screen('hub', fx.vm(s))]);
  cases.push(['lineup ' + s, screen('lineup', fx.vm(s))]);
}
cases.push(['hub long names, not saved', screen('hub', LONG())], ['lineup long names', screen('lineup', LONG())]);
const two = fx.vm('signed');
two.team.bench = [fx.card('becks', 20), fx.card('migue')];
cases.push(['lineup two on the bench', screen('lineup', two)]);
const pack = (ids) => {
  const v = fx.vm('signing');
  v.offer = ids.map((id) => fx.card(id));
  return v;
};
cases.push(['pack', screen('pack', pack(['chipi', 'oscar', 'magic']))], ['pack long names', screen('pack', pack(['migue', 'caroloca', 'bala']))], ['pack of one', screen('pack', pack(['dibu']))], ['pack of none', screen('pack', pack([]))]);
const signing = fx.vm('signed').signing;
cases.push(['news', screen('news', fx.vm('signed'), { signing })], ['news, rival got nobody', screen('news', fx.vm('signed'), { signing: { you: signing.you, rival: null, replaced: null } })]);
const replay = fx.outcome(true);
replay.replay = true;
replay.gains.forEach((g) => {
  g.gained = 0;
  g.up = false;
  g.before = g.after;
});
cases.push(['growth lost', screen('growth', fx.vm('signing'), { outcome: fx.outcome(false) })], ['growth level up', screen('growth', fx.vm('twist'), { outcome: fx.outcome(true) })], ['growth replay', screen('growth', fx.vm('cleared'), { outcome: replay })]);
cases.push(['captain, empty shelf', screen('captain', fx.vm('captain'), { shelf: [] })], ['captain, full shelf', screen('captain', fx.vm('captain'), { shelf: SHELF() })], ['captain, custom', screen('captain', LONG(), { shelf: [fx.captain('beto')] })]);
cases.push(['summary', screen('summary', fx.vm('cleared'))]);

// ------------------------------------------- drawing, words and button shapes
const broke = [];
const changed = [];
const small = [];
const outside = [];
const shape = [];
function look(name, v, extra) {
  const before = JSON.stringify([clone(v), clone(extra)]);
  const p = paper();
  try {
    V.draw(p);
  } catch (e) {
    broke.push(name + ': ' + e.message);
  }
  if (JSON.stringify([clone(v), clone(extra)]) !== before) changed.push(name);
  return p.words;
}
const inspect = (name, words) => {
  for (const t of words) {
    if (t.size < 14.99 && !/^[^\p{L}\p{N}]+$/u.test(t.s)) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.left < -2 || t.right > 1282) outside.push(name + ': ' + t.s);
  }
};
for (const [name, setup] of cases) {
  const open = V.open;
  let v;
  let extra;
  V.open = (s, a, b) => {
    v = a;
    extra = b;
    open(s, a, b);
  };
  setup();
  V.open = open;
  inspect(name, look(name, v, extra));
  const list = V.items();
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < 56) shape.push(name + ': ' + b.id);
    for (const c of list) if (c !== b && c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y) shape.push(name + ': ' + b.id + ' on ' + c.id);
  }
  // Halfway through whatever moves, too.
  V.open(V.screen, v, extra);
  for (const t of [0, 0.5, 0.5, 0.4]) {
    wait(t);
    look(name, v, extra);
  }
}
// The second yes on the two screens that have one.
for (const [name, setup, first] of [['origin confirm', cases[1][1], 'origin:madrid'], ['pack confirm', screen('pack', pack(['migue', 'caroloca', 'bala'])), 'card:migue']]) {
  setup();
  tap(first);
  wait(0.5);
  inspect(name, look(name));
  const list = V.items();
  ok(name + ': two buttons, big and apart', list.length === 2 && list.every((b) => b.h >= 56 && b.x >= 0 && b.x + b.w <= 1280 && b.y + b.h <= 720) && list[0].x + list[0].w <= list[1].x, list);
}
ok(cases.length + ' screens and stages draw', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing it was given', !changed.length, changed.slice(0, 5));
ok('no words under 15', !small.length, small.slice(0, 8));
ok('no words off the sides', !outside.length, outside.slice(0, 8));
ok('buttons are on screen, at least 56 high and do not overlap', !shape.length, shape.slice(0, 8));

const results = [];
for (const o of [fx.outcome(false), fx.outcome(true), replay]) {
  for (const t of [0, 1, 5]) {
    const p = paper();
    const before = JSON.stringify(o);
    try {
      V.drawResult(p, t, o);
    } catch (e) {
      results.push(e.message);
    }
    if (JSON.stringify(o) !== before) results.push('changed the outcome');
    for (const w of p.words) if (w.left < 250 || w.right > 1030 || w.y < 344 || w.y > 606 || w.size < 14.99) results.push(w.s);
  }
}
ok('the full-time box draws inside [250, 344, 780, 262]', !results.length, results.slice(0, 8));

// ------------------------------------------------------ arrows reach everything
const lost = [];
for (const [name, setup] of cases) {
  setup();
  const want = V.items().filter((b) => !b.off).map((b) => b.id);
  const got = walk(setup);
  for (const id of want) if (!got[id]) lost.push(name + ': ' + id);
}
ok('the arrows reach every button that does something', !lost.length, lost.slice(0, 8));

// ------------------------------------------------------- actions by tap and keys
function sends(what, setup, steps, want) {
  const got = {};
  for (const how of ['tap', 'keys']) {
    setup();
    said();
    let before = setup;
    const done = [];
    try {
      for (const id of steps) {
        if (how === 'tap') tap(id);
        else {
          choose(before, id);
          // choose() left us just after the press.
        }
        wait(0.4);
        done.push(id);
        const sofar = done.slice();
        before = () => {
          setup();
          for (const d of sofar) {
            tap(d);
            wait(0.4);
          }
        };
      }
      got[how] = said().slice(-1);
    } catch (e) {
      got[how] = e.message;
    }
  }
  const same = JSON.stringify([want]);
  ok(what, JSON.stringify(got.tap) === same && JSON.stringify(got.keys) === same, got);
}
const origin = screen('origin', null, { origins: fx.origins() });
for (const id of ['barcelona', 'madrid', 'brazil', 'argentina']) sends('start ' + id, origin, ['origin:' + id, 'yes'], { a: 'start', origin: id });
sends('start over an old career', screen('origin', null, { origins: fx.origins(), replace: true }), ['origin:brazil', 'yes'], { a: 'start', origin: 'brazil' });
sends('origin back', origin, ['back'], { a: 'back' });
const hub = (s) => screen('hub', fx.vm(s));
sends('hub play', hub('signed'), ['play'], { a: 'play' });
sends('hub my crew', hub('signed'), ['crew'], { a: 'go', to: 'lineup' });
sends('hub new career', hub('signed'), ['new'], { a: 'go', to: 'origin' });
sends('hub back', hub('signed'), ['back'], { a: 'back' });
sends('hub open the pack', hub('signing'), ['pack'], { a: 'go', to: 'pack' });
sends('hub bring your legend', hub('captain'), ['captain'], { a: 'go', to: 'captain' });
sends('hub change captain later', hub('retry'), ['captain'], { a: 'go', to: 'captain' });
sends('hub summary', hub('cleared'), ['summary'], { a: 'go', to: 'summary' });
sends('hub replay', hub('cleared'), ['replay'], { a: 'replay' });
const crew = screen('lineup', fx.vm('signed'));
sends('lineup swaps the first place', crew, ['bench:becks', 'out:tarzan'], { a: 'lineup', out: ['becks', 'chipi'] });
sends('lineup swaps the second place', crew, ['bench:becks', 'out:chipi'], { a: 'lineup', out: ['tarzan', 'becks'] });
sends('lineup done', crew, ['done'], { a: 'back' });
const off = fx.vm('signed');
off.team.suggested = ['tarzan', 'becks'];
sends('lineup suggested', screen('lineup', off), ['suggested'], { a: 'lineup', out: ['tarzan', 'becks'] });
const offer = screen('pack', fx.vm('signing'));
for (const id of ['chipi', 'oscar', 'magic']) sends('pack signs ' + id, offer, ['card:' + id, 'yes'], { a: 'choose', id });
sends('pack later', offer, ['back'], { a: 'back' });
sends('pack of one', screen('pack', pack(['dibu'])), ['card:dibu', 'yes'], { a: 'choose', id: 'dibu' });
sends('news next', screen('news', fx.vm('signed'), { signing }), ['next'], { a: 'next' });
sends('growth next', screen('growth', fx.vm('twist'), { outcome: fx.outcome(true) }), ['next'], { a: 'next' });
const cap = screen('captain', fx.vm('captain'), { shelf: SHELF() });
sends('captain make one', cap, ['create'], { a: 'captain', how: 'create' });
sends('captain stay', cap, ['stay'], { a: 'captain', how: 'stay' });
for (const i of [0, 4, 5]) sends('captain from the shelf, ' + i, cap, ['shelf:' + i], { a: 'captain', how: 'shelf', i });
sends('captain back', cap, ['back'], { a: 'back' });
sends('summary replay', screen('summary', fx.vm('cleared')), ['replay'], { a: 'replay' });
sends('summary done', screen('summary', fx.vm('cleared')), ['back'], { a: 'back' });

// ------------------------------------------------------------- once, and safe
function twice(what, setup, steps) {
  const out = [];
  for (const how of ['tap', 'ok']) {
    const ready = () => {
      setup();
      for (const id of steps.slice(0, -1)) {
        tap(id);
        wait(0.4);
      }
    };
    const id = steps[steps.length - 1];
    ready();
    said();
    if (how === 'tap') {
      const b = at(id);
      V.tap(...middle(b));
      V.tap(...middle(b));
      wait(1);
      V.tap(...middle(b));
    } else {
      choose(ready, id); // presses OK once
      press('ok');
      wait(1);
      press('ok');
      press('back');
    }
    out.push(said().length);
  }
  ok(what + ': one action however often it is pressed', out[0] === 1 && out[1] === 1, out);
}
twice('start', origin, ['origin:madrid', 'yes']);
twice('play', hub('signed'), ['play']);
twice('choose', offer, ['card:chipi', 'yes']);
twice('lineup swap', crew, ['bench:becks', 'out:chipi']);
twice('news', screen('news', fx.vm('signed'), { signing }), ['next']);
twice('captain', cap, ['shelf:1']);

origin();
tap('origin:madrid');
said();
tap('yes');
press('ok');
ok('a double tap cannot answer the second question by itself', !said().length && at('yes'));
V.open('hub', fx.vm('signed'));
press('ok');
V.tap(...middle(at('play')));
ok('presses in the first quarter second are ignored', !said().length);
wait(0.3);
press('ok');
ok('and count after it', said().length === 1);
press('ok');
ok('nothing more until the screen is shown again', !said().length);
V.refresh(fx.vm('signed'));
wait(0.3);
press('ok');
ok('refresh lets it through again', said().length === 1);

// The focus stays put across a refresh.
hub('signed')();
V.tap(-9, -9);
press('right');
press('left');
const was = ringed();
V.refresh(fx.vm('signed'));
ok('refresh keeps the focus', was && was !== 'play' && ringed() === was, [was, ringed()]);

// The pack: the reveal takes about two and a half seconds, and a press ends it.
for (const how of ['tap', 'ok']) {
  V.open('pack', fx.vm('signing'));
  wait(0.5);
  const hidden = !at('card:chipi') && !!at('back');
  if (how === 'tap') V.tap(640, 360);
  else press('ok');
  ok('pack: one ' + how + ' finishes the reveal without choosing', hidden && !!at('card:chipi') && !at('yes') && !said().length);
}
V.open('pack', fx.vm('signing'));
wait(2.1);
const still = !at('card:chipi');
wait(0.5);
ok('pack: the reveal ends by itself', still && !!at('card:chipi'));

// Escape, everywhere.
const backs = { origin: 'back', hub: 'back', lineup: 'back', pack: 'back', news: 'next', growth: 'next', captain: 'back', summary: 'back' };
const wrong = [];
for (const [name, setup] of cases) {
  setup();
  said();
  press('back');
  const got = said();
  if (got.length !== 1 || got[0].a !== backs[V.screen]) wrong.push([name, got]);
}
ok('Escape goes back from every screen (news and growth carry on)', !wrong.length, wrong.slice(0, 4));
for (const [name, setup, first] of [['origin', origin, 'origin:brazil'], ['pack', offer, 'card:oscar'], ['lineup', crew, 'bench:becks']]) {
  setup();
  tap(first);
  wait(0.4);
  said();
  press('back');
  ok(name + ': Escape first drops what was picked', !said().length && !!at(first), V.items().map((b) => b.id));
}

console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
