'use strict';
// Headless check of the Play Live screens (js/liveview.js) with the view models of
// tools/liveview-preview.js, which are the crews of tools/livefixture.js: every screen and
// state draws, words are big enough for a phone and lie on nothing, buttons are big and
// apart, keys and taps reach all of them and send the right act once, and nothing a friend
// does can turn a press into another one.
//   node tools/liveviewcheck.js
const fs = require('fs');
const path = require('path');
const preview = require('./liveview-preview.js');

const MIN = 20; // words, in the game's 1280x720
const HIGH = 64; // buttons

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? 'OK    ' : 'FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}

const game = require('./headless.js')({ scripts: preview.scripts() });
const FS = game.FS;
const V = FS.LiveView;
const made = preview.cases(FS);
const kept = {};
const model = (name) => JSON.parse(kept[name] || (kept[name] = JSON.stringify(made[name]())));
const vmOf = (name, change) => Object.assign(model(name)[1], change);
const names = Object.keys(made);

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

// A screen, settled, after tapping through `taps`.
function screen(name, taps) {
  const setup = () => {
    V.close();
    const [s, vm] = model(name);
    V.open(s, vm);
    wait(1);
    for (const id of taps || []) {
      touch(id);
      wait(1);
    }
    said();
    return vm;
  };
  setup.title = name + (taps ? ' > ' + taps.join(' ') : '');
  return setup;
}
const cases = names.map((n) => screen(n));
// The sheet of changes, on every lobby, and its second page.
for (const n of names.filter((q) => q.startsWith('lobby-'))) {
  if (model(n)[1].going) continue;
  cases.push(screen(n, ['changes']));
  screen(n, ['changes'])();
  if (at('more')) cases.push(screen(n, ['changes', 'more']));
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
const rewards = [];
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
      if (/—|–|(?<!\d) - | - (?!\d)/.test(t.s)) dashes.push(name + ': ' + t.s);
      if (name.startsWith('result') && /\bXP\b|REWARD|UNLOCK|ALBUM|LEVEL UP/i.test(t.s)) rewards.push(name + ': ' + t.s);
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
      if (b.off) buttons.push(name + ': ' + b.id + ' is a dead button');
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
ok('buttons are ' + HIGH + ' or more each way, on the screen, apart and none dead', !buttons.length, buttons.slice(0, 5));
ok('no dashes as punctuation', !dashes.length, dashes.slice(0, 5));
ok('full time speaks of no XP and no rewards', !rewards.length, rewards.slice(0, 5));

// ------------------------------------------------------------ keys and taps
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
  if (head === 'venue') return rest === vm.venue.id ? null : { a: 'venue', id: rest };
  if (head === 'slot') return vm.slots.find((q) => q.id === rest).on ? null : { a: 'slot', id: rest };
  if (['changes', 'close', 'more'].includes(id)) return null;
  if (id === 'level') return { a: 'format', id: 'level' };
  if (id === 'ready' || id === 'rematch') return { a: id, on: !vm.ready.you };
  return { a: id };
}
const lost = [];
const byTap = [];
const byKeys = [];
// The arrows are walked once for each set of buttons: names and ratings change nothing there.
const walked = {};
for (const setup of cases) {
  const vm = setup();
  const list = V.items();
  const shape = V.screen + list.map((b) => [b.id, b.x, b.y, b.w, b.h, b.on].join()).join(';');
  const got = walked[shape] || (walked[shape] = walk(setup));
  const missing = list.filter((b) => !(b.id in got)).map((b) => b.id);
  if (missing.length) lost.push(setup.title + ': ' + missing.join(' '));
  for (const b of list) {
    setup();
    const want = JSON.stringify(wanted(b.id, vm) ? [wanted(b.id, vm)] : []);
    touch(b.id);
    if (want !== '[]') V.tap(b.x + b.w / 2, b.y + b.h / 2); // a second tap brings nothing more
    const a = JSON.stringify(said());
    if (a !== want) byTap.push(setup.title + ' ' + b.id + ' ' + a);
    if (!(b.id in got)) continue;
    setup();
    V.tap(-9, -9);
    press('right');
    got[b.id].forEach(press);
    wait(1);
    press('ok');
    const k = JSON.stringify(said());
    if (k !== want) byKeys.push(setup.title + ' ' + b.id + ' ' + k);
  }
}
ok('arrows reach every button', !lost.length, lost.slice(0, 5));
ok('every button asks for the right thing by tap, once', !byTap.length, byTap.slice(0, 8));
ok('and by Enter', !byKeys.length, byKeys.slice(0, 8));

// ------------------------------------------------------------ what each screen shows
screen('start')();
ok('start: PLAY LIVE, the four, HOST and JOIN and a line on how', /PLAY LIVE/.test(words()) && /DIBU/.test(words()) && /reads out the code/.test(words()) && !!at('host') && !!at('join') && !!at('lineup'));
screen('pick')();
ok('pick says what the friend will see', /levels, training, moves and duos/.test(words().replace(/ \| /g, ' ')) && /Nothing else/.test(words()) && !!at('bring'));
screen('pick-first')();
ok('their crew shows when it came first', /MADRID · TEAM/.test(words()) && !!at('bring'));
screen('pick-sent-slots')();
ok('once sent there is nothing to bring or switch, only waiting', !at('bring') && !at('slot:classic') && /WAITING FOR/.test(words()));
for (const who of ['you', 'them']) {
  screen('pick-bad-' + who + '-rules')();
  ok('a crew that cannot be used says whose: ' + who, words().includes(who === 'you' ? 'YOUR CREW CANNOT BE USED' : 'YOUR FRIEND’S CREW CANNOT BE USED'));
  if (who === 'you') ok('and yours can be brought again, or the other career', !!at('bring') && !!at('slot:classic'));
}
screen('pick-none')();
ok('no crew: nothing to bring', !at('bring') && /NO CREW HERE/.test(words()));
screen('lobby-mirror')();
ok('the same four twice: which side is you is said', /YOU \|/.test(words()) && /YOUR FRIEND/.test(words()) && (words().match(/TWINS/g) || []).length === 4);
screen('lobby-mixed')();
ok('a way to play that is off says why and is no button', /Not this time\. One career/.test(words().replace(/ \| /g, ' ')) && !at('format:trained') && !!at('format:level'));
screen('lobby-uneven')();
ok('teams far apart: a tip and a mark on the other way', /TIP:/.test(words()) && /TRY THIS/.test(words()));
screen('lobby-rookies-guest')();
ok('the guest has no setting to press, and reads who picks', !V.items().some((b) => /format|venue/.test(b.id)) && /YOUR FRIEND PICKS/.test(words()));
for (const why of ['format', 'venue', 'you', 'them', 'match']) {
  screen('lobby-cleared-' + why)();
  if (!/press READY again/.test(words().replace(/ \| /g, ' '))) ok('cleared by ' + why + ' says to press again', false);
}
screen('lobby-quiet')();
ok('a weak signal is said and the crews stay', /WEAK SIGNAL/.test(words()) && /VS/.test(words()) && /DIBU/.test(words()));
screen('lobby-away')();
ok('and so is a friend who looked away', /looked away/.test(words()));
screen('lobby-ready-you')();
ok('ready: the button turns round', at('ready').label === 'NOT READY YET');
screen('result-gone')();
ok('a friend who left: the score stays, no rematch', /YOU WIN/.test(words()) && /HAS LEFT/.test(words()) && !at('rematch') && !at('change') && !!at('done'));
screen('result-wanted')();
ok('full time shows who has pressed', /FRIEND: REMATCH/.test(words()) && /YOU: NOT YET/.test(words()));
for (const kind of ['lost', 'left', 'old', 'new', 'version', 'none', 'save', 'rules', 'broken', 'match', 'nocode', 'full', 'other']) {
  screen('trouble-' + kind)();
  const w = words();
  if (!w.includes(V.TROUBLE[kind][1]) || !/WHAT NOW\?/.test(w) || V.items().map((b) => b.id).sort().join() !== model('trouble-' + kind)[1].acts.slice().sort().join()) ok('trouble ' + kind + ' says itself and has its buttons', false, [w, V.items().map((b) => b.id)]);
}
screen('trouble-other')();
ok('other trouble shows its text', /matchmaker is not answering/.test(words().replace(/ \| /g, ' ')));

// ------------------------------------------------------------ the friend does something
const open = (name, change) => {
  V.close();
  const [s, vm] = model(name);
  V.open(s, Object.assign(vm, change));
  wait(1);
  said();
};
const refresh = (name, change) => V.refresh(vmOf(name, change));
const theyReady = { ready: { you: false, them: true } };
const swapped = { format: 'level', cleared: 'format' };

// Focus.
open('lobby-rookies');
V.tap(-9, -9);
press('right');
press('left');
const was = ringed();
refresh('lobby-rookies', theyReady);
ok('a refresh keeps the focus', !!was && ringed() === was, [was, ringed()]);
open('lobby-rookies');
V.tap(-9, -9);
press('right');
refresh('lobby-rookies', theyReady);
wait(0.1);
press('ok');
ok('the friend pressing READY does not hold up mine', JSON.stringify(said()) === '[{"a":"ready","on":true}]');
open('result-rookies');
V.tap(-9, -9);
press('right');
refresh('result-rookies', theyReady);
press('ok');
ok('nor does their REMATCH hold up mine', JSON.stringify(said()) === '[{"a":"rematch","on":true}]');

// A press that was on its way when the settings changed.
open('lobby-rookies');
const spot = mid('ready');
refresh('lobby-rookies', swapped);
V.tap(...spot);
press('right');
press('ok');
ok('READY takes no press the moment the settings have changed', !said().length);
wait(0.4);
V.tap(...spot);
ok('nor a moment later', !said().length);
wait(0.4);
V.tap(...spot);
ok('but once it has been seen', JSON.stringify(said()) === '[{"a":"ready","on":true}]');
for (const [what, change] of [['street', { venue: { id: 'par', name: 'PARIS' } }], ['friend’s crew', { them: model('lobby-powers')[1].them }], ['own crew', { you: model('lobby-captains')[1].you }], ['match', { matches: 1 }]]) {
  open('lobby-rookies');
  refresh('lobby-rookies', change);
  V.tap(...spot);
  wait(0.5);
  V.tap(...spot);
  ok('nor after a new ' + what, !said().length);
}

// A button that changes its meaning.
for (const [name, id] of [['lobby-rookies', 'ready'], ['result-rookies', 'rematch']]) {
  open(name);
  const p = mid(id);
  V.tap(...p);
  refresh(name, { ready: { you: true, them: false } });
  V.tap(...p);
  wait(0.3);
  V.tap(...p);
  ok(id + ': a double tap asks once', JSON.stringify(said()) === JSON.stringify([{ a: id, on: true }]));
  wait(0.6);
  V.tap(...p);
  ok(id + ': and later takes it back', JSON.stringify(said()) === JSON.stringify([{ a: id, on: false }]));
}

// A button that goes: the focus is pushed somewhere harmless and takes no press at once.
open('lobby-rookies');
press('right');
refresh('lobby-rookies', { may: { set: true, ready: false } });
press('ok');
ok('READY gone: Enter does not press what got the ring', !said().length && !!at('format:trained') && !at('ready'), said());
ok('and the ring is not on a way out', !V.items().some((b) => b.on && ['leave', 'usual'].includes(b.id)));
refresh('lobby-rookies');
press('ok');
ok('READY back: not at once either', !said().length);
wait(1);
press('ok');
ok('then Enter is READY again', JSON.stringify(said()) === '[{"a":"ready","on":true}]');
open('pick');
V.tap(-9, -9);
press('right');
refresh('pick-sent');
wait(1);
press('ok');
ok('BRING gone: Enter walks nobody out', !said().length && !V.items().some((b) => b.on));
press('down');
ok('an arrow brings the ring back', !!ringed());
open('result-rookies');
V.tap(-9, -9);
press('right');
refresh('result-gone');
wait(1);
press('ok');
ok('REMATCH gone: Enter does not close full time', !said().length);
press('left');
press('ok');
ok('an arrow and Enter do', JSON.stringify(said()) === '[{"a":"done"}]');

// A button that appears under a finger.
open('pick-sent');
refresh('pick');
V.tap(1115, 294);
ok('a button that has just appeared takes no press', !said().length);
wait(0.3);
V.tap(1115, 294);
ok('and then does', JSON.stringify(said()) === '[{"a":"bring"}]');

// Another crew under BRING.
open('pick');
const bring = mid('bring');
refresh('pick', { you: model('pick-long')[1].you });
V.tap(...bring);
ok('BRING takes no press the moment the crew under it has changed', !said().length);

// The sheet.
open('lobby-uneven');
touch('changes');
wait(0.5);
refresh('lobby-uneven', theyReady);
ok('the sheet stays open while the friend presses', !!at('close') && !at('ready'));
refresh('lobby-uneven', { venue: { id: 'par', name: 'PARIS' } });
ok('and when the street changes', !!at('close'));
refresh('lobby-uneven', { going: true, ready: { you: true, them: true }, may: { set: false, ready: true } });
ok('but not when the match is starting', !at('close') && !!at('ready'));
press('ok');
ok('and that shuts no accidental press in', !said().length);
open('lobby-uneven');
touch('changes');
wait(0.5);
press('back');
ok('Escape shuts the sheet first', !said().length && !!at('ready'));
open('lobby-uneven');
touch('changes');
wait(1);
touch('level');
ok('PLAY LEVEL FIELD asks for it and shuts the sheet', JSON.stringify(said()) === '[{"a":"format","id":"level"}]' && !at('close'));

// Escape.
for (const [name, out] of [['lobby-rookies', 'leave'], ['pick', 'leave'], ['result-rookies', 'done']]) {
  open(name);
  press('back');
  const first = said();
  const where = ringed();
  wait(0.3);
  press('back');
  ok(name + ': Escape once shows the way out, twice takes it', !first.length && where === out && JSON.stringify(said()) === '[{"a":"' + out + '"}]', [first, where]);
}
open('start');
press('back');
ok('Escape on the start screen goes back', JSON.stringify(said()) === '[{"a":"back"}]');
open('trouble-lost');
press('back');
ok('and on trouble', JSON.stringify(said()) === '[{"a":"back"}]');

// Early presses, and one act at a time.
const tooSoon = [];
for (const n of ['start', 'pick', 'lobby-rookies', 'result-rookies', 'trouble-lost']) {
  const guard = n.startsWith('result') || n.startsWith('lobby') ? 0.7 : 0.25;
  V.close();
  const [s, vm] = model(n);
  V.open(s, vm);
  said();
  wait(guard - 0.06);
  const first = V.items().find((b) => b.on);
  V.tap(...mid(first.id));
  press('ok');
  if (n.startsWith('result')) press('back');
  if (said().length) tooSoon.push(n);
  wait(0.12);
  press('ok');
  if (said().length !== 1) tooSoon.push(n + ' stays shut');
}
ok('early presses are ignored', !tooSoon.length, tooSoon);
open('start');
touch('host');
touch('join');
ok('after an act, nothing more until the screen is answered', said().length === 1);
refresh('start');
wait(0.4);
touch('join');
ok('then it listens again', JSON.stringify(said()) === '[{"a":"join"}]');
open('lobby-rookies');
ok('no ring until a key is used', (V.tap(-9, -9), ringed()) === null);
V.close();
ok('close leaves nothing to press or draw', V.screen === '' && !V.items().length);

// ------------------------------------------------------------ and the rest
const audio = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
for (const n of names) screen(n)();
const unknown = [...new Set(sounds)].filter((n) => !new RegExp('^    ' + n + '\\(\\)', 'm').test(audio));
ok('only sounds the game has', sounds.length > 0 && !unknown.length, unknown);
const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'liveview.js'), 'utf8');
ok('the view touches no storage, career or net', !/localStorage|FS\.(Career\b|CareerSave|Net\b|Collection|App\b|LiveAgree)/.test(source));

console.log(bad ? bad + ' FAILED' : 'OK');
process.exit(bad ? 1 : 0);
