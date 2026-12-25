'use strict';
// Headless check of chapter 2's screens (js/chapters/buenosaires-view.js) with the
// sample data in tools/buenosaires-fixture.js: every screen draws for every sample
// and home, buttons are big and apart, words are big enough and stay put, taps and
// keys send the same actions, once.
//   node tools/buenosaires-viewcheck.js
const { load, ok, same, section, done } = require('./buenosaires-load.js');

const w = load();
const FS = w.FS;
const V = FS.BueView;
const fx = require('./buenosaires-fixture.js')(FS);
const SAMPLES = ['new', 'offer', 'mid', 'semi', 'final', 'revenge', 'moo', 'retry', 'cleared'];
const EVENTS = fx.E.map((q) => q[0]);
const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

// ------------------------------------------------------- a canvas that takes notes
function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left' };
  const stack = [];
  const words = [];
  const nan = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  // Impact runs at about half an em a letter; Arial a touch under.
  const wide = (s) => Array.from(String(s)).length * px() * 0.47;
  const gradient = { addColorStop() {} };
  const o = {
    words,
    nan,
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
      if (!Number.isFinite(x + y)) nan.push('fillText ' + s);
      const wd = wide(s) * Math.abs(st.sx);
      const left = st.x + x * st.sx - (st.align === 'center' ? wd / 2 : st.align === 'right' || st.align === 'end' ? wd : 0);
      words.push({ s: String(s), left, right: left + wd, y: st.y + y * st.sy, size: px() * Math.abs(st.sy) });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  const fns = {};
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return Reflect.get(t, k);
      return (fns[k] =
        fns[k] ||
        ((...a) => {
          if (a.some((n) => typeof n === 'number' && !Number.isFinite(n))) nan.push(String(k));
        }));
    },
    set: (t, k, v) => {
      Reflect.set(t, k, v);
      return true;
    },
  });
}

// ------------------------------------------------------------------ driving it
let sent = [];
V.on = (a) => sent.push(clone(a));
const said = () => {
  const a = sent;
  sent = [];
  return a;
};
const IDLE = { up: false, down: false, left: false, right: false, ok: false, back: false };
const press = (k) => V.step(Object.assign({}, IDLE, { [k]: true }), 1 / 120);
const wait = (sec) => V.step(IDLE, sec);
const at = (id) => V.items().find((b) => b.id === id);
const focus = () => V.items().find((b) => b.on);
function tap(id) {
  const b = at(id);
  if (!ok(b, V.screen + ': no item ' + id + ' among ' + V.items().map((i) => i.id).join(' '))) return;
  V.tap(b.x + b.w / 2, b.y + b.h / 2);
}
// The arrow presses that put the ring on each item, from a fresh screen.
function walk(setup) {
  const go = (keys) => {
    setup();
    V.tap(-9, -9); // a tap on nothing hides the ring
    press('right'); // the first arrow only shows it
    keys.forEach(press);
    return focus();
  };
  const paths = {};
  const queue = [[]];
  while (queue.length) {
    const keys = queue.shift();
    const f = go(keys);
    if (!f || paths[f.id]) continue;
    paths[f.id] = keys;
    for (const k of ['up', 'down', 'left', 'right']) queue.push(keys.concat(k));
  }
  return paths;
}

const screen = (name, v, extra, sec) => () => {
  V.open(name, v, extra);
  wait(sec === undefined ? 4 : sec);
  said();
};

// ------------------------------------------------------------------ the cases
const LONG_LINE = 'WWWW wwww mmmm, this one goes on and on until it is exactly ninety characters long, ok!';
function long(v) {
  const name = 'WWWWWWWWWWWW';
  const face = (f) => f && Object.assign(f, { n: name, ovr: 130 });
  v.saved = false;
  v.you.captain = face(clone(v.you.captain));
  v.you.team.forEach(face);
  v.rival.captain = face(clone(v.rival.captain));
  v.rival.record = { w: 128, l: 117 };
  v.rival.line = LONG_LINE;
  v.news = { title: 'WWWWWWW WWWWWW WWWWWWW WWWWWW WWW', sub: LONG_LINE };
  v.stars = { got: 24, max: 24 };
  v.events.forEach((e) => {
    e.foe.name = name;
    face(e.foe.captain);
    e.foe.team.forEach(face);
    e.foe.bio = LONG_LINE;
    e.foe.style = 'Fast, small, loud, and never once quiet';
    e.blurb = LONG_LINE;
    e.scene.forEach((l) => (l.text = LONG_LINE));
    if (e.best) e.best = { score: [128, 117], pens: [112, 111] };
  });
  v.cup.rounds.forEach((q) => {
    q.a.name = q.a.known ? name : '?';
    q.b.name = name;
    if (q.r) q.r = { score: [128, 117], pens: [112, 111], won: 0 };
  });
  v.cup.lost = 2;
  if (v.offer) {
    v.offer.cards = ['migue', 'caroloca', 'bala'].map(fx.face);
    v.offer.line = LONG_LINE;
  }
  v.trophies = Array.from({ length: 4 }, (_, i) => ({ id: 't' + i, name: 'THE VERY DENTED CUP', icon: '🏆', text: 'Dropped twice. Once on purpose, once by a dog.' }));
  if (v.champion) Object.assign(v.champion, { played: 128, won: 117, record: { w: 112, l: 111 }, stars: { got: 24, max: 24 }, mvp: v.you.team[1], lines: [0, 1, 2, 3].map(() => ({ who: 'nina', text: LONG_LINE })) });
  return v;
}
function longOutcome(o) {
  o.score = [128, 117];
  o.pens = [112, 111];
  o.lines = [0, 1, 2, 3].map((i) => ({ who: i % 2 ? 'you' : o.foe.id, text: LONG_LINE }));
  o.news = { title: 'WWWWWWW WWWWWW WWWWWWW WWWWWW WWW', sub: LONG_LINE };
  o.stars = o.stars.map((s) => ({ text: 'Let nothing in while short-handed at the start', had: false, got: true }));
  o.foe.captain = Object.assign(clone(o.foe.captain), { n: 'WWWWWWWWWWWW' });
  o.rewards = [0, 1, 2].map(() => ({ kind: 'trophy', name: 'CHAMPIONS OF BUENOS AIRES', icon: '🏆', text: 'Dropped twice. Once on purpose.' }));
  return o;
}

const cases = [];
const add = (name, scr, v, extra, sec) => cases.push({ name, screen: scr, v, extra, setup: screen(scr, v, extra, sec) });
for (const home of fx.HOMES) {
  for (const s of SAMPLES) {
    const v = fx.vm(s, home);
    const id = ' ' + s + ' ' + home;
    add('map' + id, 'map', v);
    for (const e of EVENTS) add('event ' + e + id, 'event', v, { e });
    add('bracket' + id, 'bracket', v);
    add('offer' + id, 'offer', v);
    add('champion' + id, 'champion', v);
  }
  for (const e of EVENTS) {
    for (const won of [true, false]) add('paper ' + e + (won ? ' won ' : ' lost ') + home, 'paper', fx.vm('mid', home), { outcome: fx.outcome(e, won) });
  }
}
for (const s of SAMPLES) {
  const v = long(fx.vm(s));
  add('LONG map ' + s, 'map', v);
  for (const e of EVENTS) add('LONG event ' + e + ' ' + s, 'event', v, { e });
  add('LONG bracket ' + s, 'bracket', v);
  add('LONG offer ' + s, 'offer', v);
  add('LONG champion ' + s, 'champion', v);
}
// With a career behind the map: what waits in it, and the way on.
const LONG_PLACE = { id: 'paris', place: 'WWWWWWWWWWWW' };
for (const home of fx.HOMES) {
  add('map waiting ' + home, 'map', fx.vm('waiting', home));
  add('map onward ' + home, 'map', fx.vm('onward', home));
}
const allStars = fx.vm('onward');
allStars.events.forEach((e) => e.stars.forEach((s) => (s.got = true)));
allStars.stars = { got: 24, max: 24 };
add('map every star barcelona', 'map', allStars);
for (const s of ['waiting', 'onward']) {
  const v = long(fx.vm(s));
  v.career = Object.assign(v.career, { packs: 128, training: 117, next: v.career.next && LONG_PLACE });
  add('LONG map ' + s, 'map', v);
}
for (const n of [1, 3, 4, 6, 7]) add('paper ' + n + ' prizes barcelona', 'paper', fx.vm('mid'), { outcome: fx.outcome('cup', true, n) });
const lo = longOutcome(fx.outcome('cup', true));
add('LONG paper', 'paper', long(fx.vm('final')), { outcome: lo });

// ------------------------------------------- drawing, words and button shapes
FS.BueArt.cache = false; // so that every word reaches the canvas
const found = { broke: [], nan: [], small: [], outside: [], over: [], shape: [], focus: [], ring: [], changed: [] };
let ring = null;
const rr = FS.Render.rr;
FS.Render.rr = (ctx, x, y, wd, h, r) => {
  if (r === 19) ring = [x, y, wd, h];
  rr(ctx, x, y, wd, h, r);
};
// Words that sit on each other. A heading's shadow is the same word twice.
function collide(name, words) {
  for (let i = 0; i < words.length; i++) {
    const a = words[i];
    for (let j = i + 1; j < words.length; j++) {
      const b = words[j];
      if (a.s === b.s || a.s === '?' || b.s === '?') continue; // a silhouette is stamped over
      const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const high = Math.min(a.y + a.size * 0.4, b.y + b.size * 0.4) - Math.max(a.y - a.size * 0.4, b.y - b.size * 0.4);
      if (wide > 6 && high > 4) found.over.push(name + ': "' + a.s + '" on "' + b.s + '"');
    }
  }
}
function look(c, tag) {
  const p = paper();
  try {
    V.draw(p);
  } catch (e) {
    found.broke.push(c.name + tag + ': ' + e.message);
  }
  if (p.nan.length) found.nan.push(c.name + tag + ': ' + p.nan[0]);
  return p.words;
}
function inspect(c, words) {
  for (const t of words) {
    if (t.size < 14.99 && !/^[^\p{L}\p{N}]+$/u.test(t.s)) found.small.push(c.name + ': ' + t.s + ' ' + t.size.toFixed(1));
    if (t.left < -2 || t.right > 1282 || t.y < 6 || t.y > 714) found.outside.push(c.name + ': ' + t.s + ' ' + Math.round(t.left) + '..' + Math.round(t.right) + ' y' + Math.round(t.y));
  }
}
function shapes(c) {
  const list = V.items();
  for (const b of list) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720 || b.h < 56) found.shape.push(c.name + ': ' + b.id);
    for (const o of list) if (o !== b && o.x < b.x + b.w && o.x + o.w > b.x && o.y < b.y + b.h && o.y + o.h > b.y) found.shape.push(c.name + ': ' + b.id + ' on ' + o.id);
  }
  if (list.length && list.filter((b) => b.on).length !== 1) found.focus.push(c.name);
}
for (const c of cases) {
  const before = JSON.stringify([clone(c.v), clone(c.extra)]);
  c.setup();
  shapes(c);
  const words = look(c, '');
  inspect(c, words);
  collide(c.name, words);
  // with the ring showing
  press('right');
  ring = null;
  look(c, ' keys');
  const f = focus();
  if (f && !(ring && Math.abs(ring[0] - (f.x - 7)) < 1 && Math.abs(ring[2] - (f.w + 14)) < 1)) found.ring.push(c.name);
  // while it is still moving
  V.open(c.screen, c.v, c.extra);
  for (const t of [0, 0.4, 0.8, 0.9]) {
    wait(t);
    look(c, ' moving');
  }
  if (JSON.stringify([clone(c.v), clone(c.extra)]) !== before) found.changed.push(c.name);
}
// The pages of the celebration.
for (const [who, v] of [['champion', fx.vm('cleared')], ['LONG champion', long(fx.vm('cleared'))], ['champion onward', fx.vm('onward')], ['LONG champion onward', long(fx.vm('onward'))]]) {
  const c = { name: who, screen: 'champion', v };
  V.open('champion', v);
  for (let page = 0; page < 3; page++) {
    wait(6);
    c.name = who + ' page ' + page;
    shapes(c);
    const words = look(c, '');
    inspect(c, words);
    collide(c.name, words);
    if (page < 2) tap('more');
  }
  ok(at('back') && !at('more'), who + ': the last page leads back');
  ok(!!at('next') === !!(v.career && v.career.next), who + ': and on, when there is somewhere to go');
}
// The second yes.
for (const [who, v] of [['confirm', fx.vm('offer')], ['LONG confirm', long(fx.vm('offer'))]]) {
  for (const first of ['card:' + v.offer.cards[0].id, 'walk']) {
    const c = { name: who + ' ' + first, screen: 'offer', v };
    screen('offer', v)();
    tap(first);
    wait(0.5);
    shapes(c);
    inspect(c, look(c, ''));
    ok(!said().length && at('yes') && at('no') && V.items().length === 2, c.name + ': asks before it does anything');
  }
}
const list = (a) => a.slice(0, 6).join('\n       ');
for (const [key, what] of [['broke', 'draws without throwing'], ['nan', 'no NaN'], ['changed', 'leaves what it was given alone'], ['small', 'no words under 15'], ['outside', 'words stay on the screen'], ['over', 'words do not sit on each other'], ['shape', 'buttons are inside, 56 high and apart'], ['focus', 'exactly one button has the focus'], ['ring', 'the ring shows once a key is used']]) {
  ok(!found[key].length, what + ' (' + found[key].length + '):\n       ' + list(found[key]));
}
section(cases.length + ' screens: drawing, words, buttons');

// ------------------------------------------------------------- arrows and Enter
const walked = cases.filter((c) => /( barcelona$| brazil$|^LONG)/.test(c.name) || c.screen === 'paper');
for (const c of walked) {
  c.setup();
  const want = V.items().map((b) => b.id);
  const got = walk(c.setup);
  for (const id of want) ok(got[id], c.name + ': the arrows never reach ' + id);
}
section('arrows reach every button');

// Tap and Enter do the same thing on every button.
for (const c of cases.filter((q) => / barcelona$/.test(q.name) || q.screen === 'paper')) {
  c.setup();
  const ids = V.items().map((b) => b.id);
  const paths = walk(c.setup);
  for (const id of ids) {
    c.setup();
    tap(id);
    const byTap = said();
    const after = V.items().map((b) => b.id);
    c.setup();
    V.tap(-9, -9);
    press('right');
    (paths[id] || []).forEach(press);
    said();
    press('ok');
    same(said(), byTap, c.name + ' ' + id + ': Enter and tap');
    same(V.items().map((b) => b.id), after, c.name + ' ' + id + ': Enter and tap leave the same screen');
    ok(byTap.length <= 1, c.name + ' ' + id + ': one action');
    if (byTap.length) {
      wait(1);
      V.items().forEach((b) => V.tap(b.x + b.w / 2, b.y + b.h / 2));
      press('ok');
      press('back');
      ok(!said().length, c.name + ' ' + id + ': sent once');
      V.refresh(c.v, c.extra);
      wait(0.3);
      press('back');
      ok(said().length === 1, c.name + ' ' + id + ': refresh lets the next one through');
    }
  }
}
section('tap and Enter send the same, once');

// ------------------------------------------------------- the contract's actions
function sends(what, setup, steps, want) {
  setup();
  for (const id of steps) {
    tap(id);
    wait(0.4);
  }
  same(said(), want ? [want] : [], what);
}
const map = (s) => screen('map', fx.vm(s));
for (const s of SAMPLES) {
  for (const e of EVENTS) sends('map opens ' + e + ' (' + s + ')', map(s), ['stop:' + e], { a: 'open', e });
  sends('map crew ' + s, map(s), ['crew'], { a: 'crew' });
  sends('map back ' + s, map(s), ['back'], { a: 'back' });
  map(s)();
  ok(!!at('offer') === (s === 'offer') && !!at('champion') === (s === 'cleared'), 'map ' + s + ': the extra button fits the stage');
  const f = focus();
  const next = fx.vm(s).events.find((x) => x.state === 'next');
  ok(f.id === (s === 'offer' ? 'offer' : s === 'cleared' ? 'champion' : 'stop:' + next.e), 'map ' + s + ': focus starts on the thing to do, not ' + f.id);
}
sends('map offer', map('offer'), ['offer'], { a: 'offer' });
sends('map party', map('cleared'), ['champion'], { a: 'champion' });

let locked = 0;
for (const s of SAMPLES) {
  const v = fx.vm(s);
  for (const q of v.events) {
    const setup = screen('event', v, { e: q.e });
    setup();
    const plays = V.items().filter((b) => b.id.startsWith('play'));
    if (q.state === 'locked') {
      locked++;
      ok(!plays.length, 'event ' + q.e + ' ' + s + ': locked, yet playable');
      for (const b of V.items()) {
        setup();
        tap(b.id);
        ok(!said().some((a) => a.a === 'play'), 'event ' + q.e + ' ' + s + ': locked, yet ' + b.id + ' plays it');
      }
      continue;
    }
    if (q.e !== 'cup') sends('play ' + q.e + ' ' + s, setup, ['play'], { a: 'play', e: q.e, leg: '' });
    else if (q.state === 'done') {
      sends('replay semi ' + s, setup, ['play:semi'], { a: 'play', e: 'cup', leg: 'semi' });
      sends('replay final ' + s, setup, ['play:final'], { a: 'play', e: 'cup', leg: 'final' });
    } else sends('play cup ' + s, setup, ['play'], { a: 'play', e: 'cup', leg: v.cup.leg });
  }
}
ok(locked > 20, 'locked events were looked at');
sends('event crew', screen('event', fx.vm('mid'), { e: 'dirt' }), ['crew'], { a: 'crew' });
sends('event map', screen('event', fx.vm('mid'), { e: 'dirt' }), ['back'], { a: 'map' });
sends('event bracket', screen('event', fx.vm('semi'), { e: 'cup' }), ['bracket'], { a: 'bracket' });
screen('event', fx.vm('mid'), { e: 'dirt' })();
ok(!at('bracket'), 'only the cup has a bracket');
sends('talking is not an action, and PLAY stays', screen('event', fx.vm('mid'), { e: 'uninvited' }), ['talk', 'talk', 'talk', 'talk'], null);
ok(at('play'), 'PLAY is there while they talk');
sends('bracket play semi', screen('bracket', fx.vm('semi')), ['play'], { a: 'play', e: 'cup', leg: 'semi' });
sends('bracket play final', screen('bracket', fx.vm('final')), ['play'], { a: 'play', e: 'cup', leg: 'final' });
sends('bracket map', screen('bracket', fx.vm('semi')), ['back'], { a: 'map' });
// The cup is over: ENTER goes on, and does not start the final again.
{
  const over = fx.vm('cleared');
  sends('bracket over', screen('bracket', over), ['on'], { a: 'map' });
  screen('bracket', over)();
  ok(at('play:semi') && at('play:final'), 'bracket: a cup that is over can be played again');
}
screen('bracket', fx.vm('new'))();
ok(!at('play'), 'bracket: no playing a cup not reached');
sends('paper next', screen('paper', fx.vm('mid'), { outcome: fx.outcome('dirt', true) }), ['next'], { a: 'next' });
for (const how of ['tap', 'ok']) {
  screen('paper', fx.vm('mid'), { outcome: fx.outcome('dirt', true) }, 0.5)();
  ok(!V.items().length, 'paper: nothing to press while it spins');
  if (how === 'tap') V.tap(640, 675);
  else press('ok');
  ok(at('next') && !said().length, 'paper: one ' + how + ' skips to the end without pressing on');
}
const offer = screen('offer', fx.vm('offer'));
for (const c of fx.vm('offer').offer.cards) sends('sign ' + c.id, offer, ['card:' + c.id, 'yes'], { a: 'sign', id: c.id });
sends('not yet', offer, ['card:rei', 'no'], null);
sends('walk away', offer, ['walk', 'yes'], { a: 'walk' });
sends('stay', offer, ['walk', 'no'], null);
sends('offer map', offer, ['back'], { a: 'map' });
for (const first of ['card:rei', 'walk']) {
  offer();
  tap(first);
  press('ok');
  ok(!said().length, first + ': a double press cannot answer the second question');
}
sends('champion back', screen('champion', fx.vm('cleared')), ['more', 'more', 'back'], { a: 'map' });
section('the contract’s actions');

// ------------------------------------------------- what the career adds to them
const waiting = map('waiting');
sends('map packs', waiting, ['packs'], { a: 'packs' });
sends('map training', waiting, ['train'], { a: 'train' });
sends('map grudge board', waiting, ['rivalry'], { a: 'rivalry' });
sends('map next chapter', map('onward'), ['next'], { a: 'travel', id: 'paris' });
sends('champion next chapter', screen('champion', fx.vm('onward')), ['more', 'more', 'next'], { a: 'travel', id: 'paris' });
sends('champion still goes back', screen('champion', fx.vm('onward')), ['more', 'more', 'back'], { a: 'map' });
const none = fx.vm('mid');
none.career = fx.career();
screen('map', none)();
ok(!at('packs') && !at('train') && !at('next') && at('rivalry'), 'map with nothing waiting: the board only');
screen('map', fx.vm('mid'))();
ok(!at('packs') && !at('train') && !at('next') && !at('rivalry'), 'map with no career: nothing added');
map('onward')();
ok(focus().id === 'champion', 'map onward: focus stays on the party');
waiting();
ok(focus().id === 'stop:uninvited', 'map waiting: focus stays on the next stop');
const words = () => {
  const p = paper();
  V.draw(p);
  return p.words.map((q) => q.s);
};
waiting();
ok(words().includes('⚔ CHALLENGE!'), 'the grudge board flags a challenge');
map('cleared')();
let missing = fx.vm('cleared');
const open = missing.events.filter((e) => e.stars.some((s) => !s.got)).map((e) => e.n);
const left = missing.stars.max - missing.stars.got;
ok(words().includes('★ ' + left + ' STARS STILL TO GET') && words().includes('Play stops ' + open.join(', ') + ' again'), 'cleared: how many stars are left, and at which stops: ' + words().join(' | '));
screen('map', allStars)();
ok(words().includes('★ ALL 24 STARS!'), 'cleared with every star says so');
map('mid')();
ok(!words().some((s) => /STILL TO GET/.test(s)), 'no star count before it is cleared');
section('packs, training, the rivalry, stars and the next chapter');

// Every prize, once, on the front page and at full time.
for (let n = 0; n <= 7; n++) {
  const o = fx.outcome('cup', true, n);
  const names = o.rewards.map((r) => r.name.toUpperCase());
  screen('paper', fx.vm('mid'), { outcome: o })();
  const p = paper();
  V.drawResult(p, 5, o);
  for (const [where, said_] of [['paper', words()], ['full time', p.words.map((q) => q.s)]]) {
    for (const name of names) ok(said_.filter((s) => s === name).length === 1, where + ', ' + n + ' prizes: ' + name + ' once');
    ok(said_.some((s) => /No prizes|Nothing new/.test(s)) === !n, where + ', ' + n + ' prizes: "no prizes" only when there are none');
  }
}
section('every prize, once');

// --------------------------------------------------------------- early and Escape
for (const c of cases.filter((q) => / barcelona$/.test(q.name) || q.screen === 'paper')) {
  V.open(c.screen, c.v, c.extra);
  wait(0.1);
  said();
  V.items().forEach((b) => V.tap(b.x + b.w / 2, b.y + b.h / 2));
  press('ok');
  press('back');
  ok(!said().length, c.name + ': presses in the first quarter second are ignored');
  c.setup();
  press('back');
  same(said(), [{ a: c.screen === 'map' ? 'back' : c.screen === 'paper' ? 'next' : 'map' }], c.name + ': Escape');
}
for (const first of ['card:rei', 'walk']) {
  offer();
  tap(first);
  wait(0.4);
  press('back');
  ok(!said().length && at(first), first + ': Escape first drops the question');
}
section('early presses and Escape');

// ----------------------------------------------------------------- full time
const box = [];
const results = [];
for (const e of EVENTS) results.push(fx.outcome(e, true), fx.outcome(e, false));
for (const n of [1, 2, 3, 4, 5, 6, 7]) results.push(fx.outcome('cup', true, n));
results.push(longOutcome(fx.outcome('cup', true)), { won: true }, { won: false, stars: [], news: null, lines: [] });
for (const o of results) {
  for (const t of [0, 0.5, 0.9, 5]) {
    const p = paper();
    const before = JSON.stringify(o);
    try {
      V.drawResult(p, t, o);
    } catch (err) {
      box.push(err.message);
    }
    if (JSON.stringify(o) !== before) box.push('changed the outcome');
    for (const q of p.words) if (q.left < 250 || q.right > 1030 || q.y < 344 || q.y > 606 || q.size < 14.99) box.push(q.s + ' ' + Math.round(q.left) + '..' + Math.round(q.right) + ' y' + Math.round(q.y));
    if (p.nan.length) box.push('NaN in ' + p.nan[0]);
    if (t === 5) collide('result ' + (o.e || ''), p.words);
  }
}
ok(!box.length, 'full time draws inside its box: ' + list(box));
ok(!found.over.filter((s) => s.startsWith('result')).length, 'full time: ' + list(found.over.filter((s) => s.startsWith('result'))));
section('the full-time box');

// ------------------------------------------------------------- missing things
const bare = () => {
  const v = fx.vm('cleared');
  delete v.news;
  delete v.rival;
  delete v.trophies;
  v.offer = null;
  v.champion = null;
  v.cup = null;
  v.events.forEach((q) => {
    q.scene = [];
    q.best = null;
    q.help = '';
    delete q.foe.bio;
    delete q.foe.style;
  });
  return v;
};
const thin = fx.vm('cleared');
thin.champion = { news: null, lines: [], played: 0, won: 0, record: null, stars: null, mvp: null };
const odd = [
  ['bare', bare()],
  ['no events', { stage: 'match', you: {}, events: [], offer: null, champion: null, cup: null }],
  ['thin champion', thin],
  ['nothing', {}],
  ['null', null],
];
for (const [name, v] of odd) {
  for (const scr of ['map', 'event', 'bracket', 'offer', 'champion', 'paper', 'nonsense']) {
    for (const extra of [undefined, { e: 'moo' }, { outcome: { e: 'x', won: false } }]) {
      try {
        screen(scr, v, extra)();
        V.draw(paper());
        press('right');
        press('ok');
        V.draw(paper());
        press('back');
      } catch (err) {
        ok(false, name + ' ' + scr + ': ' + err.message);
      }
    }
  }
}
try {
  V.drawResult(paper(), 1, null);
  // the layer cache, on a device whose canvas does nothing
  FS.BueArt.cache = true;
  for (const c of cases.slice(0, 40)) {
    c.setup();
    V.draw(paper());
    V.draw(paper());
  }
} catch (err) {
  ok(false, 'cached drawing: ' + err.message);
}
section('missing things, and the layer cache');

done('OK');
