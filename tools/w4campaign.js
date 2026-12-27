'use strict';
// Wave 4A: how hard the campaign is, what the rival's plans are worth, and how fast things
// are earned. Measurements, not a check (tools/w4campaigncheck.js is the check).
//   node tools/w4campaign.js <part> [n] [--seeds hold] [--json file] [--only x]
//   cities     whole Rookie careers, Rio to the end of the Tour. n: careers for each style (1)
//   plans      the same careers: how often the rival has a plan at each derby, and why not
//   titles     the same careers: matches to each nickname, and a player who tries for bicycle kicks
//   weakness   each plan on and off, the habit against the answer it asks for. n: matches a cell (16)
//   salsa      Capt. Salsa's coached try, and gentler ones. n: matches a cell (24)
//   final      the Legend Final, tries until won, passing long or not. n: careers a cell (12)
//   venezuela  every stop by style, the stars, and a player who chips. n: matches a cell (12)
//   pace       matches to levels 3, 7, 9 and 10 by route and place. n: careers a route (2)
// --only: styles (cities, plans, titles, salsa, final, venezuela), plans (weakness) or routes (pace).
// --from file: print cities, plans or titles again from a file of --json, without playing.
// W4_THREADS (4), W4_STEP (120, the game's own; 60 is twice as quick).
// FS_ROOT=folder measures another checkout with this tool.
const fs = require('fs');
const B = require('./w4kit.js');
const K = require('./w3kit.js');
const tactics = require('./tacticbalance.js');
const pacing = require('./pacing.js');
const { isMainThread } = require('worker_threads');

// The computer at 'beginner' also runs at three quarters of the pace, which no person
// does. 'child' chooses as badly and runs like anybody.
K.STYLES.child = { base: 'beginner', d: { speed: 1 } };
const STYLES = ['beginner', 'child', 'easy', 'normal', 'strong', 'passing', 'combine', 'brawling', 'defensive'];
const ORIGINS = ['barcelona', 'madrid', 'brazil', 'argentina'];
const STUCK = 10; // tries at one event before the career is given up
const ORDER = ['rio:first', 'rio:pickup', 'rio:turbo', 'rio:rematch', 'rio:salsa', 'bue:dirt', 'bue:enforcers', 'bue:scout', 'bue:uninvited', 'bue:short', 'bue:cup-semi', 'bue:cup-final', 'bue:revenge', 'bue:moo',
  'par:train', 'par:critic', 'par:rush', 'par:roof', 'par:guests', 'par:duo', 'par:night-chef', 'par:night-mime', 'par:night-ourlet', 'par:pigeon', 'tour:rio', 'tour:kings', 'tour:encore', 'tour:revenge', 'tour:final'];
const DERBIES = ['bue:uninvited', 'bue:revenge', 'par:guests', 'tour:revenge'];
const TITLES = { goals: 50, street: 25, clean: 20, acrobat: 15, rival: 5, maestro: 100 };
const LEVELS = [3, 7, 9, 10];
const STEP = () => Number(process.env.W3_STEP);
const saves = () => JSON.parse(fs.readFileSync(require('path').join(__dirname, 'w3careers.json'), 'utf8'));
const open = (seed, save) => {
  const g = K.open({ seed });
  if (save) g.store[g.FS.CareerSave.ROOKIE] = save;
  return g;
};
const hyp = Math.hypot;

// ---------------------------------------------------------------- players who try something
// Chips on purpose: a short tap when the keeper is off the line and there is room over him.
function chipper(g, seen) {
  const dice = K.seeded(g.seed * 31 + 5);
  return {
    base: 'normal',
    hook: (m, p, dt) => {
      if (p.charging || p.trick || p.carryT < 0.15) return false;
      const goal = m.goal(1 - p.team);
      const d = hyp(goal.x - p.x, goal.cy - p.y);
      const k = m.players.find((q) => q.team !== p.team && q.role === 'gk');
      if (!k || Math.abs(k.x - goal.x) < 40 || d < 170 || d > 430 || dice() > 6 * dt) return false;
      seen.chips++;
      m.aiCharge(p, 0.12 + dice() * 0.1, (dice() - 0.5) * 1.2);
      return true;
    },
  };
}
// Goes for bicycle kicks: runs under a ball in the air, jumps and strikes it off the
// ground, and lifts one into the box for a friend when there is one to meet it.
function acrobat(g, seen) {
  const dice = K.seeded(g.seed * 37 + 7);
  const style = {
    base: 'normal',
    hook: (m, p, dt) => {
      if (p.charging || p.trick || p.carryT < 0.15) return false;
      const goal = m.goal(1 - p.team);
      const d = hyp(goal.x - p.x, goal.cy - p.y);
      const friend = m.players.find((q) => q !== p && q.team === 0 && q.role !== 'gk' && q.state === 'free' && hyp(goal.x - q.x, goal.cy - q.y) < 260);
      if (!friend || d < 200 || d > 520 || dice() > 6 * dt) return false;
      seen.lifts++;
      m.aiCharge(p, 0.1 + dice() * 0.12, ((friend.y - goal.cy) / (goal.y1 - goal.cy)) * 0.6);
      return true;
    },
  };
  // Where the ball will be in t seconds, more or less.
  const ahead = (m, t) => {
    const b = m.ball;
    return { x: b.x + b.vx * t, y: b.y + b.vy * t, z: b.z + b.vz * t - 0.5 * m.ballG() * t * t };
  };
  const up = (m) => m.phase === 'play' && !m.pens && !m.ball.owner && m.ball.x > m.goal(1).x * 0.5 && Math.max(m.ball.z, ahead(m, 0.2).z) > 30;
  // Before the whistle: whoever of yours is nearest runs under it.
  const setup = (m) => {
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      ai.call(this, p, dt);
      if (p.team !== 0 || p.state !== 'free' || p.z > 0 || !up(this)) return;
      const at = ahead(this, 0.35);
      const mine = this.players.filter((q) => q.team === 0 && q.role !== 'gk' && q.state === 'free');
      if (mine.some((q) => hyp(q.x - at.x, q.y - at.y) < hyp(p.x - at.x, p.y - at.y))) return;
      p.ix = p.iy = 0;
      this.moveTo(p, at.x, at.y, true);
    };
  };
  const each = (m) => {
    const b = m.ball;
    if (m.phase !== 'play' || m.pens || b.owner) return;
    for (const p of m.players) {
      if (p.team !== 0 || p.role === 'gk' || p.state !== 'free' || p.x < m.goal(1).x * 0.5) continue;
      if (p.z > 18 && m.canStrike(p)) {
        seen.tries++;
        m.shoot(p, 0.85, dice() - 0.5, 20, true);
        return;
      }
      const at = ahead(m, 0.18);
      if (p.z <= 0 && at.z > 40 && at.z < 150 && hyp(at.x - p.x, at.y - p.y) < 48) m.startTrick(p, 0, 0);
    }
  };
  return { style, each, setup };
}

// ---------------------------------------------------------------- whole careers
// Why the rival has no plan, worked out from the same numbers js/careerrival.js uses.
function cause(FS, q, got) {
  if (got) return got.id;
  const games = q.meetings.slice(-2).map((x) => x.habits).filter((h) => FS.RivalTrack.sound(h));
  if (!games.length) return 'no history';
  const ranked = [];
  for (const s of FS.CareerRival.HABITS) {
    let each = games.map((h) => s.n(h));
    if (s.id === 'lane') {
      const by = {};
      for (const h of games) for (const k of Object.keys(h.by)) by[k] = (by[k] || 0) + h.by[k];
      const top = Object.keys(by).sort((a, b) => by[b] - by[a]);
      each = games.map((h) => (top.length && by[top[0]] > (by[top[1]] || 0) ? h.by[top[0]] || 0 : 0));
    }
    const n = each.reduce((a, b) => a + b, 0);
    const of = s.of ? games.reduce((a, h) => a + h[s.of], 0) : 0;
    const both = each.length === 2 && each[0] > 0 && each[1] > 0;
    if (n >= (both ? s.need : s.alone) && (!s.of || n >= s.share * of)) ranked.push((n / s.need) * (both ? 1.25 : 1));
  }
  return !ranked.length ? 'weak' : ranked.length > 1 ? 'mixed or no swap' : 'no swap';
}

function careerJob(q) {
  const g = open(q.seed);
  const FS = g.FS;
  const causes = {};
  const plan = FS.CareerRival.plan;
  FS.CareerRival.plan = (x) => {
    const got = plan(x);
    causes[x.key] = cause(FS, x, got);
    return got;
  };
  const lines = [];
  const people = {};
  const tries = {};
  let report = null;
  const run = K.career(g, {
    style: q.style, origin: ORIGINS[q.seed % ORIGINS.length],
    each: (l, more) => {
      report = more.r.report;
      if (l.replay) return;
      const at = l.ch + ':' + l.fx;
      tries[at] = (tries[at] || 0) + 1;
      lines.push({ at, won: l.won, try: tries[at], tactic: l.tactic, coached: l.coached });
      const rival = l.foe === 'rival';
      for (const p of report.players) {
        if (p.team !== 0) continue;
        const who = (people[p.key] = people[p.key] || { keeper: p.pos === 'gk', apps: 0, goals: 0, street: 0, maestro: 0, clean: 0, acrobat: 0, rival: 0, xp: 0, reach: {} });
        who.apps++;
        who.goals += p.goals;
        who.street += p.fights;
        who.maestro += p.assists;
        who.clean += who.keeper && report.clean ? 1 : 0;
        who.rival += rival && l.won ? 1 : 0;
      }
      for (const goal of report.goals) if (goal.team === 0 && !goal.own && goal.bici && people[goal.key]) people[goal.key].acrobat++;
      for (const k of Object.keys(people)) {
        const xp = l.after[k];
        if (xp === undefined) continue;
        for (const lv of LEVELS) if (!people[k].reach[lv] && xp >= FS.CareerGrowth.XP[lv - 1]) people[k].reach[lv] = lines.length;
        people[k].xp = xp;
      }
    },
  });
  let stuck = '';
  for (let i = 0; i < 160; i++) {
    run.chores();
    const v = run.view();
    if (v.chapter.id === 'tour' && v.stage === 'cleared') break;
    if (!run.next()) break;
    const last = lines[lines.length - 1];
    if (last && !last.won && last.try >= STUCK) {
      stuck = last.at;
      break;
    }
  }
  return { style: q.style, seed: q.seed, stuck, lines, causes, people };
}

// ---------------------------------------------------------------- the rival's plans
function weaknessJob(q) {
  return tactics.job(Object.assign({ each: true }, q));
}

// ---------------------------------------------------------------- Capt. Salsa
// What the coached try changes, one thing at a time.
const PARTS = { speed: ['speed'], keeper: ['dive', 'grab', 'read', 'react'], shooting: ['err', 'hold', 'aim', 'shootR'], defending: ['tackle', 'punch'], deciding: ['dec', 'habit'] };
const COACHES = ['none', 'easy', 'half', 'beginner'].concat(Object.keys(PARTS).map((k) => 'only ' + k));
function salsaJob(q) {
  const g = open(q.seed, saves().salsa.save);
  const FS = g.FS;
  const run = K.career(g, {});
  run.chores();
  const out = [];
  for (let i = q.from; i < q.to; i++) {
    const plan = run.c.begin({ coached: q.coach !== 'none' });
    g.dice(i);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    if (q.coach === 'easy') m.diff = FS.DIFF.easy;
    else if (q.coach === 'half') {
      // Halfway from easy to beginner: not in the game, only to show what there is between.
      const [a, b] = [FS.DIFF.easy, FS.DIFF.beginner];
      m.diff = Object.keys(a).reduce((o, k) => ((o[k] = Array.isArray(a[k]) ? a[k].map((v, n) => (v + b[k][n]) / 2) : (a[k] + b[k]) / 2), o), {});
    }
    else if (q.coach.slice(0, 5) === 'only ') {
      const d = Object.assign({}, FS.DIFF.normal);
      for (const k of PARTS[q.coach.slice(5)]) d[k] = FS.DIFF.beginner[k];
      m.diff = d;
    }
    K.drive(FS, m, q.style);
    K.play(m);
    out.push({ won: m.winner === 0 ? 1 : 0, d: m.score[0] - m.score[1] });
    FS.CareerMatch.end();
    run.c.quit(plan.attempt);
  }
  return out;
}

// ---------------------------------------------------------------- the Legend Final
// One career in front of it: tries until it is won. The help comes after two losses, as
// in the game. way: passes long to whoever is furthest forward, as the screen says.
function finalJob(q) {
  const out = [];
  for (let i = q.from; i < q.to; i++) {
    let tries = 0;
    let first = null;
    for (let t = 1; t <= 8 && !tries; t++) {
      const { g, c } = pacing.atStop(saves()[q.save].save, 4, q.seed + i, t - 1);
      const FS = g.FS;
      const ch = FS.CareerChapters.get('tour');
      const plan = c.own.begin('tour');
      g.dice(q.seed + i * 97 + t * 7907);
      const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
      ch.dress(m, q.off ? Object.assign({}, plan, { rules: {} }) : plan);
      K.drive(FS, m, q.way ? { base: K.STYLES[q.style].base, d: K.STYLES[q.style].d, hook: pacing.WAYS.final } : q.style);
      K.play(m);
      if (t === 1) first = m.winner === 0 ? 1 : 0;
      if (m.winner === 0) tries = t;
      FS.CareerMatch.end();
    }
    out.push({ tries, first });
  }
  return out;
}

// ---------------------------------------------------------------- Venezuela
const ROUTES = [['cabina', 'rayo'], ['rayo', 'viento'], ['viento', 'cabina']];
const STOPS = ['patio', 'cabina', 'rayo', 'viento', 'foto', 'derbi', 'pase', 'salto'];
const TRAVELLERS = ['champion', 'struggler', 'explorer'];
// Plays the trip once on a career that has won Paris, and keeps the save before every stop.
function tripJob(q) {
  const g = open(q.seed, saves()[TRAVELLERS[q.i]].save);
  const run = K.career(g, {});
  run.chores();
  if (!run.c.travel('ven')) throw new Error('the saved career cannot travel');
  run.chores();
  const before = [];
  for (const e of ['patio'].concat(ROUTES[q.i], 'foto', 'derbi', 'pase', 'salto')) {
    before.push({ e, save: g.store[g.FS.CareerSave.ROOKIE], tactic: e === 'derbi' ? STOPS.slice(1, 4).find((x) => !ROUTES[q.i].includes(x)) : null });
    if (e !== 'salto' && !run.match({ e })) throw new Error('no match at ' + e);
    run.chores();
  }
  return before;
}
function starsOf(FS, e, f) {
  const mine = f.goals.filter((x) => x.team === 0 && !x.own);
  // A checkout from before the counted stars asks for one of each.
  const N = FS.VenezuelaTrack.NEEDS || { beat: 1, block: 1, save: 1 };
  return {
    patio: [mine.some((x) => x.assist), new Set(mine.map((x) => x.by)).size > 1],
    cabina: [mine.some((x) => x.cross), mine.some((x) => x.def)],
    rayo: [f.kept >= FS.VenezuelaTrack.KEEPS, mine.some((x) => x.quick)],
    viento: [mine.some((x) => x.switch), mine.some((x) => x.chip)],
    foto: [f.photo.saved + f.photo.blocked >= N.block, mine.some((x) => x.late)],
    pase: [mine.some((x) => x.relay), f.saves >= N.save],
    derbi: [f.tactic_beaten >= N.beat, f.conceded === 0],
    salto: [f.seq.cut > 0, mine.some((x) => x.trio)],
  }[e];
}
function venueJob(q) {
  const g = open(q.seed, q.save);
  const FS = g.FS;
  const ch = FS.CareerChapters.get('ven');
  const s = JSON.parse(g.store[FS.CareerSave.ROOKIE]);
  if (q.coach) {
    const st = s.chapters.ven.state;
    st.events.salto = { played: 1, won: 0, best: { score: [0, 1], pens: null }, stars: [false, false, false], memory: 'x' };
    st.lost = 1;
    st.played++;
    g.store[FS.CareerSave.ROOKIE] = JSON.stringify(s);
  }
  const run = K.career(g, {});
  run.chores();
  const seen = { chips: 0, lifts: 0, tries: 0 };
  const out = [];
  for (let i = q.from; i < q.to; i++) {
    const plan = run.c.own.begin('ven', { e: q.e });
    if (!plan) throw new Error('no plan at ' + q.e);
    if (q.coach && !plan.rules.ven.coach) throw new Error('not coached');
    g.dice(i * 7919 + 17);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    ch.dress(m, plan);
    K.drive(FS, m, q.style === 'chipper' ? chipper(g, seen) : q.style);
    let tapped = 0;
    let chipGoals = 0;
    const credit = m.credit;
    m.credit = function (p, what, info) {
      if (p && p.team === 0 && !this.pens && what === 'shot' && info && info.chip) tapped++;
      return credit.call(this, p, what, info);
    };
    K.play(m);
    const f = ch.report(m);
    chipGoals = f.goals.filter((x) => x.team === 0 && x.chip).length;
    out.push({ won: m.winner === 0 ? 1 : 0, stars: starsOf(FS, q.e, f).map((b) => (b ? 1 : 0)), chips: tapped, chipGoals, beaten: f.tactic_beaten, saves: f.saves, photos: f.photo.saved + f.photo.blocked, cut: f.seq.cut });
    FS.CareerMatch.end();
    run.c.quit(plan.attempt);
  }
  return out;
}

// ---------------------------------------------------------------- the bicycle
// A whole match of a saved crew by somebody who goes for them.
function bikeJob(q) {
  const g = open(q.seed, saves()[q.save].save);
  const FS = g.FS;
  const run = K.career(g, {});
  run.chores();
  const out = [];
  for (let i = q.from; i < q.to; i++) {
    if (!run.c.travel('tour')) throw new Error('cannot travel');
    const plan = run.c.own.begin('tour');
    g.dice(i * 131 + 3);
    const seen = { chips: 0, lifts: 0, tries: 0 };
    const a = acrobat(g, seen);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    FS.CareerChapters.get('tour').dress(m, plan);
    K.drive(FS, m, q.tryer ? a.style : 'normal');
    if (q.tryer) a.setup(m);
    let strikes = 0;
    const credit = m.credit;
    m.credit = function (p, what, info) {
      if (p && p.team === 0 && !this.pens && what === 'shot' && info && info.air) strikes++;
      return credit.call(this, p, what, info);
    };
    K.play(m, q.tryer ? a.each : null);
    const goals = FS.CareerMatch.result(m).report.goals.filter((x) => x.team === 0 && x.bici && !x.own);
    const by = {};
    for (const x of goals) by[x.key] = (by[x.key] || 0) + 1;
    out.push({ strikes, goals: goals.length, best: Math.max(0, ...Object.values(by)), score: m.score[0] });
    FS.CareerMatch.end();
    run.c.quit(plan.attempt);
  }
  return out;
}

const JOBS = { career: careerJob, weakness: weaknessJob, salsa: salsaJob, final: finalJob, trip: tripJob, venue: venueJob, bike: bikeJob, route: pacing.routeJob };
const work = (job) => JOBS[job.part](job);

// ---------------------------------------------------------------- tables
const col = (v, n) => String(v).padStart(n);
const table = (head, rows) => {
  console.log('| ' + head.join(' | ') + ' |');
  console.log('|' + head.map(() => '---').join('|') + '|');
  for (const r of rows) console.log('| ' + r.join(' | ') + ' |');
  console.log('');
};
const flat = (got) => [].concat(...got);
const won = (a) => B.pct(B.rate(a.filter((x) => x.won).length, a.length));
const share = (a, f) => B.pct(B.rate(a.filter(f).length, a.length));
// Jobs of `part` cut into pieces, shared out, and put together again under their key.
async function run(part, cells, n, size) {
  const jobs = [];
  cells.forEach((cell, c) => {
    for (let from = 0; from < n; from += size) jobs.push(Object.assign({ part, c, from, to: Math.min(n, from + size) }, cell));
  });
  const got = await B.pool(__filename, jobs);
  return cells.map((cell, c) => got.filter((_, i) => jobs[i].c === c));
}

async function careers(o, n) {
  if (o.from) return JSON.parse(fs.readFileSync(o.from, 'utf8')).data;
  const styles = o.only ? o.only.split(',') : STYLES;
  const jobs = [];
  for (const seed of B.seeds(o.seeds || 'tune', n)) for (const style of styles) jobs.push({ part: 'career', style, seed });
  return B.pool(__filename, jobs);
}
const stylesIn = (all) => STYLES.filter((s) => all.some((c) => c.style === s));

function cities(all) {
  const styles = stylesIn(all);
  const of = (s) => all.filter((c) => c.style === s);
  console.log('\nFirst try won (share of careers that got there), 95% intervals');
  table(['event'].concat(styles), ORDER.map((at) => [at].concat(styles.map((s) => won(of(s).map((c) => c.lines.find((l) => l.at === at && l.try === 1)).filter(Boolean))))));
  console.log('Tries until won: mean / most. x: careers that gave up there after ' + STUCK);
  table(['event'].concat(styles), ORDER.map((at) => [at].concat(styles.map((s) => {
    const t = of(s).map((c) => c.lines.find((l) => l.at === at && l.won)).filter(Boolean).map((l) => l.try);
    const x = of(s).filter((c) => c.stuck === at).length;
    return (t.length ? (t.reduce((a, b) => a + b, 0) / t.length).toFixed(1) + ' / ' + Math.max(...t) : '-') + (x ? ' x' + x : '');
  }))).filter((r) => r.slice(1).some((v) => v !== '1.0 / 1' && v !== '-')));
  console.log('Careers: ' + styles.map((s) => s + ' ' + of(s).length + ' (' + of(s).filter((c) => c.stuck).length + ' stuck)').join(', '));
  console.log('Matches to the end of the Tour: ' + styles.map((s) => s + ' ' + (of(s).reduce((a, c) => a + c.lines.length, 0) / of(s).length).toFixed(0)).join(', '));
}

function plans(all) {
  const styles = stylesIn(all);
  console.log('\nWhat the rival had at the first try of each derby, careers');
  const rows = [];
  for (const at of DERBIES) {
    const met = all.map((c) => ({ c, l: c.lines.find((x) => x.at === at && x.try === 1) })).filter((q) => q.l);
    const why = {};
    for (const q of met) {
      const k = q.l.tactic ? q.l.tactic : at in q.c.causes ? q.c.causes[at] : 'two derbies lost';
      why[k] = (why[k] || 0) + 1;
    }
    rows.push([at, met.length, share(met, (q) => !!q.l.tactic), Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ')]);
  }
  table(['derby', 'n', 'a plan', 'what there was'], rows);
  table(['style', 'derbies with a plan', 'derbies won against a plan', 'won without one'], styles.map((s) => {
    const l = flat(all.filter((c) => c.style === s).map((c) => c.lines.filter((x) => DERBIES.includes(x.at))));
    return [s, share(l, (x) => !!x.tactic), won(l.filter((x) => x.tactic)), won(l.filter((x) => !x.tactic))];
  }));
}

function nicknames(all) {
  const styles = stylesIn(all);
  console.log('\nMatches to each nickname for the player who does most of it, at the rate of these careers (median over careers; "-": none ever did one)');
  const rows = Object.keys(TITLES).map((id) => [id + ' ' + TITLES[id]].concat(styles.map((s) => {
    const need = all.filter((c) => c.style === s).map((c) => {
      // Rivalry wins count matches, the rest a rate over somebody who played enough.
      const best = Math.max(0, ...Object.values(c.people).filter((p) => p.apps >= 10).map((p) => p[id] / p.apps));
      return best ? TITLES[id] / best : Infinity;
    });
    const m = K.spread(need).median;
    return Number.isFinite(m) ? Math.round(m) : '-';
  })));
  table(['nickname'].concat(styles), rows);
}

async function bicycles(o, n) {
  const cells = [];
  for (const save of TRAVELLERS) for (const tryer of [false, true]) cells.push({ save, tryer, seed: 1 });
  const got = await run('bike', cells, n, 4);
  console.log('\nBicycle kicks: a normal player against one who goes for them, the Tour\'s stops, ' + n * TRAVELLERS.length + ' matches each');
  const rows = [];
  const data = {};
  for (const tryer of [false, true]) {
    const a = flat(flat(got.filter((_, i) => cells[i].tryer === tryer)));
    data[tryer ? 'tries' : 'normal'] = a;
    const goals = B.mean(a.map((x) => x.goals));
    const best = B.mean(a.map((x) => x.best));
    rows.push([tryer ? 'goes for them' : 'normal', a.length, B.num(B.mean(a.map((x) => x.strikes))), B.num(goals), B.num(best), goals.v ? Math.round(15 / goals.v) : '-', best.v ? Math.round(15 / best.v) : '-']);
  }
  table(['player', 'n', 'strikes off the ground a match', 'bicycle goals a match', 'by the best one', 'matches to 15, shared', 'matches to 15, one player'], rows);
  return data;
}

async function weakness(o, n) {
  const ids = o.only ? o.only.split(',') : Object.keys(tactics.PAIRS);
  const careersOf = ['derby', 'guests'];
  const cells = [];
  const base = o.seeds === 'hold' ? 5000000 : 0;
  for (const id of ids) for (const role of ['shows', 'answers']) for (const on of [false, true]) for (const career of careersOf) cells.push({ id, role, on, career, base });
  const got = await run('weakness', cells, n, 20);
  const each = (id, role, on) => flat(got.filter((_, i) => cells[i].id === id && cells[i].role === role && cells[i].on === on).map((x) => flat(x.map((y) => y.each.map((z) => z.won)))));
  console.log('\nThe habit kept ("shows") against the player who does what the plan\'s words say ("answers"), derbies of two saved careers, ' + n * 2 + ' matches a cell, the same dice with the plan on and off');
  const rows = [];
  const data = {};
  for (const id of ids) {
    const q = { so: each(id, 'shows', false), s: each(id, 'shows', true), ao: each(id, 'answers', false), a: each(id, 'answers', true) };
    data[id] = q;
    const cost = B.diff(q.s, q.so);
    const gain = B.diff(q.a, q.s);
    const help = B.diff(q.a.map((x, i) => x - q.ao[i]), q.s.map((x, i) => x - q.so[i]));
    rows.push([id, share(q.so, (x) => x), share(q.s, (x) => x), share(q.ao, (x) => x), share(q.a, (x) => x), B.pts(cost), B.pts(gain), B.pts(help)]);
  }
  table(['plan', 'shows, off', 'shows, on', 'answers, off', 'answers, on', 'the plan costs the habit', 'answering it, plan on', 'the plan costs the answer less by'], rows);
  return data;
}

async function salsa(o, n) {
  const styles = o.only ? o.only.split(',') : ['beginner', 'easy', 'normal', 'strong'];
  const cells = [];
  const base = o.seeds === 'hold' ? 5000000 : 10000;
  for (const coach of COACHES) for (const style of styles) cells.push({ coach, style, seed: 1 });
  const jobs = [];
  cells.forEach((cell, c) => {
    for (let from = 0; from < n; from += 24) jobs.push(Object.assign({ part: 'salsa', c, from: base + from, to: base + Math.min(n, from + 24) }, cell));
  });
  const got = await B.pool(__filename, jobs);
  const of = (coach, style) => flat(got.filter((_, i) => jobs[i].coach === coach && jobs[i].style === style));
  console.log('\nCapt. Salsa won, the save of somebody who lost twice, ' + n + ' matches a cell, the same dice down a column');
  table(['the try'].concat(styles), COACHES.map((coach) => [coach].concat(styles.map((s) => won(of(coach, s))))));
  console.log('half: halfway from easy to beginner, which the game has no name for. "only ...": normal Salsa with that one part taken from beginner.');
  return { cells: COACHES.map((coach) => ({ coach, by: styles.map((s) => ({ style: s, won: of(coach, s).map((x) => x.won) })) })) };
}

async function final(o, n) {
  const styles = o.only ? o.only.split(',') : ['beginner', 'easy', 'normal', 'strong'];
  const saved = ['champion', 'struggler', 'explorer', 'final'];
  const seed = o.seeds === 'hold' ? 5000000 : 10000;
  const cells = [];
  for (const style of styles) for (const way of [false, true]) for (const off of [false, true]) for (const save of saved) cells.push({ style, way, off, save, seed });
  const got = await run('final', cells, n, 3);
  const rows = [];
  const data = [];
  for (const style of styles) {
    for (const way of [false, true]) {
      for (const off of [false, true]) {
        const a = flat(flat(got.filter((_, i) => cells[i].style === style && cells[i].way === way && cells[i].off === off)));
        data.push({ style, way, off, a });
        const by = (t) => share(a, (x) => x.tries && x.tries <= t);
        rows.push([style, way ? 'passes long' : 'as usual', off ? 'no' : 'yes', a.length, share(a, (x) => x.first), by(2), by(3), by(4), by(6), a.filter((x) => !x.tries).length]);
      }
    }
  }
  console.log('\nThe Legend Final, tries until it is won. The help comes after two losses. Four saved careers');
  table(['player', 'plays', 'all forward', 'n', 'first try', 'by 2', 'by 3 (helped)', 'by 4', 'by 6', 'not in 8'], rows);
  return data;
}

async function venezuela(o, n) {
  const styles = o.only ? o.only.split(',') : ['beginner', 'easy', 'normal', 'strong', 'passing', 'brawling', 'defensive', 'chipper'];
  const trips = await B.pool(__filename, TRAVELLERS.map((x, i) => ({ part: 'trip', i, seed: 7 + i })));
  const cells = [];
  trips.forEach((before, t) => {
    for (const q of before) for (const style of styles) {
      cells.push({ e: q.e, tactic: q.tactic, save: q.save, style, seed: 1, t });
      if (q.e === 'salto') cells.push({ e: q.e, save: q.save, style, seed: 1, t, coach: true });
    }
  });
  // A town is on two of the three trips, the rest on all of them.
  const base = o.seeds === 'hold' ? 5000000 : 0;
  const jobs = cells.map((c) => Object.assign({ part: 'venue', from: base, to: base + n }, c));
  const got = await B.pool(__filename, jobs);
  const names = ['patio', 'cabina', 'rayo', 'viento', 'foto', 'derbi:rayo', 'derbi:cabina', 'derbi:viento', 'pase', 'salto', 'salto coached'];
  const name = (c) => (c.e === 'derbi' ? 'derbi:' + c.tactic : c.coach ? 'salto coached' : c.e);
  const of = (row, style) => flat(got.filter((_, i) => name(cells[i]) === row && cells[i].style === style));
  console.log('\nVenezuela: won, by stop and style. ' + n + ' matches a saved trip that goes there (up to ' + n * 3 + ' a cell)');
  table(['stop'].concat(styles), names.map((r) => [r].concat(styles.map((s) => won(of(r, s))))));
  for (const k of [0, 1]) {
    console.log('Star ' + (k + 2) + ' (patio assist / two scorers, Merida cross / defender, lake keep three / quick, Yaque switch / chip, rooftop block / late, river relay / save, derby beat / clean, final cut / trio)');
    table(['stop'].concat(styles), names.map((r) => [r].concat(styles.map((s) => share(of(r, s), (x) => x.stars[k])))));
  }
  const rows = styles.map((s) => {
    const a = of('viento', s);
    const chips = a.reduce((x, y) => x + y.chips, 0);
    const goals = a.reduce((x, y) => x + y.chipGoals, 0);
    return [s, a.length, B.num(B.mean(a.map((x) => x.chips))), chips ? B.pct(B.rate(goals, chips)) : '-', share(a, (x) => x.chipGoals > 0)];
  });
  console.log('Chips at El Yaque');
  table(['player', 'matches', 'chips a match', 'chips that go in', 'matches with a chip goal'], rows);
  return { cells: cells.map((c, i) => ({ row: name(c), style: c.style, got: got[i] })) };
}

async function pace(o, n) {
  const routes = o.only ? o.only.split(',') : ['story', 'scouting', 'low-win', 'mixed', 'strong', 'late'];
  const base = o.seeds === 'hold' ? 900 : 100;
  const jobs = [];
  for (const route of routes) for (let i = 0; i < n; i++) jobs.push({ part: 'route', route, head: false, seed: base + i });
  const got = await B.pool(__filename, jobs);
  console.log('\nMatches played by that person until each level (median, 10th to 90th), and the career match of it');
  const rows = [];
  for (const route of routes) {
    const all = got.filter((x) => x.route === route);
    for (const pos of ['captain', 'keeper', 'outfield', 'late']) {
      const who = flat(all.map((x) => x.people.filter((p) => p.pos === pos)));
      if (!who.length) continue;
      rows.push([route, pos, who.length].concat(LEVELS.map((lv) => {
        const a = who.filter((p) => p.reach[lv]);
        if (!a.length) return '-';
        const q = K.spread(a.map((p) => p.reach[lv].apps));
        return Math.round(q.median) + ' (' + Math.round(q.lo) + '-' + Math.round(q.hi) + '), match ' + Math.round(K.spread(a.map((p) => p.reach[lv].match)).median) + (a.length < who.length ? ' [' + a.length + '/' + who.length + ']' : '');
      })));
    }
  }
  table(['route', 'place', 'n'].concat(LEVELS.map((l) => 'level ' + l)), rows);
  console.log('Finished the Tour: ' + got.filter((x) => x.done).length + ' of ' + got.length);
  return got;
}

async function main() {
  const o = B.args();
  const [part, many] = o._;
  const n = (d) => Number(many) || d;
  const t0 = Date.now();
  let data = null;
  if (part === 'cities' || part === 'plans' || part === 'titles') {
    data = await careers(o, n(1));
    ({ cities, plans, titles: nicknames })[part](data);
    if (part === 'titles' && !o.from) await bicycles(o, 8);
  } else if (part === 'weakness') data = await weakness(o, n(16));
  else if (part === 'salsa') data = await salsa(o, n(24));
  else if (part === 'final') data = await final(o, n(3));
  else if (part === 'venezuela') data = await venezuela(o, n(6));
  else if (part === 'pace') data = await pace(o, n(2));
  else if (part === 'bike') data = await bicycles(o, n(8));
  else {
    console.log('node tools/w4campaign.js cities|plans|titles|weakness|salsa|final|venezuela|pace|bike [n] [--seeds hold] [--json file] [--only x] [--from file]');
    return;
  }
  console.log('\nstep 1/' + STEP() + ', seeds ' + (o.seeds || 'tune') + ', ' + Math.round((Date.now() - t0) / 1000) + ' s');
  B.done('w4campaign ' + part, data, o);
}

module.exports = { work, chipper, acrobat, cause };

if (require.main === module && !B.serve(work)) main().catch((e) => { console.error(e); process.exitCode = 1; });
