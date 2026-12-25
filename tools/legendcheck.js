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
console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
