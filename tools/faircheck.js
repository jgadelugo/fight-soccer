'use strict';
// Headless check of the fairness contract, rules 1 to 6 of
// docs/legends/wave-4c-multiplayer.md: one budget for everybody, a career's age counts
// for nothing, copies only, and the same star on both sides.
// 1. The designs of tools/fairfixture.js and thousands of made-up and broken ones,
//    converted again and again in any order.
// 2. A fresh design and a veteran's, share codes, and the drafts.
// 3. Two devices playing each other (tools/peerkit.js), and Level Field crews.
// 4. A game broken on purpose, to see that this check notices.
//   node tools/faircheck.js [designs]
const game = require('./headless.js');
const peerkit = require('./peerkit.js');

const N = Number(process.argv[2]) || 4000;
let bad = 0;
function ok(yes, what) {
  if (!yes && bad++ < 25) console.log('  FAIL ' + what);
}
const text = (v) => JSON.stringify(v);
const same = (a, b, what) => ok(text(a) === text(b), what + ': ' + text(a) + ' / ' + text(b));

let seed = 4;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.getOwnPropertyNames(o)) {
      const q = Object.getOwnPropertyDescriptor(o, k);
      if ('value' in q) deepFreeze(q.value);
    }
  }
  return o;
};

const w = game({ store: {} });
const FS = w.FS;
const L = FS.Legends;
const D = FS.Draft;
const R = FS.CareerRules;
const fx = require('./fairfixture.js')(FS);

// ------------------------------------------------------------- what is allowed
const KEYS = ['n', 'num', 'pos', 'look', 'stats', 'perk', 'power', 'voice', 'cel', 'lid', 'rk'];
const total = (l) => L.statPts(l.stats) + L.powerPts(l.power);
// Why this is not a legal design, or ''.
function wrong(l, F) {
  const K = (F || FS).Legends;
  if (!l || !l.stats || !l.power || !l.look) return 'no design';
  if (!Object.keys(l).every((k) => KEYS.includes(k))) return 'keys ' + Object.keys(l);
  if (Object.keys(l.stats).join() !== K.STATS.join()) return 'ratings ' + Object.keys(l.stats);
  if (!K.STATS.every((s) => Number.isInteger(l.stats[s]) && l.stats[s] >= K.LOW && l.stats[s] <= K.HIGH)) return 'rating out of range ' + text(l.stats);
  const p = l.power;
  if (!K.ACTS[p.act] || !K.FX[p.fx] || !K.COSTS[p.cost] || ![1, 2, 3].includes(p.size) || (K.COSTS[p.cost].shot && p.act !== 'shot')) return 'power ' + text(p);
  if (K.powerPts(p) > K.MAX_POWER) return 'power points ' + K.powerPts(p);
  if (!K.PERKS[l.perk] || (l.pos !== 'fwd' && l.pos !== 'def') || !K.HAIRS.includes(l.look.hair) || !K.ACCS[l.look.acc]) return 'not on a list ' + text([l.perk, l.pos, l.look]);
  if (!Number.isInteger(l.num) || l.num < 1 || l.num > 99 || !Number.isInteger(l.look.skin) || !FS.SKIN[l.look.skin]) return 'number or skin';
  if (![p.color, l.look.hc, l.look.ac].every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c))) return 'a colour';
  if (Array.from(l.n).length > 12 || Array.from(p.name).length > 18 || Array.from(p.shout).length > 16 || Array.from(p.by).length > 12) return 'text too long ' + text([l.n, p.name, p.shout, p.by]);
  if ([l.n, p.name, p.shout, p.by].some((s) => s && FS.Words.bad(s))) return 'a word that may not be shown ' + text([l.n, p.name, p.shout, p.by]);
  if (l.rk !== undefined && !(l.rk === 1 && R.legal(l.stats))) return 'not a legal rookie ' + text(l.stats);
  if ((l.rk ? L.statPts(l.stats) : total(l)) > (l.rk ? R.POINTS : K.BUDGET)) return 'over budget ' + total(l);
  return '';
}
const unlid = (l) => {
  const o = Object.assign({}, l);
  delete o.lid; // who he is stays on this device: a link does not carry it
  return o;
};

// ------------------------------------------------------------- 1. made-up and broken
const BIG = 'ß'.repeat(40);
const words = () => pick(['Tía Chancla', 'ß', 'aß', BIG, 'x'.repeat(5000), 'e\u0001\u0301 cafe', 'ŉǰΐﬃ', '\u{20000}'.repeat(30), '<img src=x>', '  a   b  ', '', 'İıǅ', '\ud800', 'Fußball']);
const junk = () => pick([null, undefined, NaN, Infinity, -Infinity, -0, 0, 1, 3, 3.5, 80, 99, 1e308, -5, '', '99', 'x', 'shot', '__proto__', 'constructor', 'length', 'toString', '#fff', '#ff0000', '#FF00AA', true, false, [], ['#ffffff'], ['shot'], {}, { toString: 1 }, { valueOf: null }, words]);
const value = () => {
  const v = junk();
  return v === words ? words() : v;
};
const some = (good) => (rnd() < 0.55 ? pick(good) : value());
const maybe = (o) => {
  for (const k of Object.keys(o)) if (rnd() < 0.12) delete o[k];
  return o;
};
const rating = () => pick([60, 65, 72, 75, 79, 80, 92, 99, 99, 99, value(), value()]);
function wild() {
  const o = maybe({
    n: rnd() < 0.5 ? words() : value(),
    num: some([1, 10, 99]),
    pos: some(['fwd', 'def']),
    perk: some(Object.keys(L.PERKS)),
    voice: some(L.VOICES),
    cel: some(L.VOICES),
    lid: some(['kabc1234']),
    rk: pick([1, 1, undefined, undefined, 0, 2, -1, '1', true, NaN, [1], {}]),
    look: rnd() < 0.1 ? value() : maybe({ skin: some([0, 1, 5]), hair: some(L.HAIRS), hc: some(L.HAIR_COLORS), beard: some(['', '#111111']), stache: some([true, false]), acc: some(Object.keys(L.ACCS)), ac: some(L.COLORS) }),
    stats: rnd() < 0.1 ? value() : maybe({ spd: rating(), sho: rating(), pas: rating(), skl: rating(), str: rating() }),
    power: rnd() < 0.1 ? value() : maybe({ act: some(Object.keys(L.ACTS)), fx: some(Object.keys(L.FX)), size: some([1, 2, 3, 3]), cost: some(Object.keys(L.COSTS)), name: words(), shout: words(), color: some(L.COLORS), icon: pick(['⭐', '🩴', '👨‍👩‍👧', 'A', value()]), by: words() }),
    xp: value(),
    level: 10,
    picks: [{ l: 2, id: 'sho' }],
    budget: 999,
    ovr: 99,
  });
  const how = rnd();
  // Keys that a plain object has without saying so, and values that are only read.
  if (how < 0.04) return Object.create(o);
  if (how < 0.08) return Object.assign(JSON.parse('{"__proto__":{"rk":1,"stats":{"spd":999}},"constructor":{"n":"x"},"prototype":1}'), o);
  if (how < 0.12) {
    const g = {};
    for (const k of Object.keys(o)) Object.defineProperty(g, k, { enumerable: true, get: () => o[k] });
    return g;
  }
  return o;
}

// Every way there is to turn one design into another.
const trip = (l) => L.fromCode(L.toCode(l));
const WAYS = {
  clean: (l) => L.clean(l),
  full: (l) => L.full(l),
  rookie: (l) => L.toRookie(l),
  code: trip,
  // A small power may cost more than a big one with a drawback, so it is checked again,
  // as everything that goes into a match is.
  basic: (l) => L.clean(Object.assign({}, l, { power: L.basic(l.power) })),
  json: (l) => JSON.parse(JSON.stringify(l)),
};
const starsBefore = text(FS.STARS);
let chains = 0;
function everyWay(o, name) {
  const first = L.clean(o);
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return ok(first === null && L.full(o) === null && L.toRookie(o) === null, name + ': not a design, and one came out');
  ok(!wrong(first), name + ' clean: ' + wrong(first));
  const whole = L.full(o);
  ok(!wrong(whole) && whole.rk === undefined, name + ' full: ' + wrong(whole));
  if (first.rk) ok(total(whole) === L.BUDGET, name + ': a rookie gets ' + total(whole));
  same(L.clean(deepFreeze(first)), first, name + ' checked twice');
  same(L.full(deepFreeze(whole)), whole, name + ' full twice');
  same(trip(first), unlid(first), name + ' code and back');
  same(L.full(trip(first)), unlid(whole), name + ' full after a code');
  const small = L.basic(first.power);
  same(L.basic(deepFreeze(small)), small, name + ' the small power twice');
  let l = first;
  const path = [];
  for (let i = 0; i < 8; i++) {
    const way = pick(Object.keys(WAYS));
    path.push(way);
    l = WAYS[way](deepFreeze(l));
    chains++;
    const why = wrong(l);
    if (why) return ok(false, name + ' after ' + path.join(' > ') + ': ' + why);
  }
}
for (const [name, o] of Object.entries(fx.designs())) {
  const before = text(o);
  everyWay(deepFreeze(o), name);
  ok(text(o) === before, name + ' was changed');
}
for (let i = 0; i < N; i++) {
  const o = wild();
  const before = text(o);
  everyWay(deepFreeze(o), 'design ' + i);
  ok(text(o) === before, 'design ' + i + ' was changed');
}
for (const o of [null, undefined, 1, 'x', [], true]) everyWay(o, 'nothing ' + text(o));
ok(text(FS.STARS) === starsBefore, 'FS.STARS was changed');
console.log('  ' + N + ' broken designs and the fixtures, ' + chains + ' conversions in any order: inside the limits');

// ------------------------------------------------------------- 2. young and old
const made = fx.designs();
for (const n of fx.full) ok(total(L.full(made[n])) === L.BUDGET, n + ' is worth ' + total(L.full(made[n])));
for (const n of Object.keys(made)) ok(total(L.full(made[n])) <= L.BUDGET, n + ' is worth more than anybody');
for (const n of fx.legal) same(L.clean(made[n]).stats, made[n].stats, n + ' is left as he is');
ok(total(L.full(made.thrifty)) === 390 + L.powerPts(L.full(made.thrifty).power), 'points left over are not given out');
const carried = L.full(made.stowaway);
ok(!wrong(carried) && ['xp', 'level', 'picks', 'career', 'budget', 'ovr'].every((k) => !(k in carried)), 'something was carried in: ' + Object.keys(carried));
ok(!/1080|999|kabc1234/.test(L.toCode(L.clean(made.stowaway))) && L.toCode(L.clean(made.stowaway)).length < 600, 'a link carries what it should not');

// Every power there is, for both sets of rules.
let powers = 0;
let most = 0;
const shrunk = [];
for (const act of Object.keys(L.ACTS))
  for (const fxk of Object.keys(L.FX))
    for (const size of [1, 2, 3])
      for (const cost of Object.keys(L.COSTS)) {
        const power = L.cleanPower({ act, fx: fxk, size, cost });
        if (power.size !== size) shrunk.push(act + fxk + size + cost);
        const young = L.full({ rk: 1, stats: R.PRESETS.striker.stats, power });
        same(young.power, L.full({ stats: R.PRESETS.striker.stats, power }).power, 'the same power for both');
        ok(total(young) === L.BUDGET && !wrong(young), 'a rookie with ' + text(power) + ' gets ' + total(young));
        for (const kind of L.BUILDS) {
          const old = L.full({ stats: L.build(kind, power), power });
          ok(total(old) === L.BUDGET && !wrong(old), kind + ' with ' + text(power) + ' gets ' + total(old));
          most = Math.max(most, ...Object.values(old.stats));
        }
        most = Math.max(most, ...Object.values(young.stats));
        powers++;
      }
// The best single rating a rookie can end with, against what the creator allows.
let youngest = 0;
for (const p of Object.values(R.PRESETS)) youngest = Math.max(youngest, ...Object.values(L.full({ rk: 1, stats: p.stats, power: { act: 'blast', fx: 'push', cost: 'tired' } }).stats));
ok(youngest < L.HIGH, 'a rookie reaches ' + youngest);
console.log('  ' + powers + ' powers (' + shrunk.length + ' made smaller, for both alike): a rookie and each ready build come to ' + L.BUDGET);
console.log('  best rating: a rookie ' + youngest + ', a shaped veteran design ' + L.HIGH);

// ------------------------------------------------------------- share codes
const pack = (a) => Buffer.from(JSON.stringify(a)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// As the first game wrote them: eight things, with nothing about rookies or voices.
const old = (stats, power, more) => pack([1, 'Old Link', 9, 'fwd', [2, 'bun', '#111111', '', 0, 'none', '#ffd60a'], stats, 'power', power].concat(more || []));
const hot = ['wave', 'freeze', 3, 'none', 'HOT SOUP', 'SLURP!', '#ff7a1f', '🥣', ''];
for (const [what, code] of [['all 99', old([99, 99, 99, 99, 99], hot)], ['a rookie with all 99', old([99, 99, 99, 99, 99], hot, [1])], ['wild', old(['99', null, 1e999, -1, {}], ['__proto__', 'constructor', 9, 'free', {}, [], ['#fff'], 7, null])], ['a colour in a list', old([80, 80, 80, 80, 80], ['blast', 'push', 1, 'none', 'A', 'B', ['#ffffff'], '⭐', ''])]]) {
  const l = L.fromCode(code);
  ok(l && !wrong(l) && !wrong(L.full(l)), 'an old link, ' + what + ': ' + (l ? wrong(l) : 'refused'));
}
same(L.full(L.fromCode(old([80, 92, 80, 90, 84], ['shot', 'knock', 2, 'none', 'N', 'S', '#ffffff', '⭐', '']))).stats, made.veteran.stats, 'a legal old link keeps its ratings');
for (const code of [null, 5, '', 'x', 'x'.repeat(1501), pack([2]), pack({}), pack([1, 1, 1, 1, 1, 1, 1, 1])]) ok(L.fromCode(code) === null, 'a broken code was taken: ' + text(code).slice(0, 40));
const far = '\u{20000}';
const longest = L.toRookie({ n: far.repeat(12), num: 99, pos: 'def', look: { skin: 5, hair: 'mohawk', hc: '#d43b2a', beard: '#2b1a0e', stache: true, acc: 'shades' }, perk: 'tough', voice: 'showman', cel: 'warrior', power: { act: 'throw', fx: 'freeze', size: 3, cost: 'dizzy', name: far.repeat(18), shout: far.repeat(16), icon: '🕵🏽‍♂️', by: far.repeat(12) } });
same(trip(longest), longest, 'the longest design there can be fits in a link');
ok(L.clean({ power: { name: 'aß', shout: 'Fußball' } }).power.shout === 'FUSSBALL', 'ß in a shout');

// ------------------------------------------------------------- the drafts
// Whatever Legends are still about, a plain draft never takes one.
L.enter(made.veteran, made.rookie);
let drafts = 0;
for (let i = 0; i < 400; i++) {
  const cash = i % 2 === 1;
  const d = D.fresh(cash, false);
  while (!D.over(d)) {
    d.hold = 0;
    if (!(i % 4 < 2 ? D.pick(d, D.cpu(d)) : D.pick(d, D.any(d)))) break;
  }
  ok(D.over(d) && D.squadsFit(d.squads, false) && d.squads.every((s) => s.every((v) => v < FS.LEGEND)), 'a plain draft: ' + text(d.squads));
  if (cash) ok(D.money(d, 0) >= 0 && D.money(d, 1) >= 0, 'overspent');
  const lg = D.fresh(cash, true);
  while (!D.over(lg)) {
    lg.hold = 0;
    if (!D.pick(lg, D.any(lg))) break;
  }
  ok(D.over(lg) && !lg.cash && D.squadsFit(lg.squads, true) && lg.squads.every((s, t) => s.filter((v) => v >= FS.LEGEND).join() === String(FS.LEGEND + t)), 'a Legends draft: ' + text(lg.squads));
  drafts += 2;
}
const plain = [[0, 3, 7, 8], [1, 4, 9, 10]];
const fit = D.fresh(false, true);
while (!D.over(fit)) {
  fit.hold = 0;
  D.pick(fit, D.any(fit));
}
const legends = fit.squads;
ok(D.squadsFit(plain, false) && D.squadsFit(legends, true), 'good squads were refused');
const swap = (q, t, i, v) => q.map((s, k) => s.map((o, n) => (k === t && n === i ? v : o)));
const at = legends[0].indexOf(FS.LEGEND);
const badSquads = [
  [plain, true],
  [legends, false],
  [swap(legends, 0, at, FS.LEGEND + 1), true],
  [swap(legends, 0, at, FS.LEGEND + 2), true],
  [swap(plain, 0, 1, FS.LEGEND), false],
  [swap(plain, 0, 1, 4), false], // the same star twice
  [swap(plain, 0, 1, '3'), false],
  [swap(plain, 0, 1, 3.5), false],
  [swap(plain, 0, 1, -1), false],
  [swap(plain, 0, 1, 'length'), false],
  [swap(plain, 0, 1, null), false],
  [[[0, 3, 7], [1, 4, 9, 10]], false],
  [[plain[0]], false],
  [null, false],
];
badSquads.forEach(([q, lg], i) => ok(!D.squadsFit(q, lg), 'bad squads ' + i + ' were taken'));
for (const i of ['length', '3', 'map', '__proto__', 3.5, -1, 100, NaN, null, undefined, [3], {}]) {
  const d = D.fresh(false, false);
  let took = 'threw';
  try {
    took = D.pick(d, i);
  } catch (e) {
    took = 'threw';
  }
  ok(took === false && d.turn === 0, 'a pick of ' + text(i) + ': ' + took);
}
L.enter(null, null);
console.log('  ' + drafts + ' drafts: a Legend only where it belongs, ' + badSquads.length + ' bad squads and 12 bad picks refused');

// ------------------------------------------------------------- on one device
const on = (d) => d.FS.legendStars.map((s) => s && { stats: s.stats, ovr: s.ovr, perk: s.perk, w: s.sig.w, name: s.sig.name });
const kept = (store) => text(Object.keys(store).filter((k) => k !== 'fightSoccerTapFix').sort().map((k) => [k, store[k]]));
function quick(store, mode) {
  const d = game({ store });
  d.FS.App.cfg.mode = mode || 0;
  d.FS.App.cfg.stars = 3;
  d.FS.App.kick();
  return d;
}
const cx = require('./crewfixture.js')(FS);
const young = fx.device('fresh', ['rookie']);
const veteran = fx.device('maxed', ['rookie']);
ok(Object.values(cx.crew('maxed').lv).every((v) => v === 10) && Object.values(cx.crew('fresh').lv).every((v) => v === 1), 'the careers are not level 1 and level 10');
const yBefore = kept(young);
const vBefore = kept(veteran);
const a = quick(young);
const b = quick(veteran);
same(on(a)[0], on(b)[0], 'the same design, level 1 and level 10');
ok(kept(young) === yBefore && kept(veteran) === vBefore, 'a saved career or shelf was written');
const starOf = (o) => {
  L.enter(o, null);
  const s = on(w)[0];
  L.enter(null, null);
  return s;
};
// Two on one keyboard: the two saved ones, filled out alike.
const two = quick(fx.shelf(['rookie', 'veteran']), 1);
same(on(two), [starOf(L.full(made.rookie)), starOf(L.full(made.veteran))], 'two on one keyboard');
// The CPU: a ready rival, as written.
const solo = quick(fx.shelf(['rookie']), 0);
const rival = solo.FS.Rivals.find((q) => q.n === solo.FS.legendStars[1].n);
ok(rival && text(rival.stats) === text(solo.FS.legendStars[1].stats), 'the CPU does not bring its rival as written');
const budgets = [];
for (const r of FS.Rivals) budgets.push(r.n + ' ' + total(L.clean(r)));
for (const boss of FS.Ladder.BOSSES) {
  solo.FS.App.legendDraft(boss.legend, { boss: boss.id });
  same(solo.FS.legendStars[1].stats, boss.legend.stats, 'boss ' + boss.id + ' as written');
  same(on(solo)[0], starOf(L.full(made.rookie)), 'against boss ' + boss.id);
  budgets.push(boss.legend.n + ' ' + total(L.clean(boss.legend)));
}
for (const r of FS.Rivals.concat(FS.Ladder.BOSSES.map((q) => q.legend))) ok(!wrong(L.clean(r)) && total(L.clean(r)) === L.BUDGET, r.n + ' is not on the budget');
console.log('  rivals and bosses: ' + budgets.join(', '));

// ------------------------------------------------------------- 3. two devices
const kit = peerkit();
const shelfH = fx.shelf(['rookie', 'veteran', 'loaded']);
const shelfG = fx.shelf(['rookie', 'veteran', 'loaded']);
const host = kit.device({ store: shelfH, seed: 1, name: 'host' });
const guest = kit.device({ store: shelfG, seed: 2, name: 'guest' });
ok(kit.link(host, guest), 'the two did not meet');
const both = [host, guest];
// On the setup screen's own buttons, so that the other device is told.
for (let i = 0; i < 8 && host.FS.App.cfg.stars !== 3; i++) kit.row(host, 'stars');
for (let i = 0; i < 8 && host.FS.App.cfg.end !== 3; i++) kit.row(host, 'end'); // a draw ends it
kit.frames(5, ...both);
ok(guest.FS.App.cfg.stars === 3 && guest.FS.App.cfg.end === 3, 'the guest was not told the setup');
// The shelves and careers, once the host has saved its own choice of ending.
const before = [kept(shelfH), kept(shelfG)];
host.FS.App.kick();
// What the guest sends when it is up to no good, on its own turn.
function cheat() {
  const A = host.FS.App;
  ok(kit.until(() => A.state === 'draft' && D.side(A.draft) === 1 && A.draft.hold <= 0 && guest.FS.App.state === 'draft', 900, ...both), 'the guest never had a turn');
  const turn = A.draft.turn;
  const squads = text(A.draft.squads);
  for (const i of ['length', '3', 'map', 100, 101, 3.5]) {
    try {
      guest.FS.Net.send({ t: 'dpick', i, n: turn });
      kit.frames(2, ...both);
    } catch (e) {
      ok(false, 'a pick of ' + text(i) + ' broke the host: ' + e.message);
    }
    ok(A.draft.turn === turn && text(A.draft.squads) === squads, 'the host took a pick of ' + text(i));
  }
}
function round(label, mineH, mineG, rogue) {
  kit.frames(3, ...both);
  ok(both.every((d) => d.FS.App.state === 'draft'), label + ': the draft did not open on both');
  if (rogue) cheat();
  const picked = kit.log.filter((q) => q.msg.t === 'dpick').length;
  ok(kit.draft(both), label + ': no match');
  ok(kit.log.filter((q) => q.msg.t === 'dpick').length === picked + 3, label + ': the guest did not pick its three');
  const stars = [starOf(L.full(made[mineH])), starOf(L.full(made[mineG]))];
  same(on(host), stars, label + ': the host');
  same(on(guest), stars, label + ': the guest');
  if (mineH === mineG) same(on(host)[0], on(host)[1], label + ': one design, both sides');
  const pitch = (d) => d.FS.App.match && d.FS.App.match.players.filter((p) => p.look.legend).map((p) => [p.team, p.look.stats, p.look.perk, p.look.sig.w]);
  same(pitch(host), pitch(guest), label + ': on the pitch');
  same((pitch(host) || []).map((q) => q[1]), stars.map((s) => s.stats), label + ': the ratings on the pitch');
  same(host.FS.App.match.players.map((p) => p.look.stats), guest.FS.App.match.players.map((p) => p.look.stats), label + ': all eight');
}
function again(h, g) {
  kit.hurry(host, 2);
  ok(kit.play(both), 'no full time');
  host.FS.Legends.store.cur = h;
  guest.FS.Legends.store.cur = g;
  kit.frames(10, ...both); // each says which it has now
  host.FS.App.kick(true);
  kit.frames(10, ...both);
}
round('rookie and rookie', 'rookie', 'rookie', true);
again(1, 1);
round('veteran and veteran', 'veteran', 'veteran');
again(2, 1);
round('rookie against veteran', 'loaded', 'veteran');
ok(kept(shelfH) === before[0] && kept(shelfG) === before[1], 'a match wrote to a shelf or a career');
console.log('  two devices: rookie ' + text(starOf(L.full(made.rookie)).stats) + ' the same on both, both sides');

// ------------------------------------------------------------- Level Field
const C = FS.CrewMatch;
const barcelona = cx.crew('barcelona'); // levels up to 9, moves and duos
const fresh = (name) => cx.crew(cx.make(Object.assign(cx.copy(cx.CAREERS[name]), { lv: {}, level: 1, mv: {}, duos: [] })));
const crews = { barcelona, barcelonaAt1: fresh('barcelona'), maxed: cx.crew('maxed'), fresh: cx.crew('fresh'), classic: cx.crew('classic') };
for (const k in crews) deepFreeze(crews[k]);
// What each of the four is at level 1, worked out here.
const G = FS.CareerGrowth.under('rookie');
const atOne = (crew, key) => G.grow(key === 'captain' ? L.star(FS.CareerRookie.captain(crew.captain)) : FS.CareerRookie.star(key), [], 1).stats;
let stars = 0;
for (const [name, crew] of Object.entries(crews)) {
  const cards = C.cards(crew, 'level');
  ok(cards.length === 4, name + ': no cards');
  for (const c of cards) same(c.stats, atOne(crew, c.key), name + ' ' + c.key + ' on a card');
}
same(C.cards(crews.barcelona, 'level').map((c) => c.stats), C.cards(crews.barcelonaAt1, 'level').map((c) => c.stats), 'a veteran crew and the same one new');
same(C.team(crews.barcelona, 'level').ovr, C.team(crews.barcelonaAt1, 'level').ovr, 'and as teams');
ok(text(C.cards(crews.barcelona, 'trained').map((c) => c.stats)) !== text(C.cards(crews.barcelonaAt1, 'trained').map((c) => c.stats)), 'As Trained should keep the levels');
for (const [x, y] of [['barcelona', 'barcelonaAt1'], ['barcelonaAt1', 'barcelona'], ['maxed', 'fresh'], ['classic', 'barcelona'], ['fresh', 'classic']]) {
  const m = C.start({ format: 'level', you: crews[x], them: crews[y], venue: 'rio' }, {});
  if (!m) {
    ok(false, x + ' v ' + y + ' did not start');
    continue;
  }
  [x, y].forEach((name, t) => {
    const four = m.players.filter((p) => p.team === t);
    ok(four.length === 4, name + ': not four');
    for (const p of four) {
      same(p.look.stats, atOne(crews[name], p.look.legend ? 'captain' : p.look.id), x + ' v ' + y + ', side ' + t + ', ' + p.look.n);
      stars++;
    }
  });
  C.end();
}
console.log('  Level Field: ' + stars + ' players on the pitch, each his level 1 rookie self whatever the career');

// ------------------------------------------------------------- 4. can this fail?
const broken = game({
  store: {},
  source: (file, code) => {
    const cut = { 'js/legends.js': ['const spare = L.BUDGET - ', 'const spare = 5 + L.BUDGET - '], 'js/draft.js': ['Number.isInteger(i) && ', ''] }[file];
    if (!cut) return code;
    ok(code.includes(cut[0]), 'nothing to break in ' + file);
    return code.replace(cut[0], cut[1]);
  },
}).FS;
ok(wrong(broken.Legends.full(made.rookie), broken) !== '', 'a budget of 451 went unnoticed');
let threw = false;
try {
  broken.Draft.pick(broken.Draft.fresh(false, false), 'length');
} catch (e) {
  threw = true;
}
ok(threw, 'a game without the pick check does not fail');

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
