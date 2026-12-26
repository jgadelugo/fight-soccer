'use strict';
// Headless check of the Legend Tour's screens (js/chapters/tour-view.js) with view
// models out of real careers: every screen draws in every state, buttons are big,
// inside and apart, words are 20 px or more and do not sit on each other, and taps
// and keys send the same actions, once.
//   node tools/tourviewcheck.js
const K = require('./w3kit.js');
const careers = require('./w3careers.js').read();

let failed = 0;
let asked = 0;
function ok(yes, what) {
  asked++;
  if (yes) return true;
  failed++;
  if (failed < 30) console.log('  FAILED: ' + what);
  return false;
}
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b));
const section = (what) => console.log(what);
const clone = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const STOPS = ['rio', 'kings', 'encore', 'revenge', 'final'];

// ------------------------------------------------------- careers at every point
const g = K.open({ seed: 5 });
const FS = g.FS;
const V = FS.TourView;
g.store[FS.CareerSave.ROOKIE] = careers.champion.save;
const run = K.career(g, {});
run.chores();
const c = run.c;
ok(c.travel('tour'), 'cannot travel');

// What the road passes to the screens, and what it hands them at full time.
const road = (more) => Object.assign(clone(c.own.view('tour')), { career: Object.assign({ packs: 0, training: 0, challenge: null, next: null }, more) });
const vms = {};
const outcomes = [];
function play(a, b, what) {
  const plan = c.own.begin('tour', what);
  const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
  FS.CareerChapters.get('tour').dress(m, plan);
  m.score = [a, b];
  m.endMatch();
  m.done = true;
  const res = FS.CareerMatch.result(m);
  const facts = FS.CareerChapters.get('tour').report(m);
  FS.CareerMatch.end();
  const r = c.own.finish(res, facts);
  outcomes.push(Object.assign({}, r.outcome, { replay: r.replay, gains: r.gains, rewards: r.rewards, rivalry: r.rivalry, record: r.record }));
  run.chores();
}
vms.fresh = road();
play(3, 0);
vms.one = road();
play(0, 3);
play(3, 0);
vms.revenge = road();
// What the rival has planned, as the career would tell it.
vms.planned = clone(vms.revenge);
{
  const t = { key: 'tour:revenge', id: 'wall', icon: '🧱', title: 'THE WALL', why: 'You shot a lot.', warn: 'They drop deep and wait right in front of their goal.', weak: 'Pass it side to side until a gap opens, then shoot.' };
  vms.planned.tactic = t;
  Object.assign(vms.planned.events[3], { plan: t, trick: t.warn, beat: t.weak });
}
play(3, 0);
vms.final = road();
play(0, 2);
vms.retry = road();
play(0, 2);
vms.help = road();
play(2, 0);
vms.cleared = road({ next: { id: 'paris', place: 'Paris' } });
vms.waiting = road({ packs: 3, training: 2, challenge: { kind: 'stake' } });
play(4, 0, { e: 'rio' }); // a replay
play(0, 4, { e: 'final' });
ok(outcomes.length === 9, 'matches ' + outcomes.length);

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


// ------------------------------------------------------------------ the cases
const LONG_NAME = 'WWWWWWWWWWWW';
const face = (f) => f && Object.assign(f, { n: LONG_NAME });
function long(v) {
  v.saved = false;
  face(v.you.captain);
  v.you.team.forEach(face);
  v.rival.record = { w: 128, l: 117 };
  v.stars = { got: 15, max: 15 };
  v.events.forEach((e) => {
    e.foe.name = LONG_NAME;
    face(e.foe.captain);
    e.foe.team.forEach(face);
    if (e.best) e.best = { score: [128, 117], pens: [112, 111] };
  });
  if (v.career) Object.assign(v.career, { packs: 128, training: 117, next: v.career.next && { id: 'paris', place: LONG_NAME } });
  if (v.champion) Object.assign(v.champion, { played: 128, won: 117, record: { w: 112, l: 111 } });
  return v;
}
function longOutcome(o) {
  o = clone(o);
  o.score = [128, 117];
  o.pens = [112, 111];
  o.foe.captain.n = LONG_NAME;
  o.gains.forEach((q) => {
    q.card.n = LONG_NAME;
    q.up = true;
  });
  o.rewards = [0, 1, 2, 3].map(() => ({ name: 'CHAMPION SCOUT PACK', icon: '🎁', text: 'Somebody very good is waiting inside' }));
  return o;
}

const cases = [];
const screen = (name, v, extra, sec) => () => {
  V.open(name, v, extra);
  wait(sec === undefined ? 1 : sec);
  said();
};
const add = (name, scr, v, extra) => cases.push({ name, screen: scr, v, extra, setup: screen(scr, v, extra) });
for (const [tag, make] of [['', (v) => v], ['LONG ', long]]) {
  for (const s of Object.keys(vms)) {
    const v = make(clone(vms[s]));
    add(tag + 'map ' + s, 'map', v);
    for (const e of STOPS) add(tag + 'event ' + e + ' ' + s, 'event', v, { e });
    add(tag + 'champion ' + s, 'champion', v);
  }
}
const alone = clone(vms.one);
delete alone.career;
add('map with no career', 'map', alone);
outcomes.forEach((o, i) => add('paper ' + i + ' ' + o.e, 'paper', vms.one, { outcome: o }));
add('LONG paper', 'paper', long(clone(vms.final)), { outcome: longOutcome(outcomes[outcomes.length - 3]) });

// ------------------------------------------- drawing, words and button shapes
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
    if (t.size < 19.99 && !/^[^\p{L}\p{N}]+$/u.test(t.s)) found.small.push(c.name + ': ' + t.s + ' ' + t.size.toFixed(1));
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
const list = (a) => a.slice(0, 6).join('\n       ');
for (const [key, what] of [['broke', 'draws without throwing'], ['nan', 'no NaN'], ['changed', 'leaves what it was given alone'], ['small', 'no words under 20'], ['outside', 'words stay on the screen'], ['over', 'words do not sit on each other'], ['shape', 'buttons are inside, 56 high and apart'], ['focus', 'exactly one button has the focus'], ['ring', 'the ring shows once a key is used']]) {
  ok(!found[key].length, what + ' (' + found[key].length + '):\n       ' + list(found[key]));
}
section(cases.length + ' screens: drawing, words, buttons');

// ----------------------------------------------- arrows, tap and Enter, Escape
for (const q of cases.filter((x) => !x.name.startsWith('LONG'))) {
  q.setup();
  const ids = V.items().map((b) => b.id);
  const paths = walk(q.setup);
  for (const id of ids) {
    ok(paths[id], q.name + ': the arrows never reach ' + id);
    q.setup();
    tap(id);
    const byTap = said();
    q.setup();
    V.tap(-9, -9);
    press('right');
    (paths[id] || []).forEach(press);
    said();
    press('ok');
    same(said(), byTap, q.name + ' ' + id + ': Enter and tap');
    ok(byTap.length === 1, q.name + ' ' + id + ': one action');
    wait(1);
    V.items().forEach((b) => V.tap(b.x + b.w / 2, b.y + b.h / 2));
    press('ok');
    press('back');
    ok(!said().length, q.name + ' ' + id + ': sent once');
    V.refresh(q.v, q.extra);
    wait(0.3);
    press('back');
    ok(said().length === 1, q.name + ' ' + id + ': refresh lets the next one through');
  }
  V.open(q.screen, q.v, q.extra);
  wait(0.1);
  said();
  V.items().forEach((b) => V.tap(b.x + b.w / 2, b.y + b.h / 2));
  press('ok');
  press('back');
  ok(!said().length, q.name + ': presses in the first quarter second are ignored');
  q.setup();
  press('back');
  same(said(), [{ a: q.screen === 'map' ? 'back' : q.screen === 'paper' ? 'next' : 'map' }], q.name + ': Escape');
}
section('arrows reach everything, tap and Enter send the same once, Escape');

// ------------------------------------------------------- the contract's actions
function sends(what, setup, id, want) {
  setup();
  tap(id);
  same(said(), [want], what);
}
for (const e of STOPS) sends('map opens ' + e, screen('map', vms.fresh), 'stop:' + e, { a: 'open', e });
sends('map crew', screen('map', vms.fresh), 'crew', { a: 'crew' });
sends('map packs', screen('map', vms.waiting), 'packs', { a: 'packs' });
sends('map training', screen('map', vms.waiting), 'train', { a: 'train' });
sends('map rivalry', screen('map', vms.waiting), 'rivalry', { a: 'rivalry' });
sends('map party', screen('map', vms.cleared), 'champion', { a: 'champion' });
sends('map onward', screen('map', vms.cleared), 'next', { a: 'travel', id: 'paris' });
sends('play', screen('event', vms.one, { e: 'kings' }), 'play', { a: 'play', e: 'kings' });
sends('replay', screen('event', vms.one, { e: 'rio' }), 'play', { a: 'play', e: 'rio' });
sends('paper next', screen('paper', vms.one, { outcome: outcomes[0] }), 'next', { a: 'next' });
screen('event', vms.one, { e: 'final' })();
ok(!at('play'), 'a locked stop can be played');
screen('map', vms.fresh)();
ok(focus().id === 'stop:rio' && !at('champion') && !at('packs') && !at('next'), 'fresh map: focus on the first stop, nothing extra');
screen('map', vms.cleared)();
ok(focus().id === 'champion', 'cleared map: focus on the party');

// ---------------------------------------------------------------- what is told
const words = (scr, v, extra) => {
  screen(scr, v, extra)();
  const p = paper();
  V.draw(p);
  return p.words.map((q) => q.s).join(' | ');
};
let said_ = words('map', vms.fresh);
ok(/WIN THE FINAL: THE TOUR CUP AND AN EMBLEM/.test(said_) && /0 OF 5 STOPS/.test(said_), 'the map shows the prize and progress from the start');
for (const [e, bonus] of [['rio', 'RIO BOTTLE CAP'], ['kings', 'TRAINING PACK'], ['encore', '+50 XP'], ['revenge', '+60 XP'], ['final', '+80 XP']]) {
  said_ = words('event', vms.fresh, { e });
  ok(said_.includes(bonus) && /GIVEN ONCE/.test(said_), e + ': the bonus and that it is given once: ' + said_);
  said_ = words('event', vms.cleared, { e });
  ok(said_.includes(bonus) && /ALREADY YOURS/.test(said_), e + ': says it has been had');
}
ok(/THEY HAVE A PLAN/.test(words('event', vms.planned, { e: 'revenge' })) && words('event', vms.planned, { e: 'revenge' }).includes(vms.planned.tactic.weak), 'the plan and its weak side are shown');
ok(/feels sorry for you/.test(words('event', vms.help, { e: 'final' })) && !/feels sorry/.test(words('event', vms.retry, { e: 'final' })), 'help is told, and only when it is on');
ok(/YOUR NEW EMBLEM/.test(words('champion', vms.cleared)), 'the champions get an emblem');
ok(/No champions yet/.test(words('champion', vms.fresh)), 'no champions before that');
said_ = words('paper', vms.final, { outcome: outcomes[outcomes.length - 3] });
ok(/BONUS/.test(said_) && /\+80/.test(said_) && /THE TOUR CUP/.test(said_), 'the paper shows match XP and the bonus apart: ' + said_);
section('the actions, and what each screen tells');

// ----------------------------------------------------------------- full time
const box = [];
for (const o of outcomes.concat(longOutcome(outcomes[0]), { won: true }, { won: false, stars: [], news: null })) {
  const p = paper();
  const before = JSON.stringify(o);
  try {
    V.drawResult(p, 1, o);
  } catch (e) {
    box.push(e.message);
  }
  if (JSON.stringify(o) !== before) box.push('changed the outcome');
  for (const q of p.words) if (q.left < 250 || q.right > 1030 || q.y < 344 || q.y > 606 || q.size < 19.99) box.push(q.s + ' ' + Math.round(q.left) + '..' + Math.round(q.right) + ' y' + Math.round(q.y) + ' ' + q.size.toFixed(1));
  if (p.nan.length) box.push('NaN in ' + p.nan[0]);
  found.over = [];
  collide('full time ' + (o.e || ''), p.words);
  box.push(...found.over);
}
ok(!box.length, 'full time draws inside its box: ' + list(box));
section('the full-time box');

// ------------------------------------------------------------- missing things
for (const v of [{}, null, { stage: 'match', events: [], you: {} }, { stage: 'cleared', events: [], champion: null }]) {
  for (const scr of ['map', 'event', 'champion', 'paper', 'nonsense']) {
    for (const extra of [undefined, { e: 'rio' }, { outcome: { won: false } }]) {
      try {
        screen(scr, v, extra)();
        V.draw(paper());
        press('right');
        press('ok');
        V.draw(paper());
        press('back');
      } catch (e) {
        ok(false, scr + ' with ' + JSON.stringify(v) + ': ' + e.message);
      }
    }
  }
}
V.drawResult(paper(), 1, null);
section('missing things');

console.log(failed ? failed + ' of ' + asked + ' FAILED' : 'all ' + asked + ' checks passed');
process.exitCode = failed ? 1 : 0;
