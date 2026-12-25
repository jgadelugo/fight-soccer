'use strict';
// Headless check of what js/workshop.js decides without a screen: ratings never
// pass the budget, surprise Legends are allowed ones, links are read right, and
// which matches count towards the run of wins. Then the home screen with its
// Road to Legend panel: every state, shelf and sample career.
//   node tools/workshopcheck.js
const path = require('path');
globalThis.window = globalThis;
window.addEventListener = () => {};
const mem = {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) } });
const js = (f) => path.join(__dirname, '..', 'js', f);
for (const f of ['core.js', 'data.js']) require(js(f));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game.js', 'stars.js', 'legends.js', 'workshop.js']) require(js(f));
const FS = window.FS;
const L = FS.Legends;
const W = FS.Workshop;
const G = W.logic;
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const inRange = (s) => L.STATS.every((k) => Number.isInteger(s[k]) && s[k] >= L.LOW && s[k] <= L.HIGH);

// Every ready build and every quiz answer, with every power.
const weights = Object.values(G.BUILD_WEIGHTS);
for (let a = 0; a < 27; a++) weights.push(G.quiz([a % 3, Math.floor(a / 3) % 3, Math.floor(a / 9)]).weights);
let spent = true;
for (const w of weights) {
  for (const act in L.ACTS) for (const fx in L.FX) for (const size of [1, 2, 3]) for (const cost in L.COSTS) {
    const power = L.cleanPower({ act, fx, size, cost });
    const d = { stats: G.spread(w, power), power };
    if (G.left(d) !== 0 || !inRange(d.stats)) spent = false;
  }
}
ok('ready builds and the three questions spend the budget exactly', spent);
ok('the questions pick a real "always good at"', [0, 1, 2].every((i) => L.PERKS[G.quiz([0, 0, i]).perk]));

// Pushing ratings about at random never breaks the budget.
let fine = true;
const d = L.fresh();
for (let i = 0; i < 20000; i++) {
  const s = L.STATS[i % 5];
  G.setStat(d, s, Math.floor(Math.random() * 80) + 40);
  if (G.left(d) < 0 || !inRange(d.stats)) fine = false;
}
ok('20000 rating changes stay inside the budget', fine);

let allowed = true;
for (let i = 0; i < 3000; i++) {
  const { d } = G.surprise(i % 2 ? 'def' : null);
  if (G.left(d) !== 0 || !L.hasAcc(d.look.acc) || d.n === 'Legend' || d.power.name === 'MYSTERY MOVE' || (i % 2 && d.pos !== 'def')) allowed = false;
}
ok('3000 surprise Legends: full budget, nothing locked, named', allowed);
ok('every ready power name, shout and icon survives the check', G.NAMES.every(([name, shout]) => { const w = L.cleanPower({ name, shout }); return w.name === name && w.shout === shout; }) && G.ICONS.every((icon) => L.cleanPower({ icon }).icon === icon));

const code = L.toCode(L.fresh());
ok('a link gives its code back', G.codeIn('#legend=' + code) === code && L.fromCode(G.codeIn('#legend=' + code)).n === 'Rookie');
ok('other addresses are not Legends', G.codeIn('') === null && G.codeIn('#join') === null);

// Which matches count.
const match = (o) => Object.assign({ teams: [{ human: 0 }, { human: null }], score: [0, 0], diffKey: 'normal', done: true, phase: 'fulltime' }, o);
const start = (streak) => (L.store = L.cleanStore({ streak }));
start(2);
const m = match({ score: [3, 1] });
W.count(m, '', false);
ok('a win counts once', L.store.streak === 3 && W.count(m, '', false) === null && W.count(m, '', true) === null && L.store.streak === 3);
start(3);
W.count(match({ score: [0, 1], done: false, phase: 'play' }), '', true);
ok('quitting while behind is a loss', L.store.streak === 0);
start(3);
const level = match({ score: [1, 1], done: false, phase: 'play' });
const ahead = match({ score: [2, 1], done: false, phase: 'play' });
ok('quitting level or ahead counts for nothing', W.count(level, '', true) === null && W.count(ahead, '', true) === null && L.store.streak === 3);
start(3);
W.count(match({ score: [2, 2], pens: { n: [1, 3] }, done: false, phase: 'play' }), '', true);
ok('quitting a shootout you are losing is a loss', L.store.streak === 0);
start(3);
ok('practice, online, two players and the title do not count', [{ prac: {} }, { net: {} }, { teams: [{ human: 0 }, { human: 1 }] }, { attract: true }, { teams: [{ human: null }, { human: null }] }].every((o) => W.count(match(Object.assign({ score: [9, 0] }, o)), '', false) === null) && L.store.streak === 3);
start(4);
ok('the fifth win in a row says the forge opened', W.count(match({ score: [1, 0] }), '', false).news[0] === 'forge');
start(0);
const boss = W.count(match({ score: [1, 0], diffKey: 'easy' }), 'gorila', false);
ok('a boss counts and opens it', boss.news[0] === 'forge' && L.store.beaten[0] === 'gorila');

// ------------------------------------------------- the Legends screen itself
// The whole game with a pretend screen (tools/headless.js), and a canvas that
// remembers where the words went.
const game = require('./headless.js');
const CAREER = 'fightsoccer.career.v2';

function paper() {
  let st = { x: 0, y: 0, sx: 1, sy: 1, font: '10px x', align: 'left' };
  const stack = [];
  const words = [];
  const px = () => Number(/(\d+(\.\d+)?)px/.exec(st.font)[1]);
  const wide = (t) => Array.from(String(t)).length * px() * (st.font.includes('Impact') ? 0.52 : 0.48);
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
    measureText: (t) => ({ width: wide(t) }),
    fillText(t, x, y) {
      const w = wide(t) * st.sx;
      const left = st.x + x * st.sx - (st.align === 'center' ? w / 2 : st.align === 'right' ? w : 0);
      const mid = st.y + y * st.sy;
      const size = px() * st.sy;
      words.push({ s: String(t), left, right: left + w, top: mid - size / 2, bottom: mid + size / 2, size, squeeze: st.sx / st.sy });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  };
  return new Proxy(o, { get: (t, k) => (k in t ? Reflect.get(t, k) : () => {}), set: (t, k, v) => (Reflect.set(t, k, v), true) });
}

const overlap = (a, b, gap) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const rect = (w) => ({ x: w.left, y: w.top, w: w.right - w.left, h: w.bottom - w.top });
const within = (r, b) => r.x >= b.x - 1 && r.y >= b.y - 1 && r.x + r.w <= b.x + b.w + 1 && r.y + r.h <= b.y + b.h + 1;
const NAMES = ['Rocket', 'Abuela', 'WWWWWWWWWWWW', 'Mango', 'Pickle', 'Disco'];

// A device with n Legends on the shelf.
function device(n, mem) {
  const w = game({ store: mem || {} });
  const Z = w.FS.Legends;
  Z.store = Z.cleanStore({ streak: 2 });
  for (let i = 0; i < n; i++) {
    const d = w.FS.Workshop.logic.surprise().d;
    d.n = NAMES[i];
    Z.store.list.push(Z.clean(d));
  }
  w.hold = (name) => w.FS.Workshop.step({ [name]: true }, 0.3);
  return w;
}
const ids = (w) => Array.from(w.FS.Workshop.walk.items(), (b) => b.id);
function wanted(n) {
  const out = ['back', 'road'];
  if (!n) return out.concat('new', 'lucky');
  for (let i = 0; i < n; i++) out.push('card' + i);
  if (n < 6) out.push('new');
  // The sample Legends are old designs, so there is a way to make a rookie of the chosen one.
  return out.concat('edit', 'copy', 'del', 'rookie', 'share', 'try', 'ladder', 'play');
}
// Everything wrong with the screen as it stands, in words.
function faults(w, n) {
  const W = w.FS.Workshop;
  const out = [];
  const list = Array.from(W.walk.items());
  const ctx = paper();
  W.draw(ctx);
  if (ids(w).slice().sort().join() !== wanted(n).sort().join()) out.push('ids ' + ids(w).join(' '));
  for (const b of list) {
    if (b.h < 60 || b.w < 60) out.push('small ' + b.id);
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1280 || b.y + b.h > 720) out.push('off screen ' + b.id);
    for (const c of list) if (b !== c && overlap(b, c, 11.5)) out.push('close ' + b.id + ' ' + c.id);
  }
  const first = W.walk.focused(list);
  if (first.id !== 'road') out.push('first ' + first.id);
  const seen = [first];
  for (const b of seen) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = W.walk.toward(list, b, dx, dy);
      if (to && !seen.includes(to)) seen.push(to);
    }
  }
  for (const b of list) if (!seen.includes(b)) out.push('arrows never reach ' + b.id);
  const words = ctx.words.filter((q) => q.s.trim());
  words.forEach((q, i) => {
    if (q.size < 19.9) out.push('tiny ' + q.s + ' ' + q.size);
    if (q.squeeze < 0.6) out.push('squashed ' + q.s);
    if (q.left < 0 || q.right > 1280 || q.top < 0 || q.bottom > 720) out.push('words off screen ' + q.s);
    for (const b of list) if (overlap(rect(q), b, 0) && !within(rect(q), b)) out.push('words over the edge of ' + b.id + ': ' + q.s);
    // The same words again a little to the side are their shadow.
    for (const p of words.slice(i + 1)) if (p.s !== q.s && overlap(rect(q), rect(p), -1)) out.push('words on words: ' + q.s + ' / ' + p.s);
    if (/WWWW/.test(q.s) && q.size < 23.9) out.push('small name ' + q.s);
  });
  return out.length ? out.slice(0, 6) : null;
}
const said = (w) => {
  const ctx = paper();
  w.FS.Workshop.draw(ctx);
  return ctx.words.map((q) => q.s).join(' | ');
};
// Opens the screen with this preview standing in for the career's.
function open(n, preview) {
  const w = device(n);
  if (preview) w.FS.Road.preview = () => preview;
  w.FS.Workshop.open();
  return w;
}
function sample(name) {
  const w = device(0);
  const vm = require('./careerfixture.js')(w.FS).vm(name);
  if (name === 'long') {
    vm.team.captain.n = vm.rival.captain.n = 'WWWWWWWWWWWW';
    vm.origin = Object.assign({}, vm.origin, { crew: 'WWWWWWWWWWWWWWWWWW' });
    vm.chapter.stars = { got: 17, max: 24 };
  }
  return { state: 'ok', news: 'MATCH 2 OF 5  ·  THE PICKUP GAME', vm };
}

for (const n of [0, 1, 5, 6]) {
  for (const state of ['none', 'broken']) {
    const w = open(n, { state, news: '', vm: null });
    const f = faults(w, n);
    ok('no career yet or unreadable: ' + state + ', ' + n + ' Legends', !f, f);
  }
}
ok('no career: it is sold and started', /START YOUR ROAD/.test(said(open(0, { state: 'none', news: '', vm: null }))));
ok('a broken save says so', /COULD NOT BE READ/.test(said(open(1, { state: 'broken', news: '', vm: null }))));

for (const name of ['new', 'pack', 'signed', 'twist', 'derby', 'captain', 'boss', 'retry', 'cleared', 'long']) {
  const p = sample(name);
  for (const n of [0, 1, 6]) {
    const w = open(n, p);
    const f = faults(w, n);
    ok('a career: ' + name + ', ' + n + ' Legends', !f, f);
  }
}
const full = said(open(6, sample('long')));
ok('who, the record, how far, and everything waiting', ['CONTINUE', 'WWWWWWWWWWWW', 'YOU 123  –  145 THEM', 'CHAPTER 1', '7 OF 9 DONE', '⭐ 17 / 24', 'MATCH 2 OF 5', '12 PACKS', '2 TO TRAIN', 'RIVAL DARE', 'NEW CITY'].every((t) => full.includes(t)), full);
ok('a cleared chapter says so', /RIO IS YOURS!/.test(said(open(1, sample('cleared')))));

// Saves from older games, or odd ones.
const odd = {
  'a chapter of its own with nothing counted': { chapter: { own: true, of: 0, done: 0, stars: null }, chapters: [] },
  'an empty one': {},
  'cards with nothing on them': { team: { captain: {} }, rival: { captain: { star: 'x' }, record: null }, origin: null, chapter: null, training: null },
  'numbers that are not': { chapter: { done: 9, of: 3, n: NaN, stars: { got: 'x', max: 'y' } }, packs: -1, rival: { record: { w: 'a' } } },
};
for (const what in odd) {
  let f = 'threw';
  try {
    f = faults(open(1, { state: 'ok', news: '', vm: odd[what] }), 1);
  } catch (e) {
    f = e.message;
  }
  ok('does not break on ' + what, !f, f);
}
{
  const w = device(1);
  w.FS.Road.preview = () => {
    throw new Error('old save');
  };
  w.FS.Workshop.open();
  ok('a preview that throws is a save that cannot be read', /COULD NOT BE READ/.test(said(w)) && !faults(w, 1));
  const none = device(1);
  delete none.FS.Road;
  none.FS.Workshop.open();
  ok('without the road the screen still opens', !faults(none, 1));
  none.hold('ok');
  ok('and the road cannot be pressed into an error', none.FS.App.state === 'legends');
}

// With the real road: looking writes nothing, and the button goes there.
for (const what of ['none', 'ok', 'broken']) {
  const mem = {};
  if (what === 'broken') mem[CAREER] = '{ not a career';
  if (what === 'ok') {
    const c = game({ store: mem }).FS.Career.create();
    c.start('brazil');
  }
  const w = device(0, mem);
  const before = JSON.stringify(mem);
  w.FS.Workshop.open();
  said(w);
  ok('opening the screen writes nothing: ' + what, JSON.stringify(mem) === before && w.FS.Workshop.state.road.state === what, w.FS.Workshop.state.road);
  w.hold('ok');
  ok('Enter goes to the road: ' + what, w.FS.App.state === 'career', w.FS.App.state);
}
{
  const w = open(1);
  w.hold('back');
  ok('Escape leaves for the title', w.FS.App.state === 'title', w.FS.App.state);
  let reads = 0;
  const v = device(1);
  const real = v.FS.Road.preview;
  v.FS.Road.preview = () => (reads++, real());
  v.FS.Workshop.open();
  v.FS.Workshop.walk.items();
  said(v);
  said(v);
  ok('the career is read when the screen opens, not every frame', reads === 1, reads);
}

console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
