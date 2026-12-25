'use strict';
// Headless check of the Career Passport's screen (js/careerpassport.js) with careers that
// were really played (tools/passportkit.js) and a made-up one far bigger than any: every
// tab and page draws, words are big enough for a phone and stay where they belong,
// buttons are big and apart, taps and keys reach all of them, tickets open and close,
// a card is asked for once and coming back lands on the same page.
//   node tools/passportviewcheck.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const kit = require('./passportkit.js');
const shape = require('./careershape.js');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const MIN = 20; // words, in the game's 1280x720
const HIGH = 60; // buttons
const APART = 8;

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
const S = V.kit.S;
let reads = 0;
game.localStorage.getItem = () => (reads++, null);

let sent = [];
V.on = (a) => sent.push(JSON.parse(JSON.stringify(a)));
const said = () => {
  const a = sent;
  sent = [];
  return a;
};
const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 60);
const wait = (sec) => {
  for (let i = 0; i < sec * 60; i++) V.step(IDLE, 1 / 60);
};
const at = (id) => V.items().find((b) => b.id === id);
function tap(id) {
  const b = at(id);
  if (!b) throw new Error('no item ' + id + ' on ' + V.screen + ': ' + V.items().map((i) => i.id).join(' '));
  V.tap(b.x + b.w / 2, b.y + b.h / 2);
}
const on = () => (V.items().find((b) => b.on) || {}).id;
const clone = (v) => JSON.parse(JSON.stringify(v));
const TABS = ['me', 'cities', 'story', 'trophies', 'crew'];

// ------------------------------------------------------------ the careers
function played(name) {
  const p = kit.player(kit.store(name));
  return clone({ vm: p.c.view(), passport: p.c.passport() });
}
const careers = {};
for (const name of kit.NAMES) careers[name] = played(name);

// More of everything than a career can have today, with the longest words there are.
const NAMES = ['Maximiliano', 'Guillermótón', 'Ñandú Ñoño W', 'WWWWWWWWWWWW', 'Il Capitano', 'Oscar Alba'];
function huge(n) {
  const d = clone(careers.long);
  const P = d.passport;
  const match = P.timeline.find((m) => m.match).match;
  // The longest a home of the player's own can be: 18 for a crew, 12 for a place.
  const long = 'Marvellous Rangers';
  Object.assign(P.origin, { crew: long, name: 'Montevideoww' });
  Object.assign(P.rival.origin, { crew: 'Las Hermanas Gómez', name: 'Ñuñoa Alta W' });
  P.captain.n = P.rival.captain.n = 'Guillermótón';
  P.rival.record = { w: 12345, l: 98765 };
  for (const k of Object.keys(P.totals)) P.totals[k] = 99999;
  P.unknown = careers.old1.passport.unknown;
  P.captains = Array.from({ length: 8 }, (_, i) => ({ name: NAMES[i % NAMES.length], day: '28 DEC 2026' }));
  P.highlights = P.highlights.map((h, i) => Object.assign(h, { value: '99999', match: i % 2 ? null : match }));
  P.stamps = Array.from({ length: n }, (_, i) => {
    const state = ['won', 'visited', 'ahead'][i % 3];
    return {
      id: 'c' + i, n: i + 1, name: 'THE VERY LONG NEIGHBOURHOOD', place: i % 2 ? 'Rio de Janeiro' : 'Buenos Aires', venue: 'rio', state, now: i === 1, first: state === 'ahead' ? '' : '28 DEC 2026', won: state === 'won' && i % 2 === 0 ? '28 DEC 2026' : '',
      old: i % 2 === 1, done: 88, of: 99, stars: { got: 88, max: 99 }, trophies: state === 'ahead' ? [] : Array.from({ length: 5 }, () => ({ icon: '🏆', name: 'CHAMPIONS OF BUENOS AIRES' })), match: i % 2 ? null : match,
    };
  });
  const moments = P.timeline;
  P.timeline = Array.from({ length: 200 }, (_, i) => Object.assign(clone(moments[i % moments.length]), { id: 'x' + i, place: i % 7 < 4 ? 'Rio de Janeiro' : 'Buenos Aires' }, i < 20 ? { day: '', old: true, match: null } : {}));
  const cups = P.trophies;
  P.trophies = Array.from({ length: 60 }, (_, i) => Object.assign(clone(cups[i % cups.length]), { id: 't' + i, kind: ['title', 'cup', 'boss', 'trophy', 'feat'][i % 5], name: i % 2 ? 'CHAMPIONS OF SANTIAGO DE LOS CABALLEROS' : '250 GOALS FOR GUILLERMÓTÓN', who: { key: 'captain', name: 'Guillermótón' }, match: i % 3 ? match : null }));
  P.records = P.records.map((r, i) => Object.assign(r, { name: NAMES[i % NAMES.length], here: i % 2 === 0, text: '99999 matches with your captain' }));
  const people = P.people;
  P.people = Array.from({ length: 40 }, (_, i) => Object.assign(clone(people[i % people.length]), { key: 'p' + i, name: NAMES[i % NAMES.length], captain: i === 0, here: i < 10, games: i % 2 ? 99999 : 1 }));
  return d;
}
for (const n of [1, 3, 6, 9]) careers['huge' + n] = huge(n);

const wrong = [];
for (const name of Object.keys(careers)) {
  const found = shape.passport(careers[name].passport);
  if (found.length) wrong.push(name + ': ' + found[0]);
}
ok('every passport used here has the shape in careershape.js', !wrong.length, wrong.slice(0, 5));

// ------------------------------------------------------------ one page
const broke = [];
const changed = [];
const small = [];
const squeezed = [];
const outside = [];
const onButton = [];
const crossed = [];
const buttons = [];
const lost = [];
const onlySigns = (s) => /^[^\p{L}\p{N}]+$/u.test(s);
let pagesSeen = 0;
let ticketsSeen = 0;

function words(name) {
  const p = paper(() => V.painting);
  try {
    V.draw(p);
  } catch (e) {
    broke.push(name + ': ' + e.message);
  }
  return p.words;
}
function look(name) {
  const all = words(name);
  const list = V.items();
  for (const t of all) {
    if (t.size < MIN - 0.01 && !onlySigns(t.s)) small.push(name + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.squeeze < 0.7) squeezed.push(name + ': ' + t.s + ' ' + t.squeeze.toFixed(2));
    if (t.left < -2 || t.right > 1282 || t.top < -2 || t.bottom > 722) outside.push(name + ': ' + t.s);
    for (const b of list) if (t.owner !== b.id && t.left < b.x + b.w - 3 && t.right > b.x + 3 && t.top < b.y + b.h - 3 && t.bottom > b.y + 3) onButton.push(name + ': "' + t.s + '" on ' + b.id);
    if (t.owner && !onlySigns(t.s)) {
      const b = list.find((i) => i.id === t.owner);
      if (b && (t.left < b.x - 4 || t.right > b.x + b.w + 4 || t.top < b.y - 4 || t.bottom > b.y + b.h + 4)) outside.push(name + ': ' + t.s + ' out of ' + b.id);
    }
  }
  // No two lines of words on top of each other. Shadows and outlines are drawn twice.
  const read = all.filter((t) => !onlySigns(t.s));
  for (let i = 0; i < read.length; i++) {
    for (let j = i + 1; j < read.length; j++) {
      const a = read[i];
      const b = read[j];
      if (a.s !== b.s && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6) crossed.push(name + ': "' + a.s + '" / "' + b.s + '"');
    }
  }
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < HIGH || b.w < HIGH) buttons.push(name + ': ' + b.id + ' ' + b.w + 'x' + b.h);
    for (const c of list) if (c !== b && c.x < b.x + b.w + APART && c.x + c.w + APART > b.x && c.y < b.y + b.h + APART && c.y + c.h + APART > b.y) buttons.push(name + ': ' + b.id + ' near ' + c.id);
  }
}
// Which buttons the arrows lead to, from wherever the ring starts.
function reach(name) {
  const items = V.items().filter((b) => !b.off);
  press('right'); // the first arrow only shows where you are
  const seen = new Set([on()]);
  const queue = [on()];
  while (queue.length) {
    const from = queue.shift();
    for (const k of ['up', 'down', 'left', 'right']) {
      S.focus = from;
      press(k);
      const to = on();
      if (!seen.has(to)) seen.add(to), queue.push(to);
    }
  }
  for (const b of items) if (!seen.has(b.id)) lost.push(name + ': ' + b.id);
  S.focus = '';
}

function open(d, extra) {
  V.open('none');
  V.open('passport', d.vm, extra || { passport: d.passport });
  wait(0.3);
}
function go(d, tab, page) {
  open(d);
  if (tab !== 'me') tap('tab:' + tab), wait(0.3);
  for (let i = 0; i < page; i++) tap('more'), wait(0.3);
}
const HOLDS = /^(hl|stamp|m|cup):/;

// ------------------------------------------- every tab and page of every career
for (const name of Object.keys(careers)) {
  const d = careers[name];
  const before = JSON.stringify(d);
  const big = name.startsWith('huge');
  for (const tab of TABS) {
    try {
      go(d, tab, 0);
      const count = at('more') ? Number(/\/(\d+)/.exec(at('more').label || words(name).map((w) => w.s).join(' '))[1]) : 1;
      for (let page = 0; page < count; page++) {
        const where = name + ' ' + tab + ' ' + (page + 1);
        pagesSeen++;
        look(where);
        reach(where);
        const ids = V.items().map((b) => b.id);
        // Tickets: all of them in a played career, a few a page in the made-up ones.
        for (const id of ids.filter((i) => HOLDS.test(i)).slice(0, big ? 3 : 99)) {
          tap(id);
          wait(0.3);
          ticketsSeen++;
          if (!at('close')) broke.push(where + ': ' + id + ' holds nothing up');
          look(where + ', ' + id);
          reach(where + ', ' + id);
          said();
          tap('close');
          wait(0.3);
          if (said().length || at('close') || on() !== id) broke.push(where + ': ' + id + ' does not close back to itself, but to ' + on());
        }
        if (page < count - 1) tap('more'), wait(0.3);
      }
      // Nothing before page one; back a page works from the second; MORE goes round.
      if (count > 1) {
        const first = () => V.items().map((b) => b.id).join();
        go(d, tab, 0);
        const one = first();
        tap('prev');
        wait(0.3);
        if (!at('prev').off || first() !== one) broke.push(name + ' ' + tab + ': prev does something on page one');
        go(d, tab, 1);
        if (at('prev').off) broke.push(name + ' ' + tab + ': prev is dead on page two');
        tap('prev');
        wait(0.3);
        if (first() !== one || on() !== 'more') broke.push(name + ' ' + tab + ': prev to page one, ring on ' + on());
        go(d, tab, count - 1);
        tap('more');
        wait(0.3);
        if (first() !== one) broke.push(name + ' ' + tab + ': more from the last page is not the first');
      }
    } catch (e) {
      broke.push(name + ' ' + tab + ': ' + e.message);
    }
  }
  if (JSON.stringify(d) !== before) changed.push(name);
}
ok(pagesSeen + ' pages and ' + ticketsSeen + ' tickets draw, page round, open and close', !broke.length, broke.slice(0, 5));
ok('drawing changes nothing it was given', !changed.length, changed);
ok('no words under ' + MIN, !small.length, small.slice(0, 8));
ok('no words squeezed out of shape', !squeezed.length, squeezed.slice(0, 8));
ok('no words off the screen or out of their button', !outside.length, outside.slice(0, 8));
ok('no words run onto a button that is not theirs', !onButton.length, onButton.slice(0, 8));
ok('no words written over other words', !crossed.length, crossed.slice(0, 8));
ok('buttons are on screen, at least ' + HIGH + ' high and ' + APART + ' apart', !buttons.length, buttons.slice(0, 8));
ok('the arrows reach every button', !lost.length, lost.slice(0, 8));

// ------------------------------------------------------------ what it sends
const long = careers.long;
// The tickets' own cards ask for a profile too.
go(long, 'story', 0);
for (let i = 0; i < 20 && !V.items().some((b) => b.id.startsWith('m:')); i++) tap('more'), wait(0.3); // a page can be all signings
tap(V.items().find((b) => b.id.startsWith('m:')).id);
wait(0.3);
const who = V.items().find((b) => b.id.startsWith('who:'));
said();
tap(who.id);
tap(who.id);
let got = said();
ok('a player on a ticket opens their card, once', got.length === 1 && got[0].a === 'profile' && got[0].key === who.id.slice(4), got);

go(long, 'crew', 1);
const person = V.items().find((b) => b.id.startsWith('p:'));
said();
tap(person.id);
tap(person.id);
press('ok');
press('back');
got = said();
ok('a player in the crew opens their card, once', got.length === 1 && got[0].a === 'profile' && got[0].key === person.id.slice(2), got);
const left = V.items().map((b) => b.id).join();
V.open('profile', long.vm, { profile: kit.player(kit.store('long')).c.profile(person.id.slice(2)) });
wait(0.3);
V.open('passport', long.vm, { passport: long.passport, back: true });
wait(0.3);
ok('back from the card: the same tab, page and button', V.items().map((b) => b.id).join() === left && on() === person.id, [on(), person.id]);
open(long);
ok('opened any other time it starts at the photo page', !at('more') && !at(person.id) && !!V.items().find((b) => b.id.startsWith('hl:')));
go(long, 'crew', 0);
const rec = V.items().find((b) => b.id.startsWith('rec:'));
said();
tap(rec.id);
got = said();
ok('a record opens its holder', got.length === 1 && got[0].key === long.passport.records.find((r) => 'rec:' + r.id === rec.id).key, got);

open(long);
said();
tap('back');
tap('back');
got = said();
ok('BACK sends back, once', got.length === 1 && got[0].a === 'back', got);
open(long);
press('back');
got = said();
ok('so does Escape', got.length === 1 && got[0].a === 'back', got);
open(long);
tap('hl:0');
wait(0.3);
press('back');
wait(0.3);
ok('Escape puts a ticket down first', !said().length && !at('close') && !!at('hl:0'));

V.open('none');
V.open('passport', long.vm, { passport: long.passport });
wait(0.1);
tap('tab:crew');
tap('back');
ok('presses in the first quarter second are ignored', !said().length && !!at('hl:0'));

// Keys alone: to the trophies, one held up, and down again.
open(long);
press('right');
S.focus = 'tab:trophies';
press('ok');
wait(0.3);
press('down');
const cup = on();
press('ok');
wait(0.3);
const held = !!at('close');
press('ok');
wait(0.3);
ok('keys alone open a tab, hold up a trophy and put it down', /^cup:/.test(cup) && held && !at('close') && on() === cup, [cup, held, on()]);

// ------------------------------------------------------------ told apart
const text = (d, tab) => {
  go(d, tab, 0);
  return words(tab).map((w) => w.s).join(' | ');
};
const stamped = text(careers.huge3, 'cities');
ok('won, visited and not yet are words, not only colours', /WON/.test(stamped) && /VISITED/.test(stamped) && /NOT YET/.test(stamped), stamped);
ok('one more chapter is one more stamp', [1, 3, 6, 9].every((n) => {
  go(careers['huge' + n], 'cities', 0);
  const shown = words('cities').map((w) => w.s);
  let all = shown.filter((s) => /^\d+\.  /.test(s)).length;
  while (all < n && at('more')) tap('more'), wait(0.3), (all += words('cities').filter((w) => /^\d+\.  /.test(w.s)).length);
  return all === n;
}));
go(careers.long, 'crew', 1);
ok('those who left are marked in words', words('crew').some((w) => w.s === 'MOVED ON'));
ok('an empty trophy room says what to go for', /WHAT TO GO FOR/.test(text(careers.fresh, 'trophies')));
ok('an older career says what is missing', text(careers.old1, 'me').replace(/ \| /g, ' ').includes('before anybody kept count'));

let threw = null;
try {
  V.open('none');
  V.open('passport', long.vm, {});
  wait(0.3);
  V.draw(paper());
} catch (e) {
  threw = e.message;
}
ok('without a passport it says so, and BACK is there', !threw && !!at('back'), threw);
ok('the screen never reads the save', reads === 0, reads);

console.log(bad ? 'FAILED' : 'all good');
process.exit(bad ? 1 : 0);
