'use strict';
// How much room everything earned takes: a device that has seen a lot, and the worst one
// there could be, with every list at its cap. Browsers count in UTF-16: two bytes a
// character, keys counted too. Safari gives a site 5 MB of that, Chrome twice as much.
//   node tools/compat-progress-size.js
const K = require('./compatkit.js');
const P = require('./compat-progress-kit.js');

let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (more === undefined ? '' : ': ' + more));
}
const J = JSON.stringify;
const MB = 1024 * 1024;
const ROOM = 5 * MB; // the smaller of the two
// What js/save.js reads back: a longer copy is refused.
const MOST_CODE = Number(/const MOST = (\d+)/.exec(require('fs').readFileSync(require('path').join(__dirname, '../js/save.js'), 'utf8'))[1]);
// Past this the copy of a device with every list full is not read back. Said, not failed:
// nobody gets there by playing, and the limit is js/save.js's to raise.
const readBack = (code) => console.log('    ' + (code.length < MOST_CODE ? 'ok, this copy can be read back' : 'NOTE  this copy is longer than the game reads back'));
const size = (store) => Object.entries(store).reduce((n, [k, v]) => n + 2 * (k.length + v.length), 0);
const kb = (b) => (b / 1024).toFixed(1) + ' KB';
const table = (title, store) => {
  console.log('\n' + title);
  for (const [k, v] of Object.entries(store).sort((a, b) => b[1].length - a[1].length)) console.log('    ' + k.padEnd(34) + String(v.length).padStart(8) + ' chars' + kb(2 * (k.length + v.length)).padStart(12));
  console.log('    ' + 'total'.padEnd(34) + ' '.repeat(14) + kb(size(store)).padStart(12));
};
const codeOf = (store) => {
  const g = K.device(Object.assign({}, store));
  return g.FS.Save.toCode(g.FS.Save.collect(g.w.localStorage));
};

// ---------------------------------------------------------------- somebody's long career
const real = {};
for (const slot of ['classic', 'rookie']) {
  const run = P.career({ seed: slot === 'classic' ? 3 : 1, slot, origin: 'brazil', store: real }).start();
  run.play({ steps: 260 });
  const at = () => [run.finishes, real[K.KEYS[slot]].length];
  const first = at();
  run.play({ steps: 200 });
  const then = at();
  console.log('  ' + slot + ': ' + first[1] + ' characters after ' + first[0] + ' matches, ' + then[1] + ' after ' + then[0] + ' (' + Math.round((100 * (then[1] - first[1])) / Math.max(1, then[0] - first[0])) + ' per 100 matches)');
  console.log('    packs waiting: ' + run.raw().packs.length + ', story records: ' + run.raw().past.matches.length + ', meetings: ' + run.raw().meetings.length);
}
table('a veteran: both careers played through and on', real);
const realCode = codeOf(real);
console.log('    SAVE A COPY code: ' + realCode.length + ' characters');
ok('a veteran fits in a tenth of the room', size(real) < ROOM / 10, kb(size(real)));
ok('and their copy can be read back', realCode.length < MOST_CODE / 3, realCode.length);

// ---------------------------------------------------------------- the most there could be
const FS = K.device({}).FS;
// The letters names are made of. Heavy: accents, as a Spanish speaker writes. Worst: every
// one of them an emoji, two UTF-16 units and four bytes of UTF-8.
let W = '🐉';
const text = (n) => Array.from({ length: n }, () => W).join('');
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const id = (i) => 'z' + String(i).padStart(6, '0');
const stars = FS.STARS.map((q) => q.id);
const moves = FS.CareerMoves.IDS;
const titles = FS.CareerTitles.LIST.map((q) => q.id);
const lids = many(200, (i) => 'l:l' + id(i));
const BIG = 999999;

// A played career with every list filled to where it is cut.
function stuffed(raw, packs) {
  const s = JSON.parse(raw);
  const rookie = s.rules === 'rookie';
  for (const k of ['captain', ...stars]) {
    const p = s.people[k] || FS.CareerGrowth.fresh({ k: 'pack', pack: 'champion', ch: 'ven', fx: 'salto' });
    p.xp = BIG;
    for (const q of Object.keys(p.st)) p.st[q] = BIG;
    p.marks = many(12, () => ({ k: 'hat', n: 99, ch: text(20), fx: text(20), t: text(20) }));
    p.cups = ['rio', 'bue', 'par', 'tour', 'ven'];
    p.picks = many(9, (i) => ({ l: i + 2, id: 'sniper' }));
    s.people[k] = p;
  }
  const stamp = { n: BIG, d: 99999, ch: text(20) };
  s.meetings = many(60, (i) => ({ ch: 'rio', fx: text(20), seq: i + 1, n: i + 1, won: true, score: [99, 0], pens: [5, 4], title: text(20), tags: ['hattrick', 'comeback', 'shootout', 'clean'], hero: 'capitano', challenge: 'stake' }));
  s.totals.w = s.totals.l = BIG;
  s.past.matches = many(40, (i) => Object.assign({ fx: text(40), t: text(40), k: text(8), f: text(40), cp: text(40), w: 1, s: [99, 0], p: [5, 4], q: 100, rv: 1, rp: 1, sv: 999, x: 'capitano', mv: 'capitano', tx: text(40), u: ['capitano', 'caroloca', 'josedelu', 'captain'], g: many(9, () => ['capitano', 'caroloca']), tg: ['hattrick', 'comeback', 'shootout', 'clean'] }, stamp, { n: 1000 + i }));
  s.past.miles = many(48, (i) => Object.assign({ id: 'crew-goals-' + i, w: 'capitano', v: BIG }, stamp));
  s.past.captains = many(8, () => Object.assign({ name: text(24) }, stamp));
  if (rookie) s.past.deeds = many(72, (i) => ({ k: 'title', who: lids[i], key: 'captain', id: 'immortal', n: BIG, d: 99999, to: 10, nm: text(24) }));
  for (const k of stars) s.past.people[k] = { win: BIG, boss: BIG, rg: BIG, rw: BIG, rn: BIG, back: BIG, j: stamp, r: stamp, l: stamp };
  for (const k of stars) s.past.theirs[k] = { p: BIG, g: BIG, win: BIG, i: stamp, b: stamp, how: 'pack', for: 'capitano' };
  // Every pair that can be.
  const all = ['captain', ...stars].sort();
  const bond = { x: 150, n: 9999, w: 9999, g: 9999, t: 9999, d: 9999, f: 9999, u: 9999, k: 'engines' };
  for (const side of ['you', 'them']) for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) s.chem[side][all[i] + '|' + all[j]] = bond;
  if (rookie) {
    s.powers.seen = moves.slice();
    for (const m of moves) {
      s.powers.got[m] = { ch: 'ven', foe: text(20) };
      s.powers.use[m] = { uses: 1e9, good: 1e9, goals: 1e9, assists: 1e9, saves: 1e9, wins: 1e9, first: { ch: 'ven', foe: text(20) }, foil: { ch: 'ven', foe: text(20) } };
    }
    for (const k of ['captain', ...stars]) s.powers.ch[k] = { n: 99, tags: many(8, (i) => text(19) + i), easy: 99, by: 'feat' };
    const worn = ['captain', ...stars].concat(lids.slice(0, 24));
    for (const who of worn) s.titles.got[who] = Object.fromEntries(titles.map((t) => [t, { n: BIG, d: 99999 }]));
    for (const who of worn) (s.titles.bici[who] = BIG), (s.titles.rw[who] = BIG), (s.titles.on[who] = 'immortal');
  }
  // Nothing cuts the packs. A thousand victory packs that were never opened: 3000 wins.
  s.packs = many(packs, (i) => ({ id: 'k' + (1000 + i), kind: 'victory', must: false, ch: 'ven', fx: null, themes: null, theme: null, offer: ['capitano', 'caroloca'] }));
  return s;
}

function full(letter, packs) {
  W = letter;
  const worst = {};
  for (const slot of ['classic', 'rookie']) {
    // The game reads it back and writes it: what is left is what its own limits allow.
    const s = FS.CareerSave.read(stuffed(real[K.KEYS[slot]], packs));
    ok('the stuffed ' + slot + ' career is one the game reads (' + packs + ' packs waiting)', !!s);
    worst[K.KEYS[slot]] = J(s);
  }
  worst[K.KEYS.aside] = worst[K.KEYS.rookie];

  // A full shelf and the waiting places, every power slot, names as long as they may be.
  const shelf = FS.Legends.cleanStore({
    list: many(30, () => Object.assign(FS.Legends.fresh(), { n: text(12), power: Object.assign({}, FS.Legends.fresh().power, { name: text(30), shout: text(30) }) })),
    powers: many(60, () => Object.assign({}, FS.Legends.fresh().power, { name: text(30), shout: text(30) })),
    beaten: many(30, (i) => 'boss' + i), best: BIG, streak: BIG, forge: true,
  });
  worst[K.KEYS.legends] = J(shelf);
  worst[K.KEYS.practice] = real[K.KEYS.practice] || J({ best: BIG });

  // The albums. The album keeps every career there ever was: 100 of each kind here.
  const careers = many(200, id);
  const col = { v: 1, stars: {}, cups: {}, careers: {}, seen: stars.slice() };
  for (const k of stars) col.stars[k] = { careers, best: 10 };
  for (const k of ['rio', 'bue-cup', 'bue-page', 'bue-champions', 'par-pass', 'par-hanger', 'par-title', 'tour-rio', 'tour-cup', 'ven-salto']) col.cups[k] = { name: text(20), icon: W, careers };
  for (const c of careers) col.careers[c] = { origin: 'manchester', chapters: ['bue', 'par', 'rio', 'tour', 'ven'] };
  worst[K.KEYS.album] = J(FS.Collection.read(col));
  const book = { v: 1, entries: {}, looked: FS.MoveList.ENTRIES.slice() };
  const rec = { ch: 'ven', foe: text(20) };
  for (const e of FS.MoveList.ENTRIES) book.entries[e] = { seen: 1, got: rec, first: rec, foil: rec, by: Object.fromEntries(careers.slice(0, 12).map((c) => [c, [1e9, 1e9, 1e9, 1e9, 1e9, 1e9]])) };
  worst[K.KEYS.powers] = J(FS.PowerAlbum.read(book));
  const names = { v: 1, people: {} };
  for (const who of lids.concat(stars, many(78, (i) => 'r:ready' + i))) names.people[who] = Object.fromEntries(titles.map((t) => [t, { d: 99999, c: id(1) }]));
  worst[K.KEYS.titles] = J(FS.TitleBook.read(names));
  // What a restore keeps for UNDO, and the books put aside as unreadable.
  worst[K.KEYS.before] = J(Object.fromEntries(['legends', 'classic', 'rookie', 'practice'].map((n) => [K.KEYS[n], worst[K.KEYS[n]]])));
  return worst;
}

// Every list at its cap, with a lot of packs left unopened. Somebody could get there.
const heavy = full('ñ', 30);
table('heavy: every list at its cap, UNDO and the replaced career among it', heavy);
const heavyCode = codeOf(heavy);
console.log('    SAVE A COPY code: ' + heavyCode.length + ' characters (' + MOST_CODE + ' is the most read back)');
ok('the heavy device fits in 5 MB', size(heavy) < ROOM, kb(size(heavy)));
readBack(heavyCode);

// And past anything likely: a thousand packs, emoji in every name.
const worst = full('🐉', 1000);
table('the worst there could be, UNDO and the replaced career among it', worst);
const code = codeOf(worst);
console.log('    SAVE A COPY code: ' + code.length + ' characters (' + MOST_CODE + ' is the most read back)');
ok('even the worst case fits in 5 MB', size(worst) < ROOM, kb(size(worst)));
readBack(code);
for (const [k, most] of [[K.KEYS.classic, 320000], [K.KEYS.rookie, 410000], [K.KEYS.album, 90000], [K.KEYS.powers, 140000], [K.KEYS.titles, 100000], [K.KEYS.legends, 25000]]) ok(k + ' stays under ' + most + ' characters in the worst case', worst[k].length < most, worst[k].length);

// What grows without end, and by how much.
const c1 = (n) => J(FS.Collection.read({ stars: Object.fromEntries(stars.map((k) => [k, { careers: many(n, id), best: 10 }])), cups: {}, careers: Object.fromEntries(many(n, (i) => [id(i), { origin: 'manchester', chapters: ['rio'] }])) })).length;
console.log('\n  no cap: the album, about ' + Math.round((c1(100) - c1(0)) / 100) + ' characters for every new career; packs never opened, ' + J(stuffed(real[K.KEYS.classic], 1).packs[0]).length + ' characters each, one every third win');

console.log(bad ? '\n' + bad + ' check(s) failed' : '\nall checks passed');
process.exitCode = bad ? 1 : 0;
