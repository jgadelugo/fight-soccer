'use strict';
// Headless check of Road to Legend's screens (js/careerview.js, careerprofile.js,
// careercards.js, careeralbum.js, careerpack.js, careerrivalry.js) with the sample data in tools/careerfixture.js: every screen draws
// with every sample, words are big enough for a phone, stay on the screen and off
// the buttons, buttons are big and apart, taps and keys alone reach all of them and
// send the right actions, once, and drawing changes nothing.
//   node tools/careerviewcheck.js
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
// The career a new one would take the place of, as js/road.js names it.
const OLD = 'your Barcelona Rookie career, captain level 4';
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
const C_HEAT = () => FS.CareerCards.HEAT();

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

const allWords = () => {
  const p = paper();
  V.draw(p);
  return p.words.map((w) => w.s);
};
// ------------------------------------------------------------ the screens
const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
// A screen with its sample, `sec` seconds in, after tapping through `taps`.
function screen(name, v, extra, taps, sec) {
  const setup = () => {
    V.open('none');
    V.open(name, v, extra);
    wait(sec === undefined ? (name === 'pack' ? 3.8 : 0.6) : sec);
    for (const id of taps || []) {
      tap(id);
      wait(0.4);
    }
  };
  setup.data = [v, extra];
  return setup;
}

const samples = ['new', 'pack', 'signed', 'twist', 'derby', 'captain', 'boss', 'retry', 'cleared', 'long', 'own', 'ownCleared'];
const REPORTS = ['quiet', 'big', 'rival', 'challenge', 'cleared'];
const OUTCOMES = ['lost', 'won', 'replay', 'big', 'scout', 'missed', 'derby', 'challenge'];
const CHOICES = ['stat', 'keeper', 'trait', 'evo', 'mastery', 'six'];
const wrongShape = [];
const prove = (what, found) => found.length && wrongShape.push(what + ': ' + found[0]);
samples.forEach((s) => prove('vm ' + s, shape.vm(fx.vm(s))));
OUTCOMES.forEach((s) => prove('outcome ' + s, shape.outcome(fx.outcome(s))));
CHOICES.forEach((s) => prove('choice ' + s, shape.choice(fx.choice(s))));
['full', 'empty', 'keeper', 'story', 'gone'].forEach((s) => prove('profile ' + s, shape.profile(fx.profile(s))));
prove('legacy, new', shape.legacy(fx.legacy('new')));
['full', 'none'].forEach((s) => prove('rivalry past ' + s, shape.rivalpast(fx.past(s))));
fx.milestones().forEach((m) => prove('milestone ' + m.id, shape.milestone(m)));
fx.shelf().forEach((c) => prove('shelf ' + c.id, shape.card(c)));
prove('signing', shape.signing(fx.signing()));
['full', 'stake', 'revenge', 'dare', 'quiet', 'empty'].forEach((s) => prove('rivalry ' + s, shape.rivalry(fx.rivalry(s))));
fx.origins().forEach((o) => prove('origin ' + o.origin.id, shape.origin(o.origin)));
['some', 'none', 'all'].forEach((s) => prove('album ' + s, shape.album(fx.album(s))));
fx.missions().forEach((m) => prove('mission ' + m.star.id, shape.mission(m)));
fx.friends().forEach((c) => prove('friend ' + c.id, shape.card(c)));
REPORTS.forEach((s) => prove('progress ' + s, shape.progress(fx.progress(s))));
ok('the samples have the shapes in careershape.js', !wrongShape.length, wrongShape.slice(0, 5));

const cases = [];
const add = (name, ...a) => cases.push([name, screen(...a)]);
add('origin', 'origin', null, { origins: fx.origins() });
add('origin, replacing', 'origin', null, { origins: fx.origins(), replace: OLD });
add('origin, broken save', 'origin', null, { origins: fx.origins(), broken: true });
add('origin, sure', 'origin', null, { origins: fx.origins(), replace: OLD }, ['pair:barcelona', 'origin:madrid']);
for (const o of fx.origins().filter((q, i) => i % 2 === 0)) add('origin, side of ' + o.origin.id, 'origin', null, { origins: fx.origins() }, ['pair:' + o.origin.id]);
add('origin, a home', 'origin', null, { origins: fx.origins() }, ['custom']);
for (const s of samples) {
  add('hub ' + s, 'hub', fx.vm(s));
  add('lineup ' + s, 'lineup', fx.vm(s));
}
const notice = 'Another tab went further with this career, so this result was not kept. Everything else is exactly as you left it over there.';
add('hub with a notice', 'hub', fx.vm('signed'), { notice });
add('hub map', 'hub', fx.vm('long'), {}, ['map']);
add('hub, a match to replay', 'hub', fx.vm('long'), {}, ['fx:rematch']);
const one = fx.vm('new');
one.fixtures = one.fixtures.slice(0, 1);
one.chapters = one.chapters.slice(0, 1);
add('hub, one fixture and one place', 'hub', one);
add('lineup, swapping', 'lineup', fx.vm('long'), {}, ['bench:migue']);
add('lineup, swapping keepers', 'lineup', fx.vm('long'), {}, ['bench:dibu']);
add('lineup, a new signing', 'lineup', fx.vm('signed'), { fresh: 'becks' });
const pack = (ids) => {
  const v = fx.vm('pack');
  v.pack.offer = ids.map((id) => fx.card(id));
  return v;
};
add('pack', 'pack', pack(['chipi', 'oscar', 'magic']));
add('pack, long names', 'pack', pack(['migue', 'caroloca', 'bala']));
add('pack of one', 'pack', pack(['dibu']));
add('pack, sure', 'pack', pack(['migue', 'caroloca', 'bala']), {}, ['card:migue']);
add('no pack to open', 'pack', fx.vm('signed'));
const signing = fx.signing();
add('news', 'news', fx.vm('signed'), { signing });
add('news, rival got nobody', 'news', fx.vm('signed'), { signing: { you: signing.you, rival: null, replaced: null } });
for (const p of ['full', 'empty', 'keeper']) {
  const data = fx.profile(p);
  const v = fx.vm(p === 'full' ? 'long' : 'signed');
  add('profile ' + p, 'profile', v, { profile: data });
  for (const tab of ['stats', 'picks', 'marks', 'cups']) add('profile ' + p + ', ' + tab, 'profile', v, { profile: data }, tab === 'stats' ? ['flip'] : ['flip', 'tab:' + tab]);
}
// The Passport's memories in them. Everything above is a career without.
for (const p of ['story', 'gone']) for (const tab of ['marks', 'cups']) add('profile ' + p + ', ' + tab, 'profile', fx.vm('long'), { profile: fx.profile(p) }, ['flip', 'tab:' + tab]);
for (const tab of ['moments', 'crew']) add('rivalry with a past, ' + tab, 'rivalry', fx.vm('long'), { rivalry: Object.assign(fx.rivalry(), { past: fx.past() }) }, ['tab:' + tab]);
const trainee = fx.vm('twist').team.out[0];
const training = (k, taps) => screen('train', fx.vm('twist'), { key: trainee.key, card: trainee, choice: fx.choice(k) }, taps);
for (const k of CHOICES) cases.push(['train ' + k, training(k)]);
cases.push(['train, picked', training('trait', ['opt:engine'])]);
add('train, nothing to train', 'train', fx.vm('signed'), { key: trainee.key, card: trainee, choice: null });
add('captain, empty shelf', 'captain', fx.vm('captain'), { shelf: [] });
add('captain, full shelf', 'captain', fx.vm('captain'), { shelf: fx.shelf() });
const winner = fx.vm('captain');
winner.captain.offers = fx.offers();
add('captain, won and own', 'captain', winner, { shelf: fx.offers().concat(fx.shelf()) });
add('captain, the second page', 'captain', winner, { shelf: fx.offers().concat(fx.shelf()) }, ['more']);
add('captain, long names', 'captain', fx.vm('long'), { shelf: [fx.captain('beto')] });
add('summary', 'summary', fx.vm('cleared'));
add('summary, long', 'summary', fx.vm('long'));

// Update 1.3: packs of every kind, the album, the board, letting go, a friend.
const KINDS = ['scout', 'victory', 'training', 'rivalry', 'poach', 'boss', 'champion'];
const opening = (kind, n, rare, vmName) => {
  const v = fx.vm(vmName || 'pack');
  v.pack = fx.pack(kind, n, rare);
  return v;
};
for (const k of KINDS) add('pack ' + k, 'pack', opening(k, k === 'victory' || k === 'rivalry' || k === 'poach' ? 2 : 3, k === 'champion' ? ['star', 'legend', 'common'] : ['common', 'elite', 'rising']));
add('pack, themes', 'pack', opening('scout', 0));
add('pack, bench full', 'pack', opening('scout', 3, [], 'long'), {}, ['card:magic']);
add('pack, who leaves', 'pack', opening('scout', 3, [], 'long'), {}, ['card:magic', 'yes']);
add('pack, sure they leave', 'pack', opening('scout', 3, [], 'long'), {}, ['card:magic', 'yes', 'leave:josedelu']);
add('pack, training sure', 'pack', opening('training', 3), {}, ['card:becks']);
add('packs', 'packs', fx.vm('long'));
add('packs, none', 'packs', fx.vm('signed'));
for (const a of ['some', 'none', 'all']) add('album ' + a, 'album', fx.vm('long'), { album: fx.album(a) });
for (const g of ['common', 'rising', 'star', 'elite', 'legend', 'prizes']) add('album, ' + g, 'album', fx.vm('long'), { album: fx.album() }, ['group:' + g]);
const someStar = fx.album().stars.find((q) => q.got).id;
const lockedStar = fx.album().stars.find((q) => !q.got).id;
add('album, one held up', 'album', fx.vm('long'), { album: fx.album(), look: fx.look(someStar) });
add('album, a locked one held up', 'album', fx.vm('long'), { album: fx.album(), look: fx.look(lockedStar) });
add('scouting', 'scouting', fx.vm('twist'), { missions: fx.missions() });
for (const i of [1, 3, 4, 5]) add('scouting, file ' + i, 'scouting', fx.vm('twist'), { missions: fx.missions() }, ['who:' + fx.missions()[i].star.id]);
add('scouting, nobody left', 'scouting', fx.vm('twist'), { missions: [] });
add('lineup, letting go', 'lineup', fx.vm('long'), {}, ['bench:migue', 'drop']);
const withFriends = { origins: fx.origins(), replace: OLD, friends: fx.friends() };
add('origin, sure, friends to come', 'origin', null, withFriends, ['pair:brazil', 'origin:brazil']);
add('origin, bring a friend', 'origin', null, withFriends, ['pair:brazil', 'origin:brazil', 'yes']);
add('origin, friend picked', 'origin', null, withFriends, ['pair:brazil', 'origin:brazil', 'yes', 'friend:zizou']);
for (const r of ['full', 'stake', 'revenge', 'dare', 'quiet', 'empty']) add('rivalry ' + r, 'rivalry', fx.vm('long'), { rivalry: fx.rivalry(r) });
for (const tab of ['matches', 'moments', 'crew']) {
  add('rivalry, ' + tab, 'rivalry', fx.vm('long'), { rivalry: fx.rivalry() }, ['tab:' + tab]);
  add('rivalry, ' + tab + ', nothing yet', 'rivalry', fx.vm('new'), { rivalry: fx.rivalry('empty') }, ['tab:' + tab]);
}
add('news, their own signing', 'news', fx.vm('long'), { signing: { you: null, rival: fx.card('kyky'), replaced: null } });
add('lineup, a new signing with a full bench', 'lineup', fx.vm('long'), { fresh: 'migue' });

// Update 2.1: a chapter that runs itself, the road, the stars, and what a match did.
const noReplay = fx.vm('ownCleared');
Object.assign(noReplay.summary, { replay: null, played: null, won: null });
add('hub own, road', 'hub', fx.vm('own'), {}, ['map']);
add('hub own cleared, road', 'hub', fx.vm('ownCleared'), {}, ['map']);
add('hub cleared, road', 'hub', fx.vm('cleared'), {}, ['map']);
add('hub cleared, a match to replay', 'hub', fx.vm('cleared'), {}, ['fx:turbo']);
const blank2 = fx.vm('own');
Object.assign(blank2.chapter, { done: 0, of: 0, next: '', stars: null });
add('hub own, a chapter that says nothing', 'hub', blank2);
add('summary own', 'summary', fx.vm('ownCleared'));
add('summary own, nothing said', 'summary', noReplay);
const reportVm = (n) => fx.vm(n === 'big' ? 'long' : n === 'quiet' ? 'signed' : n === 'cleared' ? 'ownCleared' : 'own');
for (const n of REPORTS) {
  add('report ' + n, 'report', reportVm(n), { report: fx.progress(n) }, [], 2);
  add('report ' + n + ', seen', 'report', reportVm(n), { report: fx.progress(n), seen: true });
}

// ------------------------------------------- drawing, words and button shapes
const broke = [];
const changed = [];
const small = [];
const squeezed = [];
const outside = [];
const onButton = [];
const buttons = [];
function look(name, setup) {
  const before = JSON.stringify(setup.data.map(clone));
  const p = paper(() => V.painting);
  try {
    V.draw(p);
  } catch (e) {
    broke.push(name + ': ' + e.message);
  }
  if (JSON.stringify(setup.data.map(clone)) !== before) changed.push(name);
  return p.words;
}
const onlySigns = (s) => /^[^\p{L}\p{N}]+$/u.test(s);
for (const [name, setup] of cases) {
  try {
    setup();
  } catch (e) {
    broke.push(name + ': ' + e.message);
    continue;
  }
  // Settled, once everything has stopped moving.
  wait(3);
  const words = look(name, setup);
  const list = V.items();
  for (const t of words) {
    if (t.size < MIN - 0.01 && !onlySigns(t.s)) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.squeeze < 0.7) squeezed.push(name + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
    if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) outside.push(name + ': ' + t.s);
    for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) onButton.push(name + ': "' + t.s + '" on ' + b.id);
    if (t.owner && !onlySigns(t.s)) {
      const b = list.find((i) => i.id === t.owner);
      if (b && (t.left < b.x - 4 || t.right > b.x + b.w + 4 || t.top < b.y - 14 || t.bottom > b.y + b.h + 4)) outside.push(name + ': ' + t.s + ' out of ' + b.id);
    }
  }
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) buttons.push(name + ': ' + b.id + ' ' + b.w + 'x' + b.h);
    for (const c of list) if (c !== b && c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y) buttons.push(name + ': ' + b.id + ' on ' + c.id);
  }
}
// Halfway through whatever moves, too.
for (const [name, data] of [['pack', [pack(['chipi', 'oscar', 'magic'])]], ['pack', [opening('champion', 3, ['star', 'legend', 'common'])]], ['pack', [opening('training', 3)]], ['news', [fx.vm('signed'), { signing }]]]) {
  V.open('none');
  V.open(name, ...data);
  for (let t = 0; t < 4; t += 0.1) {
    wait(0.1);
    const setup = () => {};
    setup.data = data;
    look(name + ' moving', setup);
  }
}
ok(cases.length + ' screens and states draw', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing it was given', !changed.length, changed.slice(0, 5));
ok('no words under ' + MIN, !small.length, small.slice(0, 8));
ok('no words squeezed out of shape', !squeezed.length, squeezed.slice(0, 8));
ok('no words off the screen or out of their button', !outside.length, outside.slice(0, 8));
ok('no words run onto a button that is not theirs', !onButton.length, onButton.slice(0, 8));
ok('buttons are on screen, at least ' + HIGH + ' high and apart', !buttons.length, buttons.slice(0, 8));

// --------------------------------------------------------------- full time
const results = [];
for (const name of OUTCOMES) {
  const o = fx.outcome(name);
  for (const t of [0, 0.5, 0.9, 1.3, 2, 9]) {
    const p = paper();
    const before = JSON.stringify(o);
    try {
      V.drawResult(p, t, o);
    } catch (e) {
      results.push(e.message);
    }
    if (JSON.stringify(o) !== before) results.push('changed the outcome');
    for (const w of p.words) if (!onlySigns(w.s) && (w.left < 250 || w.right > 1030 || w.top < 344 || w.bottom > 606 || w.size < MIN - 0.01)) results.push(name + ' at ' + t + ': ' + w.s);
  }
}
ok('the full-time box draws inside [250, 344, 780, 262], words ' + MIN + ' and up', !results.length, results.slice(0, 8));
const said2 = (o, t) => {
  const p = paper();
  V.drawResult(p, t, o);
  return p.words.map((w) => w.s);
};
const won = fx.outcome('won');
ok('full time says LEVEL UP once the bars have filled, within 2 seconds', !said2(won, 0).includes('LEVEL UP!') && said2(won, 2).filter((s) => s === 'LEVEL UP!').length === 3 && JSON.stringify(said2(won, 2)) === JSON.stringify(said2(won, 9)), said2(won, 2));
const big = said2(fx.outcome('big'), 3).join(' | ');
const hunted = said2(fx.outcome('scout'), 3).join(' | ');
ok('full time says who was signed, and no rival record', /SIGNS FOR YOU/.test(hunted) && /SCOUTING/.test(hunted) && !/RIVAL/.test(hunted), hunted);
ok('and what was missed', /You did two/.test(said2(fx.outcome('missed'), 3).join(' | ')));
ok('full time names what was earned and the best player', /Scout Pack/.test(big) && /more/.test(big) && /PLAYER OF THE MATCH/.test(big), big);

// ------------------------------------------------------ arrows reach everything
const lost = [];
for (const [name, setup] of cases) {
  setup();
  const want = V.items().filter((b) => !b.off).map((b) => b.id);
  const got = walk(setup);
  for (const id of want) if (!got[id]) lost.push(name + ': ' + id);
}
ok('the arrows reach every button that does something', !lost.length, lost.slice(0, 8));

const dead = [];
for (const [name, setup] of cases) {
  setup();
  for (const b of V.items()) {
    setup();
    said();
    const before = JSON.stringify(V.items());
    V.tap(...middle(b));
    wait(0.1);
    const acted = said().length > 0 || JSON.stringify(V.items()) !== before;
    // A card that is flipped, a tab already open or a choice already made may look the same.
    if (!b.off && !acted && !/^(card|flip|more|tab:|group:|who:|opt:|bench:|field:|kit:|rivalKit:|stake:)/.test(b.id)) dead.push(name + ': ' + b.id);
    if (b.off && acted) dead.push(name + ': ' + b.id + ' is off but acts');
  }
}
ok('every button answers a tap, and a dead one does not', !dead.length, dead.slice(0, 8));

// ------------------------------------------------------- actions by tap and keys
function sends(what, setup, steps, want) {
  const got = {};
  for (const how of ['tap', 'keys']) {
    let before = setup;
    const done = [];
    try {
      setup();
      said();
      for (const id of steps) {
        if (how === 'tap') tap(id);
        else choose(before, id); // leaves us just after the press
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
const everyone = fx.origins().map((o) => o.origin.id);
for (let i = 0; i < everyone.length; i++) sends('start ' + everyone[i], origin, ['pair:' + everyone[i - (i % 2)], 'origin:' + everyone[i], 'yes'], { a: 'start', origin: everyone[i] });
sends('start over an old career', screen('origin', null, { origins: fx.origins(), replace: OLD }), ['pair:brazil', 'origin:brazil', 'yes'], { a: 'start', origin: 'brazil' });
ok('seven rivalries and a home of your own', (origin(), V.items().filter((b) => b.id.startsWith('pair:')).length === 7 && !!at('custom')));
ok('Escape goes back one step of the choosing', (origin(), tap('pair:milan'), wait(0.4), said(), press('back'), !said().length && !!at('custom')));
ok('and from a home of your own', (origin(), tap('custom'), wait(0.4), said(), press('back'), !said().length && !!at('custom') && game.boxes.length === 0));

// ------------------------------------------------- a home of your own
const typeIn = (words) => words.forEach((w, i) => (game.boxes[i].write(w), V.draw(paper())));
const home = () => {
  V.open('none');
  V.open('origin', null, { origins: fx.origins() });
  wait(0.5);
  tap('custom');
  wait(0.4);
  said();
};
home();
ok('four real typing boxes, with the lengths the save takes', game.boxes.map((b) => b.maxLength).join() === '12,18,12,18', game.boxes.map((b) => b.maxLength));
const label = () => at('ready').label;
ok('DONE is off and says what is missing', at('ready').off && label() === 'YOUR PLACE NEEDS A NAME', label());
typeIn(['Sevilla', 'Night Owls', 'Cadiz']);
ok('and then the next thing', label() === 'THEIR CREW NEEDS A NAME', label());
typeIn(['Sevilla', 'Night Owls', 'sevilla', 'Sardines']);
ok('two places may not share a name', at('ready').off && label() === 'TWO PLACES, TWO NAMES', label());
typeIn(['Sevilla', 'Night Owls', 'Cadiz', 'night owls']);
ok('nor two crews', at('ready').off && label() === 'TWO CREWS, TWO NAMES', label());
typeIn(['Sevilla', 'Night Owls', 'shit', 'Sardines']);
ok('a word the list will not take is said', label() === 'TRY ANOTHER WORD FOR THEIR PLACE', label());
typeIn(['Sevilla', 'Night Owls', 'Cadiz', 'Sardines']);
ok('two sides may not wear the same kit', at('rivalKit:0').off && at('kit:1').off && !at('rivalKit:2').off);
tap('kit:3');
wait(0.4);
tap('rivalKit:6');
wait(0.4);
tap('ready');
wait(0.4);
ok('the boxes are gone while the question is up', game.boxes.length === 0, game.boxes.length);
tap('yes');
const custom = said().slice(-1)[0];
ok('a home of your own starts', JSON.stringify(custom) === JSON.stringify({ a: 'start', origin: { custom: { kit: 3, rivalKit: 6, name: 'Sevilla', crew: 'Night Owls', rival: 'Cadiz', rivalCrew: 'Sardines' } } }), custom);
ok('and leaves no element behind', game.boxes.length === 0, game.boxes.length);
home();
game.boxes[0].focus();
game.boxes[0].write('Lugo');
game.boxes[0].key('Enter');
ok('Enter moves on to the next box to fill', V.items().find((b) => b.on).id === 'field:crew', V.items().find((b) => b.on));
game.boxes[1].focus();
game.boxes[1].write('Oops');
game.boxes[1].key('Escape');
ok('Escape in a box puts back what was there, and leaves the screen alone', game.boxes[1].value === '' && !said().length && game.boxes.length === 4);
V.open('hub', fx.vm('signed'));
ok('another screen takes the boxes away', game.boxes.length === 0, game.boxes.length);
home();
tap('back');
ok('so does BACK', game.boxes.length === 0, game.boxes.length);

sends('origin back', origin, ['back'], { a: 'back' });

const hub = (s, extra) => screen('hub', fx.vm(s), extra);
sends('hub play', hub('signed'), ['play'], { a: 'play' });
sends('hub my crew', hub('signed'), ['crew'], { a: 'go', to: 'lineup' });
sends('hub new career', hub('signed'), ['new'], { a: 'go', to: 'origin' });
sends('hub back', hub('signed'), ['back'], { a: 'back' });
sends('hub open the pack', hub('pack'), ['pack'], { a: 'go', to: 'pack' });
sends('hub waiting packs', hub('long'), ['packs'], { a: 'go', to: 'packs' });
const single = fx.vm('signed');
single.pack = fx.pack('victory', 2);
single.packs = 1;
sends('hub one waiting pack', screen('hub', single), ['packs'], { a: 'go', to: 'pack' });
sends('hub album', hub('signed'), ['album'], { a: 'go', to: 'album' });
sends('hub scouting', hub('long'), ['scouting'], { a: 'go', to: 'scouting' });
ok('no SCOUTING button before there is scouting', (hub('new')(), !at('scouting') && !!at('album')));
sends('hub training waiting', hub('long'), ['train'], { a: 'go', to: 'train', key: 'tarzan' });
sends('hub bring your legend', hub('captain'), ['captain'], { a: 'go', to: 'captain' });
sends('hub change captain later', hub('retry'), ['captain'], { a: 'go', to: 'captain' });
sends('hub summary', hub('cleared'), ['summary'], { a: 'go', to: 'summary' });
sends('hub on to the next place', hub('cleared'), ['next'], { a: 'travel', id: 'baires' });
sends('hub replay a match', hub('long'), ['fx:pickup', 'again'], { a: 'replay', fx: 'pickup' });
sends('hub travel from the map', hub('long'), ['map', 'travel:paris'], { a: 'travel', id: 'paris' });
sends('hub notice, then play', hub('signed', { notice }), ['ok', 'play'], { a: 'play' });
hub('signed', { notice })();
const first = V.items().map((b) => b.id);
tap('ok');
wait(0.4);
V.refresh(fx.vm('signed'));
ok('a notice is shown once', first.join() === 'ok' && !at('ok') && !!at('play'), first);
ok('locked places are not buttons', (hub('long')(), tap('map'), wait(0.4), !at('travel:tour') && !at('travel:rio') && !!at('travel:baires')));

const full = () => fx.vm('long');
const starters = ['tarzan', 'chipi'];
const lineup = (v, extra) => screen('lineup', v, extra);
sends('a card in my crew opens big', lineup(full()), ['card:tarzan'], { a: 'profile', key: 'tarzan' });
sends('the captain opens too', lineup(full()), ['card:mareo'], { a: 'profile', key: 'captain' });
sends('the one coming on can be looked at', lineup(full()), ['bench:migue', 'look'], { a: 'profile', key: 'migue' });
sends('lineup swaps the first place', lineup(full()), ['bench:migue', 'swap:tarzan'], { a: 'lineup', gk: 'loco', out: ['migue', 'chipi'] });
sends('lineup swaps the second place', lineup(full()), ['bench:migue', 'swap:chipi'], { a: 'lineup', gk: 'loco', out: ['tarzan', 'migue'] });
sends('lineup swaps the keeper', lineup(full()), ['bench:dibu', 'swap:loco'], { a: 'lineup', gk: 'dibu', out: starters });
for (const [who, stay] of [['bench:dibu', ['swap:mareo', 'swap:tarzan', 'swap:chipi']], ['bench:migue', ['swap:mareo', 'swap:loco']]]) {
  lineup(full())();
  tap(who);
  wait(0.4);
  ok(who + ': only those who can make room are offered', stay.every((id) => at(id).off), V.items().filter((b) => !b.off).map((b) => b.id));
}
sends('lineup done', lineup(full()), ['done'], { a: 'back' });
sends('lineup suggested, in one tap', lineup(full()), ['suggested'], { a: 'lineup', gk: 'dibu', out: ['migue', 'josedelu'] });
ok('suggested is off when it is already on', (lineup(fx.vm('signed'))(), at('suggested').off));
const newcomer = () => lineup(fx.vm('signed'), { fresh: 'becks' });
sends('a new signing takes a place', newcomer(), ['swap:chipi'], { a: 'lineup', gk: 'loco', out: ['tarzan', 'becks'] });
sends('a new signing can stay on the bench', newcomer(), ['keep'], { a: 'back' });
sends('fresh as a card', lineup(fx.vm('signed'), { fresh: fx.card('becks') }), ['swap:tarzan'], { a: 'lineup', gk: 'loco', out: ['becks', 'chipi'] });
newcomer()();
tap('swap:chipi');
V.refresh(fx.vm('signed'));
ok('after the answer the question is not asked again', !at('keep') && !!at('done'));

const offer = screen('pack', fx.vm('pack'));
for (const id of ['chipi', 'oscar', 'magic']) sends('pack signs ' + id, offer, ['card:' + id, 'yes'], { a: 'choose', id, pack: 'p1' });
sends('pack later', offer, ['back'], { a: 'back' });
sends('pack of one', screen('pack', pack(['dibu'])), ['card:dibu', 'yes'], { a: 'choose', id: 'dibu', pack: 'p1' });
for (const id of ['strikers', 'walls', 'tricks']) sends('theme ' + id, screen('pack', opening('scout', 0)), ['theme:' + id], { a: 'theme', pack: 'p1', id });
sends('training picks who trains', screen('pack', opening('training', 3)), ['card:becks', 'yes'], { a: 'choose', id: 'becks', pack: 'p1' });
const fullBench = screen('pack', opening('scout', 3, [], 'long'));
sends('a full bench says who leaves', fullBench, ['card:magic', 'yes', 'leave:josedelu', 'yes'], { a: 'choose', id: 'magic', pack: 'p1', leaves: 'josedelu' });
ok('nothing is signed before somebody is named to leave', (fullBench(), tap('card:magic'), wait(0.4), said(), tap('yes'), wait(0.4), !said().length && !!at('leave:dibu')));
for (const [kind, rare] of [['champion', ['star', 'legend', 'common']], ['victory', []]]) {
  const v = opening(kind, rare.length || 2, rare);
  const fresh = () => {
    V.open('none');
    V.open('pack', v);
    wait(0.5);
    said();
  };
  fresh();
  ok(kind + ': no card can be picked while the reveal runs', V.items().map((b) => b.id).join() === 'back');
  V.tap(640, 360);
  V.tap(...middle({ x: 250, y: 90, w: 340, h: 548 }));
  press('ok');
  ok(kind + ': one tap skips, and a second never chooses', !said().length && !!at('card:oscar') && !at('yes'), V.items().map((b) => b.id));
  fresh();
  press('ok');
  press('ok');
  ok(kind + ': the same with OK', !said().length && !at('yes'));
  fresh();
  wait(3.3);
  ok(kind + ': all face up by 3.8 seconds', !!at('card:oscar'));
}
for (const id of ['p1', 'p6']) sends('packs open ' + id, screen('packs', fx.vm('long')), ['open:' + id], { a: 'open', pack: id });
sends('packs second page', screen('packs', fx.vm('long')), ['more', 'open:p9'], { a: 'open', pack: 'p9' });
sends('packs back', screen('packs', fx.vm('long')), ['back'], { a: 'back' });
const book = screen('album', fx.vm('long'), { album: fx.album() });
const commons = fx.album().stars.filter((q) => q.rarity === 'common');
sends('album opens a star', book, ['group:common', 'star:' + commons[0].id], { a: 'card', id: commons[0].id });
sends('album to the board', book, ['scouting'], { a: 'go', to: 'scouting' });
sends('album back', book, ['back'], { a: 'back' });
const seenStars = new Set();
for (const g of ['common', 'rising', 'star', 'elite', 'legend']) {
  screen('album', fx.vm('long'), { album: fx.album() }, ['group:' + g])();
  for (let i = 0; i < 4; i++) {
    V.items().forEach((b) => b.id.startsWith('star:') && seenStars.add(b.id));
    if (at('more')) tap('more');
    wait(0.4);
  }
}
ok('every one of the ' + fx.album().stars.length + ' stars has a place in the album', seenStars.size === fx.album().stars.length, seenStars.size);
const albumWords = () => (V.draw(paper()), allWords().join(' | '));
screen('album', fx.vm('long'), { album: fx.album() }, ['group:' + fx.album().stars.find((q) => !q.got).rarity])();
ok('the album says it is for good, and the crew is not', /for good/.test(albumWords()) && /every career/.test(albumWords()) && /only this one/.test(albumWords()), albumWords());
V.open('none');
V.open('album', fx.vm('long'), { album: fx.album() });
wait(0.4);
V.open('album', fx.vm('long'), { album: fx.album(), look: fx.look(someStar) });
wait(0.4);
ok('a star held up can only be put down', V.items().map((b) => b.id).join() === 'no', V.items().map((b) => b.id));
said();
press('back');
ok('Escape puts it down without leaving the album', !said().length && !!at('back'));
const board = screen('scouting', fx.vm('twist'), { missions: fx.missions() });
const files = fx.missions();
sends('scouting plays for the target', board, ['go'], { a: 'scout' });
sends('scouting goes after somebody else', board, ['who:' + files[2].star.id, 'go'], { a: 'target', id: files[2].star.id });
sends('scouting back', board, ['back'], { a: 'back' });
for (const i of [3, 4, 5]) ok('nothing to do about a file that is ' + files[i].state, (board(), tap('who:' + files[i].star.id), wait(0.4), at('go').off));
ok('after three tries the board says it is easy', (board(), tap('who:' + files[1].star.id), wait(0.4), /EASY NOW/.test(albumWords())));
const letGo = screen('lineup', fx.vm('long'));
sends('let go, once asked', letGo, ['bench:migue', 'drop', 'gone'], { a: 'drop', id: 'migue' });
ok('let go says they keep their level', (letGo(), tap('bench:migue'), wait(0.4), tap('drop'), wait(0.4), /keep level \d/.test(albumWords())));
said();
press('back');
ok('Escape keeps them', !said().length && !!at('done'));
const bring = screen('origin', null, withFriends);
sends('start with a friend', bring, ['pair:brazil', 'origin:brazil', 'yes', 'friend:zizou', 'yes'], { a: 'start', origin: 'brazil', friend: 'zizou' });
sends('start alone', bring, ['pair:brazil', 'origin:brazil', 'yes', 'yes'], { a: 'start', origin: 'brazil' });
ok('a lost career is spelled out, and what stays', (screen('origin', null, withFriends, ['pair:brazil', 'origin:brazil'])(), /your Barcelona Rookie career.*crew, levels and story/.test(albumWords()) && /album, your cups and your Legends stay/.test(albumWords())));

sends('news next', screen('news', fx.vm('signed'), { signing }), ['next'], { a: 'next' });

const prof = (taps) => screen('profile', fx.vm('long'), { profile: fx.profile('full') }, taps);
sends('profile next player', prof(), ['nextp'], { a: 'profile', key: 'chipi' });
sends('profile previous player', prof(), ['prev'], { a: 'profile', key: 'captain' });
sends('profile train', prof(), ['train'], { a: 'go', to: 'train', key: 'tarzan' });
sends('profile back', prof(), ['back'], { a: 'back' });
ok('no TRAIN button when nothing is waiting', (screen('profile', fx.vm('signed'), { profile: fx.profile('empty') })(), !at('train')));
const wordsNow = () => {
  const p = paper();
  V.draw(p);
  return p.words.map((w) => w.s);
};
prof()();
const front = wordsNow().join(' | ');
ok('the front has every rating, the trained gain, the special, perk and traits', ['SPEED', 'SHOOTING', 'PASSING', 'SKILL', 'STRENGTH', 'base', 'PERK', 'POACHER', 'NEVER TIRED', 'EVOLVED'].every((s) => front.includes(s)) && /\+\d/.test(front), front);
const data = fx.profile('full');
for (const [tab, list, of] of [['picks', data.picks, (q) => 'LEVEL ' + q.level], ['marks', data.marks, null], ['cups', data.cups.concat(data.badges), null]]) {
  prof(['flip', 'tab:' + tab])();
  let rows = 0;
  const n = at('more') ? Number(at('more').label.split('/')[1].split(' ')[0]) : 1;
  const seen = [];
  for (let i = 0; i < n; i++) {
    const w = wordsNow();
    seen.push(...w);
    rows += list.filter((q) => w.some((s) => s.includes(of ? of(q) + ' ' : q.name || q.text))).length ? 1 : 0;
    if (at('more')) {
      tap('more');
      wait(0.4);
    }
  }
  ok(tab + ': every page can be read', rows === n && (tab !== 'picks' || seen.some((s) => s.startsWith('LEVEL 10 '))), [rows, n]);
}
prof(['flip'])();
ok('the other side tells how they joined', wordsNow().some((s) => s.includes('HOW THEY JOINED')));
V.open('profile', fx.vm('long'), { profile: fx.profile('full') });
ok('the next player opens on the same side', wordsNow().includes('NUMBERS'));
V.open('none');
V.open('profile', fx.vm('long'), { profile: fx.profile('full') });
ok('and a fresh look opens on the front', !wordsNow().includes('NUMBERS'));

for (const id of ['spd', 'pas', 'skl', 'str']) sends('train ' + id, training('stat'), ['opt:' + id, 'lock'], { a: 'train', key: 'tarzan', id });
sends('train the fifth of six', training('six'), ['opt:t4', 'lock'], { a: 'train', key: 'tarzan', id: 't4' });
sends('train later', training('stat'), ['back'], { a: 'later' });
ok('a capped rating cannot be picked, and nothing is locked in before a pick', (training('stat')(), at('opt:sho').off && at('lock').off));
training('stat')();
ok('before and after are shown, capped ones as MAX', wordsNow().includes('84 → 87') && wordsNow().includes('MAX'), wordsNow());
training('trait', ['opt:poacher'])();
said();
press('back');
ok('train: Escape first drops the pick, then leaves it waiting', !said().length && at('lock').off && (wait(0.4), press('back'), said()[0].a === 'later'));

const cap = screen('captain', fx.vm('captain'), { shelf: fx.shelf() });
sends('captain make one', cap, ['create'], { a: 'captain', how: 'create' });
sends('captain stay', cap, ['stay'], { a: 'captain', how: 'stay' });
for (const i of [0, 4, 5]) sends('captain from the shelf, ' + i, cap, ['shelf:' + i], { a: 'captain', how: 'shelf', i });
const paged = screen('captain', winner, { shelf: fx.offers().concat(fx.shelf()) });
sends('captain from the second page, by the place in the whole list', paged, ['more', 'shelf:7'], { a: 'captain', how: 'shelf', i: 7 });
ok('only the ones won are marked', (paged(), allWords().filter((s) => s === 'WON').length === 2));
ok('and none of them on the second page', (tap('more'), wait(0.4), !allWords().includes('WON')));
const some = screen('captain', winner, { shelf: fx.offers().concat(fx.shelf().slice(0, 4)) });
ok('a shelf is full only with six of your own', (some(), !allWords().some((s) => /SHELF FULL/.test(s))) && (paged(), allWords().some((s) => /SHELF FULL/.test(s))));
const beaten = fx.outcome('derby');
beaten.rivalry.signed = null;
beaten.rivalry.theirs = fx.card('kyky');
ok('full time says when they signed somebody of their own', said2(beaten, 3).includes('YOUR RIVAL SIGNED KYKY!'), said2(beaten, 3));
sends('captain back', cap, ['back'], { a: 'back' });
const cup = screen('summary', fx.vm('cleared'));
sends('summary replay', cup, ['replay'], { a: 'replay', fx: 'salsa' });
sends('summary done', cup, ['back'], { a: 'back' });
sends('a champion opens big', cup, ['team:0'], { a: 'profile', key: 'loco' });

// ------------------------------------------------------------ update 2.1
function textNow() {
  const p = paper();
  V.draw(p);
  return p.words.map((w) => w.s).join(' | ');
}
const own = (s) => screen('hub', fx.vm(s));
sends('own chapter: the big button goes back to the street', own('own'), ['play'], { a: 'play' });
ok('and it is where the focus starts, with no word of matches above', (own('own')(), V.items().find((b) => b.on).id === 'play' && !/match above/i.test(textNow()) && /2 OF 8 STOPS/.test(textNow()) && /6 \/ 24 STARS/.test(textNow()) && /TALENT SCOUT/.test(textNow())), textNow());
sends('own chapter cleared: visit', own('ownCleared'), ['play'], { a: 'play' });
sends('own chapter cleared: on to the next', own('ownCleared'), ['next'], { a: 'travel', id: 'paris' });
ok('own chapter cleared says what is left', (own('ownCleared')(), /7 stars are still hiding/.test(textNow()) && !/match above/i.test(textNow())), textNow());
for (const s of ['own', 'ownCleared', 'cleared']) {
  const extra = s === 'cleared' ? Object.assign(fx.vm(s), { captain: { unlocked: true, custom: false }, training: ['tarzan'] }) : fx.vm(s);
  const h = screen('hub', extra);
  sends(s + ': the captain can still be changed', h, ['captain'], { a: 'go', to: 'captain' });
  sends(s + ': the crew', h, ['crew'], { a: 'go', to: 'lineup' });
  sends(s + ': training', h, ['train'], { a: 'go', to: 'train', key: 'tarzan' });
}
const road = (s) => screen('hub', fx.vm(s), {}, ['map']);
sends('road: the chapter you are in opens when it has a place of its own', road('own'), ['travel:baires'], { a: 'play' });
sends('road: a finished chapter can be visited again', road('own'), ['travel:rio'], { a: 'travel', id: 'rio' });
sends('road: the next one', road('ownCleared'), ['travel:paris'], { a: 'travel', id: 'paris' });
ok('road says what is left in a finished chapter', (road('own')(), /REPLAY/.test(textNow()) && /5 STARS TO GET/.test(textNow()) && /PLAY ON/.test(textNow())), textNow());
ok('road names the next stop', (road('ownCleared')(), /NEXT STOP/.test(textNow())), textNow());
ok('a told chapter you are in is not a button on the road', (road('cleared')(), !at('travel:rio')));
ok('a played match with a star left in it is marked', (screen('hub', fx.vm('cleared'))(), textNow().includes('☆') && /2 STARS TO GET/.test(textNow())), textNow());
const sum = (v) => screen('summary', v);
sends('YOUR CUP, own chapter: back for the stars', sum(fx.vm('ownCleared')), ['stars'], { a: 'play' });
sends('YOUR CUP, told chapter: back for the stars', sum(fx.vm('cleared')), ['stars'], { a: 'back' });
sends('YOUR CUP, own chapter: the finale again', sum(fx.vm('ownCleared')), ['replay'], { a: 'replay', e: 'moo', leg: '' });
ok('YOUR CUP with no finale has no button for one', (sum(noReplay)(), at('replay') === undefined && !!at('visit') && !/matches played/.test(textNow())));
sends('and goes back to the street', sum(noReplay), ['visit'], { a: 'play' });

const rep = (n, seen) => screen('report', reportVm(n), { report: fx.progress(n), seen }, [], 2);
for (const n of REPORTS) sends('report ' + n + ': continue', rep(n), ['next'], { a: 'next' });
sends('report: a player opens big', rep('quiet'), ['player:tarzan'], { a: 'profile', key: 'tarzan' });
sends('report: the packs that wait', rep('big'), ['packs'], { a: 'go', to: 'packs' });
sends('report: one pack', screen('report', Object.assign(reportVm('rival'), { packs: 1 }), { report: fx.progress('rival') }, [], 2), ['packs'], { a: 'go', to: 'pack' });
sends('report: to the challenge', rep('challenge'), ['rivalry'], { a: 'go', to: 'rivalry' });
ok('report: no button for what is not there', (rep('quiet')(), !at('packs') && !at('rivalry')));
ok('report: CONTINUE has the focus', (rep('big')(), V.items().find((b) => b.on).id === 'next'));
rep('big')();
const bigWords = textNow();
ok('report: achievements, the rivalry, training, and the flourish', ['NEW ACHIEVEMENTS!', 'HAT TRICK', 'JOINS YOU', 'THEY SIGNED', 'EPIC', 'TRAINING IS NEXT', 'IS YOURS', 'YOU 128 - 145 THEM'].every((w) => bigWords.includes(w)), bigWords);
ok('report: the prizes are not listed again', !/Scout Pack|Poach Pack/.test(bigWords), bigWords);
const fresh2 = (seen) => {
  V.open('none');
  V.open('report', reportVm('cleared'), { report: fx.progress('cleared'), seen });
  said();
};
fresh2(false);
ok('report: the bars fill from the start', !textNow().includes('LEVEL UP!'));
fresh2(true);
ok('report: seen is the end at once', textNow().includes('LEVEL UP!'));
fresh2(false);
wait(0.4);
press('ok');
ok('report: the first Enter only skips', !said().length && textNow().includes('LEVEL UP!'));
wait(0.4);
press('ok');
ok('report: and the next one continues', said().map((a) => a.a).join() === 'next');
fresh2(false);
wait(2);
press('ok');
ok('report: Enter alone continues', said().map((a) => a.a).join() === 'next');
twice('report', rep('big'), ['next']);

// ------------------------------------------------------------ the rivalry
const feudFor = (r) => screen('rivalry', fx.vm('long'), { rivalry: fx.rivalry(r) });
sends('accept a dare', feudFor('dare'), ['challenge'], { a: 'challenge' });
sends('accept a revenge', feudFor('revenge'), ['challenge'], { a: 'challenge' });
ok('no ACCEPT before a shirt is picked', (feudFor('full')(), at('challenge').off));
sends('pick whom you want', feudFor('full'), ['stake:rainha'], { a: 'stake', id: 'rainha' });
sends('accept with one picked', feudFor('stake'), ['challenge'], { a: 'challenge' });
sends('rivalry back', feudFor('quiet'), ['back'], { a: 'back' });
ok('no challenge, no ACCEPT', (feudFor('quiet')(), !at('challenge')));
feudFor('full')();
tap('tab:moments');
wait(0.4);
V.open('rivalry', fx.vm('long'), { rivalry: fx.rivalry('stake') });
ok('the page stays when the road hands the rivalry over again', !at('challenge') && !at('stake:rainha'));
feudFor('full')();
ok('the five steps of heat each have their word', ['COLD', 'EPIC'].every((s) => textNow().includes(s)) && C_HEAT().every((h) => textNow().includes(h.name)), textNow());
screen('rivalry', fx.vm('new'), { rivalry: fx.rivalry('empty') })();
ok('before the first meeting: give it time', /Give it time/.test(textNow()));
for (const [tab, of] of [['matches', 13], ['moments', 11], ['crew', 5]]) {
  screen('rivalry', fx.vm('long'), { rivalry: fx.rivalry() }, ['tab:' + tab])();
  const n = Number(at('more').label.split('/')[1].split(' ')[0]);
  ok(tab + ': ' + of + ' of them fit on ' + n + ' pages', n === Math.ceil(of / { matches: 5, moments: 8, crew: 4 }[tab]), n);
}
const hubNow = hub('long');
sends('the rival’s panel opens the rivalry', hubNow, ['rivalry'], { a: 'go', to: 'rivalry' });
ok('a waiting challenge is marked on it', (hubNow(), /CHALLENGE!/.test(textNow())));
ok('and derby day says so', (hub('derby')(), /DERBY DAY/.test(textNow()) && /FACE THEM/.test(at('play').label)), at('play').label);
sends('a new signing can take the suggestion', lineup(full(), { fresh: 'migue' }), ['suggested'], { a: 'lineup', gk: 'dibu', out: ['migue', 'josedelu'] });
screen('news', fx.vm('long'), { signing: { you: null, rival: fx.card('kyky'), replaced: null } })();
ok('their own signing makes the news without one of yours', /WHILE YOU PLAYED/.test(textNow()) && !/YOU SIGNED/.test(textNow()));
const derbyWords = said2(fx.outcome('challenge'), 3).join(' | ');
ok('full time says the heat, the tags and whom you won', /BOILING/.test(derbyWords) && /Late winner/.test(derbyWords) && /JOINS YOU/.test(derbyWords) && /CHALLENGE/.test(derbyWords), derbyWords);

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
twice('start', origin, ['pair:barcelona', 'origin:madrid', 'yes']);
twice('play', hub('signed'), ['play']);
twice('choose', offer, ['card:chipi', 'yes']);
twice('lineup swap', lineup(full()), ['bench:migue', 'swap:chipi']);
twice('news', screen('news', fx.vm('signed'), { signing }), ['next']);
twice('train', training('evo'), ['opt:wide', 'lock']);
twice('captain', cap, ['shelf:1']);

origin();
tap('pair:barcelona');
wait(0.4);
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
  V.open('pack', fx.vm('pack'));
  wait(0.5);
  const hidden = !at('card:chipi') && !!at('back');
  if (how === 'tap') V.tap(640, 360);
  else press('ok');
  ok('pack: one ' + how + ' finishes the reveal without choosing', hidden && !!at('card:chipi') && !at('yes') && !said().length);
}
V.open('pack', fx.vm('pack'));
wait(2.3);
const still = !at('card:chipi');
wait(1.3);
ok('pack: the reveal ends by itself', still && !!at('card:chipi'));

// Escape, everywhere.
const wrong = [];
for (const [name, setup] of cases) {
  setup();
  said();
  const asking = ['no', 'ok'].some(at) || /swapping|picked|side of|a home/.test(name);
  press('back');
  const got = said();
  if (asking) {
    if (got.length) wrong.push([name, got]);
    continue;
  }
  const want = V.screen === 'news' || V.screen === 'report' ? 'next' : V.screen === 'train' ? 'later' : 'back';
  if (got.length !== 1 || got[0].a !== want) wrong.push([name, got]);
}
ok('Escape drops a question first, else goes back (news and the report carry on, train waits)', !wrong.length, wrong.slice(0, 4));

// A rarity frame has its own word, so it is not told by colour alone.
const rare = ['common', 'rising', 'star', 'elite', 'legend'].map((r) => {
  const p = paper();
  FS.CareerCards.front(p, fx.card('chipi', { rarity: r }), 0, 0, 340, 540, {});
  return p.words.some((w) => w.s === r.toUpperCase());
});
ok('every rarity is named on the card', rare.every(Boolean), rare);

console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
