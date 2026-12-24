'use strict';
// Headless check of what js/workshop.js decides without a screen: ratings never
// pass the budget, surprise Legends are allowed ones, links are read right, and
// which matches count towards the run of wins.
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

console.log(bad ? 'FAILED' : 'OK');
process.exit(bad ? 1 : 0);
