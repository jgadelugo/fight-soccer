'use strict';
// Headless check of the Power Album (js/poweralbum.js): merging in any order, two
// tabs, a full or private browser, junk, and that it stays small for ever.
//   node tools/poweralbumcheck.js
const game = require('./headless.js');

let bad = 0;
let done = 0;
function ok(what, yes, more) {
  done++;
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
function part(what, f) {
  try {
    f();
  } catch (e) {
    ok(what + ' threw', false, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
  }
}
const J = JSON.stringify;
const w = game();
const FS = w.FS;
const M = FS.MoveList;
const C = FS.CareerMoves;
const A = FS.PowerAlbum;
const px = require('./powerfixture.js')(FS);
const STATS = C.STATS;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A device. full: every write throws. blocked: reading throws too.
function device() {
  const d = { mem: {}, writes: 0, full: false, blocked: false };
  d.getItem = (k) => {
    if (d.blocked) throw new Error('blocked');
    return Object.prototype.hasOwnProperty.call(d.mem, k) ? d.mem[k] : null;
  };
  d.setItem = (k, v) => {
    if (d.full || d.blocked) throw new Error('full');
    d.writes++;
    d.mem[k] = String(v);
  };
  return d;
}
const use = (o) => Object.assign({ uses: 0, good: 0, goals: 0, assists: 0, saves: 0, wins: 0 }, o);
const career = (o) => C.read(o);
const totals = (data) => {
  const v = A.open({ getItem: () => J(data), setItem() {} }).view();
  return v.stars.reduce((a, s) => a.concat(s.entries), []).reduce((o, e) => (STATS.forEach((k) => (o[e.id + ' ' + k] = e.facts[k])), o), {});
};
const notBelow = (before, after) => Object.keys(before).every((k) => after[k] >= before[k]);

// Anything a career could have, and things nobody could.
function anything(r, careers) {
  const some = () => {
    const list = M.ENTRIES.slice(0, 7);
    return list.filter(() => r() < 0.5);
  };
  const where = () => [{}, { ch: 'rio', foe: '' }, { ch: 'rio', foe: 'Chancla' }, { ch: 'bue', foe: 'Toro' }, { ch: 'par', foe: 'Louve' }, { ch: 'new', foe: 'x' }][Math.floor(r() * 6)];
  const d = { v: 1, entries: {}, looked: some() };
  for (const id of some()) {
    const e = (d.entries[id] = {});
    if (r() < 0.5) e.seen = 1;
    for (const k of ['got', 'first', 'foil']) if (r() < 0.4) e[k] = where();
    e.by = {};
    for (let i = 0; i < careers; i++) if (r() < 0.5) e.by['c' + Math.floor(r() * careers * 2)] = STATS.map(() => Math.floor(r() * 9));
  }
  return d;
}

part('merging', () => {
  const r = seeded(7);
  const wrong = { commute: 0, associate: 0, twice: 0, down: 0 };
  for (let i = 0; i < 600; i++) {
    const many = i % 2 ? 3 : 3 * A.MOST;
    const [a, b, c] = [anything(r, many), anything(r, many), anything(r, many)];
    const ab = A.merge(a, b);
    if (J(ab) !== J(A.merge(b, a))) wrong.commute++;
    if (J(A.merge(ab, c)) !== J(A.merge(a, A.merge(b, c)))) wrong.associate++;
    if (J(A.merge(ab, a)) !== J(ab) || J(A.merge(ab, ab)) !== J(ab) || J(A.read(ab)) !== J(ab)) wrong.twice++;
    if (i < 60 && !(notBelow(totals(A.read(a)), totals(ab)) && A.count(ab) >= A.count(A.read(a)))) wrong.down++;
  }
  ok('any order (600 rounds, few and many careers)', !wrong.commute && !wrong.associate, wrong);
  ok('twice is once, and nothing goes down', !wrong.twice && !wrong.down, wrong);
  const one = { entries: { 'becks.bend': { got: {}, by: { a: [3, 1, 0, 0, 0, 0] } } } };
  const two = { entries: { 'becks.bend': { got: { ch: 'bue', foe: '' }, first: { ch: 'bue', foe: '' }, by: { a: [2, 2, 0, 0, 0, 0], b: [4, 0, 1, 0, 0, 0] } } } };
  const m = A.merge(one, two).entries['becks.bend'];
  ok('by career, the larger number: never added twice', totals(A.merge(one, two))['becks.bend uses'] === 7 && totals(A.merge(one, two))['becks.bend good'] === 2, m);
  const early = (x, y) => A.merge({ entries: { 'becks.bend': { first: x } } }, { entries: { 'becks.bend': { first: y } } }).entries['becks.bend'].first;
  ok('one earliest story: known before unknown, the earlier city, then the one with an opponent', J(early({}, { ch: 'par', foe: 'L' })) === J({ ch: 'par', foe: 'L' }) && early({ ch: 'par', foe: 'L' }, { ch: 'rio', foe: '' }).ch === 'rio' && early({ ch: 'rio', foe: '' }, { ch: 'rio', foe: 'Chancla' }).foe === 'Chancla');
});

part('small for ever', () => {
  const d = device();
  const al = A.open(d);
  const r = seeded(3);
  const whole = () => {
    const P = { seen: M.ENTRIES.slice(), got: {}, use: {} };
    for (const id of M.ENTRIES) {
      P.got[id] = px.at;
      // Big numbers, a different best dozen for each: the longest text there can be.
      P.use[id] = Object.assign(STATS.reduce((o, k) => ((o[k] = 900000000 + Math.floor(r() * 9e7)), o), {}), { first: px.at, foil: px.at });
    }
    return career(P);
  };
  const size = () => d.mem[A.KEY].length;
  const id = (i) => ('career' + i + 'xxxxxxxxxxxxxxxxxxxx').slice(0, 24);
  let at40 = 0;
  let last = {};
  let fell = 0;
  for (let i = 0; i < 300; i++) {
    al.add(id(i), whole());
    if (i === 40) at40 = size();
    if (i % 50 === 0) {
      const now = totals(al.load());
      if (!notBelow(last, now)) fell++;
      last = now;
    }
  }
  const rows = Math.max(...Object.values(al.load().entries).map((e) => Object.keys(e.by).length));
  ok('300 careers, everything used: under 600 kB at the very worst, never more than ' + 6 * A.MOST + ' careers a card', size() < 600000 && rows <= 6 * A.MOST, [at40, size(), rows]);
  console.log('        ' + size() + ' characters after 300 careers, ' + at40 + ' after 40');
  ok('totals never fell on the way', !fell);
  const before = J(totals(al.load()));
  const text = d.mem[A.KEY];
  for (let i = 0; i < 300; i += 7) al.add(id(i), al.load() && career({}));
  al.take(text);
  ok('old careers again, and the whole backup again: the same totals', J(totals(al.load())) === before);
  const old = A.open(device());
  const P = career({ use: { 'becks.bend': use({ uses: 5 }) } });
  old.add('one', P);
  const backup = old.data();
  for (let i = 0; i < A.MOST * 3; i++) old.add('n' + i, career({ use: { 'becks.bend': use({ uses: 9 }) } }));
  const full = totals(old.load())['becks.bend uses'];
  old.take(backup);
  old.add('one', P);
  ok('a career that was folded away never comes back on top', full === 9 * A.MOST && totals(old.load())['becks.bend uses'] === full, full);
});

part('two tabs and a bad browser', () => {
  const d = device();
  const a = A.open(d);
  const b = A.open(d);
  a.add('one', career(px.P()));
  b.add('two', career({ got: { 'loco.nap': {} } }));
  ok('two tabs only add', a.summary().got === 4 && b.summary().got === 4, a.summary());
  const n = d.writes;
  a.add('one', career(px.P()));
  ok('the same again is not written', d.writes === n && a.saved);
  const full = device();
  full.full = true;
  const c = A.open(full);
  ok('a full browser: said so, kept while the page is open', c.add('one', career(px.P())) === false && c.saved === false && c.summary().got === 3);
  full.full = false;
  ok('and written once there is room', c.add('one', career({})) && A.open(full).summary().got === 3);
  const shut = device();
  shut.blocked = true;
  const e = A.open(shut);
  e.add('one', career(px.P()));
  e.see();
  ok('a blocked one: no throw', e.saved === false && e.view().got === 3 && JSON.parse(e.data()).entries['becks.bend']);
  const none = A.open(null);
  none.add('one', career(px.P()));
  ok('no storage at all: no throw', none.view().got === 3 && none.saved === false);
});

part('junk and newer games', () => {
  const junk = [null, 7, 'x', [], { entries: 7 }, { entries: [] }, { v: 'z', entries: { 'becks.bend': 7 } }, { looked: 'x' }];
  ok('junk is an empty album', junk.every((j) => A.count(A.read(j)) === 0 && !Object.keys(A.read(j).entries).length));
  const nasty = A.read(JSON.parse('{"__proto__":{"v":9},"entries":{"__proto__":{"got":{}},"constructor":{"got":{}},"c.cross":{"got":{}},"becks.bend":{"by":{"__proto__":[9,9,9,9,9,9],"a b":[1,1,1,1,1,1],"ok":[1,-4,1e99,"2",null]}}}}'));
  ok('prototype keys, captain ids and bad careers are dropped', J(Object.keys(nasty.entries)) === J(['becks.bend']) && J(nasty.entries['becks.bend'].by) === J({ ok: [1, 0, 1e9, 0, 0, 0] }) && nasty.v === 1 && {}.got === undefined, nasty);
  const d = device();
  d.mem[A.KEY] = '{not json';
  const al = A.open(d);
  al.add('one', career(px.P()));
  ok('text nobody can read is put aside before writing', d.mem[A.KEY + '.bad'] === '{not json' && al.saved && A.open(d).summary().got === 3);
  const newer = device();
  const text = J({ v: 2, entries: { 'becks.bend': { got: {}, sparkle: 1 }, 'becks.hologram': { got: {} } }, more: true });
  newer.mem[A.KEY] = text;
  const n = A.open(newer);
  const wrote = n.add('one', career(px.P()));
  n.see();
  n.take({ entries: { 'loco.nap': { got: {} } } });
  ok('a newer game’s album is never written over', wrote === false && newer.mem[A.KEY] === text && newer.writes === 0);
  ok('but shows what is known, and backs up as it stands', n.view().got === 4 && n.data() === text, n.view().got);
});

part('the screen', () => {
  const d = device();
  const al = A.open(d);
  const empty = al.view();
  const all = empty.stars.reduce((a, s) => a.concat(s.entries), []);
  ok('empty: 0 of 110, 22 stars of five, 22 masteries to get', empty.got === 0 && empty.of === 110 && empty.stars.length === 22 && all.length === 110 && empty.masters === 22 && !empty.mastered && !empty.foils);
  const names = KEYS().reduce((a, k) => a.concat(M.of(k).map((q) => q.name)), []);
  const leak = all.filter((e) => e.name !== null || e.tip || e.act || e.warn || e.weak || e.beat || e.icon !== '❔' || !e.clue || names.some((n2) => J(e).includes('"' + n2)));
  ok('a hidden card gives nothing away but its clue', !leak.length, leak[0]);
  const sample = px.albumView();
  ok('the shape of the sample', J(Object.keys(empty)) === J(Object.keys(sample)) && J(Object.keys(empty.stars[0])) === J(Object.keys(sample.stars[0])) && J(Object.keys(all[0]).sort()) === J(Object.keys(sample.stars[0].entries[0]).sort()), Object.keys(all[0]));
  ok('in the order first, level 3, upgrade, level 7, legendary', empty.stars[0].entries.map((e) => e.kind + e.slot).join() === 'core1,core3,evo5,core7,legend10');
  const P = career(px.P());
  al.add('one', P);
  const v = al.view();
  const becks = v.stars.find((s) => s.id === 'becks');
  ok('got, foil, seen and hidden', becks.got === 3 && becks.entries.map((e) => e.state).join() === 'got,foil,got,hidden,hidden' && v.stars.find((s) => s.id === 'bala').entries[1].state === 'seen', becks.entries.map((e) => e.state));
  ok('the story: only what is known', becks.entries[0].story.got === null && J(becks.entries[1].story.foil) === J(px.at) && becks.entries[1].facts.assists === 2);
  ok('new ones until looked at', J(v.fresh) === J(['becks.bend', 'becks.corner', 'becks.evo']) && J(al.summary().fresh) === J(v.fresh));
  al.see();
  ok('then none, in another tab too', !al.summary().fresh.length && !A.open(d).summary().fresh.length);
  al.add('one', career({ got: { 'becks.satellite': px.at }, use: { 'becks.satellite': Object.assign(use({ uses: 1, goals: 1 }), { foil: px.at }) } }));
  const m = al.view();
  ok('a shining legendary card is a mastery', m.mastered === 1 && m.stars.find((s) => s.id === 'becks').mastered && m.foils === 2 && J(m.fresh) === J(['becks.satellite']));
  ok('a new career takes nothing away', al.add('two', career({})) && al.view().got === 4);
});
function KEYS() {
  return M.STARS.concat('captain');
}

console.log(bad ? bad + ' of ' + done + ' failed' : 'all good (' + done + ')');
process.exitCode = bad ? 1 : 0;
