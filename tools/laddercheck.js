'use strict';
// Headless check of the boss ladder and fusion (js/ladder.js).
// 1. The five bosses are allowed Legends, at full budget, and not copies.
// 2. The climb: order, prizes, and prizes only once.
// 3. The player's own setup comes back by every way out of a boss match.
// 4. A damaged save.  5. Fusion.
// 6. CPU matches: an ordinary Legend's squad against each boss at his level.
//    The player's side always plays at normal. Reports how often it wins.
//    Each boss has a process of his own, started first and read last.
//   node tools/laddercheck.js [matches a boss]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { fork } = require('child_process');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const CODE = SCRIPTS.map((f) => new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const WORKER = process.argv[2] === 'worker';
const N = Number(process.argv[WORKER ? 4 : 2]) || 120;

let bad = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 20) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));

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
function device(save) {
  const mem = Object.assign({}, save);
  const keys = {};
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [] });
  let clock = 0;
  const w = {
    console,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: (e, fn) => (keys[e] = (keys[e] || []).concat(fn)),
    requestAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    performance: { now: () => clock },
    navigator: {},
    location: { search: '', protocol: 'file:', origin: '', pathname: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) },
    document: { getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), head: el(), documentElement: el() },
    btoa,
    atob,
  };
  w.window = w;
  vm.createContext(w);
  for (const c of CODE) c.runInContext(w);
  w.mem = mem;
  w.frames = (n) => {
    for (let i = 0; i < n; i++) {
      clock += 1000 / 30;
      w.FS.App.tick(1 / 30, clock);
    }
  };
  w.key = (code) => {
    for (const e of ['keydown', 'keyup']) for (const fn of keys[e] || []) fn({ code, key: code, repeat: false, preventDefault() {} });
    w.frames(1);
  };
  return w;
}
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

const game = device();
const FS = game.FS;
const L = FS.Legends;
const Lad = FS.Ladder;
const App = FS.App;

const B = Lad.BOSSES;
if (WORKER) {
  process.send(rate(B[Number(process.argv[3])]), () => process.exit(0));
  return;
}
const t0 = Date.now();
const rates = B.map((b, i) => new Promise((done) => {
  let r = null;
  fork(__filename, ['worker', String(i), String(N)]).on('message', (m) => (r = m)).on('exit', () => done(r));
}));

// ------------------------------------------------------------- 1. the bosses
ok(B.length === 5, 'five bosses');
for (const b of B) {
  const l = b.legend;
  same(plain(L.clean(l)), plain(l), b.id + ' changes when cleaned');
  ok(L.left(L.clean(l)) === 0, b.id + ' has ' + L.left(L.clean(l)) + ' points left over');
  ok(L.ACCS[b.acc] && L.ACCS[b.acc].boss && l.look.acc === b.acc, b.id + ' accessory');
  ok(FS.VENUES[b.venue] && b.taunt && b.twist && l.power.by === l.n, b.id + ' street, taunt, twist and by');
  ok((b.tweak.items || []).every((k) => FS.ITEMS[k]), b.id + ' unknown power-up');
  ok(Array.from(FS.Rivals).every((r) => r.n !== l.n && r.power.name !== l.power.name && (r.power.act !== l.power.act || r.power.fx !== l.power.fx)), b.id + ' is a copy of a rival');
}
for (const [what, f] of [['ids', (b) => b.id], ['accessories', (b) => b.acc], ['acts', (b) => b.legend.power.act], ['effects', (b) => b.legend.power.fx], ['names', (b) => b.legend.n]])
  ok(new Set(B.map(f)).size === 5, 'two bosses share ' + what);
ok(B[0].level === 1 && B[4].level === 2 && B.every((b, i) => !i || b.level >= B[i - 1].level), 'CPU levels');
ok(B[4].acc === 'crown', 'the crown is last');

// --------------------------------------------- 2 and 3. the climb and the setup
const OWN = { mode: 1, venue: 1, t1: 2, t2: 4, diff: 0, len: 2, fight: 2, stars: 0, items: 5, replay: 0, end: 3 };
const own = () => Object.assign(App.cfg, OWN);
const back = (what) => same(plain(App.cfg), OWN, 'setup not put back after ' + what);
const press = (name) => {
  const b = FS.UI.BTN[name];
  App.tap(b[0] + b[2] / 2, b[1] + b[3] / 2);
};
let left = 0;
const open = () => {
  App.toTitle();
  own();
  Lad.open(() => {
    left++;
    App.toTitle();
  });
};
function draft() {
  ok(App.state === 'draft', 'no draft: ' + App.state);
  for (let i = 0; i < 3000 && App.state === 'draft'; i++) {
    const d = App.draft;
    if (App.draftView().mine.includes(FS.Draft.side(d)) && d.hold <= 0) FS.Draft.pick(d, FS.Draft.any(d));
    game.frames(1);
  }
  ok(App.state === 'match', 'no match: ' + App.state);
}
// Ends the match now with this score and lets the game take it from there.
function finish(a, b) {
  const m = App.match;
  m.score = [a, b];
  m.winner = a > b ? 0 : b > a ? 1 : -1;
  m.done = true;
  game.frames(2);
  ok(App.state === 'result', 'no result screen: ' + App.state);
  back('the full-time whistle');
  game.frames(30);
}
const prizes = () => [L.store.accs.length, L.store.powers.length, L.store.beaten.length];

open();
ok(App.state === 'ladder' && Lad.sel === 0, 'ladder did not open on the first boss');
ok(!Lad.fight('toro') && !Lad.fight('king') && !Lad.fight('nobody') && App.state === 'ladder', 'a locked boss let you in');
App.render();
game.key('ArrowUp');
ok(Lad.sel === 1, 'UP did not show the next boss');
game.frames(20);
game.key('Enter');
ok(App.state === 'ladder', 'ENTER on a locked boss');
App.tap(80, 45);
ok(left === 1 && App.state === 'title', 'BACK on the ladder');
open();
game.frames(20);
game.key('Escape');
ok(left === 2 && App.state === 'title', 'ESCAPE on the ladder');

// Draft BACK.
open();
game.frames(20);
game.key('Enter'); // into the first boss
ok(App.state === 'draft' && App.cfg.stars === 3 && App.cfg.mode === 0 && App.cfg.diff === 1 && App.cfg.end !== 3, 'boss rules on the way in');
same(App.cfg.items, (1 << FS.ITEM_KEYS.indexOf('fuego')) | (1 << FS.ITEM_KEYS.indexOf('turbo')), 'the first twist');
App.render();
game.frames(20);
App.tap(360, 45);
ok(App.state === 'ladder', 'draft BACK: ' + App.state);
back('draft BACK');

// Quit from the pause menu, by tap and by key.
for (const how of ['tap', 'key']) {
  own();
  Lad.fight('salsa');
  draft();
  ok(App.match.boss === 'salsa' && App.match.diffKey === 'normal', 'the match does not know its boss');
  ok(App.match.players.some((p) => p.team === 1 && p.name === 'Capt. Salsa'), 'the boss is not on the pitch');
  App.togglePause();
  if (how === 'tap') press('quit');
  else game.key('KeyQ');
  ok(App.state === 'title', 'quit: ' + App.state);
  back('quitting (' + how + ')');
  ok(!L.store.accs.length, 'quitting gave a prize');
}

// A loss: no prize, REMATCH and LADDER.
open();
Lad.fight('salsa');
draft();
finish(0, 2);
let a = Lad.after(App.match);
same(Array.from(a.buttons, (x) => x.label), ['REMATCH', 'LADDER'], 'buttons after a loss');
ok(!a.won && !a.prizes.length, 'a loss gave a prize');
same(prizes(), [0, 0, 0], 'prizes after a loss');
App.render();
press('rematch');
draft();
ok(App.match.boss === 'salsa' && App.cfg.diff === 1, 'rematch');
finish(0, 1);
press('menu');
ok(App.state === 'ladder' && Lad.sel === 0, 'LADDER after a loss: ' + App.state);
back('LADDER after a loss');

// A win: prizes once, NEXT BOSS.
Lad.fight('salsa');
draft();
finish(3, 1);
a = Lad.after(App.match);
same(Array.from(a.buttons, (x) => x.label), ['NEXT BOSS', 'LADDER'], 'buttons after a win');
same(Array.from(a.prizes, (p) => p.name), ['EYE PATCH', 'SALSA SPLASH'], 'prizes named');
for (let i = 0; i < 5; i++) Lad.after(App.match);
ok(L.store.streak === 1 && L.store.forge, 'the win was not counted once, or the forge did not open');
// The first boss opens the forge: that news comes first, and MY PRIZES leaves it.
App.render();
game.frames(10);
game.key('ArrowRight');
game.key('Enter');
ok(App.state === 'result', 'MY PRIZES left the result screen: ' + App.state);
same(prizes(), [1, 1, 1], 'prizes after one win');
ok(L.hasAcc('patch') && !L.hasAcc('horns') && L.store.powers[0].by === 'Capt. Salsa', 'patch and power kept');
ok(Lad.unlocked(1) && !Lad.unlocked(2) && Lad.next() === 1, 'the next boss did not open');
ok(JSON.parse(game.mem['fightsoccer.legends']).accs.includes('patch'), 'prizes not saved');
App.render();
game.key('Enter');
ok(App.state === 'draft', 'NEXT BOSS by key');
draft();
ok(App.match.boss === 'toro' && App.match.fightStyle === 'moves' && App.cfg.fight === 3, 'second boss: moves, keeping the easy zones');
finish(1, 0);
game.key('Escape');
ok(App.state === 'ladder' && Lad.sel === 2, 'LADDER by key');
back('LADDER after a win');

// Playing a beaten boss again pays nothing.
ok(Lad.fight('salsa'), 'a beaten boss can be played again');
draft();
finish(2, 0);
ok(!Lad.after(App.match).prizes.length, 'prizes twice');
same(prizes(), [2, 2, 2], 'prizes after beating him again');
press('menu');

// The rest of the climb, and the champion's buttons.
for (const id of ['pigeon', 'angel', 'king']) {
  ok(Lad.fight(id), id + ' is locked');
  draft();
  const b = B.find((q) => q.id === id);
  ok(App.match.venueKey === b.venue && App.match.diffKey === (b.level > 1 ? 'hard' : 'normal'), id + ' street and level');
  if (id === 'angel') ok(App.match.duration === 90, 'short match');
  if (id === 'king') ok(App.match.itemKeys.length === 0, 'no power-ups');
  finish(1, 0);
  if (id !== 'king') press('menu');
}
a = Lad.after(App.match);
same(Array.from(a.buttons, (x) => x.label), ['LADDER', 'MENU'], 'buttons after the last boss');
same(plain(L.store.accs), B.map((b) => b.acc), 'all five prizes');
ok(Lad.next() === -1, 'champion');
press('menu');
ok(App.state === 'title', 'MENU after the last boss');
back('the last boss');
open();
App.render();
ok(Lad.sel === 4, 'the champion sees the king');

// Leaving a draft or a match by going to the title.
for (const stage of ['draft', 'match']) {
  own();
  Lad.fight('toro');
  if (stage === 'match') draft();
  App.toTitle();
  back('the title from the ' + stage);
  ok(FS.legendStars.every((s) => !s), 'Legends left behind');
}
// A boss match never leaks its rules into the next crew match.
App.startMatch();
ok(App.match.boss === '' && App.match.diffKey === 'easy', 'the next match kept boss rules');
ok(!Lad.after(App.match), 'a crew match has a boss result');
console.log('the climb, prizes and every way out: checked');

// ------------------------------------------------------------ 4. damaged saves
const BAD = ['{{{', 'null', '7', '[]', '{"beaten":"toro","accs":{},"powers":7,"list":[null,5,{}]}', '{"beaten":["king","nobody",5],"accs":["crown","crown","hat"],"powers":[{"act":"x","name":"<b>"}]}'];
for (const s of BAD) {
  const d = device({ 'fightsoccer.legends': s });
  const DL = d.FS.Ladder;
  DL.open();
  d.FS.App.render();
  d.frames(3);
  d.FS.App.render();
  ok(d.FS.App.state === 'ladder' && DL.unlocked(0) && !DL.unlocked(3), 'damaged save: ' + s);
  ok(DL.fight('salsa'), 'damaged save cannot fight: ' + s);
  d.FS.App.toTitle();
  DL.fuse(() => {});
  d.FS.App.render();
  ok(d.FS.App.state === 'fuse', 'damaged save cannot fuse: ' + s);
}
console.log(BAD.length + ' damaged saves: checked');

// ------------------------------------------------------------------ 5. fusion
function fuser(save) {
  const d = device(save);
  // A stand-in until js/forge.js is here.
  if (!d.FS.Forge) d.FS.Forge = { fuse: (x, y, by) => [1, 2, 3].map((n) => d.FS.Legends.cleanPower(Object.assign({}, x, { fx: y.fx, size: n, name: 'MIX ' + n, by }))) };
  return d;
}
const got = [];
const note = (w) => got.push(w === null ? null : w.name);
for (const save of [undefined, { 'fightsoccer.legends': JSON.stringify({ list: [L.fresh()], powers: [L.fresh().power] }) }]) {
  const d = fuser(save);
  d.FS.Ladder.fuse(note);
  ok(d.FS.Ladder.powers().length < 2, 'fewer than two powers expected');
  d.FS.App.render();
  d.frames(10);
  d.FS.App.tap(640, 650); // GOT IT
  ok(got.pop() === null, 'the friendly message did not hand back null');
}
// The same power on a Legend and in the kept list counts once.
const two = [B[0].legend.power, B[1].legend.power];
const kept = B.slice(1).map((b) => b.legend.power);
const many = Array.from({ length: 20 }, (v, i) => Object.assign({}, two[0], { name: 'SPARE ' + i }));
const d = fuser({ 'fightsoccer.legends': JSON.stringify({ list: [Object.assign({}, L.fresh(), { power: two[1] })], powers: kept.concat(many) }) });
const F = d.FS.Ladder;
same(F.powers().length, 4 + 20, 'own powers, no doubles');
F.fuse(note);
d.frames(10);
d.FS.App.tap(1065, 666); // FUSE with nothing picked
ok(F.fusion().stage === 'pick', 'fused nothing');
d.FS.App.tap(350, 666); // next page
ok(F.fusion().page === 1, 'no second page');
d.FS.App.render();
d.FS.App.tap(90, 666);
d.FS.App.tap(100, 170);
d.FS.App.tap(400, 170);
d.FS.App.tap(700, 170); // a third takes the second's place
same(plain(F.fusion().picks), [0, 2], 'two picks');
d.FS.App.render();
d.FS.App.tap(1065, 666);
ok(F.fusion().stage === 'slam', 'no slam');
for (let i = 0; i < 70; i++) {
  d.frames(1);
  d.FS.App.render();
}
ok(F.fusion().stage === 'choose' && F.fusion().three.length === 3, 'no choice of three');
d.key('ArrowRight');
const want = F.fusion().three[F.fusion().sel].name;
d.key('Enter');
ok(got.pop() === want && d.FS.Legends.store.powers[0].name === want, 'the chosen power was not kept and handed on');
ok(JSON.parse(d.mem['fightsoccer.legends']).powers[0].name === want, 'the fused power was not saved');
// Leaving: from the choice back to the picking, then out.
F.fuse(note);
d.frames(10);
d.key('Enter');
d.key('ArrowRight');
d.key('Enter');
d.key('Enter'); // FUSE, all by keyboard
ok(F.fusion().stage === 'slam', 'no fusing by keyboard: ' + F.fusion().stage);
d.frames(70);
d.key('Escape');
ok(F.fusion().stage === 'pick' && !got.length, 'BACK from the choice');
d.key('Escape');
ok(got.pop() === null, 'leaving did not hand back null');
ok(d.FS.App.state !== 'fuse', 'stuck on the fusion screen');

// A boss is only met on his ladder, and pays up even if you leave at the whistle.
{
  const g = device();
  const { App: A, Legends: Z, Workshop: S, Ladder: Q } = g.FS;
  const toMatch = () => {
    for (let i = 0; i < 3000 && A.state === 'draft'; i++) {
      if (g.FS.Draft.side(A.draft) === 0 && A.draft.hold <= 0) g.FS.Draft.pick(A.draft, g.FS.Draft.any(A.draft));
      g.frames(1);
    }
  };
  Z.store.list = [Z.fresh()];
  S.open();
  S.ladder();
  Q.fight('salsa');
  toMatch();
  A.match.score = [0, 1];
  A.match.endMatch();
  A.match.done = true;
  g.frames(40);
  Q.after(A.match).buttons[1].go(); // LADDER
  g.key('Escape');
  A.cfg.mode = 0;
  A.cfg.stars = 3;
  A.cfg.diff = 0;
  A.state = 'setup';
  A.kick();
  ok(g.FS.starAt(101).n !== 'Capt. Salsa', 'the boss turned up in an ordinary Legends draft');
  toMatch();
  ok(A.match.boss === '', 'an ordinary match counts as a boss match');
  A.toTitle();
  Q.fight('salsa');
  toMatch();
  A.match.score = [2, 0];
  A.match.endMatch();
  g.frames(5);
  A.quitMatch();
  ok(A.state === 'title' && Z.hasAcc('patch') && Z.store.powers.length === 1 && Z.store.beaten.length === 1, 'leaving at the final whistle lost the prizes');
}

// From the creator: the ladder and back, a won power given to a Legend, and a fused one.
{
  const g = device();
  const { App: A, Legends: Z, Workshop: S } = g.FS;
  const won = B[0].legend.power;
  Z.store.list = [Z.fresh()];
  Z.keepPower(plain(won));
  S.open();
  S.ladder();
  g.frames(20);
  ok(A.state === 'ladder', 'the creator does not open the ladder');
  g.key('Escape');
  ok(A.state === 'legends' && S.state.view === 'home', 'BACK on the ladder does not return to the creator: ' + A.state);
  A.tap(120, 596); // EDIT
  A.tap(937, 48); // 3 POWER
  A.tap(830, 122); // MY POWERS
  ok(S.state.tab === 'mine', 'no MY POWERS tab');
  A.render();
  const yes = () => {
    g.frames(20);
    if (S.state.modal) A.tap(500, 456); // yes, take the points
  };
  A.tap(540, 200);
  yes();
  ok(S.state.d.power.name === won.name && Z.left(Z.clean(S.state.d)) >= 0, 'a won power cannot be given to a Legend');
  A.tap(818, 673); // FUSE TWO POWERS
  ok(A.state === 'fuse' && g.FS.Ladder.fusion().list.length === 2, 'the creator does not open fusion');
  g.frames(10);
  for (const x of [100, 480, 1065]) A.tap(x, x > 1000 ? 666 : 170);
  g.frames(70);
  A.tap(640, 650);
  yes();
  ok(A.state === 'legends' && S.state.tab === 'mine' && S.state.d.power.name === Z.store.powers[0].name && Z.store.powers.length === 2, 'the fused power did not reach the Legend');
}
console.log('fusion lists and screens: checked');

// --------------------------------------------- 6. can an ordinary Legend win?
// Both sides are the CPU. The player's side plays at normal, the boss's at his level.
function levels(m) {
  const theirs = m.diff;
  const normal = FS.DIFF.normal;
  const as = (team, fn) => {
    m.diff = team === 0 ? normal : theirs;
    fn();
    m.diff = theirs;
  };
  for (const name of ['speedOf', 'aiOutfield', 'aiKeeper', 'aiPen']) {
    const real = m[name];
    m[name] = function (p, ...rest) {
      let out;
      as(p.team, () => (out = real.call(this, p, ...rest)));
      return out;
    };
  }
  // In a fight, player 0's side aims as well as a normal CPU.
  const round = m.duelRound;
  m.duelRound = function (n) {
    round.call(this, n);
    const f = this.fight;
    [f.a, f.d].forEach((p, i) => {
      if (p.team !== 0) return;
      const g = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * FS.TAU);
      f.sides[i].plan = FS.clamp(f.mid + g * normal.aim, 0.04, f.sweep);
    });
  };
}
function rate(b) {
  let won = 0;
  let us = 0;
  let them = 0;
  let stuck = 0;
  for (let i = 0; i < N; i++) {
    const mine = Object.assign(L.fresh(), { pos: i & 1 ? 'def' : 'fwd' });
    L.enter(mine, b.legend);
    const d = FS.Draft.fresh(false, true);
    while (!FS.Draft.over(d)) {
      d.hold = 0;
      FS.Draft.pick(d, FS.Draft.cpu(d));
    }
    const t = b.tweak;
    const m = new FS.Match({ venue: b.venue, teams: [0, 1], difficulty: FS.UI.DIFFS[b.level], squads: d.squads, duration: FS.UI.LENS[t.len === undefined ? 1 : t.len], items: t.items || FS.ITEM_KEYS, fightStyle: t.fight || 'timing', ending: 'extra' });
    m.halfTime = false;
    levels(m);
    for (let s = 0; !m.done && s < 120 * 900; s++) m.update(1 / 120);
    if (!m.done) stuck++;
    won += m.winner === 0 ? 1 : 0;
    us += m.score[0];
    them += m.score[1];
  }
  L.enter(null, null);
  return { pc: Math.round((won / N) * 100), us: us / N, them: them / N, stuck };
}
Promise.all(rates).then((all) => {
  all.forEach((r, i) => {
    const b = B[i];
    if (!r) return ok(false, b.id + ': his matches crashed');
    ok(!r.stuck, b.id + ': a match never finished');
    console.log(b.legend.n.padEnd(14) + FS.UI.DIFFS[b.level].padEnd(7) + 'an ordinary Legend wins ' + String(r.pc).padStart(3) + '%  (goals ' + r.us.toFixed(1) + ' - ' + r.them.toFixed(1) + ')');
    ok(r.pc > 0 && r.pc <= 85, b.id + ' is ' + (r.pc ? 'a pushover' : 'never beaten'));
  });
  console.log(N + ' matches a boss in ' + Math.round((Date.now() - t0) / 1000) + 's');

  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
});
