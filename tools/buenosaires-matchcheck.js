'use strict';
// Headless check of Chapter 2's people and match rules
// (js/chapters/buenosaires-cast.js and -rules.js).
// 1. The cast.  2. Everything anybody says.  3. Legal squads.  4. Coaching and
// hot tempers.  5. Short-handed.  6. Big Moo.  7. Every fixture to a result.
// 8. Nothing shared has changed.
//   node tools/buenosaires-matchcheck.js
const { load, cpu, play, ok, same, plain, section, done } = require('./buenosaires-load.js');
const { makePlan, start } = require('./buenosaires-balance.js');

const w = load({ mem: {} });
const FS = w.FS;
const L = FS.Legends;
const Cast = FS.BueCast;
const Rules = FS.BueRules;
const fx = require('./buenosaires-fixture.js')(FS);
const IDS = ['nina', 'perdon', 'tito', 'tarjeta', 'primo', 'chispa', 'moo'];
const EVENTS = fx.E.map((q) => q[0]);
const FIXTURES = EVENTS.reduce((a, e) => a.concat(e === 'cup' ? [['cup', 'semi'], ['cup', 'final']] : [[e, '']]), []);

const shared = () => plain({ stars: FS.STARS, teams: FS.TEAMS, diff: FS.DIFF, rivals: Array.from(FS.Rivals), bosses: FS.Ladder.BOSSES, venues: FS.VENUES, people: Cast.PEOPLE, raw: Cast.RAW });
const BEFORE = shared();
const METHODS = Object.getOwnPropertyNames(FS.Match.prototype).map((k) => [k, FS.Match.prototype[k]]);

// ------------------------------------------------------------------- 1. cast
same(Object.keys(Cast.PEOPLE), IDS, 'the seven');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const kits = IDS.map((id) => [id, Cast.PEOPLE[id].kit]);
for (let i = 0; i < IDS.length; i++) {
  for (let j = i + 1; j < kits.length; j++) ok(apart(kits[i][1].c1, kits[j][1].c1) > 70, 'kits too alike: ' + kits[i][0] + ' ' + kits[j][0]);
  ok(apart(kits[i][1].c1, FS.VENUES.bue.dust) > 70, 'kit lost on the dirt: ' + kits[i][0]);
}
// Against every home there is, every kit a player can pick, their own colours, and any other shirt.
const shirts = Object.values(FS.Career.ORIGINS).map((o) => o.kit).concat(Array.from(FS.Career.KITS || []), kits.map((k) => k[1]));
for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) shirts.push({ c1: '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('') });
for (const id of IDS) {
  for (const s of shirts) {
    const k = Cast.kit(id, s);
    ok(apart(k.c1, s.c1) > 70, 'kits too alike: ' + id + ' ' + k.c1 + ' and ' + s.c1);
    ok(apart(k.c1, k.c2) > 70 && Object.keys(k).length === 5, id + ' cannot be read in ' + k.c1);
  }
  same(Cast.kit(id), Cast.PEOPLE[id].kit, id + ' at home');
}
const others = Array.from(FS.Rivals).concat(FS.Ladder.BOSSES.map((b) => b.legend).filter((l) => l.n !== 'Big Moo'));
const everyone = IDS.map(Cast.legend).concat(others);
for (const [what, of] of [['look', (l) => JSON.stringify(l.look)], ['power name', (l) => l.power.name], ['shout', (l) => l.power.shout]]) ok(new Set(everyone.map(of)).size === everyone.length, 'two people share a ' + what);
ok(new Set(IDS.map((id) => Cast.legend(id).power).map((p) => p.act + p.fx)).size === IDS.length, 'two of the cast have the same move');
for (const id of IDS) {
  const p = Cast.PEOPLE[id];
  const l = Cast.legend(id);
  for (const k of ['id', 'n', 'nick', 'role', 'bio', 'style', 'icon', 'short', 'crew', 'kit', 'prefer']) ok(!!p[k], id + ' has no ' + k);
  ok(p.id === id && p.n === l.n && l.n.length <= 12 && p.short.length === 3, id + ' names');
  ok(L.left(l) === 0, id + ' leaves ' + L.left(l) + ' points');
  ok(L.powerPts(l.power) <= L.MAX_POWER, id + ' power too dear');
  if (id !== 'moo') same(l, Cast.RAW[id], id + ' is changed by clean');
  ok(id === 'moo' || l.look.acc !== 'horns', id + ' wears the horns');
  l.stats.spd = 1;
  l.look.hair = 'bald';
  ok(Cast.legend(id).stats.spd !== 1, id + ': not a copy');
}
same(Cast.legend('moo'), FS.Ladder.BOSSES.find((b) => b.id === 'toro').legend, 'Big Moo is the ladder’s');
section('the cast: legal, spent, different, and readable on dirt');

// ------------------------------------------------------------------- 2. talk
let said = 0;
const WHO = IDS.concat(['you', 'rival']);
function line(text, max, what) {
  said++;
  ok(typeof text === 'string' && text.length > 0 && text.length <= max, what + ' length ' + (text && text.length) + ': ' + text);
  ok(!/undefined|NaN|null|\[object/.test(text), what + ' has a hole: ' + text);
  ok(!FS.Words.bad(text), what + ' has a bad word: ' + text);
  ok(!/visitor|foreign|tourist|gringo/i.test(text), what + ' calls somebody a visitor: ' + text);
}
const LONG = 'Migueldinho';
const RESULTS = [
  null, { won: true, score: [2, 1], pens: null }, { won: false, score: [1, 2], pens: null }, { won: true, score: [9, 0], pens: null },
  { won: false, score: [0, 9], pens: null }, { won: true, score: [1, 1], pens: [5, 4] }, { won: false, score: [2, 2], pens: [3, 4] },
];
const RECORDS = [{ w: 0, l: 0 }, { w: 1, l: 0 }, { w: 0, l: 1 }, { w: 2, l: 0 }, { w: 0, l: 2 }, { w: 1, l: 1 }, { w: 4, l: 1 }];
const CAPTAINS = ['DJ Mareo', 'Tía Chancla', 'Yeti Beto', 'Don Imán'];
function read(e, info) {
  const out = [];
  for (const when of ['before', 'after', 'offer', 'champion']) {
    const s = Cast.scene(e, when, info);
    ok(Array.isArray(s) && s.length >= 1 && s.length <= 4, e + ' ' + when + ' has ' + (s && s.length) + ' lines');
    ok(new Set(s.map((q) => q.text)).size === s.length, e + ' ' + when + ' repeats a line');
    for (const q of s) {
      ok(WHO.includes(q.who), 'who is ' + q.who);
      line(q.text, 90, e + ' ' + when);
    }
    out.push(s.map((q) => q.who + ': ' + q.text).join('\n'));
  }
  const n = Cast.news(e, info);
  line(n.title, 34, e + ' headline');
  line(n.sub, 90, e + ' under the headline');
  line(Cast.blurb(e, info), 90, e + ' blurb');
  return out.join('\n') + n.title;
}
for (const e of EVENTS) {
  read(e, {});
  for (const home of ['', 'you', 'rival']) {
    for (const rivalCaptain of CAPTAINS) {
      RESULTS.forEach((last, i) => {
        for (const record of RECORDS) {
          const won = i % 2 === 0;
          read(e, {
            leg: record.w % 2 ? 'final' : 'semi', retry: record.l > 0, lost: (i + record.w) % 5, help: record.l === 2, won,
            score: last ? last.score : won ? [3, 0] : [0, 3], pens: last ? last.pens : null, replay: i === 3,
            you: 'Argentina', rival: 'Barcelona', captain: 'ABCDEFGHIJKL', rivalCaptain, home, first: !last, last, record, count: record.w + record.l,
            signedYou: i % 3 ? LONG : '', signedRival: record.w % 2 ? LONG : '', target: i % 2 ? LONG : '', stars: 12,
          });
        }
      });
    }
  }
}
for (const rivalCaptain of CAPTAINS) {
  const lostAll = { rivalCaptain, last: { won: false, score: [0, 4], pens: null }, record: { w: 0, l: 2 }, count: 2 };
  const wonAll = { rivalCaptain, last: { won: true, score: [4, 0], pens: null }, record: { w: 2, l: 0 }, count: 2 };
  for (const e of ['uninvited', 'revenge']) ok(read(e, lostAll) !== read(e, wonAll), rivalCaptain + ': ' + e + ' is the same story won or lost');
  for (const q of CAPTAINS) if (q !== rivalCaptain) ok(Cast.scene('uninvited', 'before', lostAll)[0].text !== Cast.scene('uninvited', 'before', Object.assign({}, lostAll, { rivalCaptain: q }))[0].text, rivalCaptain + ' sounds like ' + q);
}
const moo = (lost, help) => JSON.stringify(Cast.scene('moo', 'before', { lost, help }));
ok(new Set([moo(0), moo(1), moo(2, true), moo(3, true)]).size === 4, 'Big Moo’s retries repeat');
section('talk: ' + said + ' lines and headlines fit, are clean, and follow what happened');

// ----------------------------------------------------------------- 3. squads
const OUT = FS.STARS.filter((s) => s.pos !== 'gk').map((s) => s.id);
const GKS = FS.STARS.filter((s) => s.pos === 'gk').map((s) => s.id);
let seed = 7;
const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
let squads = 0;
for (let i = 0; i < 150; i++) {
  const c = fx.ctx(fx.HOMES[i % 4], { custom: i % 3 === 0 });
  const outs = shuffle(OUT);
  const gks = shuffle(GKS);
  const n = i % 5 === 0 ? outs.length : rnd(outs.length - 1) + 2; // sometimes everybody
  c.you.gk = gks[0];
  c.you.out = outs.slice(0, 2);
  c.you.bench = outs.slice(2, n);
  c.you.owned = [c.you.gk].concat(outs.slice(0, n), i % 5 === 0 ? gks : []);
  const rest = outs.slice(n).concat(outs.slice(2, n));
  c.rival.gk = gks[1];
  c.rival.out = rest.slice(0, 2);
  c.rival.signings = rest.slice(0, 1);
  const free = Cast.free(c);
  ok(free.every((id) => !c.you.owned.includes(id) && !c.rival.out.includes(id) && OUT.includes(id)), 'free has somebody taken');
  ok(free.length === OUT.filter((id) => !c.you.owned.includes(id) && !c.you.bench.includes(id) && !c.rival.out.includes(id)).length, 'free leaves somebody out');
  ok(free.every((id, k) => !k || FS.STARS.find((s) => s.id === free[k - 1]).ovr >= FS.STARS.find((s) => s.id === id).ovr), 'free is not best first');
  for (const id of IDS) {
    const want = i % 2 && free.length ? free[0] : '';
    const q = Cast.squad(id, { you: c.you, rival: c.rival, want });
    squads++;
    same(Cast.squad(id, { you: c.you, rival: c.rival, want }), q, 'squad is not stable');
    const four = [q.gk].concat(q.out);
    ok(GKS.includes(q.gk) && q.out.length === 2 && q.out.every((x) => OUT.includes(x)) && new Set(four).size === 3, id + ' squad shape ' + four);
    ok(!four.some((x) => x === c.you.gk || c.you.out.includes(x)), id + ' fields one of your four: ' + four);
    if (want) ok(q.out.includes(want), id + ' without the wanted ' + want);
    const fresh = free.length;
    if (fresh >= 2) ok(q.out.every((x) => !c.you.owned.includes(x) && !c.you.bench.includes(x)), id + ' took from your collection with others free');
    if (i % 3 === 0 || rnd(4) === 0) {
      const plan = fx.plan('dirt', { ctx: c });
      Object.assign(plan.sides[1], { captain: Cast.legend(id), gk: q.gk, out: q.out, kit: Object.assign({}, Cast.PEOPLE[id].kit), name: Cast.PEOPLE[id].n });
      const m = FS.CareerMatch.start(plan, { fight: 0 });
      ok(m, id + ' plan does not start: ' + four + ' v ' + [c.you.gk].concat(c.you.out));
      FS.CareerMatch.end();
    }
  }
}
section('squads: ' + squads + ' legal, stable, never one of your four, through CareerMatch.start');

// ------------------------------------------------------ 4, 5, 6: the rules
const STEP = 1 / 120;
const begin = (e, o) => start(FS, makePlan(FS, fx, e, Object.assign({ ctx: fx.ctx('barcelona') }, o)));
const run = (m, secs, each) => {
  for (let i = 0; i < secs * 120 && !m.done; i++) {
    m.update(STEP);
    if (each && each(m) === false) return;
  }
};
const toPlay = (m) => run(m, 8, () => m.phase !== 'play');
const mine = (m) => m.players.filter((p) => p.team === 0 && p.role !== 'gk');
const theirs = (m) => m.players.filter((p) => p.team === 1 && p.role !== 'gk');
// Everybody stands still, so one thing can be tried at a time.
function still(m) {
  toPlay(m);
  m.itemKeys = [];
  m.items = [];
  for (const p of m.players) p.dummy = true;
  m.banner = null;
  return m;
}

{
  const m = still(begin('dirt'));
  const [a] = mine(m);
  m.give(a);
  m.pass(a, mine(m)[1]);
  m.startSlide(mine(m)[1], 1, 0);
  m.startCharge(mine(m)[2]);
  const seen = [];
  run(m, 40, () => {
    if (m.banner && seen[seen.length - 1] !== m.banner.txt && /^(DIRT|TIP)/.test(m.banner.txt)) seen.push(m.banner.txt);
  });
  ok(seen.length === 3 && new Set(seen).size === 3, 'coach: ' + JSON.stringify(seen));
  m.pass(a, mine(m)[1]);
  m.banner = null;
  run(m, 8);
  ok(!m.banner || !/^DIRT/.test(m.banner.txt), 'coach repeats itself');
  // A tip waits behind another banner.
  const n = still(begin('dirt'));
  n.banner = { txt: 'OTHER', color: '#fff', t: 0, dur: 2 };
  n.pass(mine(n)[0], mine(n)[1]);
  run(n, 0.5);
  ok(n.banner && n.banner.txt === 'OTHER', 'a tip pushed a banner off');
  FS.CareerMatch.end();
}
{
  const m = begin('enforcers');
  ok(m.diff !== FS.DIFF.easy && m.diff.punch > FS.DIFF.easy.punch * 2 && m.diff.tackle > FS.DIFF.easy.tackle, 'tempers are not hot');
  still(m);
  const don = theirs(m).find((p) => p.look.legend);
  m.texts = [];
  m.startPunch(don);
  ok(m.texts.some((t) => t.txt === 'SO SORRY!'), 'no apology');
  run(m, 1);
  let cards = 0;
  const booked = () => {
    m.startFight(mine(m)[0], theirs(m)[0]);
    run(m, 30, () => !!m.fight);
    run(m, 8, () => {
      if (m.banner && /^YELLOW:/.test(m.banner.txt)) {
        cards++;
        m.banner = null;
      }
    });
  };
  booked();
  booked();
  ok(cards === 1, 'a card is explained ' + cards + ' times');
  FS.CareerMatch.end();
}
{
  const m = begin('revenge');
  ok(m.meter[0] === 0.5 && m.meter[1] === 0.5 && m.banner, 'no heat');
  run(m, 6);
  ok(m.excite >= 0.45, 'a quiet crowd');
  FS.CareerMatch.end();
}
section('coaching, hot tempers and heat');

// Watches the bin for one whole match.
function bench(m) {
  // Only the two stints the rule makes: a later fight can put him back in.
  const log = { back: 0, them: 0, themBack: 0 };
  let first = m.bue.short;
  let themOne = null;
  const unbin = m.unbin;
  m.unbin = function (p) {
    unbin.call(this, p);
    if (p === first) log.back++;
    if (p === themOne) log.themBack++;
  };
  const bin = m.bin;
  m.bin = function (p, secs) {
    bin.call(this, p, secs);
    if (p === first) first = null;
    if (p === themOne) themOne = null;
    if (p.team === 1 && secs === 12) {
      themOne = p;
      log.them++;
      ok(m.half === 2 && !p.look.legend && p.role !== 'gk', 'her player: wrong one or wrong time');
    }
  };
  return log;
}
const legal = (m, what) => {
  for (const t of [0, 1]) ok(m.benchCount(t) <= 2, what + ': ' + m.benchCount(t) + ' in the bin');
  ok(m.players.every((p) => p.role !== 'gk' || p.state !== 'bin'), what + ': a keeper in the bin');
  const s = m.seats[0];
  if (s && !m.pens) ok(!s.ctrl || (s.ctrl.state !== 'bin' && s.ctrl.role !== 'gk' && s.ctrl.team === 0), what + ': control on ' + (s.ctrl && s.ctrl.state + ' ' + s.ctrl.role));
  ok(!m.ball.owner || m.ball.owner.state !== 'bin', what + ': the ball is in the bin');
};
{
  // The kick-off is yours or theirs: both must be fine.
  for (let i = 0; i < 12; i++) {
    const m = begin('short', { ctx: fx.ctx(fx.HOMES[i % 4], { custom: i % 2 === 1 }) });
    const p = m.bue.short;
    ok(p && p.team === 0 && p.role !== 'gk' && !p.look.legend && p.state === 'bin', 'short: who sits out');
    ok(m.benchCount(0) === 1 && m.ball.owner && m.ball.owner !== p, 'short: the kick-off');
    ok(m.seats[0].ctrl && m.seats[0].ctrl !== p, 'short: control');
    ok(m.banner && m.banner.txt.includes(p.name), 'short: not announced');
    legal(m, 'short start');
    run(m, 1);
    ok(p.binT === 20 && m.bue.startT === 20, 'the clock runs at the kick-off');
    FS.CareerMatch.end();
  }
  // A person's input still works with one in the bin.
  const m = begin('short');
  toPlay(m);
  const inp = m.seats[0].inp;
  const c = m.seats[0].ctrl;
  const x = c.x;
  const y = c.y;
  Object.assign(inp, { mx: c.x > FS.PITCH.w / 2 ? -1 : 1, my: 0.2 });
  run(m, 0.4);
  ok(Math.hypot(c.x - x, c.y - y) > 30, 'your player does not answer');
  inp.mx = inp.my = 0;
  m.give(c);
  inp.passP = true;
  m.update(STEP);
  inp.passP = false;
  run(m, 0.3);
  ok(m.ball.owner !== c, 'the pass button does nothing');
  legal(m, 'input');
  FS.CareerMatch.end();
}
{
  // A fight, a goal and half time while he is out.
  const m = still(begin('short'));
  const log = bench(m);
  const p = m.bue.short;
  const rest = mine(m).filter((q) => q !== p);
  m.startFight(theirs(m)[0], rest[0]);
  const held = p.binT;
  run(m, 30, () => !!m.fight);
  ok(Math.abs(p.binT - held) < 0.1, 'the bin clock runs during a fight');
  legal(m, 'after a fight');
  m.scoreGoal(0);
  const goal = p.binT;
  run(m, 2);
  ok(p.binT === goal, 'the bin clock runs after a goal');
  toPlay(m);
  legal(m, 'after a goal');
  run(m, 25, () => p.state === 'bin');
  ok(log.back === 1 && p.state !== 'bin' && p.eff.turbo > 4 && !m.bue.short && m.bue.startT === 0, 'he is not back and furious');
  run(m, 6);
  m.clock = m.duration / 2;
  run(m, 20, () => !(m.half === 2 && m.phase === 'play'));
  ok(log.them === 1 && m.benchCount(1) === 1, 'she does not book her own');
  run(m, 20, () => m.benchCount(1) > 0);
  ok(log.themBack === 1 && log.back === 1, 'returns: ' + log.back + ', ' + log.themBack);
  FS.CareerMatch.end();
}
for (const ending of ['shootout', 'full time']) {
  const m = still(begin('short'));
  const log = bench(m);
  if (ending === 'shootout') m.startBreak('pens');
  else {
    m.score = [1, 0];
    m.endMatch();
  }
  run(m, 120);
  ok(ending === 'shootout' ? m.pens && !m.bue.short : m.done, ending + ' with one in the bin');
  ok(log.back <= 1, ending + ': back twice');
  FS.CareerMatch.end();
}
for (let i = 0; i < 8; i++) {
  const m = cpu(FS, begin('short', { ctx: fx.ctx(fx.HOMES[i % 4]) }));
  const log = bench(m);
  play(m, () => legal(m, 'played'));
  ok(m.done && log.back <= 1 && log.them <= 1 && log.themBack <= log.them, 'played short: ' + JSON.stringify(log));
  ok(log.back === 1 || m.done, 'never back');
  FS.CareerMatch.end();
}
section('short-handed: once out, once back, through fights, goals, half time and the end');

// Big Moo alone with one of yours, second half.
function arena(o) {
  const m = still(begin('moo', o));
  m.half = 2;
  m.clock = m.duration / 2 - 1;
  const b = m.bue;
  const moo = b.moo;
  const prey = m.seats[0].ctrl;
  const place = (p, x, y) => Object.assign(p, { x, y, vx: 0, vy: 0, z: 0, vz: 0, state: 'free' });
  place(moo, 640, 300);
  place(prey, 400, 300);
  let k = 0;
  for (const p of m.players) if (p !== moo && p !== prey && p.role !== 'gk') place(p, 900, 40 + 90 * k++);
  m.give(prey);
  return { m, b, moo, prey };
}
const until = (m, mad, secs) => {
  run(m, secs || 10, () => m.bue.mad !== mad);
  return m.bue.mad === mad;
};
const inside = (p) => p.x >= 0 && p.x <= FS.PITCH.w && p.y >= 0 && p.y <= FS.PITCH.h;
{
  ok(FS.BueRules.MOO.speed > 400, 'slow charge');
  // Nothing happens in the first half.
  const a = arena();
  a.m.half = 1;
  a.m.halfTime = false;
  run(a.m, 40);
  ok(!a.b.charges && !a.b.mad, 'he charges in the first half');

  // Warning, then a straight line, then the wall.
  let { m, b, moo, prey } = arena();
  ok(until(m, 'warn') && m.banner && /RED/.test(m.banner.txt), 'no warning');
  const at = [moo.x, moo.y];
  run(m, 1.2);
  ok(b.mad === 'warn' && Math.hypot(moo.x - at[0], moo.y - at[1]) < 30, 'he does not stop to paw the ground');
  ok(until(m, 'charge', 1), 'no charge');
  const from = { x: b.run.x, y: b.run.y, dx: b.run.dx, dy: b.run.dy };
  ok(from.dx < -0.99, 'not at the one with the ball');
  prey.y = 60; // out of the way
  let off = 0;
  run(m, 4, () => {
    if (b.mad !== 'charge') return false;
    off = Math.max(off, Math.abs((moo.x - from.x) * from.dy - (moo.y - from.y) * from.dx));
    ok(inside(moo), 'off the pitch');
  });
  ok(off < 12, 'not a straight line: ' + off);
  ok(b.wall === 1 && b.mad === 'daze' && moo.dizzy > 2.3 && moo.x < 20, 'no wall: ' + [b.wall, b.mad, moo.dizzy, moo.x]);
  const wall = [moo.x, moo.y];
  run(m, 2.2);
  ok(Math.hypot(moo.x - wall[0], moo.y - wall[1]) < 5, 'he walks about while dizzy');
  run(m, 1);
  ok(!b.mad && !(moo.dizzy > 0) && Math.abs(moo.vx) <= 400, 'still dizzy or still fast');
  const t = m.time;
  ok(until(m, 'warn', 20) && m.time - t > 9 && m.time - t < 15, 'the next one comes after ' + (m.time - t));

  // Stand there and he runs you over, once.
  ({ m, b, moo, prey } = arena());
  until(m, 'charge');
  let downs = 0;
  const knock = m.knock;
  m.knock = function (p, ...rest) {
    downs++;
    return knock.call(this, p, ...rest);
  };
  run(m, 2);
  ok(downs === 1 && prey.state !== 'bin' && b.wall === 0 && !b.mad && !(moo.dizzy > 0), 'trampled ' + downs + ' times, wall ' + b.wall);

  // Flip over him.
  ({ m, b, moo, prey } = arena());
  until(m, 'charge');
  run(m, 2, () => {
    if (Math.abs(moo.x - prey.x) < 120 && prey.z <= 0 && b.mad === 'charge') prey.vz = 520;
    return b.mad === 'charge';
  });
  ok(b.wall === 1, 'a jump does not clear him');

  // Beat him and he sulks.
  ({ m, b, moo, prey } = arena());
  m.startFight(prey, moo);
  m.fight.bar = 1;
  m.fight.phase = 'duel';
  m.fight.sides = [{}, {}];
  m.decideFight();
  ok(m.fight.loser === moo && b.next === 15, 'no sulk: ' + b.next);
  run(m, 4, () => !!m.fight);
  if (moo.state === 'bin') m.unbin(moo);
  m.give(prey);
  const c = b.charges;
  run(m, 13);
  ok(b.charges === c && b.mad !== 'warn', 'he charges while embarrassed');

  // Not while a keeper has it, not in a fight, not in the shootout.
  ({ m, b } = arena());
  const keeper = m.players.find((p) => p.team === 0 && p.role === 'gk');
  keeper.dummy = true;
  m.give(keeper);
  run(m, 20, () => {
    if (m.ball.owner !== keeper) m.give(keeper);
  });
  ok(!b.charges && !b.mad, 'he charges a keeper');
  ({ m, b, moo, prey } = arena());
  until(m, 'warn');
  m.startFight(prey, theirs(m).find((p) => p !== moo));
  ok(!b.mad, 'he paws the ground through a fight');
  run(m, 30, () => !!m.fight);
  ({ m, b } = arena());
  until(m, 'charge');
  m.startBreak('pens');
  run(m, 20, () => {
    ok(!m.pens || !b.mad, 'mad in the shootout');
  });
  ok(m.pens && b.charges === 1, 'he charges in the shootout');

  // Frozen, knocked over, fought, scored on or whistled off in the middle of it.
  const stop = {
    frozen: (q) => (q.moo.frozen = 2), dizzy: (q) => (q.moo.dizzy = 2), down: (q) => q.m.knock(q.moo, 1, 0, 0, true), binned: (q) => q.m.bin(q.moo, 3),
    fight: (q) => q.m.startFight(q.prey, q.moo), goal: (q) => q.m.scoreGoal(1), 'kick-off': (q) => q.m.kickoff(0, false), 'half time': (q) => q.m.startBreak('ht'),
    keeper: (q) => q.m.give(q.m.players.find((p) => p.team === 0 && p.role === 'gk')),
  };
  for (const when of ['warn', 'charge']) {
    for (const [what, fn] of Object.entries(stop)) {
      const q = arena();
      ok(until(q.m, when), what + ': no ' + when);
      fn(q);
      run(q.m, 0.1);
      ok(q.b.mad !== 'charge' && q.b.mad !== 'warn', what + ' in the ' + when + ' does not stop him: ' + q.b.mad);
      run(q.m, 3, () => {
        ok(inside(q.moo) && Number.isFinite(q.moo.x + q.moo.y + q.moo.vx + q.moo.vy), what + ': he is lost');
      });
      ok(Math.hypot(q.moo.vx, q.moo.vy) < 450, what + ': still flying');
    }
  }
  // His own Stampede is left alone, and the charge waits for it.
  ({ m, b, moo } = arena());
  b.next = 0;
  moo.powRun = true;
  moo.eff.star = 2;
  run(m, 1.5);
  ok(!b.mad, 'a charge on top of a Stampede');
  FS.CareerMatch.end();
}
{
  let charges = 0;
  let walls = 0;
  for (let i = 0; i < 12; i++) {
    const m = cpu(FS, begin('moo', { ctx: fx.ctx(fx.HOMES[i % 4]), help: i % 2 === 1 }));
    ok(m.fightStyle === 'moves' && m.diffKey === (i % 2 ? 'easy' : 'normal'), 'Big Moo’s match');
    let still = 0;
    play(m, () => {
      const q = m.bue.moo;
      ok(inside(q), 'played: off the pitch');
      still = m.bue.mad && m.phase === 'play' && !m.fight ? still + STEP : 0;
      ok(still < 8, 'played: stuck ' + m.bue.mad);
      if (still >= 8) still = 0;
    });
    ok(m.done, 'Big Moo never ends');
    charges += m.bue.charges;
    walls += m.bue.wall;
    FS.CareerMatch.end();
  }
  ok(charges >= 12 && walls >= 3 && walls < charges, 'played: ' + charges + ' charges, ' + walls + ' walls');
}
section('Big Moo: warned, straight, dodgeable, stopped by everything that should');

// ---------------------------------------------------------- 7. every fixture
let played = 0;
for (const [e, leg] of FIXTURES) {
  for (const home of fx.HOMES) {
    const m = cpu(FS, start(FS, makePlan(FS, fx, e, { ctx: fx.ctx(home, { custom: true }), leg })));
    let finite = true;
    let i = 0;
    play(m, () => {
      if (i++ % 30) return;
      finite = finite && [m.ball, ...m.players].every((o) => Number.isFinite(o.x + o.y + o.z + o.vx + o.vy));
    });
    const r = FS.CareerMatch.result(m);
    ok(finite, e + ' ' + home + ': NaN');
    ok(r && (r.winner === 0 || r.winner === 1), e + ' ' + leg + ' ' + home + ': no result');
    FS.CareerMatch.end();
    played++;
  }
}
section('every fixture, four homes, a custom captain: ' + played + ' matches to a result');

// -------------------------------------------------------------- 8. untouched
same(shared(), BEFORE, 'something shared changed');
for (const [k, f] of METHODS) ok(FS.Match.prototype[k] === f, 'Match.prototype.' + k + ' was replaced');
ok(Object.getOwnPropertyNames(FS.Match.prototype).length === METHODS.length, 'Match.prototype grew');
ok(FS.legendStars.every((s) => !s), 'a Legend stayed behind');
section('nothing shared has changed');
done();
