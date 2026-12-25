'use strict';
// Headless check of chapter 3's screens (js/chapters/paris-view.js) with the
// sample data in tools/paris-fixture.js: every screen draws for every sample and
// home, buttons are big and apart, words are big enough and stay put, taps and
// keys send the same actions, once.
//   node tools/paris-viewcheck.js
const { load, ok, same, section, done } = require('./paris-load.js');

const w = load();
const FS = w.FS;
const V = FS.ParisView;
const fx = require('./paris-fixture.js')(FS);
const SAMPLES = ['new', 'look', 'mid', 'guests', 'night', 'atelier', 'pigeon', 'cleared', 'all'];
const HOMES = fx.HOMES.concat('mine');
const EVENTS = fx.E.map((q) => q[0]);
const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

// ------------------------------------------------------- a canvas that takes notes
function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left', alpha: 1 };
  const stack = [];
  const words = [];
  const nan = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  // Century Gothic in bold runs a little over half an em a letter.
  const wide = (s) => Array.from(String(s)).length * px() * 0.55;
  const gradient = { addColorStop() {} };
  const put = (s, x, y) => {
    if (!Number.isFinite(x + y)) nan.push('text ' + s);
    const wd = wide(s) * Math.abs(st.sx);
    const left = st.x + x * st.sx - (st.align === 'center' ? wd / 2 : st.align === 'right' || st.align === 'end' ? wd : 0);
    words.push({ s: String(s), left, right: left + wd, y: st.y + y * st.sy, size: px() * Math.abs(st.sy) });
  };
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
    set globalAlpha(v) {
      if (!Number.isFinite(v)) nan.push('globalAlpha');
      st.alpha = v;
    },
    get globalAlpha() {
      return st.alpha;
    },
    measureText: (s) => ({ width: wide(s) }),
    fillText: put,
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

// steps: taps that lead further into the screen (the atelier, the finale)
const screen = (name, v, extra, steps) => () => {
  V.open(name, v, extra);
  wait(4);
  for (const id of steps || []) {
    tap(id);
    wait(4);
  }
  said();
};

// ------------------------------------------------------------------ the cases
const NAME = 'WWWWWWWWWWWW';
const LINE = 'WWWW wwww mmmm, this one goes on and on until it is exactly ninety characters long, ok!';
const TITLE = 'WWWWWWWWWW MMMMMMMMMM WWWWWWWWWW W';
const SUB = LINE.slice(0, 80);
function long(v) {
  const face = (f) => f && Object.assign(f, { n: NAME });
  v.saved = false;
  v.you.captain = face(clone(v.you.captain));
  v.you.team.forEach(face);
  v.rival.captain = face(clone(v.rival.captain));
  v.rival.record = { w: 128, l: 117 };
  v.rival.line = LINE;
  v.rival.duo = { a: NAME, b: '', name: 'THE ENFORCERS', counter: FS.Chemistry.DUOS.force.counter, star: true };
  if (v.duo) Object.assign(v.duo, { a: v.you.team[1], b: v.you.team[2], name: 'THE MAGICIANS' });
  v.call = 'two tricks running';
  v.news = { title: TITLE, sub: SUB };
  v.events.forEach((e) => {
    e.title = TITLE;
    e.foe.name = NAME;
    face(e.foe.captain);
    e.foe.team.forEach(face);
    e.blurb = LINE;
    e.foe.style = LINE;
    e.scene.forEach((l) => (l.text = LINE));
    if (e.best) e.best = { score: [18, 17], pens: [12, 11] };
  });
  const lines = () => [0, 1].map(() => ({ who: 'ourlet', text: LINE }));
  v.look.lines = lines();
  v.atelier.lines = lines();
  v.atelier.cloths.forEach((q) => q.cuts.forEach((p) => (p.drop = 25)));
  if (v.atelier.sewn) v.atelier.sewn.drop = 25;
  v.trophies = Array.from({ length: 4 }, (_, i) => ({ id: 't' + i, name: 'THE VERY GOLDEN HANGER', icon: '🏆', text: 'Two shows out of three. Holds one coat, and only the one.' }));
  if (v.champion) Object.assign(v.champion, { played: 128, won: 117, record: { w: 112, l: 111 }, mvp: v.you.team[1], duo: { a: v.you.team[1], b: v.you.team[2], name: 'THE MAGICIANS', bond: 'PARTNERS IN GRIME', n: 99 }, style: { total: 99999, best: 9999, ovations: 999 }, news: { title: TITLE, sub: SUB }, lines: [0, 1, 2, 3].map(() => ({ who: 'pigeon', text: LINE })) });
  return v;
}
let n = 0;
function longOutcome(o) {
  o.score = [18, 17];
  o.pens = [12, 11];
  o.lines = [0, 1, 2, 3].map((i) => ({ who: i % 2 ? 'you' : o.foe.id, text: LINE }));
  o.news = { title: TITLE, sub: SUB };
  o.stars = o.stars.map(() => ({ text: 'Score within 5 seconds of three passes in a row, or two tricks running', had: false, got: true }));
  o.rewards = [0, 1, 2, 3, 4, 5].slice(0, 3 + (n++ % 4)).map(() => ({ kind: 'trophy', name: 'THE VERY GOLDEN HANGER', icon: '🏆', text: 'Two shows out of three. Holds one coat.' }));
  o.show.moves = [0, 1, 2].map(() => ({ id: 'combo', name: 'THREE PASSES', n: 99 }));
  return o;
}

const cases = [];
const add = (name, scr, v, extra, steps) => cases.push({ name, screen: scr, v, extra, steps, setup: screen(scr, v, extra, steps) });
function screens(tag, v) {
  add(tag + ' map', 'map', v);
  for (const e of EVENTS) add(tag + ' event ' + e, 'event', v, { e });
  add(tag + ' night', 'night', v);
  add(tag + ' look', 'look', v);
  add(tag + ' atelier', 'atelier', v);
  if (v.atelier.open && !v.atelier.sewn) {
    for (const c of v.atelier.cloths) {
      add(tag + ' cuts ' + c.id, 'atelier', v, undefined, ['cloth:' + c.id]);
      for (let i = 0; i < 3; i++) add(tag + ' wear ' + c.id + ' ' + i, 'atelier', v, undefined, ['cloth:' + c.id, 'cut:' + i]);
    }
  }
  add(tag + ' champion', 'champion', v);
  if (v.champion) {
    add(tag + ' champion 2', 'champion', v, undefined, ['more']);
    add(tag + ' champion 3', 'champion', v, undefined, ['more', 'more']);
  }
}
// What the career of update 2.1 puts beside it.
for (const s of SAMPLES) {
  for (const [packs, training, next] of [[1, 0, null], [0, 2, null], [3, 6, { id: 'riv', place: 'Buenos Aires' }], [0, 0, { id: 'riv', place: 'Tokyo' }]]) add(s + ' map with ' + packs + ' ' + training, 'map', Object.assign({}, fx.vm(s), { career: { packs, training, challenge: null, next } }));
}
for (const home of HOMES) {
  for (const s of SAMPLES) screens(s + ' ' + home, fx.vm(s, home));
  for (const s of ['guests', 'cleared']) screens('DUOS ' + s + ' ' + home, fx.vm(s, home, { chem: true }));
  for (const e of EVENTS.concat(fx.LEGS)) {
    for (const won of [true, false]) add(home + ' paper ' + e + (won ? ' won' : ' lost'), 'paper', fx.vm('mid', home), { outcome: fx.outcome(e, won, home) });
  }
}
for (const s of SAMPLES) screens('LONG ' + s, long(fx.vm(s, 'mine')));
for (const e of EVENTS) add('LONG paper ' + e, 'paper', long(fx.vm('mid', 'mine')), { outcome: longOutcome(fx.outcome(e, true, 'mine')) });

// ------------------------------------------- drawing, words and button shapes
FS.ParisArt.cache = false; // so that every word reaches the canvas
const found = { broke: [], nan: [], small: [], outside: [], over: [], shape: [], focus: [], ring: [], changed: [] };
let ring = null;
const rr = FS.Render.rr;
FS.Render.rr = (ctx, x, y, wd, h, r) => {
  if (r === 19) ring = [x, y, wd, h];
  rr(ctx, x, y, wd, h, r);
};
// Words that sit on each other. A heading's glow is the same word twice.
function collide(name, words) {
  // The notes of a tune drift past each other on purpose.
  const real = words.filter((q) => /[\p{L}\p{N}]/u.test(q.s));
  for (let i = 0; i < real.length; i++) {
    const a = real[i];
    for (let j = i + 1; j < real.length; j++) {
      const b = real[j];
      if (a.s === b.s) continue;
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
  for (const t of [0, 0.2, 0.4, 0.6, 1, 1.2, 1.5, 4, 30]) {
    wait(t);
    look(c, ' moving ' + t);
  }
  if (JSON.stringify([clone(c.v), clone(c.extra)]) !== before) found.changed.push(c.name);
}
const list = (a) => a.slice(0, 6).join('\n       ');
for (const [key, what] of [['broke', 'draws without throwing'], ['nan', 'no NaN'], ['changed', 'leaves what it was given alone'], ['small', 'no words under 15'], ['outside', 'words stay on the screen'], ['over', 'words do not sit on each other'], ['shape', 'buttons are inside, 56 high and apart'], ['focus', 'exactly one button has the focus'], ['ring', 'the ring shows once a key is used']]) {
  ok(!found[key].length, what + ' (' + found[key].length + '):\n       ' + list(found[key]));
}
section(cases.length + ' screens: drawing, words, buttons');

// ------------------------------------------------------------- arrows and Enter
const driven = cases.filter((c) => /( barcelona | mine )|^LONG (mid|atelier|cleared) /.test(c.name + ' ') || /^(barcelona|mine) paper/.test(c.name));
for (const c of driven) {
  c.setup();
  const want = V.items().map((b) => b.id);
  const got = walk(c.setup);
  for (const id of want) ok(got[id], c.name + ': the arrows never reach ' + id);
}
section('arrows reach every button');

// Tap and Enter do the same thing on every button.
for (const c of driven.filter((q) => / barcelona |^barcelona paper/.test(q.name + ' '))) {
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
      // inside the atelier, back is a step, not an action
      const inside = c.screen === 'atelier' && /CLOTHS|CUTS/.test((at('back') || {}).label);
      ok(said().length === 1 || inside || (c.screen === 'atelier' && c.steps), c.name + ' ' + id + ': refresh lets the next one through');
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
{
  const v = Object.assign({}, fx.vm('cleared'), { career: { packs: 1, training: 2, challenge: null, next: { id: 'riv', place: 'Tokyo' } } });
  sends('map packs', screen('map', v), ['packs'], { a: 'packs' });
  sends('map training', screen('map', v), ['train'], { a: 'train' });
  sends('map onwards', screen('map', v), ['travel'], { a: 'travel', id: 'riv' });
  map('cleared')();
  ok(!at('packs') && !at('train') && !at('travel'), 'nothing waits when nobody says so');
}
for (const s of SAMPLES) {
  const v = fx.vm(s);
  for (const e of EVENTS) sends('map opens ' + e + ' (' + s + ')', map(s), ['stop:' + e], { a: 'open', e });
  sends('map crew ' + s, map(s), ['crew'], { a: 'crew' });
  sends('map back ' + s, map(s), ['back'], { a: 'back' });
  map(s)();
  ok(!!at('look') === v.at >= 1, 'map ' + s + ': the look from event 2');
  ok(!!at('atelier') === (v.atelier.open || !!v.atelier.sewn), 'map ' + s + ': the atelier when it is open');
  ok(!!at('champion') === (v.stage === 'cleared'), 'map ' + s + ': the finale when cleared');
  const next = v.events.find((x) => x.state === 'next');
  ok(focus().id === (v.stage === 'cleared' ? 'champion' : 'stop:' + next.e), 'map ' + s + ': focus starts on the thing to do, not ' + focus().id);
}
sends('map look', map('mid'), ['look'], { a: 'look' });
sends('map atelier', map('atelier'), ['atelier'], { a: 'atelier' });
sends('map finale', map('cleared'), ['champion'], { a: 'champion' });

let locked = 0;
for (const s of SAMPLES) {
  const v = fx.vm(s);
  for (const q of v.events) {
    const setup = screen('event', v, { e: q.e });
    setup();
    if (q.state === 'locked') {
      locked++;
      ok(!at('play') && !at('night') && !at('talk'), 'event ' + q.e + ' ' + s + ': locked, yet something to press');
      continue;
    }
    if (q.e === 'night') sends('to the night ' + s, setup, ['night'], { a: 'night' });
    else sends('play ' + q.e + ' ' + s, setup, ['play'], { a: 'play', e: q.e, leg: '' });
  }
  const theatre = screen('night', v);
  theatre();
  const plays = V.items().filter((b) => b.id.startsWith('play:')).map((b) => b.id.slice(5));
  const ev = v.events[6];
  same(plays, ev.state === 'done' ? fx.LEGS : ev.state === 'next' ? [v.night.leg] : [], 'night ' + s + ': which shows can be played');
  for (const leg of plays) sends('show ' + leg + ' ' + s, theatre, ['play:' + leg], { a: 'play', e: 'night', leg });
  sends('night map ' + s, theatre, ['back'], { a: 'map' });
}
ok(locked > 20, 'locked events were looked at');
sends('event crew', screen('event', fx.vm('mid'), { e: 'rush' }), ['crew'], { a: 'crew' });
sends('event map', screen('event', fx.vm('mid'), { e: 'rush' }), ['back'], { a: 'map' });
sends('talking is not an action, and PLAY stays', screen('event', fx.vm('mid'), { e: 'roof' }), ['talk', 'talk', 'talk', 'talk'], null);
ok(at('play'), 'PLAY is there while they talk');
sends('broadcast next', screen('paper', fx.vm('mid'), { outcome: fx.outcome('rush', true) }), ['next'], { a: 'next' });
for (const how of ['tap', 'ok']) {
  V.open('paper', fx.vm('mid'), { outcome: fx.outcome('rush', true) });
  wait(0.5);
  said();
  ok(!V.items().length, 'broadcast: nothing to press while it switches on');
  if (how === 'tap') V.tap(1135, 676);
  else press('ok');
  ok(at('next') && !said().length, 'broadcast: one ' + how + ' goes to the end without pressing on');
  wait(0.3);
  if (how === 'tap') tap('next');
  else press('ok');
  same(said(), [{ a: 'next' }], 'broadcast: the second ' + how + ' moves on');
}
for (const id of ['feet', 'boot', 'heart']) sends('look ' + id, screen('look', fx.vm('look')), ['look:' + id], { a: 'dress', id, to: 'map' });
sends('look map', screen('look', fx.vm('look')), ['back'], { a: 'map' });

const sewing = screen('atelier', fx.vm('atelier'));
for (const cloth of ['bell', 'own', 'rival']) {
  for (let cut = 0; cut < 3; cut++) {
    for (const [id, wear] of [['tonight', true], ['box', false]]) sends('sew ' + cloth + ' ' + cut + ' ' + id, sewing, ['cloth:' + cloth, 'cut:' + cut, id], { a: 'sew', cloth, cut, wear, to: 'atelier' });
  }
}
sends('atelier map', sewing, ['back'], { a: 'map' });
// back out a step at a time, choosing nothing
for (const how of ['tap', 'key']) {
  const out = () => (how === 'tap' ? tap('back') : press('back'));
  sewing();
  tap('cloth:own');
  wait(0.4);
  tap('cut:2');
  wait(0.4);
  out();
  wait(0.4);
  ok(at('cut:0') && !said().length, 'atelier ' + how + ': back from wearing to the cuts');
  out();
  wait(0.4);
  ok(at('cloth:bell') && !said().length, 'atelier ' + how + ': back from the cuts to the cloths');
  out();
  same(said(), [{ a: 'map' }], 'atelier ' + how + ': back from the cloths to the map');
}
sewing();
tap('cloth:own');
press('ok');
ok(at('cut:0') && !at('tonight') && !said().length, 'atelier: a double press does not choose a cut');
for (const wear of [true, false]) {
  const v = fx.vm('pigeon');
  v.atelier.wear = wear;
  sends('wear switch ' + wear, screen('atelier', v), ['wear'], { a: 'wear', on: !wear, to: 'atelier' });
}
// what the state sends back arrives in place
sewing();
tap('cloth:bell');
V.refresh(fx.vm('pigeon'));
wait(0.4);
ok(at('wear') && !at('cut:0'), 'refresh: the sewn atelier shows in place');
sends('finale', screen('champion', fx.vm('cleared')), ['more', 'more', 'back'], { a: 'map' });
section('the contract’s actions');

// --------------------------------------------------------------- early and Escape
for (const c of cases.filter((q) => /^\S+ barcelona |^barcelona paper/.test(q.name))) {
  V.open(c.screen, c.v, c.extra);
  wait(0.1);
  said();
  V.items().forEach((b) => V.tap(b.x + b.w / 2, b.y + b.h / 2));
  press('ok');
  press('back');
  ok(!said().length, c.name + ': presses in the first quarter second are ignored');
  if (c.steps && c.screen === 'atelier') continue;
  c.setup();
  press('back');
  same(said(), [{ a: c.screen === 'map' ? 'back' : c.screen === 'paper' ? 'next' : 'map' }], c.name + ': Escape');
}
section('early presses and Escape');

// ----------------------------------------------------------------- full time
const box = [];
const results = [];
for (const e of EVENTS.concat(fx.LEGS)) results.push(fx.outcome(e, true), fx.outcome(e, false));
for (const e of EVENTS) results.push(longOutcome(fx.outcome(e, true, 'mine')));
results.push({ won: true }, { won: false, stars: [], news: null, lines: [], show: null, rewards: null });
const over = found.over.length;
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
ok(found.over.length === over, 'full time: ' + list(found.over.slice(over)));
section('the full-time box');

// ------------------------------------------------------------- missing things
const bare = () => {
  const v = fx.vm('cleared');
  delete v.news;
  delete v.rival;
  delete v.trophies;
  delete v.duo;
  v.champion = null;
  v.night = null;
  v.atelier = null;
  v.look = null;
  v.events.forEach((q) => {
    q.scene = [];
    q.best = null;
    q.help = '';
    q.legs = null;
    delete q.foe.bio;
    delete q.foe.style;
  });
  return v;
};
const thin = fx.vm('cleared');
thin.champion = { news: null, lines: [], played: 0, won: 0, record: null, stars: null, mvp: null, duo: null };
const empty = fx.vm('atelier');
empty.atelier = { open: true, thread: null, cloths: [], sewn: null };
empty.look = { id: '', choices: [], lines: [] };
empty.night = { leg: '', shows: [] };
const odd = [
  ['bare', bare()],
  ['no events', { stage: 'match', you: {}, events: [] }],
  ['thin champion', thin],
  ['empty lists', empty],
  ['nothing', {}],
  ['null', null],
];
for (const [name, v] of odd) {
  for (const scr of ['map', 'event', 'night', 'look', 'atelier', 'champion', 'paper', 'nonsense']) {
    for (const extra of [undefined, { e: 'pigeon' }, { outcome: { e: 'x', won: false } }]) {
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
  FS.ParisArt.cache = true;
  for (const c of cases.slice(0, 60)) {
    c.setup();
    V.draw(paper());
    V.draw(paper());
  }
} catch (err) {
  ok(false, 'cached drawing: ' + err.message);
}
section('missing things, and the layer cache');

done('OK');
