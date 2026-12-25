'use strict';
// Headless check of a player's legacy on the profile and of the rivalry's timeline
// (js/careerprofile.js, js/careerrivalry.js) with careers that were really played
// (tools/passportkit.js), and with far more than any of them holds: every player on
// every tab and page, the tickets, the way back, and the keys.
//   node tools/legacyviewcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const kit = require('./passportkit.js');
const shape = require('./careershape.js');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const MIN = 20; // words, in the game's 1280x720
const HIGH = 60; // buttons
const GAP = 8; // between two of them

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
    matchMedia: () => ({ matches: false, addEventListener() {} }),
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
const said = () => sent.splice(0);
const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 60);
const wait = (sec) => {
  for (let i = 0; i < sec * 60; i++) V.step(IDLE, 1 / 60);
};
const at = (id) => V.items().find((b) => b.id === id);
const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];
function tap(id) {
  const b = at(id);
  if (!b) throw new Error('no item ' + id + ': ' + V.items().map((i) => i.id).join(' '));
  V.tap(...middle(b));
  wait(0.3);
}
const clone = (v) => JSON.parse(JSON.stringify(v));
const words = () => {
  const p = paper(() => V.painting);
  V.draw(p);
  return p.words;
};
const text = () => words().map((w) => w.s).join(' | ');
function show(name, v, extra, taps) {
  V.open('none');
  V.open(name, v, extra);
  wait(0.3);
  (taps || []).forEach(tap);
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
// The arrow presses that put the ring on each button, and the buttons they never get to.
let paths = {};
function unreached(setup) {
  const want = V.items().filter((b) => !b.off).map((b) => b.id);
  paths = {};
  const queue = [[]];
  while (queue.length && Object.keys(paths).length < want.length) {
    const keys = queue.shift();
    setup();
    V.tap(-9, -9); // a tap on nothing hides the ring
    press('right'); // the first arrow only shows it
    keys.forEach(press);
    const id = ringed();
    if (!id || paths[id]) continue;
    paths[id] = keys;
    for (const k of ['up', 'down', 'left', 'right']) queue.push(keys.concat(k));
  }
  setup();
  return want.filter((id) => !paths[id]);
}

// ------------------------------------------------------- what every state is held to
const found = { broke: [], changed: [], small: [], squeezed: [], outside: [], onButton: [], buttons: [], lost: [] };
let states = 0;
let reached = 0;
const onlySigns = (s) => /^[^\p{L}\p{N}]+$/u.test(s);
const walked = new Set();
function look(what, setup, data) {
  states++;
  const before = JSON.stringify(data);
  let list;
  let all;
  try {
    setup();
    all = words();
    list = V.items();
  } catch (e) {
    found.broke.push(what + ': ' + e.message);
    return;
  }
  if (JSON.stringify(data) !== before) found.changed.push(what);
  for (const t of all) {
    if (t.size < MIN - 0.01 && !onlySigns(t.s)) found.small.push(what + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.squeeze < 0.7) found.squeezed.push(what + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
    if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) found.outside.push(what + ': ' + t.s);
    for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) found.onButton.push(what + ': "' + t.s + '" on ' + b.id);
    const own = t.owner && !onlySigns(t.s) && list.find((i) => i.id === t.owner);
    if (own && (t.left < own.x - 4 || t.right > own.x + own.w + 4 || t.top < own.y - 14 || t.bottom > own.y + own.h + 4)) found.outside.push(what + ': ' + t.s + ' out of ' + own.id);
  }
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) found.buttons.push(what + ': ' + b.id + ' ' + b.w + 'x' + b.h);
    for (const c of list) if (c !== b && c.x < b.x + b.w + GAP && c.x + c.w + GAP > b.x && c.y < b.y + b.h + GAP && c.y + c.h + GAP > b.y) found.buttons.push(what + ': ' + b.id + ' near ' + c.id);
  }
  // The keys, once for each different lay of the buttons.
  const lay = V.screen + list.map((b) => [b.id, b.x, b.y, b.off].join()).join(';');
  if (!walked.has(lay)) {
    walked.add(lay);
    reached++;
    for (const id of unreached(setup)) found.lost.push(what + ': ' + id);
  }
}
const pagesOf = () => (at('more') ? Number(at('more').label.split('/')[1].split(' ')[0]) : 1);
const tickets = { opened: 0, wrong: [] };
// Every row with a match in it holds its ticket up, and CLOSE and Escape put it down.
function ticketsOn(what, setup, data) {
  setup();
  const rows = V.items().filter((b) => /^(moment|cup):/.test(b.id)).map((b) => b.id);
  rows.forEach((id, i) => {
    look(what + ', ticket ' + id, () => (setup(), tap(id)), data);
    setup();
    said();
    tap(id);
    if (!at('close') || at('more') || at('flip')) tickets.wrong.push(what + ': ' + id + ' did not open');
    else tickets.opened++;
    if (i % 2) tap('close');
    else (press('back'), wait(0.3));
    if (at('close') || !at(id) || said().length) tickets.wrong.push(what + ': ' + id + ' did not close');
  });
}
// Every tab and every page of it. Returns the words of each tab.
function tour(what, screen, v, extra, first, tabs) {
  const seen = {};
  for (const tab of tabs) {
    const open = (page) => () => {
      show(screen, v, extra, first.concat('tab:' + tab));
      for (let i = 0; i < page; i++) tap('more');
    };
    try {
      open(0)();
    } catch (e) {
      found.broke.push(what + ' ' + tab + ': ' + e.message);
      continue;
    }
    const n = pagesOf();
    seen[tab] = '';
    for (let page = 0; page < n; page++) {
      const name = what + ' ' + tab + ' ' + (page + 1) + '/' + n;
      look(name, open(page), [v, extra]);
      open(page)();
      seen[tab] += ' | ' + text();
      ticketsOn(name, open(page), [v, extra]);
    }
  }
  return seen;
}

// ------------------------------------------------------------ careers really played
const PROFILE = ['stats', 'picks', 'marks', 'cups'];
const RIVALRY = ['face', 'matches', 'moments', 'crew'];
const wrongShape = [];
const missing = [];
const roles = [];
let players = 0;
let departed = 0;
function career(name, v, profiles, rivalry) {
  for (const p of profiles) {
    const what = name + ' ' + p.card.key;
    const extra = { profile: p };
    players++;
    if (p.legacy && !p.legacy.here) departed++;
    const wrong = shape.profile(p);
    if (wrong.length) wrongShape.push(what + ': ' + wrong[0]);
    look(what + ' front', () => show('profile', v, extra), [v, extra]);
    look(what + ' back', () => show('profile', v, extra, ['flip']), [v, extra]);
    const seen = tour(what, 'profile', v, extra, ['flip'], PROFILE);
    const l = p.legacy;
    if (!l) continue;
    // Nothing remembered is left out: every title, every moment, every old mark or what says it.
    const story = seen.marks || '';
    for (const t of l.titles) if (!story.includes(t.label)) missing.push(what + ': ' + t.label);
    for (const m of l.moments) if (!story.includes(m.title)) missing.push(what + ': ' + m.title);
    for (const m of p.marks) if (!story.includes(m.text) && !l.moments.some((q) => q.match && q.match.title === m.when)) missing.push(what + ': ' + m.text);
    for (const m of l.moments) if (m.role && !story.includes(m.role)) roles.push(what + ': ' + m.role);
    const squad = v.team && [v.team.gk, v.team.captain].concat(v.team.out, v.team.bench).some((c) => c.key === p.card.key);
    show('profile', v, extra);
    if (squad !== !!at('prev') || l.here === text().includes('USED TO PLAY FOR YOU')) missing.push(what + ': wrong about being in the crew');
  }
  if (!rivalry) return;
  const extra = { rivalry };
  const wrong = shape.rivalry(rivalry);
  if (wrong.length) wrongShape.push(name + ' rivalry: ' + wrong[0]);
  const seen = tour(name + ' rivalry', 'rivalry', v, extra, [], RIVALRY);
  const past = rivalry.past;
  if (!past) return;
  for (const m of past.timeline) if (!(seen.moments || '').includes(m.title)) missing.push(name + ' timeline: ' + m.title);
  for (const q of past.passed) if (!(seen.crew || '').includes(q.card.n.toUpperCase())) missing.push(name + ' passed: ' + q.key);
  for (const q of rivalry.signings) if (!(seen.crew || '').includes(q.card.n.toUpperCase())) missing.push(name + ' signing: ' + q.card.n);
}
for (const name of kit.NAMES) {
  const c = kit.player(kit.store(name)).c;
  const view = c.view();
  if (!view) continue;
  const keys = c.passport ? c.passport().people.map((q) => q.key) : [];
  career(name, clone(view), keys.map((k) => c.profile(k)).filter(Boolean).map(clone), c.rivalry ? clone(c.rivalry()) : null);
}
ok('careers: ' + players + ' players, ' + departed + ' of them gone, have the shapes in careershape.js', players > 40 && departed > 5 && !wrongShape.length, wrongShape.slice(0, 5));

// ------------------------------------------------------- far more than there ever is
const LONG = 'Maximiliáñño';
const long = fx.vm('long');
const heavy = fx.profile('story');
heavy.card = Object.assign({}, long.team.out[0], { n: LONG });
heavy.legacy.moments = Array.from({ length: 60 }, (_, i) => Object.assign({}, heavy.legacy.moments[i % 14], { id: 'big' + i, title: 'MOMENT ' + i + (i % 2 ? ' FOR ' + LONG.toUpperCase() : '') }));
heavy.legacy.bonds.forEach((b) => (b.name = LONG));
const gone = fx.profile('gone');
gone.card.n = LONG;
gone.marks = [];
const fresh = Object.assign(fx.profile('empty'), { legacy: fx.legacy('new'), active: true });
const feud = Object.assign(fx.rivalry(), { past: fx.past() });
const one = feud.past.passed[0];
feud.past.timeline = Array.from({ length: 60 }, (_, i) => Object.assign({}, feud.past.timeline[i % 23], { id: 'big' + i, title: 'MEETING ' + i }));
feud.past.passed = Array.from({ length: 30 }, (_, i) => {
  const card = fx.card(FS.STARS[i % FS.STARS.length].id);
  return Object.assign({}, one, { key: card.key + i, card: Object.assign(card, { key: card.key + i, n: i % 3 ? card.n : LONG }), instead: i % 4 ? LONG : '', now: ['theirs', 'yours', 'gone'][i % 3] });
});
feud.past.tormentor.name = LONG;
career('made up', long, [heavy, gone, fresh], feud);
show('rivalry', long, { rivalry: feud }, ['tab:moments']);
ok('60 meetings take 11 pages', pagesOf() === 11, pagesOf());
show('profile', long, { profile: fresh }, ['flip', 'tab:marks']);
ok('nothing to tell yet says so, on one page', !at('more') && /Go make one/.test(text()), text());
// The words of every page of a player's story.
const whole = (p) => {
  show('profile', long, { profile: p }, ['flip', 'tab:marks']);
  let all = text();
  for (let i = 1, n = pagesOf(); i < n; i++) (tap('more'), (all += ' | ' + text()));
  return all;
};
const chem = whole(heavy);
ok('chemistry shows when there is some', /GETS ON WITH/.test(chem) && /THE TWIN STORMS/.test(chem), chem);
ok('and is absent when there is none', !/GETS ON WITH/.test(whole(gone)));
show('profile', long, { profile: gone }, ['flip', 'tab:marks']);
ok('a player who left is told: joined, came back, goodbye', ['JOINED', 'CAME BACK', 'GOODBYE', 'USED TO PLAY FOR YOU'].every((s) => text().includes(s)), text());
const none = Object.assign(fx.rivalry(), { past: fx.past('none') });
career('nothing remembered', long, [], none);
show('rivalry', long, { rivalry: none }, ['tab:moments']);
ok('an empty timeline falls back to the old moments', /Three fights before half time/.test(text()), text());

ok(states + ' screens and states draw', !found.broke.length, found.broke.slice(0, 5));
ok('drawing changes nothing it was given', !found.changed.length, found.changed.slice(0, 5));
ok('no words under ' + MIN, !found.small.length, found.small.slice(0, 8));
ok('no words squeezed out of shape', !found.squeezed.length, found.squeezed.slice(0, 8));
ok('no words off the screen or out of their button', !found.outside.length, found.outside.slice(0, 8));
ok('no words run onto a button that is not theirs', !found.onButton.length, found.onButton.slice(0, 8));
ok('buttons are on screen, ' + HIGH + ' high and ' + GAP + ' apart', !found.buttons.length, found.buttons.slice(0, 8));
ok('the arrows reach every button (' + reached + ' layouts)', !found.lost.length, found.lost.slice(0, 8));
ok('every title, moment, old mark, meeting and passed player can be read', !missing.length, missing.slice(0, 8));
ok('a moment says what they did in it', !roles.length, roles.slice(0, 5));
ok(tickets.opened + ' tickets open, and close with CLOSE or Escape', tickets.opened > 100 && !tickets.wrong.length, tickets.wrong.slice(0, 5));

// ------------------------------------------------------------ once, and the way back
const feudExtra = () => ({ rivalry: feud });
const yours = feud.past.passed[1];
function once(what, steps, button, want) {
  const out = [];
  for (const how of ['tap', 'keys']) {
    steps();
    said();
    const b = at(button);
    if (how === 'tap') {
      V.tap(...middle(b));
      V.tap(...middle(b));
      wait(0.5);
      V.tap(...middle(b));
    } else {
      unreached(steps);
      V.tap(-9, -9);
      press('right');
      (paths[button] || []).forEach(press);
      said();
      press('ok');
      press('ok');
      wait(0.5);
      press('ok');
      press('back');
    }
    out.push(said());
  }
  ok(what, out.every((a) => a.length === 1 && JSON.stringify(a[0]) === JSON.stringify(want)), out);
}
once('one who is yours now opens their profile, once', () => show('rivalry', long, feudExtra(), ['tab:crew']), 'passed:' + yours.card.key, { a: 'profile', key: yours.card.key });
const who = feud.past.timeline[0].match.cast[1];
once('a face on a ticket opens that profile, once', () => show('rivalry', long, feudExtra(), ['tab:moments', 'moment:0']), 'who:' + who.key, { a: 'profile', key: who.key });
show('profile', long, { profile: heavy }, ['flip', 'tab:marks']);
// Where the career has a chemistry screen, a bond leads to it.
const linked = Object.assign({}, long, { chem: long.chem || { pairs: [] } });
const toBonds = () => {
  show('profile', linked, { profile: heavy }, ['flip', 'tab:marks']);
  for (let i = 0; i < 15 && !at('bond:0'); i++) tap('more');
};
look('made up, bonds as buttons', toBonds, [linked]);
once('a bond opens the chemistry screen, once', toBonds, 'bond:0', { a: 'bonds', key: heavy.legacy.bonds[0].pair });
show('profile', long, { profile: heavy }, ['flip', 'tab:marks']);
const firstRow = () => V.items().find((b) => b.id.startsWith('moment:'));
for (let i = 0; i < 6 && !firstRow(); i++) tap('more');
const row = firstRow().id;
tap(row);
ok('their own face on a ticket is not a button', at('who:' + heavy.card.key) === undefined || at('who:' + heavy.card.key).off);
tap('close');
ok('after CLOSE the keys are back on the row', V.items().find((b) => b.on).id === row, V.items().find((b) => b.on).id);
show('profile', long, { profile: heavy }, ['flip', 'tab:marks', 'more', 'more']);
V.open('profile', long, { profile: gone });
ok('another player starts at their first page', /MORE 1\//.test(at('more').label), at('more').label);

for (const [tab, taps] of [['crew', ['tab:crew', 'more', 'more']], ['moments', ['tab:moments', 'more', 'more', 'more']]]) {
  show('rivalry', long, feudExtra(), taps);
  const before = text();
  V.open('profile', long, { profile: heavy });
  wait(0.3);
  tap('flip');
  V.open('rivalry', long, { rivalry: feud, back: true });
  wait(0.3);
  const same = V.items().find((b) => b.id === 'more').label === 'MORE ' + taps.length + '/' + (tab === 'crew' ? 9 : 11) + ' ▶' && text().length === before.length;
  ok('back from a profile lands on the same ' + tab + ' page', same, at('more').label);
  V.open('hub', long);
  V.open('rivalry', long, feudExtra());
  wait(0.3);
  ok('and a fresh visit starts at FACE OFF', /GOALS/.test(text()) && !at('more'), text());
}

console.log(bad ? 'FAILED' : 'all good');
process.exit(bad ? 1 : 0);
