'use strict';
// Headless check of the Rookie rules in js/careergrowth.js and js/careerrules.js.
// 1. The rules.  2. Growing.  3. Choosing, also late.  4. Random careers.
// 5. Re-picking.  6. XP and replays.  7. Classic is as it was.  8. Pacing.
//   node tools/rookiegrowthcheck.js
//   node tools/rookiegrowthcheck.js --pin <folder of an unchanged game>   prints the Classic table
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const PIN = process.argv[2] === '--pin' ? path.resolve(process.argv[3]) : null;
const root = PIN || path.join(__dirname, '..');
const game = require(path.join(root, 'tools', 'headless.js'));
const w = game({ console: { log() {}, warn() {}, error: console.error } });
const FS = w.FS;
const G = FS.CareerGrowth;
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const hash = (v) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
// Seeded, so that a failure can be had again.
function dice(seed) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------- Classic, as a table of hashes
// Every answer the Classic functions give over the same random careers.
function classic() {
  const rnd = dice(11);
  const any = (l) => l[Math.floor(rnd() * l.length)];
  const fx = require('./rookiefixture.js'); // the base copy has none
  const all = FS.STARS.concat([FS.Legends.star(FS.Legends.clean(fx(FS).imported()))]);
  const out = { choices: [], grown: [], profiles: [], earned: [] };
  const COUNTS = ['games', 'goals', 'assists', 'saves', 'steals', 'blocks', 'fights', 'skills', 'specials', 'specialGoals', 'shots', 'touches', 'winner'];
  for (const s of all) {
    for (let run = 0; run < 6; run++) {
      let p = run === 5 ? G.fromV1(90) : G.fresh();
      p.xp = run === 5 ? 1080 : G.XP[9 - (run % 3)];
      let c;
      while ((c = G.choice(p, s))) {
        out.choices.push(c, G.pending(p));
        p = G.pick(p, s, any(c.options.filter((o) => !o.off)).id);
        out.grown.push(G.grow(s, p.picks));
      }
      out.grown.push(G.grow(s, [null, { l: 2, id: 'none' }, { l: 3, id: 'speed' }, { l: 10, id: 'sniper' }]));
      for (let i = 0; i < 6; i++) {
        const tally = COUNTS.reduce((t, k) => ((t[k] = Math.floor(rnd() * 4)), t), {});
        const ev = { tally, pos: s.pos, won: rnd() < 0.5, clean: rnd() < 0.3, potm: rnd() < 0.3, replay: i === 4, chapter: 'rio', fixture: 'first', title: 'X', xp: i !== 5 };
        const got = G.earn(p, ev);
        out.earned.push(got);
        p = got.person;
      }
      out.profiles.push(G.profile(p, s), G.badges(p), G.read(plain(p)));
    }
  }
  return Object.keys(out).reduce((o, k) => ((o[k] = hash(out[k])), o), {});
}
if (PIN) {
  console.log(JSON.stringify(classic()));
  process.exit(0);
}
// Taken from main before Rookie to Legend (e628a54's growth code).
const PINNED = { choices: 'b57cb303c3a22364', grown: 'e549aabfa1946662', profiles: '5ccf31f9f06126d8', earned: 'a268822d5a7d9b7c' };

const R = FS.CareerRules;
const K = G.under('rookie');
const fx = require('./rookiefixture.js')(FS);
let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};

// ---------------------------------------------------------------- the players
function rated(pos, stats, more) {
  const c = Object.assign({ pos, stats: Object.assign({}, stats), perk: {}, sig: null }, more);
  R.rate(c);
  return c;
}
// A star at rookie size, with the move and whatever else is the star's own.
function rookie(s) {
  const mean = Object.values(s.stats).reduce((a, v) => a + v, 0) / Object.values(s.stats).length;
  const stats = s.pos === 'gk' ? ['ref', 'div', 'thr'].reduce((o, k) => ((o[k] = Math.round(Math.min(80, Math.max(72, 76 + (s.stats[k] - mean) * 0.6)))), o), {}) : R.fit(s.stats);
  // Perks of the star's own, without what the ratings added to them.
  const was = { pos: s.pos, stats: s.stats, perk: {} };
  FS.rateStar(was);
  const own = {};
  for (const [k, v] of Object.entries(s.perk)) {
    if (k === 'tough' || k === 'brawn') own[k] = v - (was.perk[k] || 0);
    else if (k === 'speed' || k === 'power' || k === 'pass' || k === 'quick') {
      const x = v / (was.perk[k] || 1);
      if (Math.abs(x - 1) > 1e-6) own[k] = x;
    } else if (!(k in was.perk)) own[k] = v;
  }
  return rated(s.pos, stats, { id: s.id, n: s.n, perk: own, sig: Object.assign({}, s.sig) });
}
const legend = (l) => {
  const full = FS.Legends.star(FS.Legends.clean(l));
  return rated(full.pos, R.fit(full.stats), { id: 'legend', legend: true, n: full.n, sig: full.sig });
};
// A move nobody has, so no evolution.
const striker = () => rated('fwd', R.PRESETS.striker.stats, { sig: { k: 'none' } });
const everyone = FS.STARS.map(rookie).concat([legend(fx.imported()), legend(FS.Legends.fresh()), striker()]);
const at = (level, picks) => fx.person(G.XP[level - 1], picks);
const STAT = R.FOCUS_AT;
const values = (g) => Object.values(g.stats);

// ----------------------------------------------- 1. the rules
ok(G.under('classic') === G && G.under() === G && K !== G && K.under('rookie') === K && K.under('classic') === G, 'under');
for (const k of Object.keys(G)) ok(typeof K[k] === typeof G[k], 'rookie is missing ' + k);
same([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(R.cap), [80, 83, 85, 88, 90, 92, 94, 96, 98, 99], 'ceilings');
same([STAT, R.EACH, R.FOCUS], [[2, 4, 6, 8, 9], 1, 2], 'what a level gives');
for (const id in R.PRESETS) ok(R.legal(R.PRESETS[id].stats), id + ' is not a legal rookie');
section('one rule set per name, the ceilings and the presets');

// ----------------------------------------------- 2. growing
{
  const s = striker();
  const sho = STAT.map((l) => ({ l, id: 'sho' }));
  const line = (g) => R.OUT.map((k) => g.stats[k]).concat(g.ovr);
  same(line(K.grow(s, sho)), [78, 80, 72, 77, 68, 75], 'level 1, with no level given');
  same(line(K.grow(s, sho, 5)), [82, 88, 76, 81, 72, 80], 'the striker at level 5');
  same(line(K.grow(s, sho, 10)), [87, 99, 81, 86, 77, 86], 'the striker at level 10');
  same([K.grow(s, sho, 5).level, K.grow(s, sho, 5).cap, K.grow(s, sho, 99).level, K.grow(s, sho, 0).level], [5, 90, 10, 1], 'level and ceiling');
  same(line(K.grow(s, [], 10)), [87, 89, 81, 86, 77, 84], 'every pick still waiting');
  same(line(K.grow(s, [{ l: 0, id: 'pas' }, { l: 3, id: 'sho' }, { l: 2, id: 'wings' }], 10)), [87, 89, 81, 86, 77, 84], 'old lessons and nonsense give nothing');
  same(line(K.grow(s, [{ l: 2, id: 'sho' }, { l: 2, id: 'spd' }], 2)), [79, 83, 73, 78, 69, 76], 'a level picked twice');
  same(K.preview(R.PRESETS.striker.stats, 'sho', 5), { stats: { spd: 82, sho: 88, pas: 76, skl: 81, str: 72 }, ovr: 80 }, 'preview at 5');
  same(K.preview(R.PRESETS.striker.stats, 'sho'), { stats: { spd: 87, sho: 99, pas: 81, skl: 86, str: 77 }, ovr: 86 }, 'preview at 10');
  same(K.preview(R.PRESETS.striker.stats, 'sho', 1), { stats: R.PRESETS.striker.stats, ovr: 75 }, 'preview at 1');
  // Only the one trained can get to 99, whatever is chosen.
  const rnd = dice(3);
  for (let i = 0; i < 500; i++) {
    const g = K.grow(s, STAT.map((l) => ({ l, id: R.OUT[Math.floor(rnd() * 5)] })), 10);
    ok(values(g).filter((v) => v >= 99).length <= 1, 'two ratings at 99: ' + values(g));
  }
}
{
  // Keepers: the numbers on the pitch are the keeper curve's, at every step.
  const k = rated('gk', { ref: 76, div: 76, thr: 74 });
  const picks = STAT.map((l) => ({ l, id: 'ref' }));
  for (let level = 1; level <= 10; level++) {
    const g = K.grow(k, picks, level);
    const direct = rated('gk', g.stats);
    for (const q of ['react', 'dive', 'pass']) ok(Math.abs(g.perk[q] - direct.perk[q]) < 1e-9, 'keeper ' + q + ' at level ' + level + ': ' + g.perk[q] + ' / ' + direct.perk[q]);
    ok(g.ovr === direct.ovr, 'keeper overall at level ' + level);
  }
  same(K.grow(k, picks, 10).stats, { ref: 95, div: 85, thr: 83 }, 'a keeper at level 10');
  const flat = Object.assign({ pos: 'gk', stats: k.stats, perk: {} });
  FS.rateStar(flat);
  ok(k.perk.react < flat.perk.react && k.perk.dive > flat.perk.dive, 'the curve does not help a rookie keeper');
  const today = rated('fwd', R.PRESETS.striker.stats);
  const old = { pos: 'fwd', stats: R.PRESETS.striker.stats, perk: {} };
  FS.rateStar(old);
  same(today.perk, old.perk, 'an outfield rookie is rated like anyone else');
}
{
  // Perks of one's own survive the growing.
  const s = rookie(FS.STARS.find((x) => x.id === 'bala'));
  const g = K.grow(s, [], 10);
  const blank = (stats) => rated('def', stats).perk;
  ok(Math.abs(g.perk.power / blank(g.stats).power - 1.05) < 1e-9, 'Hombre Bala lost his hard shot: ' + g.perk.power / blank(g.stats).power);
}
section('the known answers, one 99 at most, and keepers on their own curve');

// ----------------------------------------------- 3. choosing, also late
{
  const s = striker();
  const opt = (c, id) => c.options.find((o) => o.id === id);
  // Level 6 with level 2 never chosen: what is shown is the player of today.
  const p = at(6, [{ l: 3, id: 'speed' }, { l: 4, id: 'sho' }, { l: 5, id: 'none' }, { l: 6, id: 'sho' }]);
  const c = K.choice(p, s);
  same([c.level, c.kind, c.left], [2, 'stat', 0], 'the oldest first');
  same([opt(c, 'sho').was, opt(c, 'sho').now], [89, 91], 'a late pick, at level 6');
  same(K.grow(s, K.pick(p, s, 'sho').picks, 6).stats.sho, 91, 'and what the card then says');
  same(K.pending(at(6)), 5, 'five waiting at level 6');
  same(K.pending(fx.person(1080, [{ l: 0, id: 'pas' }])), 9, 'an old lesson stands in for nothing');
  ok(K.choice(at(1), s) === null && K.pick(at(1), s, 'sho') === null, 'nothing to choose at level 1');
  // Traits: what is held for a later level is not offered again.
  const late = K.choice(at(7, [{ l: 2, id: 'sho' }, { l: 4, id: 'sho' }, { l: 5, id: 'none' }, { l: 6, id: 'sho' }, { l: 7, id: 'speed' }]), s);
  ok(late.level === 3 && late.kind === 'trait' && !opt(late, 'speed'), 'level 3 offers the level 7 trait again');
  // Already as high as it goes. No legal rookie gets here, so this one is made up.
  const full = rated('fwd', { spd: 99, sho: 99, pas: 99, skl: 99, str: 99 }, { sig: { k: 'none' } });
  const rest = K.choice(at(2), full);
  ok(rest.options.length === 6 && rest.options.filter((o) => !o.off).map((o) => o.id).join() === 'rest', 'a full player has a day off and nothing else');
  const slept = K.pick(at(2), full, 'rest');
  ok(slept && K.pending(slept) === 0 && K.reconcile(slept, full) === slept && K.pick(at(2), full, 'sho') === null, 'the day off');
  const one = rated('fwd', { spd: 83, sho: 70, pas: 70, skl: 70, str: 70 }, { sig: { k: 'none' } });
  const some = K.choice(at(2), one);
  ok(opt(some, 'spd').off && opt(some, 'spd').was === opt(some, 'spd').now && !opt(some, 'sho').off && !opt(some, 'rest'), 'one rating full');
  same(one.stats.spd, K.grow(one, [{ l: 2, id: 'spd' }], 2).stats.spd, 'a ceiling never takes a rating down');
  // Mastery is listed with the traits, as in Classic, and no further slot.
  const g = K.grow(s, fx.long().people.captain.picks, 10);
  same([g.traits.length, g.evo.length, g.mastery && g.mastery.id], [3, 0, 'star'], 'a move with no evolution gets none');
}
section('late choices show what the card will show, and nobody is stuck');

// ----------------------------------------------- 4. random careers
{
  const snap = () => JSON.stringify([FS.STARS, everyone]);
  const before = snap();
  const rnd = dice(29);
  const any = (l) => l[Math.floor(rnd() * l.length)];
  let made = 0;
  for (let run = 0; run < 600; run++) {
    const s = everyone[run % everyone.length];
    const level = 1 + Math.floor(rnd() * 10);
    let p = at(level);
    let c;
    let n = 0;
    // Choose everything, now and then putting an early choice back to make it late.
    let again = 3;
    while ((c = K.choice(p, s)) && n++ < 40) {
      ok(c.options.length >= 2 && c.options.length <= 6 && new Set(c.options.map((o) => o.id)).size === c.options.length, s.n + ' level ' + c.level + ' options');
      const open = c.options.filter((o) => !o.off);
      ok(open.length, s.n + ' level ' + c.level + ' is stuck');
      const o = any(open);
      const q = K.pick(p, s, o.id);
      made++;
      ok(q && q !== p && q.picks.length === p.picks.length + 1, s.n + ' pick did nothing');
      ok(K.reconcile(q, s) === q, s.n + ' level ' + c.level + ' ' + o.id + ' was offered and then taken back: ' + JSON.stringify(q.picks));
      if (c.kind === 'stat' && o.was !== null) {
        same([K.grow(s, p.picks, level).stats[o.id], K.grow(s, q.picks, level).stats[o.id]], [o.was, o.now], s.n + ' shown gain at level ' + c.level + ' of ' + level);
      }
      p = q;
      if (again && p.picks.length > 1 && rnd() < 0.2) {
        again--;
        p = Object.assign(plain(p), { picks: p.picks.filter((x) => x !== any(p.picks)) });
      }
    }
    ok(K.pending(p) === 0, s.n + ' still has choices');
    let last = null;
    for (let l = 1; l <= level; l++) {
      const g = K.grow(s, p.picks, l);
      ok(values(g).every((v) => v <= R.cap(l)), s.n + ' above the ceiling at level ' + l + ': ' + values(g));
      ok(!last || values(g).every((v, i) => v >= values(last)[i]), s.n + ' went down at level ' + l);
      last = g;
    }
    const g = K.grow(s, p.picks, level);
    same(plain(g), plain(K.grow(s, p.picks, level)), s.n + ' grown twice');
    ok(g.stats !== s.stats && g.perk !== s.perk && (!s.sig || g.sig !== s.sig), s.n + ' shares with the star');
    ok(g.traits.length <= 3 && new Set(g.traits.map((t) => t.id)).size === g.traits.length && g.evo.length <= 1, s.n + ' traits');
    const back = K.read(plain(p));
    same(back.picks, p.picks, s.n + ' picks through JSON');
    same(plain(K.grow(s, back.picks, level)), plain(g), s.n + ' grown after a save');
    // Junk and second picks for a level change nothing.
    const junk = p.picks.concat(p.picks.map((q) => ({ l: q.l, id: 'sho' })), [null, 4, { l: 12, id: 'sho' }, { l: '2', id: 'sho' }, { l: 2.5, id: 'sho' }]);
    same(plain(K.grow(s, junk, level).stats), plain(g.stats), s.n + ' junk picks');
    same(plain(K.grow(s, p.picks.slice().reverse(), level)), plain(g), s.n + ' order in the save');
    const profile = K.profile(p, s);
    ok(profile.picks.length === p.picks.filter((q) => q.id !== 'rest' && q.id !== 'nap').length && profile.picks.every((q) => q.name && q.icon && q.text), s.n + ' profile: ' + JSON.stringify([profile.picks, p.picks]));
  }
  ok(snap() === before, 'a star was changed');
  ok(made > 1500, 'too few choices tried: ' + made);
}
section('600 random careers: under the ceiling, only upwards, the same after a save, nothing shared');

// ----------------------------------------------- 5. choosing again
{
  const long = fx.long();
  const tarzan = rookie(FS.STARS.find((s) => s.id === 'tarzan'));
  const p = long.people.captain;
  const copy = plain(p);
  const fits = K.reconcile(p, tarzan);
  same(plain(p), copy, 'reconcile changed the person');
  // The captain's picks, tried on Tarzán: only what Tarzán could have taken stays.
  ok(fits.xp === p.xp && fits.picks.every((q) => p.picks.some((x) => x.l === q.l && x.id === q.id)), 'reconcile adds nothing');
  ok(K.reconcile(fits, tarzan) === fits, 'reconcile twice');
  const has = (x, l) => x.picks.some((q) => q.l === l);
  const none = K.reconcile(p, striker());
  ok(!has(none, 5) && has(none, 2) && has(none, 10) && K.pending(none) === 1 && K.choice(none, striker()) !== null, 'a captain with no evolution keeps the rest: ' + JSON.stringify(none.picks));
  const wrong = at(7, [{ l: 0, id: 'pas' }, { l: 2, id: 'ref' }, { l: 3, id: 'speed' }, { l: 4, id: 'rest' }, { l: 7, id: 'speed' }, { l: 9, id: 'sho' }, { l: 6, id: 'sho' }]);
  same(K.reconcile(wrong, striker()).picks, [{ l: 3, id: 'speed' }, { l: 6, id: 'sho' }], 'another position, a trait twice, a needless day off, a level not reached');
  const own = rookie(FS.STARS.find((s) => s.id === 'caroloca')); // runs all day already
  same(K.reconcile(at(3, [{ l: 3, id: 'lungs' }]), own).picks, [], 'a trait the star was born with');
  const free = K.retrain(p);
  ok(free !== p && free.picks.length === 0 && free.xp === p.xp && K.pending(free) === 9, 'retrain');
  same(plain([free.st, free.marks, free.cups, free.how]), plain([p.st, p.marks, p.cups, p.how]), 'retrain keeps the rest');
  same(plain(p), copy, 'retrain changed the person');
}
section('a new captain or a second thought: only what cannot be is taken out');

// ----------------------------------------------- 6. XP and replays
{
  const tally = { goals: 2, assists: 1, shots: 3, steals: 2, touches: 9, winner: 1 };
  const ev = (o) => Object.assign({ tally, pos: 'fwd', won: true, clean: false, potm: true, replay: false, xp: true, chapter: 'rio', fixture: 'first', title: 'X' }, o);
  const p = G.fresh();
  const all = K.earn(p, ev({}));
  same(plain(all), plain(G.earn(p, ev({}))), 'a first play pays as in Classic');
  const again = K.earn(p, ev({ replay: true }));
  same([again.gained, again.person.xp, again.parts.length, again.parts[0].text, again.parts[0].n], [Math.floor(all.gained / 2), Math.floor(all.gained / 2), 1, 'Replay: half XP', Math.floor(all.gained / 2)], 'a replay');
  same(plain([again.person.st, again.person.marks]), plain([all.person.st, all.person.marks]), 'a replay counts like any match');
  const odd = K.earn(p, ev({ replay: true, won: false, potm: false, tally: { saves: 0, touches: 1 } }));
  same(odd.gained, 10, 'half of 21, rounded down');
  const nothing = K.earn(p, ev({ replay: true, xp: false }));
  same([nothing.gained, nothing.parts.length, nothing.person.st.games], [0, 0, 1], 'no XP is no XP');
  same(G.earn(p, ev({ replay: true })).gained, 0, 'a Classic replay still pays nothing');
}
section('a replay pays half, rounded down, as one line');

// ----------------------------------------------- 7. Classic is as it was
{
  const now = classic();
  for (const k of Object.keys(now)) ok(now[k] === PINNED[k], 'Classic ' + k + ' changed: ' + now[k] + ', was ' + PINNED[k]);
  const p = at(5);
  ok(G.reconcile(p, striker()) === p, 'Classic reconcile');
  console.log('     ' + JSON.stringify(now));
}
section('Classic choices, ratings, profiles and XP are the same as before');

// ----------------------------------------------- 8. pacing
// Tallies from real CPU matches, then careers drawn from them.
{
  const rnd = dice(5);
  w.seed = dice(17);
  vm.runInContext('Math.random = window.seed', w);
  const out = FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos !== 'gk');
  const gks = FS.STARS.map((s, i) => i).filter((i) => FS.STARS[i].pos === 'gk');
  const lines = [[], []]; // lost or drawn, won
  const N = 60;
  for (let n = 0; n < N; n++) {
    const pool = out.slice();
    const take = () => pool.splice(Math.floor(w.seed() * pool.length), 1)[0];
    const squads = [0, 1].map((t) => [gks[(n + t) % gks.length], take(), take(), take()]);
    const m = new FS.Match({ venue: FS.VENUE_ORDER[n % 3], teams: [n % 6, (n + 1) % 6], squads, humans: [null, null], duration: 90, halfTime: false, ending: 'draw' });
    FS.Tally.watch(m);
    for (let i = 0; !m.done && i < 120 * 600; i++) m.update(1 / 120);
    const sum = (l) => G.worth(l, l.pos, !m.score[1 - l.team]).reduce((a, q) => a + q.n, 0);
    const best = m.tally.lines.reduce((a, b) => (sum(b) > sum(a) ? b : a));
    for (const l of m.tally.lines) {
      const won = m.score[l.team] > m.score[1 - l.team];
      lines[won ? 1 : 0].push({ tally: Object.assign({}, l), pos: l.pos, won, clean: !m.score[1 - l.team], potm: l === best, replay: false, xp: true });
    }
  }
  const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const found = {};
  for (const [name, share] of [['all won', 1], ['all lost', 0], ['half and half', 0.5]]) {
    const to = { 2: [], 3: [], 10: [] };
    let gain = 0;
    let games = 0;
    for (let run = 0; run < 1000; run++) {
      let p = G.fresh();
      let level = 1;
      for (let i = 1; level < 10; i++) {
        const side = lines[rnd() < share ? 1 : 0];
        const got = K.earn(p, side[Math.floor(rnd() * side.length)]);
        p = got.person;
        gain += got.gained;
        games++;
        for (; level < got.after.level; level++) if (to[level + 1]) to[level + 1].push(i);
      }
    }
    found[name] = [median(to[2]), median(to[3]), median(to[10])];
    console.log(`     ${name.padEnd(14)} ${(gain / games).toFixed(1)} XP a match; level 2 after ${found[name][0]}, level 3 after ${found[name][1]}, level 10 after ${found[name][2]} matches (medians of 1000 careers, tallies from ${N} matches)`);
  }
  ok(found['all won'][0] <= 2 && found['all lost'][0] <= 2, 'the first level takes too long');
  ok(found['half and half'][1] >= 2 && found['half and half'][1] <= 5, 'the first trait is off its mark');
  ok(found['all won'][2] >= 22 && found['all lost'][2] <= 48, 'level 10 is off its mark');
}
section('pacing');

console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
process.exit(bad ? 1 : 0);
