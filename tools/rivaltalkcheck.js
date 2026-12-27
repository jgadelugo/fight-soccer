'use strict';
// Headless check of the rivalry rules (js/careerrival.js).
// 1. Heat and tags.  2. What they say.  3. How they train.  4. How their crew
// grows.  5. Challenges, and a stake that always comes back round.
// Then whole careers of 30 matches against them, CPU on both sides.
//   node tools/rivaltalkcheck.js [careers a player]
const { fork } = require('child_process');
const os = require('os');
const vm = require('vm');
const game = require('./headless.js');
const { planner, cpu, play, quiet } = require('./careermatchcheck.js');

const CAPTAINS = ['mareo', 'chancla', 'siesta', 'beto', 'iman', 'nonna', 'brisa', 'farol', 'cometa', 'mags', 'trueno', 'turpi', 'nebbia', 'portico', 'gaffer', 'dynamo'];
// A player: the difficulty the CPU on your side plays at, and theirs. Story
// fixtures against the rival are set to easy or normal by their chapter.
const PLAYERS = { weak: ['easy', 'normal'], 'weak, easy rival': ['easy', 'easy'], average: ['normal', 'normal'], strong: ['hard', 'normal'] };
const MATCHES = 30;

const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const START = ['captain', 'loco', 'tarzan', 'becks'];
const SIGNS_EVERY = 5; // story matches between your own signings
const theirKeys = (r) => [r.captain, r.gk].concat(r.out);
const startRival = () => ({ captain: 'chancla', gk: 'dibu', out: ['bala', 'rainha'], bench: [], people: {} });

function world() {
  const w = game({ console: quiet });
  const FS = w.FS;
  const G = FS.CareerGrowth;
  const L = FS.Legends;
  const P = planner(w);
  const star = (id) => FS.STARS.find((s) => s.id === id);
  const captain = (id) => FS.Career.ready(id);
  const level = (xp) => G.levelOf(xp).level;
  const theirUp = (rival) => {
    const up = {};
    for (const k of theirKeys(rival)) {
      const base = k === rival.captain ? L.star(captain(rival.captain)) : star(k);
      const picks = FS.CareerRival.up(rival, k, base);
      if (picks.length) up[k === rival.captain ? 'captain' : k] = picks;
    }
    return up;
  };
  // One match between a crew with these picks and the rival, or null.
  function match(diff, up, rival, fixture, watch, yours) {
    const plan = P.plan(1);
    const f = fixture || { rules: {} };
    const r = f.rules || {};
    const cap = captain(rival.captain);
    plan.attempt = 'r';
    plan.difficulty = r.difficulty || 'normal';
    plan.duration = r.duration || 90;
    plan.items = r.items ? r.items.slice() : null;
    plan.ending = r.ending || 'pens';
    plan.fight = r.fight || null;
    plan.start = f.start || null;
    plan.sides[0].up = up;
    if (yours) {
      plan.sides[0].gk = yours[1];
      plan.sides[0].out = yours.slice(2);
    }
    plan.sides[1] = { name: cap.n.slice(0, 12), short: 'RIV', full: 'The rival', kit: plan.sides[1].kit, captain: cap, gk: rival.gk, out: rival.out.slice(), up: theirUp(rival) };
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    if (!m) return null;
    const normal = FS.DIFF.normal;
    FS.DIFF.normal = FS.DIFF[diff];
    cpu(w, m);
    FS.DIFF.normal = normal;
    play(m, watch);
    const res = FS.CareerMatch.result(m);
    FS.CareerMatch.end();
    return res;
  }
  return { w, FS, G, L, P, star, captain, level, theirUp, match };
}

// A career: thirty story matches, every one against them, training as you go and
// signing somebody now and then, as a player does with packs and missions.
function career(T, [diff, difficulty], seed) {
  const { w, FS, G, L, star, level } = T;
  const R = FS.CareerRival;
  w.seed = dice(seed);
  vm.runInContext('Math.random = window.seed', w);
  const random = dice(seed * 7 + 1);
  const base = (k) => (k === 'captain' ? L.star(T.captain('mareo')) : star(k));
  const people = {};
  const YOURS = START.slice();
  for (const k of YOURS) people[k] = G.fresh({ k: 'start' });
  let rival = startRival();
  let heat = 0;
  const meetings = [];
  const rows = [];
  for (let n = 0; n < MATCHES; n++) {
    if (n && n % SIGNS_EVERY === 0) {
      // Three to pick from: the best one takes the weaker outfield place, if better.
      const free = FS.STARS.filter((s) => s.pos !== 'gk' && !YOURS.concat(theirKeys(rival), rival.bench).includes(s.id));
      const offer = [0, 1, 2].map(() => free[Math.floor(random() * free.length)]);
      const pick = offer.reduce((a, b) => (b.ovr > a.ovr ? b : a));
      const at = star(YOURS[2]).ovr < star(YOURS[3]).ovr ? 2 : 3;
      if (pick.ovr > star(YOURS[at]).ovr) {
        const level0 = Math.round(YOURS.reduce((a, k) => a + level(people[k].xp), 0) / 4);
        YOURS[at] = pick.id;
        people[pick.id] = G.fresh({ k: 'pack' });
        people[pick.id].xp = G.XP[Math.max(1, level0 - 2) - 1];
      }
    }
    const up = {};
    for (const k of YOURS) {
      let c;
      for (let i = 0; i < 12 && (c = G.choice(people[k], base(k))); i++) {
        const open = c.options.filter((o) => !o.off);
        people[k] = Object.assign({}, people[k], G.pick(people[k], base(k), open[Math.floor(random() * open.length)].id));
      }
      up[k] = people[k].picks;
    }
    const r = T.match(diff, up, rival, { rules: { difficulty } }, null, YOURS);
    if (!r) return null;
    const won = r.winner === 0;
    const average = (xps) => xps.reduce((a, x) => a + level(x), 0) / xps.length;
    rows.push({ won, you: average(YOURS.map((k) => people[k].xp)), them: average(theirKeys(rival).map((k) => (rival.people[k] || {}).xp || 0)), squad: theirKeys(rival).slice(1).concat(rival.bench) });
    for (const k of YOURS) {
      const is = (q) => !!q && q.key === k && q.team === 0;
      const got = G.earn(people[k], { tally: r.report.players.find(is) || null, pos: base(k).pos, won, clean: r.score[1] === 0, potm: is(r.report.potm), chapter: 'rio', fixture: 'f', title: 'A MATCH', xp: true, replay: false });
      people[k] = Object.assign({}, people[k], got.person);
    }
    const meeting = { ch: 'rio', fx: 'f', n: 1, seq: n, won, score: r.score, pens: r.pens, tags: R.tags(r.report, won, r.pens), challenge: null };
    meetings.push(meeting);
    heat = R.heatAfter(heat, meeting);
    const mine = Math.round(YOURS.reduce((a, k) => a + level(people[k].xp), 0) / 4);
    const taken = YOURS.concat(theirKeys(rival), rival.bench);
    rival = R.grow(rival, { story: true, meeting: true, yourLevel: mine, free: FS.STARS.map((s) => s.id).filter((id) => !taken.includes(id)), chapter: 'rio' }, random);
  }
  return { rows, heat, tags: meetings.reduce((a, m) => a.concat(m.tags), []) };
}

if (process.argv[2] === 'worker') {
  process.send(career(world(), PLAYERS[process.argv[3]], Number(process.argv[4])), () => process.exit(0));
  return;
}

let bad = 0;
let seen = 0;
const ok = (yes, what) => {
  if (!yes && bad++ < 30) console.log('  FAIL ' + what);
};
const section = (what) => {
  console.log((bad === seen ? 'ok   ' : 'FAIL ') + what);
  seen = bad;
};
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b));

const T = world();
const { FS, G, L, star } = T;
const R = FS.CareerRival;
const Ch = FS.CareerChapters;
const arr = (a) => Array.from(a);
const STARS = arr(FS.STARS).map((s) => s.id);

// ------------------------------------------------------------ 1. heat and tags
{
  same(arr(R.HEAT).length, 5, 'five steps');
  R.HEAT.forEach((s, i) => ok(s.name && s.icon && s.text && (i ? s.at > R.HEAT[i - 1].at : s.at === 0), 'heat step ' + i));
  same([0, 14, 15, 35, 60, 85, 100, -5, NaN].map((h) => R.level(h).n), [0, 0, 1, 2, 3, 4, 4, 0, 0], 'levels');
  for (const id of Object.keys(R.TAGS)) ok(R.TAGS[id].icon && R.TAGS[id].text && typeof R.TAGS[id].you === 'boolean', 'tag ' + id);
  const report = (o) => Object.assign({ score: [2, 1], goals: [], cards: [], fights: [], late: false, comeback: false, led: 1, trailed: 0 }, o);
  const goal = (team, key) => ({ team, key, own: false });
  const has = (r, won, pens, id) => ok(arr(R.tags(r, won, pens)).includes(id), id + ' not seen: ' + R.tags(r, won, pens));
  has(report({ score: [5, 1] }), true, null, 'thrash');
  has(report({ score: [0, 4] }), false, null, 'crushed');
  has(report({ late: true }), true, null, 'late');
  has(report({ late: true, score: [1, 2] }), false, null, 'robbed');
  has(report({ comeback: true }), true, null, 'comeback');
  has(report({ score: [1, 2], led: 1 }), false, null, 'collapse');
  has(report({ goals: [1, 2, 3].map(() => goal(0, 'becks')) }), true, null, 'hattrick');
  has(report({ goals: [1, 2, 3].map(() => goal(1, 'bala')) }), false, null, 'theirhat');
  has(report({ cards: [{ team: 0, red: true }] }), false, null, 'sentoff');
  has(report({ cards: [{ team: 1, red: true }] }), true, null, 'redthem');
  has(report({ fights: [0, 0, 0].map((t) => ({ team: t })) }), true, null, 'bully');
  has(report({ fights: [1, 1, 0].map((t) => ({ team: t })) }), true, null, 'bruised');
  has(report({ score: [1, 1] }), true, [3, 2], 'shootout');
  has(report({ score: [1, 1] }), false, [2, 3], 'spotkick');
  same(arr(R.tags(null, true, null)), [], 'no report, no pens');
  same(arr(R.tags(null, false, [1, 2])), ['spotkick'], 'no report, pens');
  same(arr(R.tags({ score: [4, 0] }, true, null)), ['thrash', 'clean'], 'from a score alone');
  const r = dice(3);
  let heat = 0;
  for (let i = 0; i < 3000; i++) {
    const m = r() < 0.5 ? null : { won: r() < 0.5, score: [Math.floor(r() * 6), Math.floor(r() * 6)], pens: null, tags: [] };
    const next = R.heatAfter(heat, m);
    ok(Number.isFinite(next) && next >= 0 && next <= 100 && (m ? next >= heat : next <= heat), 'heat ' + heat + ' to ' + next);
    heat = r() < 0.02 ? 0 : next;
  }
}
section('five steps of heat, and ' + Object.keys(R.TAGS).length + ' things worth remembering');

// ------------------------------------------------------------ 2. what they say
{
  const all = Object.values(R.LINES).reduce((a, q) => a.concat(arr(q)), []);
  ok(all.length >= 60, 'lines: ' + all.length);
  same(new Set(all).size, all.length, 'every line once');
  for (const id of Object.keys(R.TAGS)) ok(R.LINES[id] && R.LINES[id].length >= 3, 'no lines for ' + id);
  for (const k of Object.keys(R.LINES)) ok(R.LINES[k].length >= 3, k + ' has too few lines');
  for (const s of all) ok(s.replace(/\{you\}|\{rival\}/g, 'Twelve_chars').replace('{sig}', 'Migueldinho').length <= 90, 'too long: ' + s);
  const r = dice(9);
  const ids = Object.keys(R.TAGS);
  const WHEN = ['hub', 'hello', 'won', 'lost', 'signed', 'challenge'];
  const names = [['Barcelona', 'Madrid'], ['Twelve_chars', 'Another_name']];
  const used = new Set();
  for (let run = 0; run < 600; run++) {
    const [you, rival] = names[run % 2];
    const meetings = [];
    const before = {};
    let seq = 0;
    let heat = 0;
    const lean = r();
    for (let n = 0; n < 25; n++) {
      const won = r() < lean;
      const m = { won, score: won ? [2, 1] : [0, 3], pens: null, challenge: null, tags: run % 3 ? [ids.filter((id) => R.TAGS[id].you === won)[Math.floor(r() * 8)]] : [] };
      if (run % 5 === 0) delete m.tags; // from before there were tags
      meetings.push(m);
      // Other matches come in between, now and then.
      seq += r() < 0.3 ? 2 : 1;
      heat = R.heatAfter(heat, m);
      const ctx = { you, rival, captain: 'Tía Chancla', meetings, heat, signing: run % 2 ? 'Migueldinho' : null, seq, stakes: r() < 0.6 ? ['bala'] : [] };
      const keep = JSON.stringify(ctx);
      for (const when of WHEN) {
        const line = R.talk(when, ctx);
        ok(typeof line === 'string' && line.length > 5 && line.length <= 90 && !/[{}]|undefined|null/.test(line), when + ': ' + line);
        ok(line !== before[when], when + ' said the same twice running: ' + line);
        ok(line === R.talk(when, ctx), when + ' is not the same for the same ctx');
        if (when !== 'challenge') ok(line === R.talk(when, Object.assign({}, ctx, { seq: seq + 7 })), when + ' changed with nothing new between you');
        before[when] = line;
        used.add(line.split(you).join('{you}').split('Migueldinho').join('{sig}'));
      }
      ok(JSON.stringify(ctx) === keep, 'ctx was changed');
    }
  }
  console.log('     ' + all.length + ' lines, ' + used.size + ' of them heard in these runs');
  const unheard = all.filter((s) => !used.has(s));
  if (unheard.length) console.log('     not heard: ' + unheard.join(' | '));
  ok(used.size >= all.length * 0.9, 'lines nobody ever hears: ' + (all.length - used.size));
  for (const when of WHEN) ok(R.talk(when, {}) && R.talk(when, null) && R.talk(when, { meetings: [] }), when + ' with nothing');
  const p = R.profile({ you: 'Home', rival: 'Away', meetings: [{ ch: 'rio', won: true, score: [1, 0], pens: null }, { ch: 'rio', won: false, score: [0, 4], pens: null, tags: [] }], heat: 40, seq: 3 });
  same([p.record, p.streak, p.level.n, p.moments.length], [{ w: 1, l: 1 }, { you: false, n: 1 }, 2, 2], 'profile');
  ok(p.moments.every((m) => m.icon && m.text && m.when === 'Rio'), 'moments ' + JSON.stringify(p.moments));
  same(arr(R.profile({}).moments), [], 'an empty profile');
}
section('they talk about what happened, and never say the same twice running');

// ------------------------------------------------------------ 3. how they train
{
  const builds = {};
  for (const id of CAPTAINS) {
    const rival = { captain: id, gk: 'dibu', out: ['bala', 'rainha'], bench: [], people: {} };
    for (const k of [id, 'dibu', 'bala', 'rainha']) rival.people[k] = { xp: 1080 };
    const keep = JSON.stringify(rival);
    const legend = T.captain(id);
    const all = [id, 'dibu', 'bala', 'rainha'].map((k) => {
      const base = k === id ? L.star(legend) : star(k);
      const picks = arr(R.up(rival, k, base));
      same(arr(R.up(rival, k, base)), picks, id + ' ' + k + ': same input, same picks');
      same(picks.length, 9, id + ' ' + k + ': picks at level 10');
      const g = G.grow(base, picks);
      ok(g.evo.length === 1 && g.mastery, id + ' ' + k + ' is not fully trained');
      if (k === id) same(arr(R.up(rival, 'captain', base)), picks, id + ": the captain by the name 'captain'");
      return picks.map((q) => q.id).join();
    });
    builds[id] = all.join('|');
    same(JSON.stringify(rival), keep, id + ': the rival was changed');
  }
  same(new Set(Object.values(builds)).size, CAPTAINS.length, 'every captain trains his own way');
  same(Object.keys(FS.Career.CAPTAINS).length, CAPTAINS.length, 'captains');
  for (const id of Object.keys(FS.Career.CAPTAINS)) ok(CAPTAINS.includes(id), 'no way of training for ' + id);
  same(arr(R.up(startRival(), 'bala', star('bala'))), [], 'nobody untrained has picks');
  same(arr(R.up(null, 'bala', null)), [], 'nothing from nothing');
}
section(CAPTAINS.length + ' captains, ' + CAPTAINS.length + ' ways of training');

// ------------------------------------------------------------ 4. how they grow
{
  const r = dice(21);
  let signings = 0;
  let story = 0;
  for (let run = 0; run < 300; run++) {
    let rival = startRival();
    let mine = 1;
    for (let n = 0; n < 40; n++) {
      if (r() < 0.2 && mine < 10) mine++;
      const taken = START.concat(theirKeys(rival), rival.bench);
      const ev = { story: r() < 0.7, meeting: r() < 0.3, yourLevel: mine, free: STARS.filter((id) => !taken.includes(id)), chapter: 'rio' };
      const keep = JSON.stringify([rival, ev]);
      const next = R.grow(rival, ev, r);
      same(JSON.stringify([rival, ev]), keep, 'grow changed its arguments');
      const squad = [next.gk].concat(next.out, next.bench);
      ok(next.captain === 'chancla' && star(next.gk).pos === 'gk' && next.out.length === 2 && next.out.every((id) => star(id).pos !== 'gk'), 'crew ' + JSON.stringify(next));
      ok(new Set(squad).size === squad.length && next.bench.length <= 2 && squad.every((id) => !START.includes(id)), 'squad ' + squad);
      const fresh = squad.filter((id) => ![rival.gk].concat(rival.out, rival.bench).includes(id));
      ok(fresh.length <= 1 && fresh.every((id) => ev.free.includes(id) && ev.story), 'signed ' + fresh);
      signings += fresh.length;
      story += ev.story ? 1 : 0;
      for (const id of Object.keys(rival.people)) ok(next.people[id] && next.people[id].xp >= rival.people[id].xp, id + ' forgot something');
      if (ev.story) {
        for (const id of [next.captain].concat(squad)) {
          const l = T.level((next.people[id] || {}).xp || 0);
          // Somebody who came back from a long way up may be ahead: nobody forgets.
          ok(l >= mine - 1 && (l <= mine || (rival.people[id] || {}).xp >= next.people[id].xp), id + ' is level ' + l + ' against your ' + mine);
        }
      } else for (const id of theirKeys(next)) ok(((next.people[id] || {}).xp || 0) === ((rival.people[id] || {}).xp || 0), id + ' learnt from a match that was not yours');
      rival = next;
    }
  }
  console.log('     they sign somebody by themselves every ' + (story / signings).toFixed(1) + ' story matches');
  ok(signings > 100, 'they never sign anybody');
  same(R.grow(startRival(), { story: false, free: [] }, r).out, ['bala', 'rainha'], 'nothing to do');
}
section('their crew stays within a level of yours, and now and then signs somebody');

// ------------------------------------------------------------ 5. challenges
{
  if (!Ch.KINDS.includes('challenge')) Ch.KINDS.push('challenge'); // until js/careerchapters.js has it
  ok(R.DARES.length >= 5, 'dares: ' + R.DARES.length);
  const m = (won, challenge) => ({ won, score: won ? [2, 1] : [1, 2], pens: null, challenge: challenge || null, tags: [] });
  same(R.challenge({ meetings: [], stakes: ['bala'] }), null, 'a challenge before you ever met');
  const fixtures = new Map();
  for (let seq = 0; seq < R.DARES.length * 2; seq++) {
    for (const meetings of [[m(true)], [m(false)], [m(true, 'stake')], [m(false, 'revenge')]]) {
      for (const stakes of [[], ['bala']]) {
        const c = R.challenge({ meetings, stakes, seq });
        ok(c && ['revenge', 'dare', 'stake'].includes(c.kind) && c.title.length <= 22 && c.text && c.reward && c.star === null && c.fixture, 'challenge ' + JSON.stringify(c));
        ok(c.kind !== 'stake' || stakes.length, 'a stake with nobody to stake');
        ok(c.kind !== 'revenge' || !meetings[meetings.length - 1].won, 'revenge after you won');
        fixtures.set(c.title, c.fixture);
      }
    }
  }
  same(fixtures.size, R.DARES.length + 2, 'every dare comes up');
  let i = 0;
  for (const f of fixtures.values()) {
    const ch = { id: 'test', order: 9, name: 'TEST', place: 'Here', venue: 'rio', unlock: null, done: { headline: 'DONE', line: 'Done.' }, fixtures: [Object.assign({}, f, { id: 'f' + i++, kind: 'challenge', opponent: 'rival' })] };
    same(arr(Ch.problems(ch, true)), [], f.title);
    T.w.seed = dice(100 + i);
    vm.runInContext('Math.random = window.seed', T.w);
    const res = T.match('normal', {}, startRival(), f);
    ok(res, f.title + ': no match');
  }
  // However your results go, and whether you take up the other challenges or not,
  // a stake is offered again within two that you play.
  const LONG = 10;
  let worst = 0;
  for (let results = 0; results < 1 << LONG; results++) {
    const meetings = [m(!!(results & 1))];
    let since = 0;
    for (let n = 1; n < LONG; n++) {
      const c = R.challenge({ meetings, stakes: ['bala'], seq: n });
      if (c.kind === 'stake') since = 0;
      else worst = Math.max(worst, ++since);
      meetings.push(m(!!(results & (1 << n)), c.kind));
    }
  }
  ok(worst <= 2, 'as many as ' + worst + ' challenges without a stake');
  // Never taken up at all: after any win of yours in a story match it is there.
  same(R.challenge({ meetings: [m(false), m(false), m(true)], stakes: ['bala'] }).kind, 'stake', 'stake after a win');
}
section(R.DARES.length + ' dares, and a stake is never more than two challenges away');

// ------------------------------------------------------------ whole careers
const N = Number(process.argv[2]) || 10;
// The strong player wins about 80% (n = 60) and may win 85: ten careers are only good to
// 7 points, so any change to the engine could tip it. Thirty are good to about 4.
const careers = (player) => (player === 'strong' ? N * 3 : N);
const t0 = Date.now();
const jobs = [];
for (const player of Object.keys(PLAYERS)) for (let i = 0; i < careers(player); i++) jobs.push({ player, seed: 1000 + i * 17 });
let next = 0;
const run = (j) =>
  new Promise((done) => {
    let r = null;
    fork(__filename, ['worker', j.player, String(j.seed)])
      .on('message', (x) => (r = x))
      .on('exit', () => done(Object.assign(j, { r })));
  });
const lane = async () => {
  while (next < jobs.length) await run(jobs[next++]);
};
Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 2) }, lane)).then(() => {
  const rates = {};
  const tags = {};
  for (const player of Object.keys(PLAYERS)) {
    const mine = jobs.filter((j) => j.player === player);
    if (mine.some((j) => !j.r)) return ok(false, player + ': a career broke down'), process.exit(1);
    console.log('     ' + player + ' player, ' + careers(player) + ' careers:  matches  your level  theirs  wins  signed on top of their three');
    const mean = (rows, f) => rows.reduce((a, q) => a + f(q), 0) / rows.length;
    for (let at = 0; at < MATCHES; at += 5) {
      const rows = mine.reduce((a, j) => a.concat(j.r.rows.slice(at, at + 5)), []);
      console.log('     ' + (at + 1 + '-' + (at + 5)).padStart(32) + mean(rows, (q) => q.you).toFixed(1).padStart(10) + mean(rows, (q) => q.them).toFixed(1).padStart(10) + String(Math.round(mean(rows, (q) => (q.won ? 100 : 0)))).padStart(5) + '%' + mean(rows, (q) => q.squad.length - 3).toFixed(1).padStart(8));
      ok(Math.abs(mean(rows, (q) => q.you - q.them)) <= 1.5, player + ': their level drifts from yours');
    }
    const all = mine.reduce((a, j) => a.concat(j.r.rows), []);
    rates[player] = mean(all, (q) => (q.won ? 100 : 0));
    const late = mean(mine.reduce((a, j) => a.concat(j.r.rows.slice(20)), []), (q) => (q.won ? 100 : 0));
    console.log('       wins over all ' + Math.round(rates[player]) + '%, last ten ' + Math.round(late) + '%, heat at the end ' + Math.round(mean(mine, (j) => j.r.heat)));
    // A weak player against a normal side loses most: that is the difficulty, not the growth.
    ok(late >= (player === 'weak' ? 8 : 20) && late <= 85, player + ': no contest left, ' + Math.round(late) + '%');
    for (const j of mine) for (const id of j.r.tags) tags[id] = (tags[id] || 0) + 1;
  }
  ok(rates.strong > rates.weak, 'playing well does not help');
  console.log('     remembered: ' + Object.keys(R.TAGS).map((id) => id + ' ' + (tags[id] || 0)).join(', '));
  section(jobs.length * MATCHES + ' career matches in ' + Math.round((Date.now() - t0) / 1000) + 's');
  console.log(bad ? 'FAILED (' + bad + ' problems)' : 'OK');
  process.exit(bad ? 1 : 0);
});
