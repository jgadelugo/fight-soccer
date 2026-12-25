'use strict';
// Headless check of js/legends.js: whatever comes in, only a fair Legend comes out;
// codes survive the trip; saved things and unlocks behave.
//   node tools/legendcheck.js
const path = require('path');
globalThis.window = globalThis;
window.addEventListener = () => {};
const mem = {};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) } });
const js = (f) => path.join(__dirname, '..', 'js', f);
for (const f of ['core.js', 'data.js']) require(js(f));
window.FS.Audio = new Proxy({}, { get: () => () => {} });
for (const f of ['game.js', 'stars.js', 'legends.js']) require(js(f));
const FS = window.FS;
const L = FS.Legends;
let bad = 0;
function ok(what, yes, more) {
  if (!yes) bad++;
  console.log((yes ? '  ok    ' : '  FAIL  ') + what + (yes || more === undefined ? '' : ': ' + JSON.stringify(more)));
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const junk = () => pick([null, undefined, 1e99, -5, 3.5, NaN, '', 'x', '__proto__', 'constructor', '<b>', [], {}, true, 'shot', '#fff', '#ff0000', 99, 'mane']);
const wild = () => ({
  n: junk(), num: junk(), pos: junk(), perk: junk(), look: pick([junk(), { skin: junk(), hair: junk(), hc: junk(), beard: junk(), stache: junk(), acc: junk(), ac: junk() }]),
  stats: pick([junk(), { spd: pick([99, junk()]), sho: 99, pas: 99, skl: 99, str: 99 }]),
  power: pick([junk(), { act: pick(Object.keys(L.ACTS)), fx: pick(Object.keys(L.FX)), size: pick([1, 2, 3, 9]), cost: pick(Object.keys(L.COSTS)), name: junk(), shout: junk(), color: junk(), icon: pick(['🩴', '⚡️', '👨‍👩‍👧', 'A', '1', junk()]), by: junk() }]),
});

let fair = true;
let trip = true;
let stable = true;
for (let i = 0; i < 20000; i++) {
  const l = L.clean(wild());
  const w = l.power;
  if (L.left(l) < 0 || L.powerPts(w) > L.MAX_POWER || L.STATS.some((s) => !(l.stats[s] >= L.LOW && l.stats[s] <= L.HIGH)) || !L.ACTS[w.act] || !L.FX[w.fx] || !L.COSTS[w.cost] || !L.describe(w)) fair = false;
  if (JSON.stringify(L.clean(l)) !== JSON.stringify(l)) stable = false;
  if (JSON.stringify(L.fromCode(L.toCode(l))) !== JSON.stringify(l)) trip = false;
}
ok('20000 rubbish Legends all come out fair', fair);
ok('checking twice changes nothing', stable);
ok('every code reads back the same', trip);
ok('not a Legend at all is null', L.clean(null) === null && L.clean('x') === null && L.clean([]) === null);
ok('broken codes are null', ['', 'x', '%%%', 'W10', btoa('{}'), 'A'.repeat(9999), null].every((c) => L.fromCode(c) === null));
const ñ = L.clean({ n: 'Ñandú é', power: { name: '¡chancla!', icon: '🩴' } });
ok('accents and emoji survive', L.fromCode(L.toCode(ñ)).n === 'Ñandú é' && ñ.power.icon === '🩴' && ñ.power.name === '¡CHANCLA!', ñ);
ok('no markup in names', L.clean({ n: '<img src=x>' }).n === 'img srcx', L.clean({ n: '<img src=x>' }).n);
ok('a code fits in a link', L.toCode(ñ).length < 500, L.toCode(ñ).length);

for (const b of L.BUILDS) {
  for (const act in L.ACTS) for (const size of [1, 2, 3]) {
    const w = L.cleanPower({ act, fx: 'knock', size, cost: 'none' });
    const l = L.clean({ stats: L.build(b, w), power: w });
    if (L.left(l) !== 0) ok(b + ' with ' + act + ' ' + size + ' spends the budget', false, L.left(l));
  }
}
const f = L.fresh();
ok('a fresh Legend is complete', L.left(f) === 0 && f.n === 'Rookie', [L.left(f), f]);

L.enter(Object.assign({}, f, { pos: 'def' }), null);
ok('a Legend plays for his own team only', FS.squadsOk([[0, 100, 7, 8], [1, 3, 9, 10]]) && !FS.squadsOk([[0, 3, 7, 8], [1, 100, 9, 10]]) && !FS.squadsOk([[0, 3, 7, 8], [1, 101, 9, 10]]) && !FS.squadsOk([[100, 3, 7, 8], [1, 4, 9, 10]]));
ok('he is rated like a star', FS.starAt(100).ovr >= 60 && FS.starAt(100).perk.speed > 0);
L.enter(null, null);
ok('and can be sent home', FS.starAt(100) === null && FS.starAt(0) === FS.STARS[0]);

L.store = L.cleanStore({});
for (let i = 0; i < 4; i++) L.result({ won: true, diff: 'normal' });
L.result({ won: true, diff: 'easy' });
L.result({ won: true, diff: 'beginner' });
L.result({ diff: 'beginner' });
L.result({ drew: true, diff: 'hard' });
ok('beginner, easy and draws leave a run alone', L.store.streak === 4 && !L.store.forge);
ok('five in a row open the forge, once', L.result({ won: true, diff: 'hard' })[0] === 'forge' && L.result({ won: true, diff: 'hard' }).length === 0);
L.store = L.cleanStore({ streak: 4 });
L.result({ won: false, diff: 'normal' });
ok('a loss ends the run', L.store.streak === 0);
ok('a boss opens the forge too', L.result({ won: true, diff: 'normal', boss: 'x' })[0] === 'forge');
L.load();
ok('and it is all remembered', L.store.forge && L.store.beaten[0] === 'x');
mem['fightsoccer.legends'] = '{"list":[1,null,{"n":5}],"cur":9,"powers":[7,{"act":"zzz"}],"accs":["__proto__","crown"]}';
L.load();
ok('a damaged save loads', L.store.list.length === 1 && L.store.cur === 0 && L.store.powers.length === 1 && L.store.accs.join() === 'crown', L.store);
// Two tabs on one shelf. The older one must not wipe what the newer one saved.
const game = require('./headless');
const shelf = {};
const tab = () => game({ store: shelf, scripts: ['js/core.js', 'js/data.js', 'js/audio.js', 'js/game.js', 'js/stars.js', 'js/legends.js'] }).FS.Legends;
const named = (T, n) => Object.assign(T.fresh(), { n });
const stored = () => tab().store;
const names = (s) => s.list.concat(s.spare || []).map((l) => l.n).join();
const fill = (T, list) => {
  T.store.list.push(...list.map((n) => named(T, n)));
  T.save();
};
const clear = () => Object.keys(shelf).forEach((k) => delete shelf[k]);

clear();
fill(tab(), ['Ana', 'Bo']);
let old = tab();
let fresh = tab();
fill(fresh, ['Cy']);
fresh.keepPower({ act: 'wave', name: 'TIDE' });
fresh.result({ won: true, diff: 'normal', boss: 'x' });
old.result({ won: false, diff: 'normal' });
ok('an old tab keeps a newer Legend', names(stored()) === 'Ana,Bo,Cy', names(stored()));
ok('and powers, bosses, the forge and the best run', stored().powers.length === 1 && stored().beaten[0] === 'x' && stored().forge && stored().best === 1, stored());
old.keepPower({ act: 'shot', name: 'BOOT' });
old.save();
ok('powers from both are kept', stored().powers.length === 2 && old.store.powers.length === 2, stored().powers);
old.save();
ok('saving again changes nothing', names(stored()) === 'Ana,Bo,Cy', names(stored()));

clear();
fill(tab(), ['Ana', 'Bo']);
old = tab();
fresh = tab();
fresh.store.list.splice(0, 1);
fresh.save();
old.save();
ok('a deletion made in the newer tab stays', names(stored()) === 'Bo', names(stored()));
fill(old, ['Di']);
ok('when the old tab then adds one', names(stored()) === 'Bo,Di' && names(old.store) === 'Bo,Di', [names(stored()), names(old.store)]);
fill(fresh, ['Ed']);
old.store.list.splice(old.store.list.findIndex((l) => l.n === 'Bo'), 1);
old.save();
ok('a deletion made in the old tab stays', names(stored()) === 'Di,Ed', names(stored()));

clear();
fill(tab(), ['Ana', 'Bo']);
old = tab();
fresh = tab();
fresh.store.list.splice(0, 1);
fresh.save();
// The old tab is in the editor: a power typed there is saved first, and the places
// on its shelf must not move under it.
old.keepPower({ act: 'shot', name: 'BOOT' });
old.save();
old.store.list[1] = named(old, 'Bea');
old.save();
ok('an edit lands on the right Legend', names(stored()) === 'Bea', names(stored()));

clear();
fill(tab(), ['Ana', 'Bo', 'Cy', 'Di', 'Ed']);
old = tab();
fresh = tab();
fill(fresh, ['Flo']);
fill(old, ['Gus']);
ok('one too many for the shelf is kept waiting', stored().list.length === old.MAX && names(stored()) === 'Ana,Bo,Cy,Di,Ed,Flo,Gus', names(stored()));
old.store.list.splice(0, 1);
old.save();
ok('and moves in when there is room', names(stored()) === 'Bo,Cy,Di,Ed,Flo,Gus' && !stored().spare && old.store.list.length === 6, [names(stored()), stored().spare]);
console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
