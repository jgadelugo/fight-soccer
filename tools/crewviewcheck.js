'use strict';
// Headless check of the Bring Your Crew screens (js/crewview.js, js/crewart.js) with the
// view models of tools/crewviewfixture.js: every screen and state draws, words are big
// enough for a phone and lie on nothing, buttons are big and apart, keys and taps reach
// all of them and send the right act once, and the typing box is put away again.
//   node tools/crewviewcheck.js
const fs = require('fs');
const path = require('path');

const MIN = 20; // words, in the game's 1280x720
const HIGH = 64; // buttons

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? 'OK    ' : 'FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}

const game = require('./crewgame.js')({ only: true });
const FS = game.FS;
const V = FS.CrewView;
const cx = require('./crewfixture.js')(FS);
const fx = require('./crewviewfixture.js')(FS, cx);

// ------------------------------------------------------- a page that keeps its boxes
let boxes = [];
const plain = game.document.createElement;
game.document.createElement = (tag) => {
  if (tag !== 'textarea') return plain(tag);
  const heard = {};
  return {
    style: {}, value: '', readOnly: false, selected: false,
    setAttribute() {},
    addEventListener: (k, f) => (heard[k] = f),
    fire: (k, e) => heard[k] && heard[k](e),
    focus() {
      game.document.activeElement = this;
      if (heard.focus) heard.focus();
    },
    blur() {
      if (game.document.activeElement !== this) return;
      game.document.activeElement = null;
      if (heard.blur) heard.blur();
    },
    select() {
      this.selected = true;
    },
    remove() {
      boxes = boxes.filter((b) => b !== this);
    },
  };
};
game.document.body.appendChild = (el) => boxes.push(el);
let clip = '';
game.navigator.clipboard = { readText: () => ({ then: (yes) => yes(clip) }) };

// A canvas that keeps track of where the words land, how big and how squeezed they are,
// which button was being drawn, and everything it was asked to do.
function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left', fill: '' };
  const stack = [];
  const words = [];
  const log = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  // About what the two faces take per letter.
  const wide = (s) => Array.from(String(s).replace(/\p{M}|\u200d|\ufe0f/gu, '')).length * px() * (st.font.includes('Impact') ? 0.52 : 0.48);
  const gradient = { addColorStop() {} };
  const o = {
    words,
    log,
    save: () => stack.push(Object.assign({}, st)),
    restore: () => (st = stack.pop() || st),
    translate(x, y) {
      log.push('t' + x + ',' + y);
      st.x += x * st.sx;
      st.y += y * st.sy;
    },
    scale(x, y) {
      st.sx *= Math.abs(x);
      st.sy *= Math.abs(y);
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
    // Dimming the whole screen for a sheet puts what was there out of play.
    fillRect(x, y, w, h) {
      log.push('r' + [x, y, w, h, st.fill]);
      if (w >= 1280 && h >= 720 && String(st.fill).startsWith('rgba(4,3,10,')) words.length = 0;
    },
    measureText: (s) => ({ width: wide(s) }),
    fillText(s, x, y) {
      log.push('w' + [s, x, y, st.font]);
      const w = wide(s) * st.sx;
      const left = st.x + x * st.sx - (st.align === 'center' ? w / 2 : st.align === 'right' || st.align === 'end' ? w : 0);
      const mid = st.y + y * st.sy;
      const size = px() * st.sy;
      words.push({ s: String(s), left, right: left + w, top: mid - size / 2, bottom: mid + size / 2, size, squeeze: st.sx / st.sy, owner: V.painting });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  return new Proxy(o, {
    get: (t, k) => (k in t ? Reflect.get(t, k) : (...a) => log.push(String(k) + a)),
    set: (t, k, v) => {
      Reflect.set(t, k, v);
      return true;
    },
  });
}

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
// One long step: nothing here moves by steps, only by the time that has passed.
const wait = (sec) => V.step(IDLE, sec);
const at = (id) => V.items().find((b) => b.id === id);
const mid = (id) => {
  const b = at(id);
  if (!b) throw new Error('no item ' + id + ' on ' + V.screen + ': ' + V.items().map((i) => i.id).join(' '));
  return [b.x + b.w / 2, b.y + b.h / 2];
};
// A finger: down, and the click that follows when it lifts.
const touch = (id) => {
  const p = mid(id);
  V.tap(...p);
  V.click(...p);
};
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
  const b = V.items().find((i) => Math.abs(i.x - 7 - ring[0]) < 1 && Math.abs(i.w + 14 - ring[2]) < 1 && Math.abs(i.y - 7 - ring[1]) < 1);
  return b ? b.id : null;
}

// Making a view model reads a whole career: once each is enough.
const made = {};
const model = (name) => JSON.parse(made[name] || (made[name] = JSON.stringify(fx.cases[name]())));

// A screen of the fixture, after tapping through `taps`.
function screen(name, taps) {
  const setup = () => {
    V.close();
    const [s, vm] = model(name);
    V.open(s, vm);
    wait(0.8);
    for (const id of taps || []) {
      touch(id);
      wait(0.8);
    }
    said();
    return vm;
  };
  setup.title = name + (taps ? ' > ' + taps.join(' ') : '');
  return setup;
}
const cases = Object.keys(fx.cases).map((n) => screen(n));
for (const n of ['received', 'received-mixed', 'received-long', 'received-level']) cases.push(Object.assign(screen(n, ['changes'])));
const mixedMore = screen('received-mixed', ['changes', 'more']);
cases.push(mixedMore);
for (const n of ['poster-failed', 'received-nocareer-failed', 'trouble-failed']) {
  // The code box opens by itself; closed, it can be asked for again.
  cases.push(screen(n, ['close']), screen(n, ['close', 'show']));
}

// ------------------------------------------------------------ every screen and state
const broke = [];
const small = [];
const squeezed = [];
const outside = [];
const onButton = [];
const overlap = [];
const buttons = [];
const changed = [];
const dashes = [];
for (const setup of cases) {
  const name = setup.title;
  try {
    const vm = setup();
    V.draw(paper()); // at once
    wait(3);
    const before = JSON.stringify(vm);
    const p = paper();
    V.draw(p);
    const q = paper();
    V.draw(q);
    if (JSON.stringify(vm) !== before || p.log.join() !== q.log.join()) changed.push(name);
    const list = V.items();
    const read = p.words.filter((t) => !/^[^\p{L}\p{N}]*$/u.test(t.s));
    for (const t of read) {
      if (t.s.includes('—')) dashes.push(name + ': ' + t.s);
      if (t.size < MIN - 0.01) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
      if (t.squeeze < 0.7) squeezed.push(name + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
      if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) outside.push(name + ': ' + t.s);
      for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) onButton.push(name + ': "' + t.s + '" on ' + b.id);
      const b = t.owner && list.find((i) => i.id === t.owner);
      if (b && (t.left < b.x - 4 || t.right > b.x + b.w + 4 || t.top < b.y - 6 || t.bottom > b.y + b.h + 6)) outside.push(name + ': ' + t.s + ' out of ' + b.id);
    }
    for (let i = 0; i < read.length; i++) {
      for (let j = i + 1; j < read.length; j++) {
        const a = read[i];
        const b = read[j];
        // A heading and its own shadow are one thing.
        if (a.s !== b.s && a.left < b.right - 4 && a.right > b.left + 4 && a.top < b.bottom - 4 && a.bottom > b.top + 4) overlap.push(name + ': "' + a.s + '" and "' + b.s + '"');
      }
    }
    if (!list.length) buttons.push(name + ': nothing to press');
    for (const b of list) {
      if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) buttons.push(name + ': ' + b.id + ' ' + b.w + 'x' + b.h);
      for (const c of list) if (c !== b && c.x < b.x + b.w && c.x + c.w > b.x && c.y < b.y + b.h && c.y + c.h > b.y) buttons.push(name + ': ' + b.id + ' on ' + c.id);
    }
  } catch (e) {
    broke.push(name + ': ' + e.stack.split('\n').slice(0, 3).join(' '));
  }
}
ok(cases.length + ' screens and states draw', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing, and the same moment is the same picture', !changed.length, changed.slice(0, 5));
ok('words are ' + MIN + ' px or more', !small.length, small.slice(0, 5));
ok('no word is squeezed below 0.7', !squeezed.length, squeezed.slice(0, 5));
ok('nothing leaves the screen or its button', !outside.length, outside.slice(0, 8));
ok('no words lie on a button that is not theirs', !onButton.length, onButton.slice(0, 8));
ok('no words lie on other words', !overlap.length, overlap.slice(0, 8));
ok('buttons are ' + HIGH + ' or more each way, on the screen and apart', !buttons.length, buttons.slice(0, 5));
ok('no long dashes', !dashes.length, dashes.slice(0, 5));

// ------------------------------------------------------------ every kit
const kits = Object.keys(FS.Career.ORIGINS || {}).map((k) => FS.Career.ORIGINS[k].kit).concat(FS.Career.KITS || []);
const shirt = (c) => ({ c1: c, c2: c, shorts: c, socks: c, gk: c });
kits.push(shirt('#ffffff'), shirt('#000000'));
const lum = (h) => 0.3 * parseInt(h.slice(1, 3), 16) + 0.59 * parseInt(h.slice(3, 5), 16) + 0.11 * parseInt(h.slice(5, 7), 16);
const dull = [];
for (const kit of kits) {
  if (lum(FS.CrewArt.accent(kit)) < 90) dull.push(kit.c1);
  for (const n of ['poster', 'received', 'result']) {
    V.close();
    const [s, vm] = fx.cases[n]();
    vm.you.kit = kit;
    V.open(s, vm);
    wait(1);
    V.draw(paper());
  }
}
ok(kits.length + ' kits, white and black too, draw and have a colour that shows', kits.length >= 24 && !dull.length, [kits.length, dull]);

// ------------------------------------------------------------ keys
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

// What a press on each button asks for. null: it changes only the screen itself.
function wanted(id, vm) {
  const [head, rest] = id.split(':');
  if (head === 'format') return id === 'format:' + vm.format ? null : { a: 'format', id: rest };
  if (head === 'venue') return rest === vm.venue ? null : { a: 'venue', id: rest };
  if (head === 'slot') return vm.slots.find((q) => q.id === rest).on ? null : { a: 'slot', id: rest };
  if (['changes', 'close', 'more', 'show', 'select', 'code', 'field', 'clip'].includes(id)) return null;
  if (id === 'ok') return { a: 'code', text: '' };
  if (id === 'level' && V.screen === 'received') return { a: 'format', id: 'level' };
  return { a: id };
}
const lost = [];
const byTap = [];
const byKeys = [];
for (const setup of cases) {
  const vm = setup();
  const list = V.items().filter((b) => !b.off);
  const got = walk(setup);
  const missing = list.filter((b) => !(b.id in got)).map((b) => b.id);
  if (missing.length) lost.push(setup.title + ': ' + missing.join(' '));
  for (const b of list) {
    setup();
    const want = JSON.stringify(wanted(b.id, vm) ? [wanted(b.id, vm)] : []);
    touch(b.id);
    V.click(b.x + b.w / 2, b.y + b.h / 2); // a second click brings nothing more
    const a = JSON.stringify(said());
    if (a !== want) byTap.push(setup.title + ' ' + b.id + ' ' + a);
    if (!(b.id in got)) continue;
    setup();
    V.tap(-9, -9);
    press('right');
    got[b.id].forEach(press);
    press('ok');
    const k = JSON.stringify(said());
    if (k !== want) byKeys.push(setup.title + ' ' + b.id + ' ' + k);
  }
}
ok('arrows reach every button', !lost.length, lost.slice(0, 5));
ok('every button asks for the right thing by tap, once', !byTap.length, byTap.slice(0, 8));
ok('and by Enter', !byKeys.length, byKeys.slice(0, 8));

// ------------------------------------------------------------ share and copy
for (const id of ['share', 'copy']) {
  screen('poster')();
  V.tap(...mid(id));
  const down = said();
  V.click(5, 700);
  const away = said();
  V.click(...mid(id));
  const alone = said();
  touch(id);
  const once = said();
  touch(id);
  const twice = said();
  wait(1);
  touch(id);
  const later = said();
  ok(id + ' only comes out of a click that started on it, and not twice in a moment', !down.length && !away.length && !alone.length && once.length === 1 && !twice.length && later.length === 1, [down, away, alone, once, twice, later]);
}
screen('poster')();
touch('lineup');
touch('paste');
press('ok');
ok('after an act, nothing more until the screen is answered', said().length === 1);
V.refresh(fx.cases.poster()[1]);
wait(0.4);
touch('paste');
ok('then it listens again', JSON.stringify(said()) === '[{"a":"paste"}]');
for (const n of ['poster-busy', 'poster-cannot']) {
  screen(n)();
  ok(n + ': share and copy are off', at('share').off && at('copy').off);
}
screen('poster-reply')();
ok('a return challenge has only back, share and copy', V.items().map((b) => b.id).join() === 'back,share,copy', V.items().map((b) => b.id));
ok('and shows its message and what is settled', /SAME RULES/.test(words()) && /I beat/.test(words()) && /BUENOS AIRES/.test(words()));
// A captain who switched to another special shows that one, not the power that stays home.
screen('poster-long')();
ok('the poster names the special the captain plays with', /CAPTAIN’S SPECIAL · GUARD DOG/.test(words()) && !words().includes('¡ÑÁÉÍÓÚÜÇÃÕÑÁÉ!'), words());
{
  const vm = fx.cases['poster-long']()[1];
  vm.you.cards[1].special = Object.assign({}, vm.you.cards[1].special, { name: vm.you.captain.power.name, icon: vm.you.captain.power.icon });
  V.open('poster', vm);
  wait(1);
}
ok('the shared words are all on the poster', ['ÑÁÉÍÓÚÜÇÃÕÑÁÉÍÓÚÜÇ', '“¡ÑÁÉÍÓÚÜÇÃÕÑÁÉ!”', 'MADE BY ÑANDÚÇÃÕÉÍÓÚ', 'ÑANDÚÇÃÕÉÍÓÚ'].every((s) => words().includes(s)), words());
for (const n of ['received', 'received-twins', 'received-long']) {
  screen(n)();
  ok(n + ' says CPU PLAYS THEM', words().includes('CPU PLAYS THEM'));
}
screen('received-twins')();
ok('a star on both sides is marked as twins', (words().match(/TWINS/g) || []).length === 4);
screen('received-mixed')();
ok('a format that is off says why', /AS TRAINED IS OFF/.test(words()) && at('format:trained').off);
screen('received-nocareer')();
ok('no career: no PLAY, and the way to one', !at('play') && !!at('road') && /NO CAREER HERE/.test(words()));
ok('with arrows the ring starts on the thing to do', V.items().find((b) => b.on).id === 'road');

// ------------------------------------------------------------ early presses
const tooSoon = [];
for (const n of ['poster', 'received', 'result', 'trouble-none']) {
  const guard = n === 'result' ? 0.6 : 0.25;
  V.close();
  const [s, vm] = fx.cases[n]();
  V.open(s, vm);
  wait(guard - 0.06);
  for (const b of V.items()) touch(b.id);
  press('ok');
  if (n === 'result') press('back');
  if (said().length) tooSoon.push(n);
  wait(0.12);
  press('ok');
  if (said().length !== 1) tooSoon.push(n + ' stays shut');
}
ok('early presses are ignored: a quarter of a second, more at full time', !tooSoon.length, tooSoon);
screen('received')();
press('back');
ok('Escape goes back', JSON.stringify(said()) === '[{"a":"back"}]');
screen('received', ['changes'])();
press('back');
ok('Escape closes the sheet first', !said().length && !!at('play'));
screen('poster')();
V.tap(-9, -9);
press('right');
press('down');
const was = ringed();
V.refresh(fx.cases.poster()[1]);
ok('a refresh keeps the focus', !!was && ringed() === was, [was, ringed()]);
screen('received')();
ok('no ring until a key is used', (V.tap(-9, -9), ringed()) === null);

// ------------------------------------------------------------ the typing box
screen('paste')();
ok('paste has one text box', boxes.length === 1 && !boxes[0].readOnly);
boxes[0].value = 'hello\nFS-C1-abc';
let stopped = 0;
const key = (k) => ({ key: k, stopPropagation: () => stopped++, preventDefault() {} });
boxes[0].fire('keydown', key('a'));
boxes[0].fire('keydown', key('Enter'));
ok('Enter in the box sends what is in it, line breaks and all', JSON.stringify(said()) === JSON.stringify([{ a: 'code', text: 'hello\nFS-C1-abc' }]) && stopped === 2);
ok('and the box goes', boxes.length === 0);
V.refresh({ error: 'broken' });
wait(0.4);
ok('an error brings it back with the words still there', boxes.length === 1 && boxes[0].value === 'hello\nFS-C1-abc');
touch('ok');
ok('OK sends it too', JSON.stringify(said()) === JSON.stringify([{ a: 'code', text: 'hello\nFS-C1-abc' }]));
screen('paste')();
clip = 'FS-C1-fromclip';
V.tap(...mid('clip'));
ok('the paste button waits for the click', boxes[0].value === '');
V.click(...mid('clip'));
ok('and then fills the box', boxes[0].value === clip);
for (const kind of ['empty', 'big', 'broken', 'old', 'new', 'rules']) {
  screen('paste-' + kind)();
  if (!words().includes(FS.CrewView.TROUBLE[kind][0])) ok('paste says what is wrong for ' + kind, false);
}
screen('paste')();
touch('back');
ok('back takes the box away', boxes.length === 0);
screen('paste')();
V.close();
ok('close takes it away', boxes.length === 0 && V.screen === '' && !V.items().length);
screen('paste')();
const next = fx.cases.poster()[1];
V.open('poster', next);
ok('another screen takes it away', boxes.length === 0);
screen('poster-failed')();
ok('a failed copy shows the code in a read-only box', boxes.length === 1 && boxes[0].readOnly && boxes[0].value === fx.cases['poster-failed']()[1].share.code);
touch('select');
ok('SELECT ALL selects it', boxes[0].selected);
touch('close');
ok('CLOSE takes it away', boxes.length === 0 && !!at('share') && !!at('show'));
screen('poster-failed')();
V.close();
ok('and so does closing the screen', boxes.length === 0);

// ------------------------------------------------------------ sounds
const audio = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
for (const n of Object.keys(fx.cases)) screen(n)();
const unknown = [...new Set(sounds)].filter((n) => !new RegExp('^    ' + n + '\\(\\)', 'm').test(audio));
ok('only sounds the game has', sounds.length > 0 && !unknown.length, unknown);

console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
