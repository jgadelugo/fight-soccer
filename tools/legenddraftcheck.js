'use strict';
// Headless check of the Legends draft, and of who may field a Legend.
// 1. Thousands of paper drafts with every mix of Legend positions and prices.
// 2. pack/unpack round trips, and messages a hostile device might send.
// 3. The whole game loaded twice with no real screen, a pretend PeerJS wiring
//    the two together: host and guest must end up with the same squads and the
//    same Legends, in a first match and in rematches.
// 4. CPU matches with Legends in the squads.
//   node tools/legenddraftcheck.js [matches]
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const SCRIPTS = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<script src="[^"]+"/g).map((s) => s.slice(13, -1).split('?')[0]);
const CODE = SCRIPTS.map((f) => new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }));
const N = Number(process.argv[2]) || 24;

let bad = 0;
const fail = (why) => {
  if (bad++ < 15) console.log('  FAIL ' + why);
};
const ok = (yes, what) => yes || fail(what);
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

const peers = {};
const wires = []; // messages and events waiting to arrive
const timers = [];
let clock = 0;
const later = (fn) => wires.push(fn);

function device(save) {
  const mem = Object.assign({}, save);
  const el = () => ({ style: {}, dataset: {}, width: 1280, height: 720, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, getContext: () => blank(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), appendChild() {}, setAttribute() {}, querySelectorAll: () => [] });
  const w = {
    console,
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    requestAnimationFrame() {},
    setTimeout: (fn, ms) => (timers.push([clock + (ms || 0), fn]), 0),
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
  w.JSON = vm.runInContext('JSON', w); // so the check can make things of the device's own

  class Peer {
    constructor(id) {
      this.id = id || 'joiner';
      this.fns = {};
      peers[this.id] = this;
      later(() => this.fire('open'));
    }
    on(e, fn) {
      this.fns[e] = fn;
    }
    fire(e, x) {
      if (this.fns[e]) this.fns[e](x);
    }
    connect(id) {
      const a = conn();
      const b = conn();
      a.other = b;
      b.other = a;
      b.read = w.JSON.parse; // messages arrive as the receiver's own objects
      later(() => {
        const host = peers[id];
        a.read = host.read;
        a.open = b.open = true;
        host.fire('connection', a);
        later(() => {
          a.fire('open');
          b.fire('open');
        });
      });
      return b;
    }
    destroy() {
      this.destroyed = true;
    }
  }
  function conn() {
    return {
      open: false,
      fns: {},
      on(e, fn) {
        this.fns[e] = fn;
      },
      fire(e, x) {
        if (this.fns[e]) this.fns[e](x);
      },
      // a.send goes to a's other end.
      send(msg) {
        const wire = JSON.stringify(msg);
        later(() => this.other.fire('data', this.other.read(wire)));
      },
      close() {
        this.open = false;
        later(() => this.other.fire('close'));
      },
    };
  }
  Peer.prototype.read = w.JSON.parse;
  w.Peer = Peer;
  for (const c of CODE) c.runInContext(w);
  return w;
}

// Delivers everything on its way, then draws a frame on each device.
function frames(n, ...devs) {
  for (let i = 0; i < n; i++) {
    clock += 1000 / 30;
    for (const w of wires.splice(0)) w();
    for (let k = timers.length - 1; k >= 0; k--) if (timers[k][0] <= clock) timers.splice(k, 1)[0][1]();
    for (const d of devs) d.FS.App.tick(1 / 30, clock);
  }
}
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const tap = (d, x, y) => d.FS.App.tap(x, y);
const press = (d, name) => {
  const b = d.FS.UI.BTN[name];
  tap(d, b[0] + b[2] / 2, b[1] + b[3] / 2);
};
function row(d, name) {
  const r = d.FS.UI.ROW;
  tap(d, r.x + r.w - 40, r.y + d.FS.UI.ROWS.indexOf(name) * r.gap + r.h / 2);
}
const players = (d, to) => {
  for (let i = 0; i < 4 && d.FS.App.cfg.stars !== to; i++) row(d, 'stars');
};
// Picks a star that fits, by tapping his card, on whichever device's turn it is.
function pickOne(devs) {
  for (const d of devs) {
    const A = d.FS.App;
    const D = d.FS.Draft;
    if (A.state !== 'draft' || !A.draftView().mine.includes(D.side(A.draft)) || A.draft.hold > 0) continue;
    const can = d.FS.STARS.map((s, i) => i).filter((i) => D.can(A.draft, i));
    if (!can.length) {
      if (D.side(A.draft) >= 0) fail('nobody to pick at turn ' + A.draft.turn);
      return;
    }
    const i = can[Math.floor(Math.random() * can.length)];
    const at = [24 + (i % 9) * 108 + 50, 98 + Math.floor(i / 9) * 222 + 100];
    tap(d, at[0], at[1]);
    if (A.draft && A.state === 'draft' && D.can(A.draft, i)) tap(d, at[0], at[1]);
    return;
  }
}
// Until every device is in the match.
function draftThrough(devs, look) {
  for (let i = 0; i < 1500 && devs.some((d) => d.FS.App.state === 'draft'); i++) {
    frames(1, ...devs);
    if (i % 10 === 0) pickOne(devs);
    if (look && devs.every((d) => d.FS.App.state === 'draft')) look();
  }
  frames(3, ...devs);
  devs.forEach((d, k) => ok(d.FS.App.state === 'match', 'device ' + k + ' never reached the match: ' + d.FS.App.state));
}
const lineUp = (d) => plain(d.FS.App.match.players.map((p) => [p.name, p.role, p.num, p.look.skin, p.look.hair, p.look.hc, p.look.acc, p.look.legend ? p.look.sig.name : '', p.look.stats]));
const legendNames = (d) => d.FS.App.match.players.filter((p) => p.look.legend).map((p) => p.team + ':' + p.name);

function saved(names) {
  const x = device({});
  const L = x.FS.Legends;
  const list = names.map(([n, pos, act], i) => {
    const power = L.cleanPower({ act, fx: 'knock', size: 2, cost: 'none', name: n + ' MOVE', icon: '🔥' });
    return L.clean({ n, pos, num: 20 + i, look: { hair: 'afro', acc: 'shades' }, stats: L.build('engine', power), power });
  });
  return { 'fightsoccer.legends': JSON.stringify({ list, cur: 0 }) };
}

// -------------------------------------------------------------- 1. paper drafts
const g = device({});
const FS = g.FS;
const L = FS.Legends;
const D = FS.Draft;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = () => {
  const power = L.cleanPower({ act: pick(Object.keys(L.ACTS)), fx: pick(Object.keys(L.FX)), size: pick([1, 2, 3]), cost: pick(Object.keys(L.COSTS)) });
  const stats = {};
  for (const s of L.STATS) stats[s] = 60 + Math.floor(Math.random() * 40);
  return L.clean({ pos: pick(['def', 'fwd']), stats, power });
};
for (const r of FS.Rivals) {
  same(L.clean(r), r, 'rival ' + r.n + ' changes when checked');
  ok(L.left(r) === 0, 'rival ' + r.n + ' does not spend the budget: ' + L.left(r));
}
ok(FS.Rivals.length === 6 && new Set(FS.Rivals.map((r) => r.power.act)).size >= 5, 'six rivals with varied powers');

const mixes = {};
for (let i = 0; i < 9000; i++) {
  const mode = i % 3; // 0 legends, 1 star, 2 cash
  const two = [rnd(), rnd()];
  L.enter(two[0], two[1]);
  const d = D.fresh(mode === 2, mode === 0);
  const sides = [];
  while (!D.over(d)) {
    d.hold = 0;
    const can = FS.STARS.map((s, k) => k).filter((k) => D.can(d, k));
    if (!can.length) {
      fail('stuck in mode ' + mode + ' at turn ' + d.turn);
      break;
    }
    ok(!D.can(d, 100) && !D.can(d, 101), 'a Legend could be picked from the pool');
    sides.push(D.side(d));
    D.pick(d, pick(can));
  }
  ok(FS.squadsOk(d.squads) && D.squadsFit(d.squads, mode === 0), 'bad squads in mode ' + mode + ': ' + JSON.stringify(d.squads));
  if (mode === 0) {
    mixes[two[0].pos + two[1].pos] = 1;
    same(plain(sides), [1, 0, 0, 1, 1, 0], 'pick order');
    ok(d.cash === 0, 'a Legends draft has no money');
    ok(!D.squadsFit(d.squads, false), 'Legends slipped into a plain draft');
  } else {
    if (mode === 2) ok(D.money(d, 0) >= 0 && D.money(d, 1) >= 0, 'overspent');
    ok(!D.squadsFit(d.squads, true), 'a plain squad passed as a Legends squad');
  }
}
ok(Object.keys(mixes).length === 4, 'not every mix of Legend positions was drafted');
console.log('paper drafts: 3000 Legends (' + Object.keys(mixes).join(' ') + '), 3000 star, 3000 cash');

// --------------------------------------------------- 2. pack, unpack, hostility
L.enter(Object.assign(rnd(), { pos: 'def' }), Object.assign(rnd(), { pos: 'fwd' }));
const wire = (d) => g.JSON.parse(JSON.stringify(D.pack(d)));
for (const lg of [true, false]) {
  const d = D.fresh(!lg, lg);
  let got = null;
  for (;;) {
    got = D.unpack(got, wire(d), lg);
    ok(!!got, 'a good draft was refused');
    if (!got) break;
    for (const k of ['turn', 'squads', 'cash', 'legends', 'last']) same(got[k], d[k], 'round trip ' + k);
    ok(Math.abs(got.hold - d.hold) < 0.01, 'round trip hold');
    if (D.over(d)) break;
    d.hold = 0;
    D.pick(d, D.any(d));
  }
  ok(D.unpack(null, wire(d), !lg) === null, 'a ' + (lg ? 'Legends' : 'plain') + ' draft was taken in the wrong mode');
}
const good = () => wire(D.fresh(false, true));
const hostile = [
  (o) => (o.sq[0] = [null, null, null, null]), // no Legend
  (o) => (o.sq[0] = [null, 101, null, null]), // the other team's
  (o) => (o.sq[0] = [100, null, null, null]), // in goal
  (o) => (o.sq[0] = [null, 100, 100, null]),
  (o) => (o.sq[0][0] = 102),
  (o) => (o.sq[0][0] = '__proto__'),
  (o) => (o.sq[0][0] = '0'),
  (o) => (o.sq[0][0] = 1.5),
  (o) => (o.sq[0][0] = 99),
  (o) => (o.sq[0][0] = 100.5),
  (o) => (o.sq[1] = null),
  (o) => (o.sq = 'x'),
  (o) => (o.turn = '1'),
  (o) => (o.lg = 0),
];
hostile.forEach((spoil, i) => {
  const o = good();
  spoil(o);
  ok(D.unpack(null, o, true) === null, 'hostile draft ' + i + ' was taken');
});
const junk = [null, undefined, -1, 0, 5, 99, 100, 101, 102, 1e99, '100', '__proto__', 'length', [], {}, true, [null, null, null, null]];
for (let i = 0; i < 20000; i++) {
  const lg = i % 2 === 0;
  const o = wire(D.fresh(false, lg));
  for (let k = 0; k < 3; k++) {
    const where = pick([o, o.sq, o.sq && o.sq[0], o.sq && o.sq[1]]);
    if (where && typeof where === 'object') where[pick(Object.keys(where).concat('last'))] = pick([pick(junk), [pick(junk), pick(junk)]]);
  }
  try {
    const d = D.unpack(null, o, lg);
    if (!d) continue;
    ok(d.turn >= 0 && d.turn <= 8, 'turn out of range');
    ok(d.squads.every((s) => s.every((v) => v === null || (Number.isInteger(v) && FS.starAt(v)))), 'nonsense in a squad: ' + JSON.stringify(d.squads));
    if (!lg) ok(d.squads.every((s) => s.every((v) => v === null || v < 100)), 'a Legend in a plain draft');
    if (d.last) ok((d.last[0] === 0 || d.last[0] === 1) && !!FS.STARS[d.last[1]], 'bad last pick');
  } catch (e) {
    fail('unpack threw: ' + e.message);
  }
}
L.enter(null, null);
console.log('messages: round trips, ' + hostile.length + ' hostile drafts and 20000 scrambled ones');

// ------------------------------------------------------------ 3. two devices
const host = device(saved([['Abuela', 'def', 'throw']]));
const guest = device(saved([['Kid Rocket', 'fwd', 'dash']]));
const both = [host, guest];
const H = host.FS.App;
const G = guest.FS.App;

press(host, 'online');
press(host, 'host');
frames(5, ...both);
press(guest, 'online');
press(guest, 'join');
for (const ch of host.FS.Net.code) {
  const p = guest.FS.UI.PAD;
  const i = p.keys.indexOf(ch);
  tap(guest, p.x + (i % 5) * (p.w + p.gap) + 90, p.y + Math.floor(i / 5) * (p.h + p.gap) + 56);
}
frames(20, ...both);
ok(H.state === 'setup' && G.state === 'setup', 'no connection: ' + H.state + ' ' + G.state);

H.cfg.len = 0;
H.cfg.end = 3; // a tie stays a draw
players(host, 3);
frames(5, ...both);
ok(G.cfg.stars === 3, 'the guest was not told it is a Legends draft');
same(plain(G.preview().map((l) => l.n)), ['Abuela', 'Kid Rocket'], 'guest setup screen');
same(plain(H.preview().map((l) => l.n)), ['Abuela', 'Kid Rocket'], 'host setup screen');

function match(label, names) {
  let looked = 0;
  draftThrough(both, () => {
    if (looked++ % 40) return;
    same(plain(G.draft.squads.map((s) => s.length)), [4, 4], label + ': squads');
    same(plain(G.draft.squads[0].filter((v) => v > 99)), [100], label + ': guest sees the host Legend');
  });
  if (H.state !== 'match' || G.state !== 'match') return;
  same(lineUp(host), lineUp(guest), label + ': the two line-ups');
  same(legendNames(host), names.map((n, t) => t + ':' + n), label + ': who plays');
  same(legendNames(guest), names.map((n, t) => t + ':' + n), label + ': who plays on the guest');
  for (let i = 0; i < 30 * 400 && !(H.state === 'result' && G.state === 'result'); i++) {
    if (H.state === 'match') H.match.skipReplay();
    frames(1, ...both);
  }
  ok(H.state === 'result' && G.state === 'result', label + ': no full time: ' + H.state + ' ' + G.state);
  same(plain(H.match.score), plain(G.match.score), label + ': score');
  console.log('two devices, ' + label + ': ' + names.join(' v ') + ', ' + H.match.score.join('-'));
}

press(host, 'kick');
frames(10, ...both);
ok(H.state === 'draft' && G.state === 'draft', 'the draft did not open on both');
match('first match', ['Abuela', 'Kid Rocket']);

// The guest swaps their Legend, then asks for a rematch.
const nl = guest.FS.Legends;
nl.store.list = [nl.clean(Object.assign(nl.fresh(), { n: 'Second One', pos: 'def' }))];
frames(30, ...both); // the result screen takes taps after a moment
press(guest, 'rematch');
frames(10, ...both);
match('rematch', ['Abuela', 'Second One']);

// Rubbish instead of a code: the guest gets the rookie, on both devices.
for (const rubbish of ['nonsense', 12345, null, 'A'.repeat(5000)]) guest.FS.Net.send({ t: 'legend', c: rubbish });
guest.FS.Net.send({ t: 'legend' });
frames(10, ...both);
ok(H.theirs === '', 'rubbish was kept');
frames(30, ...both);
press(host, 'rematch');
frames(10, ...both);
match('rematch after rubbish', ['Abuela', 'Rookie']);

// A guest cannot slip a Legend into a plain draft or a crew match.
frames(30, ...both);
press(host, 'menu');
frames(20, ...both);
ok(H.state === 'title' && G.state === 'online', 'leaving: ' + H.state + ' ' + G.state);
ok(host.FS.legendStars.every((s) => !s), 'the host kept Legends after leaving');
ok(guest.FS.legendStars.every((s) => !s), 'the guest kept Legends after the host left');

// Plain drafts and crew matches, one device.
const solo = device(saved([['Abuela', 'def', 'throw'], ['Tito', 'fwd', 'blast']]));
const S = solo.FS.App;
const noLegend = (what) => {
  ok(solo.FS.legendStars.every((s) => !s), what + ': Legends still entered');
  if (S.match) ok(S.match.players.every((p) => !p.look.legend), what + ': a Legend on the pitch');
};
tap(solo, 640, 300);
ok(S.state === 'setup', 'no setup screen');
for (const [stars, what] of [[0, 'crews'], [1, 'star draft'], [2, 'cash draft']]) {
  // A Legends match first, so anything left over would show.
  S.cfg.mode = 0;
  players(solo, 3);
  press(solo, 'kick');
  draftThrough([solo]);
  S.toTitle();
  tap(solo, 640, 300);
  players(solo, stars);
  press(solo, 'kick');
  if (stars) {
    ok(S.draft.cash === (stars === 2 ? 100 : 0) && !S.draft.legends, what + ': wrong draft');
    draftThrough([solo]);
  }
  frames(3, solo);
  noLegend(what);
  S.startMatch(null, [[0, 100, 7, 8], [1, 101, 9, 10]]);
  noLegend(what + ' with a Legend number');
  S.toTitle();
  tap(solo, 640, 300);
}
// Against the CPU, two on a keyboard, and the boss ladder's way in.
players(solo, 3);
press(solo, 'kick');
draftThrough([solo]);
const cpuFoe = S.match.players.filter((p) => p.look.legend && p.team === 1)[0];
ok(cpuFoe && solo.FS.Rivals.some((r) => r.n === cpuFoe.name), 'the CPU did not bring a rival');
const before = S.match;
S.match.done = true;
frames(30, solo);
press(solo, 'rematch');
draftThrough([solo]);
ok(S.match !== before && S.match.players.some((p) => p.name === cpuFoe.name && p.team === 1), 'the rival changed on a rematch');
S.toTitle();
tap(solo, 640, 300);
S.cfg.mode = 1;
press(solo, 'kick');
draftThrough([solo]);
same(legendNames(solo), ['0:Abuela', '1:Tito'], 'two on one keyboard');
S.toTitle();
let backed = 0;
const boss = solo.JSON.parse(JSON.stringify(Object.assign({}, FS.Rivals[1], { n: 'Big Boss' })));
S.legendDraft(boss, { boss: 'b1', back: () => backed++ });
ok(S.state === 'draft' && S.cfg.stars === 3 && S.cfg.mode === 0, 'legendDraft did not open a draft');
frames(20, solo);
tap(solo, 360, 45); // BACK
ok(backed === 1, 'BACK did not call back');
noLegend('after leaving a draft');
S.legendDraft(boss, { boss: 'b1' });
draftThrough([solo]);
same(legendNames(solo), ['0:Abuela', '1:Big Boss'], 'legendDraft');
ok(S.match.boss === 'b1', 'the match does not know its boss');
ok(solo.FS.UI.PLAYERS.length === 3 && !solo.FS.UI.PLAYERS.some((s) => /LEGEND/.test(s)), 'the family room, which cycles UI.PLAYERS, could pick Legends');
console.log('one device: crews, star and cash drafts stay free of Legends; CPU, keyboard and legendDraft work');

// ------------------------------------------------------ 4. matches with Legends
let goals = 0;
for (let i = 0; i < N; i++) {
  const two = [i % 3 ? FS.Rivals[i % 6] : rnd(), i % 2 ? FS.Rivals[(i + 3) % 6] : rnd()];
  two[0] = Object.assign({}, two[0], { pos: i & 1 ? 'def' : 'fwd' });
  two[1] = Object.assign({}, two[1], { pos: i & 2 ? 'def' : 'fwd' });
  L.enter(two[0], two[1]);
  const d = D.fresh(false, true);
  while (!D.over(d)) {
    d.hold = 0;
    D.pick(d, D.any(d));
  }
  const m = new FS.Match({ venue: FS.VENUE_ORDER[i % 3], teams: [i % 6, (i + 1) % 6], attract: true, squads: d.squads, duration: 90, ending: ['pens', 'extra', 'golden'][i % 3] });
  let steps = 0;
  while (!m.done && steps++ < 120 * 900) {
    m.update(1 / 120);
    if (steps % 60 === 0 && !Number.isFinite(m.ball.x + m.ball.z + m.players.reduce((a, p) => a + p.x + p.y, 0))) {
      fail('NaN in a match');
      break;
    }
    if (steps % 600 === 0) FS.Render.match(blank(), m, {});
  }
  ok(m.done, 'a match with Legends never finished');
  ok(m.players.filter((p) => p.look.legend).length === 2, 'a Legend went missing');
  goals += m.score[0] + m.score[1];
}
L.enter(null, null);
console.log(N + ' CPU matches with Legends: ' + (goals / N).toFixed(1) + ' goals a match');

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
