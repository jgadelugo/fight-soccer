'use strict';
// How much each of the rival's plans (js/rivalplan.js) costs, and what its stated
// weakness is worth. Measurements, not a check. The real derby of a made-up career
// (tools/w3careers.json), the same dice with the plan and without it.
//   node tools/tacticbalance.js [ids] [matches per cell] [career]
//   node tools/tacticbalance.js receiver,press 200 derby
//   W3_STEP=120 node tools/tacticbalance.js ...      the game's own step
// Every cell: the style that shows the habit ("shows") and the style that answers the
// plan as its words say ("answers"). There are no sides to swap: a plan is only ever
// theirs, against your career's four.
const fs = require('fs');
const path = require('path');
const K = require('./w3kit.js');
// Read here rather than through tools/w3careers.js: in a worker thread that file takes
// the jobs for itself.
const careers = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'w3careers.json'), 'utf8'));

const hyp = Math.hypot;
// K.STYLES' own passers throw node's dice; these throw seeded ones, so that the same
// match with and without the plan is the same player.
let dice = K.seeded(1);
const pass = (rate, room) => (m, p, dt) => {
  if (p.charging || p.trick || p.carryT < 0.25 || dice() > rate * dt) return false;
  const g = m.goal(1 - p.team);
  if (room && hyp(g.x - p.x, g.cy - p.y) < room) return false;
  const to = m.bestPass(p);
  if (to) m.pass(p, to);
  return !!to;
};
// Looks for one star and gives it to him.
const feed = (key) => (m, p, dt) => {
  if (p.charging || p.trick || p.carryT < 0.25 || dice() > 3 * dt) return false;
  const to = m.players.find((q) => q.team === 0 && (q.look.legend ? 'captain' : q.look.id) === key);
  if (!to || to === p || to.state !== 'free') return false;
  m.pass(p, to);
  return true;
};
const passing = Object.assign({}, K.STYLES.passing, { hook: pass(3, 210) });
const style = (of, more) => Object.assign({}, of, more, { d: Object.assign({}, of.d, more.d) });
const star = { base: 'normal', d: { punch: 0.05, shootR: 320 } };
// What each plan is for ("shows"), and the same player doing what its words say ("answers").
const PAIRS = {
  receiver: { shows: passing, answers: K.STYLES.carry },
  // Passes the moment somebody rushes out at him.
  press: { shows: K.STYLES.long, answers: style(K.STYLES.long, { hook: (m, p, dt) => m.players.some((q) => q.team === 1 && q.role !== 'gk' && q !== m.teams[1].chaser && q.x > p.x && hyp(q.x - p.x, q.y - p.y) < 110) && pass(5)(m, p, dt) }) },
  distance: { shows: K.STYLES.brawling, answers: style(K.STYLES.brawling, { hook: pass(1.6, 240) }) },
  deep: { shows: K.STYLES.normal, answers: style(K.STYLES.normal, { d: { shootR: 560 } }) },
  move: { shows: K.STYLES.normal, answers: passing },
  lane: { shows: 'star', answers: style(star, { hook: pass(3) }) },
};

// The derby of that career as the match gets it, and a plan with this id for it.
function setup(job) {
  const g = K.open({ seed: 1, store: {} });
  g.store[g.FS.CareerSave.ROOKIE] = careers()[job.career].save;
  const run = K.career(g, {});
  run.chores();
  const FS = g.FS;
  const plan = run.c.own.begin(run.view().chapter.id);
  delete plan.tactic;
  return { g, FS, plan, chapter: FS.CareerChapters.get(plan.chapter) };
}
function makePlan(FS, plan, id) {
  const side = plan.sides[1];
  const star = plan.sides[0].out[0];
  const h = (o) => Object.assign({ v: 1, goals: 4, assisted: 0, shots: 14, long: 0, longGoals: 0, breaks: 0, fights: 0, specials: 0, by: {} }, o);
  const habits = {
    receiver: h({ assisted: 3 }), press: h({ long: 9 }), distance: h({ fights: 5 }), deep: h({ breaks: 2 }),
    move: h({ specials: 4 }), lane: h({ by: { [star]: 3 } }),
  }[id];
  const meetings = [1, 2].map((seq) => ({ ch: 'rio', fx: 'rematch', seq, won: true, score: [2, 1], habits }));
  const got = FS.CareerRival.plan({ key: 'bue:x', seed: 'measure', team: { captain: side.captain.id || 'rival', gk: side.gk, out: side.out }, levels: side.lv, meetings });
  if (!got || got.id !== id) throw new Error('no ' + id + ' plan: ' + JSON.stringify(got));
  return got;
}

// How far the man the plan is about is from where it matters, in pixels. Each takes the
// same reading with the plan on and off.
function probe(id, star) {
  const theirs = (m) => m.players.filter((p) => p.team === 1 && p.role !== 'gk' && p.state !== 'bin' && p.state !== 'down');
  const who = (m, k) => m.players.find((p) => p.team === 0 && (p.look.legend ? 'captain' : p.look.id) === k);
  const carrier = (m) => (m.phase === 'play' && !m.fight && m.ball.owner && m.ball.owner.team === 0 && m.ball.owner.role !== 'gk' ? m.ball.owner : null);
  const near = (list, q) => Math.min(...list.map((p) => hyp(p.x - q.x, p.y - q.y)));
  return (m) => {
    if (id === 'deep') {
      // While they have the ball: the last man's distance from his own line.
      const all = theirs(m);
      return m.phase === 'play' && !m.fight && m.ball.owner && m.ball.owner.team === 1 && all.length ? m.goal(1).x - Math.max(...all.map((p) => p.x)) : null;
    }
    const c = carrier(m);
    if (!c) return null;
    const g = m.goal(1);
    const rest = theirs(m).filter((p) => p !== m.teams[1].chaser);
    if (id === 'receiver') {
      const mates = m.players.filter((p) => p.team === 0 && p !== c && p.role !== 'gk' && p.state !== 'bin');
      const to = mates.sort((a, b) => b.x - c.x - hyp(b.x - c.x, b.y - c.y) / 3 - (a.x - c.x - hyp(a.x - c.x, a.y - c.y) / 3))[0];
      return to && rest.length ? near(rest, to) : null;
    }
    if (id === 'press') return hyp(g.x - c.x, g.cy - c.y) < 560 && hyp(g.x - c.x, g.cy - c.y) > 360 && rest.length ? near(rest, c) : null;
    if (id === 'distance') {
      const p = m.teams[1].chaser;
      return p && hyp(g.x - c.x, g.cy - c.y) > 320 ? hyp(p.x - c.x, p.y - c.y) : null;
    }
    if (id === 'lane') {
      const q = who(m, star) || null;
      return q && q.state !== 'bin' && theirs(m).length ? near(theirs(m), q) : null;
    }
    return null;
  };
}

function job(q) {
  const s = setup(q);
  const { FS, g } = s;
  // TUNE='{"cover":0.5}' tries other numbers than the ones in js/rivalplan.js.
  if (process.env.TUNE) Object.assign(FS.RivalPlan.TUNE, JSON.parse(process.env.TUNE));
  const first = s.plan.sides[0].out[0];
  const pair = PAIRS[q.id];
  const mine = pair[q.role] === 'star' ? style(star, { hook: feed(first) }) : pair[q.role];
  const tactic = makePlan(FS, s.plan, q.id);
  const out = { n: 0, won: 0, gf: 0, ga: 0, dist: 0, seen: 0, fights: 0 };
  for (let i = q.from; i < q.to; i++) {
    const plan = JSON.parse(JSON.stringify(s.plan));
    if (q.on) {
      plan.tactic = tactic;
      if (tactic.swap) plan.sides[1].mv = Object.assign({}, plan.sides[1].mv, { [tactic.swap.key]: tactic.swap.id });
    }
    g.dice((q.base || 777000) + i * 7919);
    dice = K.seeded((q.base || 0) + 5000 + i * 104729);
    const m = FS.CareerMatch.start(plan, { fight: 0, replay: false });
    if (!m) throw new Error('no match');
    if (s.chapter.dress) s.chapter.dress(m, plan);
    K.drive(FS, m, mine);
    const read = probe(q.id, first);
    const done = K.play(m, (mm, k) => {
      if (k % 15) return;
      const d = read(mm);
      if (d !== null && Number.isFinite(d)) {
        out.dist += d;
        out.seen++;
      }
    });
    if (!done) throw new Error('never finished');
    out.n++;
    out.won += m.winner === 0 ? 1 : 0;
    out.gf += m.score[0];
    out.ga += m.score[1];
    out.fights += m.fightCount;
    // For a pair of dice against the same dice: each match by itself.
    if (q.each) (out.each || (out.each = [])).push({ won: m.winner === 0 ? 1 : 0, d: m.score[0] - m.score[1] });
    FS.CareerMatch.end();
  }
  return out;
}

module.exports = { setup, makePlan, probe, PAIRS, job };

if (require.main === module && !K.serve(job)) {
  const ids = process.argv[2] ? process.argv[2].split(',') : Object.keys(PAIRS);
  const N = Number(process.argv[3]) || 200;
  const career = process.argv[4] || 'derby';
  const jobs = [];
  const PART = 25;
  for (const id of ids) {
    for (const role of ['shows', 'answers']) {
      for (const on of [false, true]) for (let from = 0; from < N; from += PART) jobs.push({ id, role, on, career, from, to: Math.min(N, from + PART) });
    }
  }
  const start = Date.now();
  K.pool(__filename, jobs, 4).then((all) => {
    console.log('career ' + career + ', ' + N + ' matches a cell, step 1/' + (process.env.W3_STEP || 60) + ', seeds 777000 + 7919i');
    console.log('plan      style    plan  win%  goals    distance  fights');
    for (const id of ids) {
      for (const role of ['shows', 'answers']) {
        for (const on of [false, true]) {
          const t = { n: 0, won: 0, gf: 0, ga: 0, dist: 0, seen: 0, fights: 0 };
          jobs.forEach((q, i) => {
            if (q.id === id && q.role === role && q.on === on) for (const k of Object.keys(t)) t[k] += all[i][k];
          });
          console.log(id.padEnd(10) + role.padEnd(9) + (on ? 'on ' : 'off') + String((100 * t.won / t.n).toFixed(1)).padStart(7) + '  ' + (t.gf / t.n).toFixed(2) + '-' + (t.ga / t.n).toFixed(2) + '  ' + (t.seen ? (t.dist / t.seen).toFixed(0) : '-').padStart(5) + '  ' + (t.fights / t.n).toFixed(2));
        }
      }
    }
    console.log(Math.round((Date.now() - start) / 1000) + ' s');
  }, (e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
