'use strict';
// How hard the Legend Tour is, and how fast XP comes in over a whole Rookie career.
// Not a check: it measures, with real careers and real matches. tools/w3kit.js
//   node tools/pacing.js stops [matches]   win rates of the five stops (default 100)
//   node tools/pacing.js tricks [matches]  what each crew's trick changes (default 150)
//   node tools/pacing.js routes [seeds]    XP from Rio to the end of the Tour (default 24)
// It takes a while: run it in the background. No more than 4 threads.
process.env.W3_STEP = process.env.W3_STEP || '60';
const K = require('./w3kit.js');
const { isMainThread } = require('worker_threads');
// Only here: inside a thread that file would answer in our place.
const careers = isMainThread ? require('./w3careers.js').read() : null;

const THREADS = Number(process.env.W3_THREADS) || 4;
const STOPS = ['rio', 'kings', 'encore', 'revenge', 'final'];

// ================================================================ the stops
// A career that has won Paris, put straight in front of stop i. The match is left
// after the whistle, so nobody grows from being measured.
// lost: the final already lost that many times, so the help is on.
function atStop(save, i, seed, lost) {
  const g = K.open({ seed });
  const key = g.FS.CareerSave.ROOKIE;
  g.store[key] = save;
  const run = K.career(g, {});
  run.chores();
  if (!run.c.travel('tour')) throw new Error('the saved career cannot travel');
  const s = run.state();
  const events = {};
  for (const e of STOPS.slice(0, i)) events[e] = { played: 1, won: 0, best: { score: [0, 1], pens: null }, stars: [false, false, false] };
  if (lost) events.final = { played: lost, won: 0, best: { score: [0, 1], pens: null }, stars: [false, false, false] };
  s.chapters.tour = { state: { v: 1, at: i, last: '', played: i + (lost || 0), finalLost: lost || 0, events } };
  g.store[key] = JSON.stringify(s);
  const again = K.career(g, {});
  if (again.c.own.view('tour').at !== i) throw new Error('the Tour could not be put at stop ' + i);
  return { g, c: again.c };
}
function stopJob(job) {
  const { save, i, style, from, n, lost, off } = job;
  const { g, c } = atStop(save, i, from + 1, lost);
  const FS = g.FS;
  const ch = FS.CareerChapters.get('tour');
  const out = [];
  for (let k = from; k < from + n; k++) {
    const plan = c.own.begin('tour');
    g.dice(k * 7907 + i * 101 + 1);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    // off: the same match without the crew's trick.
    ch.dress(m, off ? Object.assign({}, plan, { rules: {} }) : plan);
    K.drive(FS, m, style === 'way' ? { base: 'normal', hook: WAYS[STOPS[i]] } : style);
    if (!K.play(m)) throw new Error('never finished');
    const f = ch.report(m);
    out.push({ won: m.winner === 0, score: m.score.slice(), pens: !!m.pens, f });
    FS.CareerMatch.end();
    c.quit(plan.attempt);
  }
  return out;
}

// ================================================================ the routes
const MIX = ['normal', 'passing', 'brawling', 'defensive', 'long', 'carry', 'patient'];
const ROUTES = {
  story: { style: 'normal' },
  scouting: { style: 'normal', scouting: 0.6 },
  'low-win': { style: 'easy' },
  mixed: { style: 'mixed' },
  strong: { style: 'strong' },
  // Plays like story, signs somebody in Paris and starts them from then on.
  late: { style: 'normal', late: true },
};
const LEVELS = [3, 7, 9, 10];
const POSITIONS = ['captain', 'keeper', 'outfield', 'late'];
const POINTS = ['paris', 'stop 1', 'stop 2', 'stop 3', 'stop 4', 'stop 5'];
const SOURCES = ['start', 'story', 'retry', 'scout', 'bonus', 'tour bonus', 'between'];

function routeJob(job) {
  const { route, seed, head } = job;
  const R = ROUTES[route];
  const store = {};
  if (head) {
    // Eleven stars in the album is what opens the head start.
    const g0 = K.open({ seed });
    const stars = {};
    for (const s of g0.FS.STARS.slice(0, 11)) stars[s.id] = { careers: ['before'], best: 1 };
    store[g0.FS.Collection.KEY] = JSON.stringify({ v: 1, stars, cups: {}, careers: {}, seen: Object.keys(stars) });
  }
  const g = K.open({ seed, store });
  const G = g.FS.CareerGrowth;
  let count = 0;
  const run = K.career(g, {
    style: R.style === 'mixed' ? () => MIX[(seed + count++) % MIX.length] : R.style,
    scouting: R.scouting || 0,
  });
  const started = run.state();
  if (head && started.people.captain.xp !== 40) throw new Error('no head start');

  const seen = {}; // what has been played once
  const who = {}; // every one we follow
  const follow = (key, pos, s) => (who[key] = { pos, apps: 0, start: s.people[key].xp, xp: s.people[key].xp, from: {}, reach: {}, at: {}, joined: run.log.length });
  follow('captain', 'captain', started);
  follow(started.team.gk, 'keeper', started);
  for (const k of started.team.out) follow(k, 'outfield', started);
  let late = null;
  let done = 0; // log lines taken in
  const points = {};
  const add = (q, what, n) => (q.from[what] = (q.from[what] || 0) + n);

  function take() {
    const s = run.state();
    const lines = run.log.slice(done);
    done = run.log.length;
    for (const l of lines) {
      const id = l.ch + ':' + l.fx;
      const kind = l.what && l.what.scout ? 'scout' : !l.replay && seen[id] ? 'retry' : 'story';
      seen[id] = true;
      for (const k of l.four) {
        const q = who[k];
        if (!q) continue;
        q.apps++;
        add(q, kind, l.from[k]);
        add(q, l.ch === 'tour' ? 'tour bonus' : 'bonus', l.xp[k] - l.from[k]);
      }
    }
    for (const k of Object.keys(who)) {
      const q = who[k];
      if (s.people[k]) q.xp = s.people[k].xp;
      for (const lv of LEVELS) if (!q.reach[lv] && q.xp >= G.XP[lv - 1]) q.reach[lv] = { match: run.log.length, apps: q.apps };
    }
    const tour = s.chapters.tour && s.chapters.tour.state;
    const mark = (p) => {
      if (points[p]) return;
      points[p] = { match: run.log.length };
      for (const k of Object.keys(who)) who[k].at[p] = who[k].xp;
    };
    if (s.chapters.par && s.chapters.par.cleared) mark('paris');
    if (tour) for (let i = 1; i <= tour.at; i++) mark('stop ' + i);
    return tour ? tour.at : 0;
  }
  // Somebody new once Paris is reached, and into the side.
  function signLate() {
    const v = run.view();
    if (v.chapter.id !== 'par' && v.chapter.id !== 'tour') return;
    if (late) return;
    const c = run.c;
    for (let tries = 0; tries < 4 && !late; tries++) {
      const before = run.state();
      const free = c.missions().filter((x) => x.state === 'open');
      if (!free.length) return;
      if (!before.target && !c.target(free[0].star.id)) return;
      const had = [before.team.gk].concat(before.team.out, before.team.bench);
      if (!run.match({ scout: true })) return;
      run.chores();
      const s = run.state();
      const got = [s.team.gk].concat(s.team.out, s.team.bench).find((k) => !had.includes(k) && g.FS.STARS.find((q) => q.id === k).pos !== 'gk');
      if (got && c.lineup({ gk: s.team.gk, out: [s.team.out[0], got] })) {
        late = got;
        who[s.team.out[1]].pos = 'benched'; // not a regular any more
        follow(got, 'late', run.state());
      }
      take();
    }
  }

  let at = 0;
  let steps = 0;
  run.chores();
  while (at < STOPS.length && steps++ < 140) {
    if (R.late) signLate();
    if (!run.next()) break;
    run.chores();
    at = take();
  }
  return { route, seed, head, done: at === STOPS.length, matches: run.log.length, points, people: Object.keys(who).map((k) => Object.assign({ key: k }, who[k])) };
}

// ================================================================ telling it
const n0 = (v) => (Number.isFinite(v) ? Math.round(v) : '-');
const cell = (a) => {
  if (!a.length) return '-';
  const q = K.spread(a);
  return n0(q.median) + ' (' + n0(q.lo) + '-' + n0(q.hi) + ')';
};
const table = (head, rows) => {
  console.log('| ' + head.join(' | ') + ' |');
  console.log('|' + head.map(() => '---').join('|') + '|');
  for (const r of rows) console.log('| ' + r.join(' | ') + ' |');
  console.log('');
};

async function stops(total) {
  const names = ['champion', 'struggler', 'explorer'];
  const styles = ['easy', 'normal', 'strong'];
  const list = STOPS.map((id, i) => ({ id, i, lost: 0 })).concat({ id: 'final, helped', i: STOPS.length - 1, lost: 2 });
  const jobs = [];
  list.forEach((q, row) => {
    for (const style of styles) {
      names.forEach((name, k) => {
        const n = Math.ceil(total / names.length);
        jobs.push({ save: careers[name].save, row, i: q.i, lost: q.lost, style, from: k * n, n });
      });
    }
  });
  const got = await K.pool(__filename, jobs, THREADS);
  const rows = [];
  list.forEach((q, row) => {
    const cells = [q.id];
    const extra = [];
    for (const style of styles) {
      const all = [].concat(...got.filter((_, j) => jobs[j].row === row && jobs[j].style === style));
      const pc = (f) => Math.round((100 * all.filter(f).length) / all.length) + '%';
      cells.push(pc((m) => m.won) + ' of ' + all.length);
      const mean = (f) => (all.reduce((a, m) => a + f(m), 0) / all.length).toFixed(1);
      extra.push(style + ': goals ' + mean((m) => m.score[0]) + '-' + mean((m) => m.score[1]) + ', pens ' + pc((m) => m.pens) + ', assisted ' + pc((m) => m.f.assisted > 0) +
        ', counter ' + pc((m) => m.f.counters > 0) + ', ovations ' + mean((m) => m.f.ovations) + ' (two or more ' + pc((m) => m.f.ovations > 1) + ', three ' + pc((m) => m.f.ovations > 2) + ')' +
        ', clean ' + pc((m) => m.f.conceded === 0) + ', let in <=1 ' + pc((m) => m.f.conceded <= 1) + ', won no punch ' + pc((m) => m.won && !m.f.punches) +
        ', won by 2 ' + pc((m) => m.f.margin >= 2) + ', first goal ' + pc((m) => m.f.first) + ', no red ' + pc((m) => !m.f.reds));
    }
    rows.push(cells);
    console.log(q.id + '\n  ' + extra.join('\n  '));
  });
  console.log('');
  table(['stop', 'easy', 'normal', 'strong'], rows);
}

// Somebody who does what the stop's screen says, and otherwise plays as 'normal' does.
const mates = (m, p) => m.players.filter((q) => q.team === 0 && q !== p && q.role !== 'gk' && q.state === 'free');
const room = (m, q) => Math.min(...m.players.filter((o) => o.team === 1).map((o) => Math.hypot(o.x - q.x, o.y - q.y)));
const ready = (p) => !p.charging && !p.trick && p.carryT >= 0.2;
const give = (m, p, to) => {
  if (to) m.pass(p, to);
  return !!to;
};
const WAYS = {
  // Side to side: to somebody well across the pitch with room, while the wall is in front.
  rio: (m, p) => {
    if (!ready(p) || p.carryT < 0.6 || p.x < m.goal(1).x * 0.45 || p.x > m.goal(1).x - 260) return false;
    return give(m, p, mates(m, p).filter((q) => Math.abs(q.y - p.y) >= 230 && room(m, q) > 80 && q.x > p.x - 120)[0]);
  },
  // Pass early: as soon as two of them are coming.
  kings: (m, p) => {
    if (!ready(p) || m.players.filter((o) => o.team === 1 && o.role !== 'gk' && Math.hypot(o.x - p.x, o.y - p.y) < 150).length < 2) return false;
    return give(m, p, mates(m, p).sort((a, b) => room(m, b) - room(m, a))[0]);
  },
  // Long, to the one furthest forward, while they are still up there.
  final: (m, p) => {
    if (!ready(p) || p.x > m.goal(1).x * 0.5) return false;
    const to = mates(m, p).sort((a, b) => b.x - a.x)[0];
    return !!to && to.x > p.x + 250 && room(m, to) > 90 && give(m, p, to);
  },
};

// Does each trick change anything, and does the way round it help? Normal strength.
async function tricks(total) {
  const names = ['champion', 'struggler', 'explorer'];
  const styles = ['normal', 'way'];
  const jobs = [];
  STOPS.forEach((id, i) => {
    if (!WAYS[id]) return;
    for (const style of styles) {
      for (const off of [false, true]) names.forEach((name, k) => jobs.push({ save: careers[name].save, i, off, style, from: k * Math.ceil(total / 3), n: Math.ceil(total / 3) }));
    }
  });
  const got = await K.pool(__filename, jobs, THREADS);
  const cellOf = (i, style, off) => {
    const all = [].concat(...got.filter((_, j) => jobs[j].i === i && jobs[j].style === style && jobs[j].off === off));
    const goals = (side) => (all.reduce((a, m) => a + m.score[side], 0) / all.length).toFixed(1);
    return Math.round((100 * all.filter((m) => m.won).length) / all.length) + '% ' + goals(0) + '-' + goals(1);
  };
  console.log('win rate and mean score with the trick / without it, ' + total + ' matches each');
  table(['stop', 'plays as usual', 'does what the screen says'], STOPS.map((id, i) => [id, i]).filter((q) => WAYS[q[0]]).map(([id, i]) => [id].concat(styles.map((s) => cellOf(i, s, false) + ' / ' + cellOf(i, s, true)))));
}

async function routes(seeds) {
  const jobs = [];
  for (const route of Object.keys(ROUTES)) {
    for (const head of [false, true]) for (let i = 0; i < seeds; i++) jobs.push({ route, head, seed: 100 + i });
  }
  const got = await K.pool(__filename, jobs, THREADS);
  console.log('seeds ' + seeds + ' for each route, with and without the head start: ' + got.length + ' careers, ' + got.reduce((a, q) => a + q.matches, 0) + ' matches\n');
  for (const head of [false, true]) {
    console.log('## ' + (head ? 'With the album head start (40 XP)' : 'No head start') + '\n');
    for (const route of Object.keys(ROUTES)) {
      const all = got.filter((q) => q.route === route && q.head === head);
      const people = (pos) => [].concat(...all.map((q) => q.people.filter((p) => p.pos === pos)));
      const positions = POSITIONS.filter((p) => route === 'late' || p !== 'late');
      console.log('### ' + route + ': ' + all.filter((q) => q.done).length + ' of ' + all.length + ' finished the Tour. Career matches ' + cell(all.map((q) => q.matches)) +
        ', at the Paris finale ' + cell(all.filter((q) => q.points.paris).map((q) => q.points.paris.match)) + '\n');
      table(['XP'].concat(positions), POINTS.map((p) => [p].concat(positions.map((pos) => cell(people(pos).filter((q) => p in q.at).map((q) => q.at[p]))))));
      const reach = [];
      for (const lv of LEVELS) {
        reach.push(['level ' + lv + ': own matches'].concat(positions.map((pos) => {
          const a = people(pos);
          const b = a.filter((q) => q.reach[lv]);
          return cell(b.map((q) => q.reach[lv].apps)) + (b.length < a.length ? ' [' + b.length + '/' + a.length + ']' : '');
        })));
        reach.push(['level ' + lv + ': career match'].concat(positions.map((pos) => cell(people(pos).filter((q) => q.reach[lv]).map((q) => q.reach[lv].match)))));
      }
      table(['reached'].concat(positions), reach);
      // Level 10 against the finale: how many matches after it, and who had 9 by then.
      const after = [];
      let had9 = 0;
      let had10 = 0;
      let n = 0;
      for (const q of all) {
        if (!q.points.paris) continue;
        for (const p of q.people) {
          if (p.pos === 'benched' || (route === 'late' && p.pos !== 'late')) continue;
          n++;
          if (p.at.paris >= 880) had9++;
          if (p.at.paris >= 1080) had10++;
          if (p.reach[10]) after.push(p.reach[10].match - q.points.paris.match);
        }
      }
      console.log('At the Paris finale: level 9 or better ' + Math.round((100 * had9) / n) + '%, level 10 ' + Math.round((100 * had10) / n) + '%. Level 10 comes ' + cell(after) + ' career matches after it (minus is before), ' + after.length + '/' + n + '.\n');
      table(['XP came from (mean)'].concat(positions), SOURCES.map((s) => [s].concat(positions.map((pos) => {
        const a = people(pos);
        return a.length ? n0(a.reduce((t, q) => t + (s === 'start' ? q.start : s === 'between' ? q.xp - q.start - Object.values(q.from).reduce((x, y) => x + y, 0) : q.from[s] || 0), 0) / a.length) : '-';
      }))));
    }
  }
}

module.exports = { atStop, WAYS, STOPS, routeJob };

if (require.main === module && !K.serve((job) => (job.route ? routeJob(job) : stopJob(job)))) {
  const [what, n] = process.argv.slice(2);
  const t = Date.now();
  const go = what === 'stops' ? stops(Number(n) || 100) : what === 'tricks' ? tricks(Number(n) || 150) : what === 'routes' ? routes(Number(n) || 24) : null;
  if (!go) console.log('node tools/pacing.js stops [matches] | tricks [matches] | routes [seeds]');
  else go.then(() => console.log('took ' + Math.round((Date.now() - t) / 1000) + ' s'));
}
