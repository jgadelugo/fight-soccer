'use strict';
// Headless check of Rookie to Legend's roster and match (js/careerrookie.js, and the
// rookie side of js/careerrival.js and js/careermatch.js).
// 1. The rookies.  2. Captains, levels, picks.  3. Plans dressed.  4. What a card says
// is what plays.  5. Bad plans.  6. The rival.  7. Classic as it was, nothing leaks.
// 8. CPU matches: the two starting crews are even.
//   node tools/rookierostercheck.js [matches each way]     under a minute as it is
//   node tools/rookierostercheck.js 4000 --all             and every home and city
const { fork } = require('child_process');
const crypto = require('crypto');
const os = require('os');
const vm = require('vm');
const game = require('./headless.js');
const { planner, cpu, play, quiet } = require('./careermatchcheck.js');

const PREFS = { fight: 0, replay: false };
const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
const sha = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 16);
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CREWS = [
  { gk: 'loco', out: ['tarzan', 'becks'] },
  { gk: 'dibu', out: ['bala', 'rainha'] },
];
// A plan (v2) with these two crews and captains, not yet dressed.
function bare(FS, captains, origins) {
  const side = (i) => {
    const o = FS.Career.ORIGINS[origins[i]];
    return { name: o.name, short: o.short, full: o.crew, kit: Object.assign({}, o.kit), captain: FS.Career.ready(captains[i]), gk: CREWS[i].gk, out: CREWS[i].out.slice() };
  };
  return { v: 2, attempt: 'r1', chapter: 'rio', fixture: 'first', n: 1, kind: 'rival', title: 'T', replay: false, venue: 'rio', difficulty: 'normal', duration: 90, items: null, ending: 'pens', fight: null, start: null, sides: [side(0), side(1)] };
}
// Both crews at a level, each having taken what suits him.
function rookiePlan(FS, captains, origins, levels, boss) {
  const K = FS.CareerRookie;
  const p = bare(FS, captains, origins);
  const who = (i) => {
    const out = {};
    for (const key of ['captain', p.sides[i].gk].concat(p.sides[i].out)) {
      const base = key === 'captain' ? FS.Legends.star(i && boss ? K.boss(p.sides[i].captain) : K.captain(p.sides[i].captain)) : K.star(key);
      out[key] = { level: levels[i], picks: K.picks(base, levels[i]) };
    }
    return out;
  };
  const you = who(0);
  p.sides[0].captain = K.captain(p.sides[0].captain); // as the career keeps yours
  return K.dress(p, { you, rival: who(1), level: levels[1], boss: !!boss });
}

// --------------------------------------------- matches, in other processes
// job: { plan: 'rookie' | 'classic', captains, origins, levels, boss, swap, from, n, difficulty }
function matches(job) {
  const w = game({ console: quiet });
  const FS = w.FS;
  const math = vm.runInContext('Math', w);
  const out = { played: 0, won: 0, gf: 0, ga: 0, saves: 0 };
  for (let i = job.from; i < job.from + job.n; i++) {
    math.random = seeded(1000 + i);
    const plan = job.plan === 'classic' ? bare(FS, job.captains, job.origins) : rookiePlan(FS, job.captains, job.origins, job.levels, job.boss);
    plan.difficulty = job.difficulty || 'normal';
    if (job.swap) plan.sides.reverse();
    const m = play(cpu(w, FS.CareerMatch.start(plan, PREFS)));
    const r = FS.CareerMatch.result(m);
    FS.CareerMatch.end();
    if (!r) continue;
    const mine = job.swap ? 1 : 0;
    out.played++;
    out.won += r.winner === mine ? 1 : 0;
    out.gf += r.score[mine];
    out.ga += r.score[1 - mine];
    out.saves += m.stats[0].saves + m.stats[1].saves;
  }
  return out;
}

if (process.argv[2] === 'worker') {
  process.send(matches(JSON.parse(process.argv[3])), () => process.exit(0));
  return;
}

const LANES = Math.min(8, Math.max(2, os.cpus().length - 2));
// Each job in pieces, at most LANES processes at once. The same matches however it is cut.
async function all(jobs) {
  const pieces = [];
  for (const job of jobs) {
    job.got = { played: 0, won: 0, gf: 0, ga: 0, saves: 0, asked: job.n };
    const size = Math.max(25, Math.ceil(job.n / LANES));
    for (let from = 0; from < job.n; from += size) pieces.push({ job, piece: Object.assign({}, job, { got: undefined, from, n: Math.min(size, job.n - from) }) });
  }
  let next = 0;
  const run = ({ job, piece }) =>
    new Promise((done) => {
      fork(__filename, ['worker', JSON.stringify(piece)])
        .on('message', (r) => {
          for (const k of Object.keys(r)) job.got[k] += r[k];
        })
        .on('exit', done);
    });
  const lane = async () => {
    while (next < pieces.length) await run(pieces[next++]);
  };
  await Promise.all(Array.from({ length: LANES }, lane));
}

// ---------------------------------------------------------------- the checks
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

const w = game({ console: quiet });
const FS = w.FS;
const L = FS.Legends;
const C = FS.CareerMatch;
const K = FS.CareerRookie;
const R = FS.CareerRival;
const Rules = FS.CareerRules;
const RG = FS.CareerGrowth.under('rookie');
const OUT = Rules.OUT;
const stars = () => sha(plain(FS.STARS));
const shared = () => JSON.stringify([FS.STARS, FS.TEAMS, Array.from(FS.Rivals), FS.Ladder.BOSSES, L.store, Object.keys(FS.Career.CAPTAINS).map((id) => FS.Career.ready(id))]);
const before = shared();
const starsBefore = stars();

// ------------------------------------------------------------ 1. the rookies
{
  const rows = [];
  for (const s of FS.STARS) {
    const r = K.star(s.id);
    ok(r && r !== s && r.id === s.id && r === K.star(s.id), s.id + ': one rookie, kept');
    if (!r) continue;
    const v = Object.values(r.stats);
    ok(v.every((n) => Number.isInteger(n) && n >= Rules.LOW && n <= Rules.HIGH), s.id + ': a rating out of range ' + v);
    if (s.pos === 'gk') ok(r.ovr >= 74 && r.ovr <= 80 && r.stats.ref <= 80, s.id + ': keeper overall ' + r.ovr);
    else ok(r.ovr >= 72 && r.ovr <= 76, s.id + ': overall ' + r.ovr);
    ok(r.n === s.n && r.pos === s.pos && r.num === s.num && r.hair === s.hair && r.perkT === s.perkT, s.id + ': not himself');
    same(plain(r.sig), plain(s.sig), s.id + ': special');
    // What is his own in the perk is as it was; the rest is what his new ratings give.
    const fresh = { pos: r.pos, stats: r.stats, perk: {} };
    const old = { pos: s.pos, stats: s.stats, perk: {} };
    FS.rateStar(old);
    Rules.rate(fresh);
    for (const k of Object.keys(s.perk)) {
      if (k in old.perk) continue;
      same(r.perk[k], s.perk[k], s.id + ': own perk ' + k);
    }
    if (s.pos !== 'gk') {
      for (const k of ['speed', 'power', 'pass', 'quick']) ok(Math.abs(r.perk[k] / fresh.perk[k] - s.perk[k] / old.perk[k]) < 1e-5, s.id + ': perk ' + k);
      for (const k of ['tough', 'brawn']) ok(Math.abs(r.perk[k] - fresh.perk[k] - (s.perk[k] - old.perk[k])) < 1e-5, s.id + ': perk ' + k);
    }
    ok(Object.isFrozen(r) && Object.isFrozen(r.stats) && Object.isFrozen(r.perk) && Object.isFrozen(r.sig), s.id + ': a caller could change it');
    const g = RG.grow(r, K.picks(r, 10), 10);
    ok(g !== r && g.stats !== r.stats && g.perk !== r.perk && g.sig !== r.sig, s.id + ': grow does not copy');
    rows.push(r);
  }
  for (const s of rows) {
    for (const o of rows) {
      if (s === o || (s.pos === 'gk') !== (o.pos === 'gk')) continue;
      const apart = Object.keys(s.stats).reduce((a, k) => a + Math.abs(s.stats[k] - o.stats[k]), 0);
      ok(apart >= (s.pos === 'gk' ? 6 : 4), s.id + ' and ' + o.id + ' are alike (' + apart + ')');
    }
  }
  ok(K.star('nobody') === null && K.star('constructor') === null && K.star(undefined) === null, 'nobody is somebody');
  console.log('     ' + 'star'.padEnd(10) + OUT.join(' ') + '  ovr   (keepers: ref div thr)');
  for (const r of rows) console.log('     ' + r.id.padEnd(10) + Object.values(r.stats).join('  ') + (r.pos === 'gk' ? '      ' : '') + '   ' + r.ovr);
  section(rows.length + ' rookies');
}

// ------------------------------------------------ 2. captains, levels, picks
const captains = Object.keys(FS.Career.CAPTAINS);
{
  const all = captains.map((id) => FS.Career.ready(id)).concat(FS.Ladder.BOSSES.map((b) => L.clean(b.legend)), [L.fresh()]);
  for (const l of all) {
    const keep = plain(l);
    const c = K.captain(l);
    const b = K.boss(l);
    for (const [q, what] of [[c, 'captain'], [b, 'boss']]) {
      ok(q && q !== l && q.stats !== l.stats && q.power !== l.power && L.isRookie(q), l.n + ': ' + what + ' is not a rookie copy');
      same(plain(L.clean(q)), plain(q), l.n + ': ' + what + ' as clean gives it');
      ok(Rules.legal(q.stats), l.n + ': ' + what + ' ratings ' + JSON.stringify(q.stats));
    }
    same(plain(c.power), plain(L.basic(l.power)), l.n + ': a captain has the small power');
    same(plain(b.power), plain(l.power), l.n + ': a boss has all of his');
    same(plain(l), keep, l.n + ' was changed');
  }
  ok(K.captain(null) === null && K.boss(7) === null, 'a captain out of nothing');
  same([[1], [1, 1, 1, 1], [3, 3, 3, 3], [5, 4, 4, 4], [10, 10, 10, 10], [2, 1, 1, 1], []].map(K.recruitLevel), [1, 1, 2, 3, 9, 1, 1], 'recruit levels');
  const city = (order, of) => Array.from({ length: of }, (x, i) => K.foeLevel({ order, kind: 'local', n: i + 1, of }));
  for (const [order, of, lo, hi] of [[1, 5, 1, 3], [2, 8, 3, 6], [3, 8, 6, 8]]) {
    const got = city(order, of);
    ok(got[0] === lo && got[of - 1] === hi && got.every((v, i) => v >= lo && v <= hi && (!i || v >= got[i - 1])), 'city ' + order + ': ' + got);
    ok(K.foeLevel({ order, kind: 'boss', n: of, of }) === hi + 1, 'city ' + order + ' boss');
  }
  const odd = [undefined, {}, { order: 9, kind: 'boss', n: 9, of: 3 }, { order: 1, kind: 'side', n: 1, of: 1 }, { order: 'x', n: NaN, of: NaN }];
  ok(odd.map(K.foeLevel).every((v) => Number.isInteger(v) && v >= 1 && v <= 10), 'a level out of rubbish: ' + odd.map(K.foeLevel));

  const bases = FS.STARS.map((s) => K.star(s.id)).concat(captains.map((id) => L.star(K.captain(FS.Career.ready(id)))));
  for (const base of bases) {
    for (let level = 1; level <= 10; level++) {
      const picks = K.picks(base, level);
      let p = RG.fresh();
      p.xp = RG.XP[level - 1];
      let legal = true;
      for (const q of picks) {
        const c = RG.choice(p, base);
        const next = c && c.level === q.l && RG.pick(p, base, q.id);
        if (!next) legal = false;
        else p = next;
      }
      ok(legal && !RG.choice(p, base) && picks.length === level - 1, base.n + ' level ' + level + ': picks ' + JSON.stringify(plain(picks)));
      if (level === 2 && picks.length) {
        const best = Math.max(...Object.values(base.stats));
        ok(base.stats[picks[0].id] === best || RG.choice(Object.assign(RG.fresh(), { xp: RG.XP[1] }), base).options.filter((o) => base.stats[o.id] > base.stats[picks[0].id]).every((o) => o.off), base.n + ' does not train his best first');
      }
    }
  }
  same(plain(K.picks(null, 5)), [], 'picks for nobody');
  section('captains, bosses, levels and picks');
}

// ------------------------------------------------------------ 3. plans dressed
const chapterPlans = [];
{
  const P = planner(w);
  for (let n = 1; n <= 5; n++) chapterPlans.push(['rio', P.plan(n, {})]);
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'js/chapters/buenosaires.js'), 'utf8');
  const paris = require('fs').readFileSync(require('path').join(__dirname, '..', 'js/chapters/paris.js'), 'utf8');
  const bue = require('./buenosaires-fixture.js')(FS);
  const par = require('./paris-fixture.js')(FS);
  for (const [name, fx, text] of [['bue', bue, source], ['par', par, paris]]) {
    const ids = [...text.matchAll(/^ {4}event\('(\w+)'/gm)].map((q) => q[1]);
    ok(ids.length === 8, name + ': found ' + ids.length + ' events');
    for (const e of ids) chapterPlans.push([name, fx.plan(e)]);
  }
  for (const [chapter, plan] of chapterPlans) {
    ok(plan, chapter + ': no plan');
    if (!plan) continue;
    plan.extra = { kept: [1, 2] };
    plan.sides[0].mine = 'kept';
    const keep = plain(plan);
    const s = plan.sides[0];
    const who = { you: { captain: { level: 4, picks: [] }, [s.gk]: { level: 2, picks: K.picks(K.star(s.gk), 2) } }, rival: null, level: 3 };
    for (const out of s.out) who.you[out] = { level: 3, picks: K.picks(K.star(out), 3) };
    const got = K.dress(plan, who);
    const what = chapter + ' ' + plan.fixture;
    same(plain(plan), keep, what + ': the plan was changed');
    ok(got && got !== plan && got.ruleset === 'rookie' && got.sides[0] !== s, what + ': not dressed');
    if (!got) continue;
    // A chapter's own match rules stay where the chapter looks for them.
    same(got.rules, plan.rules === undefined ? 'rookie' : plan.rules, what + ': rules');
    same([got.extra, got.sides[0].mine], [plan.extra, 'kept'], what + ': a field was lost');
    for (const t of [0, 1]) {
      const side = got.sides[t];
      const keys = ['captain', side.gk].concat(side.out);
      same(Object.keys(side.lv).sort(), keys.slice().sort(), what + ': levels ' + t);
      ok(keys.every((k) => (side.up[k] || []).length === (!t && k === 'captain' ? 0 : side.lv[k] - 1)), what + ': picks ' + t);
      ok(L.isRookie(side.captain), what + ': captain ' + t);
    }
    same(plain(got.sides[0].captain.power), plain(L.clean(s.captain).power), what + ': your power');
    same(plain(got.sides[1].captain.power), plain(L.basic(plan.sides[1].captain.power)), what + ': their power');
    same(plain(K.dress(plan, Object.assign({}, who, { boss: true })).sides[1].captain.power), plain(L.clean(plan.sides[1].captain).power), what + ': a boss’s power');
    const theirs = plan.sides[1];
    const rival = { captain: { level: 6, picks: [{ l: 2, id: 'spd' }] } };
    const r = K.dress(plan, Object.assign({}, who, { rival }));
    ok(r && r.sides[1].lv.captain === 6 && r.sides[1].up.captain.length === 1 && r.sides[1].lv[theirs.gk] === 3, what + ': your rival');
    // And it plays, with the chapter's rules put on as js/road.js does.
    const m = C.start(got, PREFS);
    ok(m, what + ': does not start');
    if (!m) continue;
    const ch = FS.CareerChapters.get(chapter);
    if (ch && ch.dress) ch.dress(m, got);
    play(cpu(w, m));
    ok(C.result(m), what + ': does not finish');
    C.end();
  }
  const p = bare(FS, ['mareo', 'chancla'], ['barcelona', 'madrid']);
  const who = { you: {}, level: 2 };
  const nothing = [
    [null, who], [{}, who], [Object.assign(plain(p), { v: 1 }), who], [Object.assign(plain(p), { sides: [p.sides[0]] }), who], [p, null], [p, {}],
    [Object.assign(plain(p), { sides: [p.sides[0], null] }), who],
    [Object.assign(plain(p), { sides: [Object.assign(plain(p.sides[0]), { captain: null }), p.sides[1]] }), who],
    [Object.assign(plain(p), { sides: [Object.assign(plain(p.sides[0]), { gk: 'nobody' }), p.sides[1]] }), who],
  ];
  nothing.forEach(([a, b], i) => ok(K.dress(a, b) === null, 'dressed out of rubbish ' + i));
  section(chapterPlans.length + ' plans from three chapters dressed and played');
}

// ------------------------------------------------- 4. what a card says plays
{
  // Made-up picks: whatever is on offer, turn and turn about.
  function madeUp(base, level, which) {
    let p = RG.fresh();
    p.xp = RG.XP[level - 1];
    let c;
    for (let i = 0; (c = RG.choice(p, base)); i++) {
      const open = c.options.filter((o) => !o.off);
      p = RG.pick(p, base, open[(i + which) % open.length].id);
    }
    return p.picks;
  }
  const homes = Object.keys(FS.Career.ORIGINS);
  let checked = 0;
  [1, 2, 4, 5, 7, 10].forEach((level, n) => {
    const origin = homes[(n * 2) % homes.length];
    const pair = FS.Career.pairOf(origin);
    const plan = bare(FS, pair, [origin, FS.Career.ORIGINS[origin].rivalOrigin]);
    plan.ruleset = 'rookie';
    for (const t of [0, 1]) {
      const s = plan.sides[t];
      s.captain = K.captain(s.captain);
      s.lv = {};
      s.up = {};
      ['captain', s.gk].concat(s.out).forEach((key, i) => {
        s.lv[key] = Math.max(1, level - (i % 2)); // not all the same
        const base = key === 'captain' ? L.star(s.captain) : K.star(key);
        if ((i + t + n) % 3) s.up[key] = madeUp(base, s.lv[key], i + n); // and some have picked nothing
      });
    }
    const keep = plain(plan);
    const m = C.start(plan, PREFS);
    ok(m, 'level ' + level + ' does not start');
    if (!m) return;
    same(plain(plan), keep, 'level ' + level + ': the plan was changed');
    for (const p of m.players) {
      const s = plan.sides[p.team];
      const key = p.look.legend ? 'captain' : p.look.id;
      const base = p.look.legend ? L.star(s.captain) : K.star(key);
      const g = RG.grow(base, s.up[key] || [], s.lv[key]);
      const of = (q) => plain([q.stats, q.ovr, q.perk, q.sig, q.traits, q.evo, q.mastery]);
      same(of(p.look), of(g), 'level ' + level + ' ' + key + ': the pitch and the card');
      ok(p.perk === p.look.perk && p.sig === p.look.sig && p.look !== base && p.look !== FS.STARS.find((q) => q.id === key), 'level ' + level + ' ' + key + ': numbers');
      ok(m.teams[p.team].def.players[m.players.indexOf(p) % 4] === p.look, 'level ' + level + ' ' + key + ': the team sheet');
      checked++;
    }
    const tally = m.tally.lines.map((q) => q.key + q.pos);
    same(tally, m.players.map((p) => (p.look.legend ? 'captain' : p.look.id) + (p.look.pos || p.role)), 'level ' + level + ': the tally');
    play(cpu(w, m));
    ok(C.result(m), 'level ' + level + ' does not finish');
    C.end();
  });
  section(checked + ' players on the pitch as grow gives them, both teams');
}

// ------------------------------------------------------------- 5. bad plans
{
  const good = () => rookiePlan(FS, ['mareo', 'chancla'], ['barcelona', 'madrid'], [3, 2]);
  const broke = (f) => {
    const p = good();
    f(p);
    return p;
  };
  const BAD = [];
  for (const t of [0, 1]) {
    for (const key of ['captain', CREWS[t].gk].concat(CREWS[t].out)) {
      for (const v of [undefined, 0, 11, 2.5, '3', null]) BAD.push(broke((p) => (p.sides[t].lv[key] = v)));
    }
    BAD.push(broke((p) => delete p.sides[t].lv), broke((p) => (p.sides[t].lv = 3)), broke((p) => (p.sides[t].captain = FS.Career.ready('mareo'))));
  }
  for (const v of ['legend', 'Rookie', '', 0, true, [], {}]) BAD.push(broke((p) => (p.ruleset = v)));
  for (const v of ['legend', 7, false, ['rookie'], 'classic']) BAD.push(broke((p) => (p.rules = v)));
  BAD.forEach((p, i) => {
    L.enter(L.fresh(), L.fresh());
    ok(C.start(p, PREFS) === null, 'bad plan ' + i + ' was accepted');
    ok(FS.legendStars.every((s) => !s), 'bad plan ' + i + ' left a Legend in');
  });
  for (const fine of [good(), broke((p) => delete p.ruleset), broke((p) => delete p.rules), broke((p) => (p.rules = { coach: true })), broke((p) => (p.sides[0].up = 'lots'))]) {
    const m = C.start(fine, PREFS);
    ok(m && m.players.every((q) => Math.max(...Object.values(q.look.stats)) <= 99 && q.look !== FS.STARS.find((s) => s.id === q.look.id)), 'a good rookie plan refused');
    C.end();
  }
  section(BAD.length + ' bad plans refused with nothing left over');
}

// -------------------------------------------------------------- 6. the rival
// What the rival took and became before there were Rookie rules, from the main copy
// of the game as it was (e628a54).
const PINNED_RIVAL = '17ba606ac6670184';
function classicRival() {
  const G = FS.CareerGrowth;
  const out = [];
  for (const captain of ['chancla', 'mareo', 'trueno', 'nebbia']) {
    for (const xp of [0, 100, 300, 560, 1100]) {
      const rival = { captain, gk: 'dibu', out: ['bala', 'rainha'], bench: [], people: {} };
      for (const k of [captain, 'dibu', 'bala', 'rainha']) rival.people[k] = { xp };
      out.push(['captain', 'dibu', 'bala', 'rainha'].map((k) => R.up(rival, k, k === 'captain' ? L.star(FS.Career.ready(captain)) : FS.STARS.find((s) => s.id === k))));
      const random = seeded(xp + captain.length);
      let calls = 0;
      let r = rival;
      for (let i = 0; i < 40; i++) {
        r = R.grow(r, { story: true, yourLevel: 1 + (i % 10), free: ['rei', 'pulga', 'chipi', 'capitano', 'oscar', 'arana'] }, () => (calls++, random()));
      }
      out.push([plain(r), calls, G.levelOf(r.people.bala.xp).level]);
    }
  }
  return sha(out);
}
{
  ok(classicRival() === PINNED_RIVAL, 'the Classic rival is not as it was: ' + classicRival());
  for (const captain of ['chancla', 'siesta', 'cometa']) {
    for (const xp of [0, 100, 400, 1100]) {
      const rival = { captain, gk: 'dibu', out: ['bala', 'rainha'], bench: [], people: {} };
      for (const k of [captain, 'dibu', 'bala', 'rainha']) rival.people[k] = { xp };
      for (const key of ['captain', 'dibu', 'bala', 'rainha']) {
        const base = key === 'captain' ? L.star(K.captain(FS.Career.ready(captain))) : K.star(key);
        const keep = plain(rival);
        const picks = R.up(rival, key, base, 'rookie');
        same(plain(rival), keep, 'the rival was changed');
        let p = RG.fresh();
        p.xp = xp;
        let legal = true;
        for (const q of picks) {
          const next = RG.pick(p, base, q.id);
          if (next) p = next;
          else legal = false;
        }
        ok(legal && picks.length === RG.levelOf(xp).level - 1 && !RG.choice(p, base), captain + ' ' + key + ' at ' + xp + ': rookie picks');
      }
    }
  }
  // Somebody they find.
  const at = (l) => RG.XP[l - 1];
  const rival = (xps) => ({ captain: 'chancla', gk: 'dibu', out: ['bala', 'rainha'], bench: [], people: { chancla: { xp: at(xps) }, dibu: { xp: at(xps) }, bala: { xp: at(xps) }, rainha: { xp: at(xps) } } });
  const found = (r, id) => r.out.concat(r.bench).includes(id);
  for (const level of [1, 3, 5, 9]) {
    let calls = 0;
    const from = rival(level);
    const keep = plain(from);
    const got = R.grow(from, { story: true, yourLevel: 1, free: ['rei'] }, () => (calls++, 0), 'rookie');
    same(plain(from), keep, 'grow changed the rival');
    ok(found(got, 'rei') && calls === 2, 'level ' + level + ': nobody found');
    // One below the starters, then the same 45 XP as everybody, held to your level.
    const came = at(K.recruitLevel([level, level, level, level]));
    ok(got.people.rei.xp === Math.max(came, Math.min(RG.XP[1] - 1, came + 45)), 'level ' + level + ': came in with ' + got.people.rei.xp);
    const kept = rival(level);
    kept.people.rei = { xp: 999 };
    ok(R.grow(kept, { story: true, yourLevel: 1, free: ['rei'] }, () => 0, 'rookie').people.rei.xp === 999, 'earned progress was lost');
  }
  // Stars are weighed as rookies: Kyky (73) is no better than Bala (73) here.
  const full = Object.assign(rival(2), { out: ['bala', 'rainha'], bench: ['tarzan', 'becks'] });
  const weighed = R.grow(full, { story: true, yourLevel: 2, free: ['kyky'] }, () => 0, 'rookie');
  const today = R.grow(full, { story: true, yourLevel: 2, free: ['kyky'] }, () => 0);
  ok(!found(weighed, 'kyky') && found(today, 'kyky'), 'stars are not weighed by their rookie selves');
  section('the rival, rookie and as before');
}

// ------------------------------------------- 7. Classic as it was; no leaking
// Every player of Rio's plans, stats to specials, from the main copy as it was.
const PINNED_MATCH = '817374107b368113';
function classicMatches() {
  const P = planner(w);
  const out = [];
  for (let n = 1; n <= 5; n++) {
    for (const up of [1, 5, 10]) {
      const m = C.start(P.plan(n, { up, which: n }), PREFS);
      out.push(m.players.map((p) => [p.look.id, p.look.stats, p.look.ovr, p.perk, p.sig, p.look.traits, p.look.evo, p.look.mastery]));
      C.end();
    }
  }
  return sha(plain(out));
}
{
  ok(classicMatches() === PINNED_MATCH, 'a Classic career match has other players: ' + classicMatches());
  const m = C.start(rookiePlan(FS, ['mareo', 'chancla'], ['barcelona', 'madrid'], [5, 5]), PREFS);
  play(cpu(w, m));
  C.end();
  ok(classicMatches() === PINNED_MATCH, 'after a rookie match, Classic is different');
  const App = FS.App;
  const at = (id) => FS.STARS.findIndex((s) => s.id === id);
  const two = CREWS.map((c, t) => [at(c.gk), FS.LEGEND + t, at(c.out[0]), at(c.out[1])]);
  const own = Object.assign({}, App.cfg);
  Object.assign(App.cfg, { mode: 0, stars: 3 });
  L.enter(FS.Rivals[0], FS.Rivals[1]);
  App.startMatch(undefined, two);
  App.match.players.forEach((p, i) => ok(p.look === FS.starAt(two[p.team][i % 4]), 'an ordinary match has somebody else: ' + p.name));
  App.toTitle();
  Object.assign(App.cfg, own);
  L.enter(null, null);
  ok(stars() === starsBefore && shared() === before, 'something shared changed');
  ok(FS.STARS.every((s) => !Object.isFrozen(s)), 'a shared star was frozen');
  section('Classic players as before, nothing shared changed, nothing leaks');
}

// ------------------------------------------------------------ 8. the matches
const N = Number(process.argv[2]) || 200;
const EVERY = process.argv.includes('--all');
const MIRROR = ['mareo', 'mareo'];
const HOMES = ['barcelona', 'madrid'];
const pct = (x) => (x * 100).toFixed(1);
// Both ways round together.
const sum = (jobs) => jobs.reduce((a, j) => (Object.keys(j.got).forEach((k) => (a[k] = (a[k] || 0) + j.got[k])), a), {});
const told = (s) => {
  const p = s.won / s.played;
  return 'wins ' + pct(p) + '% ± ' + pct(1.96 * Math.sqrt((p * (1 - p)) / s.played)) + ' (n=' + s.played + '), goals ' + (s.gf / s.played).toFixed(2) + ' - ' + (s.ga / s.played).toFixed(2) + ', saves per goal ' + (s.saves / (s.gf + s.ga)).toFixed(2);
};
const both = (job) => [Object.assign({ n: N, swap: false }, job), Object.assign({ n: N, swap: true }, job)];
(async () => {
  const t0 = Date.now();
  const even = EVERY ? [1, 4, 7, 10] : [1, 5];
  const crews = even.map((level) => both({ plan: 'rookie', captains: MIRROR, origins: HOMES, levels: [level, level] }));
  const today = both({ plan: 'classic', captains: MIRROR, origins: HOMES });
  const homes = [];
  const cities = [];
  if (EVERY) {
    // Every home's captain with the starting three against its rival's, at level 1.
    for (const [a, o] of Object.entries(FS.Career.ORIGINS)) {
      if (a > o.rivalOrigin) continue;
      homes.push([a, o.rivalOrigin, both({ plan: 'rookie', captains: FS.Career.pairOf(a), origins: [a, o.rivalOrigin], levels: [1, 1], n: N })]);
    }
    // You where you should be, against whoever the road has there.
    for (const [city, you, at, boss] of [['Rio first', 1, { order: 1, kind: 'local', n: 1, of: 5 }], ['Rio boss', 3, { order: 1, kind: 'boss', n: 5, of: 5 }, true], ['Buenos Aires', 4, { order: 2, kind: 'local', n: 4, of: 8 }], ['Buenos Aires boss', 6, { order: 2, kind: 'boss', n: 8, of: 8 }, true], ['Paris', 7, { order: 3, kind: 'local', n: 4, of: 8 }], ['Paris boss', 8, { order: 3, kind: 'boss', n: 8, of: 8 }, true]]) {
      const them = K.foeLevel(at);
      const job = { plan: 'rookie', captains: MIRROR, origins: HOMES, levels: [you, them], boss: !!boss, n: N };
      // Your crew both ways round, and the other three against it.
      cities.push([city, you, them, [job, Object.assign({}, job, { swap: true })]]);
    }
  }
  await all([].concat(...crews, today, ...homes.map((h) => h[2]), ...cities.map((c) => c[3])));
  const check = (jobs, what) => ok(jobs.every((j) => j.got.played === j.got.asked), what + ': matches crashed or never finished');
  crews.forEach((jobs, i) => {
    check(jobs, 'level ' + even[i]);
    const s = sum(jobs);
    console.log('     loco, tarzan, becks v dibu, bala, rainha, level ' + String(even[i]).padStart(2) + ': ' + told(s) + '   (as home ' + pct(jobs[0].got.won / jobs[0].got.played) + ', as away ' + pct(jobs[1].got.won / jobs[1].got.played) + ')');
    // Loose: a few hundred matches wobble. The full run is the measurement.
    const room = EVERY ? 0.06 : 0.11;
    ok(even[i] > 1 || Math.abs(s.won / s.played - 0.5) <= room, 'the starting crews are not even: ' + pct(s.won / s.played) + '%');
    ok(s.gf + s.ga > 0.5 * s.played, 'rookies hardly score');
  });
  check(today, 'today’s stars');
  console.log('     the same six as today’s stars (Classic): ' + told(sum(today)));
  const g = (s) => ((s.gf + s.ga) / s.played).toFixed(2);
  console.log('     goals a match: rookies at level 1 ' + g(sum(crews[0])) + ', today’s stars ' + g(sum(today)));
  for (const [a, b, jobs] of homes) {
    check(jobs, a);
    console.log('     ' + (a + ' v ' + b).padEnd(24) + told(sum(jobs)));
  }
  // The second of each is the crews the other way about: dibu's three as yours.
  for (const [city, you, them, jobs] of cities) {
    check(jobs, city);
    console.log('     ' + city.padEnd(20) + 'you ' + you + ' v ' + them + ': loco’s crew ' + pct(jobs[0].got.won / jobs[0].got.played) + '% as team 0, ' + pct(jobs[1].got.won / jobs[1].got.played) + '% as team 1 (n=' + N + ' each)');
    ok((jobs[0].got.won + jobs[1].got.won) / (2 * N) > 0.25, city + ' cannot be won');
  }
  section('CPU matches in ' + Math.round((Date.now() - t0) / 1000) + 's');
  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
})();
