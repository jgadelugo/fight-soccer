'use strict';
// Headless check of js/careergrowth.js: how a player grows.
// 1. A stat near 99 promises only what it gives.  2. Levels, saves, version 1.
// 3. Every choice for every player.  4. grow() changes nothing shared.
// 5. Every trait, mastery and special move evolution does something in a match.
// 6. What one match earns, and the achievements.
//   node tools/growthcheck.js
const vm = require('vm');
const game = require('./headless.js');
const shape = require('./careershape.js');

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 40) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));

const w = game({ console: { log() {}, warn() {}, error: console.error } });
const FS = w.FS;
const G = FS.CareerGrowth;
const L = FS.Legends;
const star = (id) => FS.STARS.find((s) => s.id === id);
const at = (level, picks) => Object.assign(G.fresh(), { xp: G.XP[level - 1], picks: picks || [] });
const legends = Array.from(FS.Rivals)
  .concat(FS.Ladder.BOSSES.map((b) => b.legend), [L.fresh()])
  .map((l) => L.star(L.clean(l)));
const everyone = FS.STARS.concat(legends);
// A person trained all the way, taking option `which` each time.
function trained(who, level, which) {
  let p = at(level);
  let c;
  for (let i = 0; (c = G.choice(p, who)); i++) {
    const open = c.options.filter((o) => !o.off);
    p = G.pick(p, who, open[(which === undefined ? i : which) % open.length].id);
  }
  return p;
}

// ----------------------------------------------- 1. the true gain, near the top
// Version 1 showed Becks, who passes 97, "+2" at level 2 and then "+4" at level 3
// while the card stayed at 99.
{
  const becks = star('becks');
  let p = at(2);
  const pas = (c) => c.options.find((o) => o.id === 'pas');
  let c = G.choice(p, becks);
  same([pas(c).was, pas(c).now, pas(c).off], [97, 99, false], 'level 2 passing');
  p = G.pick(p, becks, 'pas');
  ok(G.grow(becks, p.picks).stats.pas === 99, 'the number shown is not the number he gets');
  p.xp = G.XP[3];
  c = G.choice(p, becks);
  ok(c.level === 3 && c.kind === 'trait' && c.options.every((o) => o.was === null), 'level 3 is a trait, with no passing to promise');
  p = G.pick(p, becks, c.options[0].id);
  c = G.choice(p, becks);
  same([c.level, pas(c).was, pas(c).now, pas(c).off], [4, 99, 99, true], 'level 4 passing, already full');
  ok(G.pick(p, becks, 'pas') === null, 'a stat that cannot go up was picked');
  ok(c.options.some((o) => !o.off), 'nothing to pick');
}
section('a stat near 99 shows the true gain and is marked off when full');

// --------------------------------------------- 2. levels, saves and version 1
same(G.XP, [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080], 'the XP table');
G.XP.forEach((xp, i) => {
  same(G.levelOf(xp), { level: i + 1, from: xp, next: i < 9 ? G.XP[i + 1] : null }, 'level at ' + xp);
  if (i) ok(G.levelOf(xp - 1).level === i, 'level just under ' + xp);
});
ok(G.levelOf(1e6).level === 10 && G.pending(at(10)) === 9 && G.pending(at(1)) === 0, 'the top and the bottom');
for (const junk of [null, 7, 'x', [], {}, { xp: -1 }, { xp: 1.5 }]) ok(G.read(junk) === null, 'read took ' + JSON.stringify(junk));
{
  const p = G.read({
    xp: 300,
    picks: [null, { l: 2, id: 'spd' }, { l: 2, id: 'sho' }, { l: 99, id: 'spd' }, { l: 3, id: 'wings' }, { l: 0, id: 'pas' }],
    st: { games: 3, goals: -2, odd: 4 },
    how: { k: 'pack', pack: 'scout', junk: {} },
    marks: [{ k: 'hat', n: 3 }, { k: 'no' }, 5],
    cups: ['rio', 7],
  });
  same(p.picks, [{ l: 2, id: 'spd' }, { l: 0, id: 'pas' }], 'unknown picks dropped');
  ok(p.st.games === 3 && p.st.goals === 0 && p.st.odd === undefined && p.marks.length === 1 && p.cups.length === 1 && p.how.junk === undefined, 'read tidies the rest');
  same(G.read(plain(p)), p, 'read twice');
  same(G.fresh({ k: 'start' }).how, { k: 'start' }, 'fresh');
}
for (const xp of [0, 10, 39, 40, 79, 80, 120, 500]) {
  const p = G.fromV1(xp);
  const was = xp >= 80 ? 3 : xp >= 40 ? 2 : 1;
  ok(G.levelOf(p.xp).level >= was, 'version 1 at ' + xp + ' lost a level');
  ok(G.read(p) && G.read(p).picks.length === was - 1, 'version 1 at ' + xp + ' did not survive a save');
  for (const s of [star('tarzan'), star('becks'), star('loco')]) {
    const k = s.pos === 'gk' ? 'thr' : 'pas';
    same(G.grow(s, p.picks).stats[k], Math.min(99, s.stats[k] + 2 * (was - 1)), 'version 1 ' + s.id + ' at ' + xp + ' keeps its ' + k);
  }
}
{
  const p = G.fromV1(80);
  const c = G.choice(p, star('tarzan'));
  ok(G.pending(p) === 1 && c.level === 3 && c.kind === 'trait', 'a version 1 level 3 player has level 3 waiting');
  ok(G.pending(G.fromV1(40)) === 0, 'a version 1 level 2 player has nothing waiting');
}
section('levels, reading a saved person and version 1');

// ------------------------------------------------------- 3. every choice
const KINDS = ['stat', 'trait', 'evo', 'mastery', 'stat'];
for (const who of everyone) {
  for (let which = 0; which < 4; which++) {
    let p = at(10);
    let c;
    let n = 0;
    while ((c = G.choice(p, who))) {
      const wrong = shape.choice(c);
      ok(!wrong.length, who.n + ' level ' + c.level + ': ' + wrong.join('; '));
      ok(c.left === G.pending(p) - 1 && KINDS.includes(c.kind), who.n + ' choice ' + c.level);
      ok(c.kind === 'stat' || c.options.every((o) => o.id !== 'rest' && o.id !== 'nap'), who.n + ' level ' + c.level + ' has a filler');
      ok(new Set(c.options.map((o) => o.id)).size === c.options.length, who.n + ' level ' + c.level + ' offers one twice');
      const open = c.options.filter((o) => !o.off);
      ok(open.length, who.n + ' level ' + c.level + ' has nothing to pick');
      // What is shown is what is got.
      for (const o of c.options) {
        if (c.kind !== 'stat' || o.was === null) continue;
        const now = G.grow(who, p.picks.concat([{ l: c.level, id: o.id }])).stats[o.id];
        ok(G.grow(who, p.picks).stats[o.id] === o.was && now === o.now && o.now <= 99 && o.off === (o.was === o.now), who.n + ' level ' + c.level + ' ' + o.id + ' shows ' + o.was + ' to ' + o.now);
      }
      const q = G.pick(p, who, open[(which + n++) % open.length].id);
      ok(q && q !== p && q.picks.length === p.picks.length + 1, who.n + ': pick did nothing');
      ok(G.pick(p, who, 'nothing') === null, who.n + ': picked what is not on offer');
      p = q;
    }
    ok(n === 9 && G.pending(p) === 0, who.n + ' made ' + n + ' choices');
    const g = G.grow(who, p.picks);
    ok(g.traits.length === 3 && g.traits[2] === g.mastery && g.traits[0].id !== g.traits[1].id && g.evo.length === 1 && g.mastery, who.n + ' is not fully trained');
    ok(g.traits.concat(g.evo).every((t) => t.id && t.name && t.tip && t.icon), who.n + ': a trait without words');
    same(G.read(p).picks, p.picks, who.n + ': a save loses picks');
    const profile = G.profile(p, who);
    ok(profile.picks.length === p.picks.length && profile.picks.every((q) => q.name && q.icon && q.text), who.n + ' profile picks');
  }
}
{
  // Already good at it from the start: never offered again.
  const offered = (id) => {
    const out = [];
    let p = at(10);
    let c;
    while ((c = G.choice(p, star(id)))) {
      if (c.kind === 'trait') out.push(...c.options.map((o) => o.id));
      p = G.pick(p, star(id), c.options.find((o) => !o.off).id);
    }
    return out;
  };
  for (const [id, no] of [['caroloca', 'lungs'], ['pulga', 'brawn'], ['tarzan', 'brawn'], ['diez', 'tough'], ['dinho', 'quick'], ['zizou', 'sweet'], ['rei', 'volley'], ['migue', 'lucky'], ['rainha', 'chip'], ['loco', 'sweeper'], ['dibu', 'ice'], ['arana', 'read']]) {
    if (id !== 'pulga') ok(!offered(id).includes(no), id + ' was offered ' + no + ' again');
  }
}
{
  // Two of the same star can turn out clearly different.
  for (const id of ['tarzan', 'loco', 'chipi']) {
    const a = G.grow(star(id), trained(star(id), 10, 0).picks);
    const b = G.grow(star(id), trained(star(id), 10, 1).picks);
    ok(JSON.stringify(a.stats) !== JSON.stringify(b.stats) && a.traits[0].id !== b.traits[0].id && a.evo[0].id !== b.evo[0].id && a.mastery.id !== b.mastery.id, id + ': two builds are alike');
  }
}
section('every level of every star and Legend has something honest to pick');

// ------------------------------------------------------- 4. nothing shared
{
  const snap = () => JSON.stringify([FS.STARS, legends, Array.from(FS.Rivals), FS.Ladder.BOSSES]);
  const before = snap();
  for (const who of everyone) {
    const p = trained(who, 10, who.n.length);
    const copy = plain(p);
    const g = G.grow(who, p.picks);
    same(plain(p), copy, who.n + ': the person was changed');
    ok(g !== who && g.stats !== who.stats && g.perk !== who.perk && g.sig !== who.sig, who.n + ': grow shares with the star');
    const none = G.grow(who, []);
    same(plain([none.stats, none.ovr, none.perk, none.sig]), plain([who.stats, who.ovr, who.perk, who.sig]), who.n + ' untrained is not himself');
    const junk = G.grow(who, [null, 3, { l: 2, id: 'wings' }, { l: 3, id: 'spd' }, { l: 5, id: 'sniper' }, { l: 12, id: 'spd' }, { l: 10, id: 'keep' }]);
    same(plain([junk.stats, junk.perk, junk.sig]), plain([who.stats, who.perk, who.sig]), who.n + ': an illegal pick did something');
    ok(G.grow(who, undefined).traits.length === 0, who.n + ': no picks at all');
  }
  ok(snap() === before, 'something shared changed');
  // One pick a level, however many a damaged save holds.
  const t = star('tarzan');
  same(G.grow(t, [{ l: 2, id: 'spd' }, { l: 2, id: 'spd' }]).stats.spd, t.stats.spd + 3, 'a level picked twice');
  same(G.grow(t, [{ l: 0, id: 'pas' }, { l: 0, id: 'pas' }, { l: 0, id: 'pas' }]).stats.pas, t.stats.pas + 4, 'three old lessons');
}
section('grow() copies, ignores what it does not know and changes nothing');

// ------------------------------------------- 5. it all does something on the pitch
let dice = 1;
w.seed = () => ((dice = (dice * 16807) % 2147483647) / 2147483647);
vm.runInContext('Math.random = window.seed', w);
const at0 = (id) => FS.STARS.findIndex((s) => s.id === id);
const r1 = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);
// Everything a special can touch, apart from the trained numbers themselves.
const look = (m) =>
  JSON.stringify([
    m.meter.map(r1),
    m.score,
    m.magic && [m.magic.tol, m.magic.lo, m.magic.hi, m.magic.plan && r1(m.magic.plan.t)],
    [m.ball.x, m.ball.y, m.ball.vx, m.ball.vy, m.ball.z, m.ball.fire, m.ball.mega].map(r1),
    m.throws.map((t) => [t.x, t.y].map(r1)),
    m.rings.map((q) => q.r),
    m.players.map((p) => [p.x, p.y, p.state, p.st, p.dizzy, p.frozen, p.fooled, p.scared, p.shoveT, p.windedT, p.slowT, p.yellow, p.binT, p.eff.star, p.eff.giant, p.noBallT, p.cdSig].map(r1)),
  ]);
// One special move, played out. who: the star, sig: the move to give him.
function show(who, sig, seed) {
  dice = seed * 7919 + 13;
  const legend = !!who.legend;
  FS.legendStars = [legend ? who : null, null];
  const hero = legend ? FS.LEGEND : at0(who.id);
  const rest = ['tarzan', 'zizou', 'kyky'].filter((id) => id !== who.id).map(at0);
  const mine = who.pos === 'gk' ? [hero].concat(rest.slice(0, 3)) : [at0('loco'), hero].concat(rest.slice(0, 2));
  const other = [at0('dibu'), at0('bala'), at0('rainha'), at0('capitano')].map((n, i) => (n === hero ? at0('becks') : n === mine[i] ? at0('oscar') : n));
  const m = new FS.Match({ venue: 'rio', teams: [0, 2], humans: [null, null], squads: [mine, other], items: [], duration: 90 });
  const i = who.pos === 'gk' ? 0 : 1;
  const p = m.players[i];
  p.sig = sig;
  p.perk = who.perk;
  for (let n = 0; n < 600 && m.phase !== 'play'; n++) m.update(1 / 120);
  // Everybody somewhere new each time, the others round about him.
  const R = (a, b) => a + w.seed() * (b - a);
  p.x = R(350, 900);
  p.y = R(150, 420);
  for (const o of m.players) {
    if (o === p || o.role === 'gk') continue;
    const d = o.team === p.team ? R(120, 420) : R(30, seed % 2 ? 230 : 520);
    const a = R(0, FS.TAU);
    o.x = FS.clamp(p.x + Math.cos(a) * d, 20, FS.PITCH.w - 20);
    o.y = FS.clamp(p.y + Math.sin(a) * d, 20, FS.PITCH.h - 20);
  }
  const foe = m.players[5 + (seed % 3)];
  const ball = sig.when === 'def' || (sig.when !== 'ball' && seed % 3 === 0) ? foe : p;
  if (ball === foe && seed % 2) {
    foe.x = p.x + R(150, 650);
    foe.y = p.y + R(-60, 60);
  }
  m.give(who.pos === 'gk' ? foe : ball);
  m.meter = [1, 0.2];
  let trace = String(m.sigTarget && who.pos !== 'gk' && sig.when !== 'ball' && sig.when !== 'any' ? !!m.sigTarget(p) : '');
  if (who.pos === 'gk') m.keeperSignature(p);
  else trace += m.signature(p, 0, 0);
  for (let n = 0; n < 120 * 9 && !m.done; n++) {
    m.update(1 / 120);
    if (n % 12 === 0) trace += look(m);
  }
  return trace;
}
function changes(who, id) {
  const base = G.grow(who, []);
  const up = G.grow(who, [{ l: 5, id }]);
  if (!up.evo.length) return false;
  for (let seed = 1; seed <= 240; seed++) if (show(who, base.sig, seed) !== show(who, up.sig, seed)) return true;
  return false;
}
let tried = 0;
const evoIds = (who) => G.choice(at(5, [{ l: 2, id: 'none' }, { l: 3, id: 'none' }, { l: 4, id: 'none' }]), who).options.map((o) => o.id);
for (const s of FS.STARS) {
  const ids = evoIds(s);
  ok(ids.length >= 2 && ids.length <= 3, s.id + ' has ' + ids.length + ' evolutions');
  for (const id of ids) {
    ok(changes(s, id), s.id + ' evolution ' + id + ' changes nothing in a match');
    tried++;
  }
}
// Legends: every kind of move with every effect, big with a price and small without.
for (const act of Object.keys(L.ACTS)) {
  for (const fx of Object.keys(L.FX)) {
    for (const [size, cost] of [[3, 'slow'], [1, 'none']]) {
      const base = L.fresh();
      base.power = L.cleanPower({ act, fx, size, cost, name: 'TEST' });
      const s = L.star(base);
      const ids = evoIds(s);
      ok(ids.length >= 2 && ids.length <= 3, act + '/' + fx + ' has ' + ids.length + ' evolutions');
      for (const id of ids) {
        ok(changes(s, id), 'Legend ' + act + '/' + fx + '/' + size + '/' + cost + ' evolution ' + id + ' changes nothing in a match');
        tried++;
      }
    }
  }
}
FS.legendStars = [null, null];
// Traits and mastery: each moves a number the match reads.
const READ = ['speed', 'power', 'aim', 'pass', 'quick', 'tough', 'brawn', 'lungs', 'sweet', 'volley', 'slide', 'leap', 'chip', 'lucky', 'read', 'react', 'dive', 'out', 'calm'];
for (const who of [star('tarzan'), star('loco'), star('arana')]) {
  for (const level of [3, 7, 10]) {
    const open = G.choice(at(level, Array.from({ length: level - 2 }, (q, i) => ({ l: i + 2, id: 'none' }))), who);
    ok(open && open.level === level, who.id + ' level ' + level);
    for (const o of open.options) {
      const g = G.grow(who, [{ l: level, id: o.id }]);
      const moved = READ.filter((k) => g.perk[k] !== who.perk[k]).length + (g.sig.keep || 0) + (who.sig.wait !== g.sig.wait ? 1 : 0);
      ok(moved, who.id + ' ' + o.id + ' changes nothing');
    }
  }
}
section(tried + ' special move evolutions and every trait and mastery change a match');

// ---------------------------------------------------- 6. what a match earns
const tally = (o) => Object.assign(shape.COUNTS.reduce((t, k) => ((t[k] = 0), t), { winner: 0 }), o);
const ev = (o) => Object.assign({ tally: tally(), pos: 'fwd', won: false, clean: false, potm: false, replay: false, chapter: 'rio', fixture: 'first', title: 'FIRST MEETING', xp: true }, o);
{
  const p = G.fresh();
  const copy = plain(p);
  let q = G.earn(p, ev({}));
  same([q.gained, q.person.st.games, q.person.st.wins, q.before, q.after, q.up], [20, 1, 0, { level: 1, xp: 0 }, { level: 1, xp: 20 }, false], 'a quiet defeat still pays');
  same(plain(p), copy, 'earn changed the person');
  q = G.earn(p, ev({ won: true, potm: true, clean: true, tally: tally({ goals: 9, assists: 9, shots: 30, steals: 30, fights: 9, skills: 20, specials: 9, touches: 90 }) }));
  same([q.gained, q.up, q.after.level], [20 + 10 + 20 + 5, true, 2], 'the most one match can give');
  ok(q.parts.every((x) => x.text && x.n > 0) && q.parts.reduce((a, x) => a + x.n, 0) === q.gained, 'the parts add up and have words');
  // Doing one thing over and over is worth little.
  for (const k of ['shots', 'steals', 'fights', 'skills', 'touches', 'blocks', 'specials']) {
    for (const pos of ['gk', 'def', 'fwd']) ok(G.earn(p, ev({ pos, tally: tally({ [k]: 500 }) })).gained <= 26, pos + ' can farm ' + k);
  }
  for (const [pos, did] of [['gk', { saves: 5 }], ['def', { goals: 1, steals: 5, blocks: 3, assists: 1 }], ['fwd', { goals: 2, assists: 2 }]]) {
    ok(G.earn(p, ev({ pos, clean: true, tally: tally(did) })).gained === 40, pos + ' cannot fill the 20 by its own job');
  }
  q = G.earn(p, ev({ replay: true, won: true, tally: tally({ goals: 2 }) }));
  same([q.gained, q.parts.length, q.person.xp, q.person.st.goals, q.person.st.games], [0, 0, 0, 2, 1], 'a replay pays nothing and counts');
  q = G.earn(p, ev({ xp: false, potm: true }));
  same([q.gained, q.person.st.potm], [0, 1], 'statistics only');
  ok(G.earn(p, ev({ tally: null })).gained === 20, 'a match nobody watched');
}
{
  let p = G.fresh();
  let q;
  const all = { goals: 3, assists: 1, specialGoals: 1, saves: 5, winner: 1 };
  q = G.earn(p, ev({ won: true, clean: true, potm: true, pos: 'gk', tally: tally(all) }));
  const texts = q.marks.map((m) => m.text).join(' | ');
  ok(['First match', 'First goal', 'First assist', 'Hat-trick: 3 goals', 'Saved everything: 5 saves', 'First clean sheet', 'Won it at the death', 'First special goal', 'Player of the match'].every((t) => texts.includes(t)), 'first moments: ' + texts);
  p = q.person;
  q = G.earn(p, ev({ won: true, tally: tally({ goals: 1 }) }));
  ok(!q.marks.length, 'the same moment twice');
  p = q.person;
  for (let i = 4; i < 40; i++) p = G.earn(p, ev({ won: true, tally: tally({ goals: i }) })).person;
  ok(p.marks.length <= 12 && p.marks.filter((m) => m.k === 'hat').length === 2 && p.marks.filter((m) => m.k === 'hat')[1].n === 39, 'the first of each and the best: ' + JSON.stringify(plain(p.marks.map((m) => m.k + m.n))));
  ok(p.marks.some((m) => m.k === 'lv5') && p.marks.some((m) => m.k === 'lv10') && p.marks.some((m) => m.k === 'debut'), 'levels 5 and 10');
  same(G.read(p).marks, p.marks, 'a save keeps the moments');
  const profile = G.profile(p, star('loco'));
  ok(profile.marks.length === p.marks.length && profile.marks.every((m) => m.icon && m.text && m.when), 'the profile tells them');
  ok(profile.st.every((s) => s.name && Number.isInteger(s.n)) && profile.st.length >= 4, 'profile numbers');
}
{
  const full = G.fresh();
  for (const k of Object.keys(full.st)) full.st[k] = 1000;
  const badges = G.badges(full);
  ok(badges.length >= 12 && new Set(badges.map((b) => b.id)).size === badges.length && badges.every((b) => b.icon && b.name && b.text), 'achievements: ' + badges.length);
  same(G.badges(G.fresh()), [], 'none for nothing');
}
section('a match pays fairly, moments are kept, achievements come from statistics');

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
