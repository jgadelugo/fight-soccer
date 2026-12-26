'use strict';
// Whole Rookie careers, Rio to the end of the Tour, played by the computer in pairs with
// the same seed: the rival with plans and without, and the crew with the new powers and
// with the original ones. Numbers only, nothing passes or fails.
//   node tools/derbybalance.js [seeds] [styles]     12 normal,passing,combine,brawling,defensive
// The arms: 'plans' is the game as it is, everybody keeps the original move. 'none' has a
// rival who never has a plan. 'powers' equips the newest move a player is allowed.
// W3_STEP=120 plays at the game's own speed, W3_THREADS says how many threads (4).
const K = require('./w3kit.js');

const ARMS = ['plans', 'none', 'powers'];
const DERBIES = ['bue:uninvited', 'bue:revenge', 'par:guests', 'tour:revenge'];
const BOSSES = ['rio:salsa', 'bue:moo', 'par:pigeon', 'tour:final'];
const ORIGINS = ['barcelona', 'madrid', 'brazil', 'argentina'];

function job(q) {
  const g = K.open({ seed: q.seed });
  if (q.arm === 'none') g.FS.CareerRival.plan = () => null;
  const run = K.career(g, { style: q.style, origin: ORIGINS[q.seed % 4] });
  const errands = run.chores;
  const swapped = new Set();
  run.chores = () => {
    const any = errands();
    if (q.arm !== 'powers') return any;
    const s = run.state();
    for (const key of [s.team.gk].concat(s.team.out)) {
      const p = run.c.powers(key);
      const free = p && p.moves.filter((x) => x.state === 'open');
      if (free && free.length && !swapped.has(key + free[free.length - 1].id)) {
        const id = free[free.length - 1].id;
        swapped.add(key + id);
        run.c.equip(key, id);
      }
    }
    return any;
  };
  let stuck = '';
  try {
    run.until((v, r) => {
      const l = r.log[r.log.length - 1];
      const at = l && l.ch + ':' + l.fx;
      if (!l || r.log.filter((x) => x.ch + ':' + x.fx === at).length < 15 || l.won) return false;
      stuck = at;
      return true;
    }, 160);
  } catch (e) {
    if (!/still going/.test(e.message)) throw e;
    stuck = 'too long';
  }
  const s = run.state();
  const stars = {};
  for (const id of ['bue', 'par', 'tour']) {
    const v = s.chapters[id] ? run.c.own.view(id) : null;
    if (v && v.stars) stars[id] = v.stars.got;
  }
  return {
    stuck, stars, swapped: swapped.size,
    lines: run.log.map((l) => {
      const t = l.report.team;
      const n = (x) => (Array.isArray(x) ? x.length : typeof x === 'number' ? x : x && typeof x === 'object' ? Object.values(x).reduce((a, b) => a + (typeof b === 'number' ? b : 1), 0) : 0);
      return { at: l.ch + ':' + l.fx, won: l.won, tactic: l.tactic, d: l.score[0] - l.score[1], specials: t[0].specials, specialGoals: t[0].specialGoals, saves: t[0].saves, goals: t[0].goals, fired: n(l.chem && l.chem.fired) };
    }),
  };
}

if (!K.serve(job)) {
  const seeds = Number(process.argv[2]) || 12;
  const styles = (process.argv[3] || 'normal,passing,combine,brawling,defensive').split(',');
  const jobs = [];
  for (const style of styles) for (const arm of ARMS) for (let seed = 1; seed <= seeds; seed++) jobs.push({ style, arm, seed });
  const t0 = Date.now();
  K.pool(__filename, jobs, Number(process.env.W3_THREADS) || 4).then((all) => {
    const of = (style, arm) => all.filter((_, i) => jobs[i].arm === arm && (!style || jobs[i].style === style));
    const pct = (a) => (a.length ? Math.round((100 * a.filter((x) => x.won).length) / a.length) + '% of ' + a.length : '-').padStart(12);
    const mean = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : '-').padStart(12);
    const first = (r, at) => r.lines.find((l) => l.at === at);
    const row = (name, f) => console.log(name.padEnd(34) + ARMS.map(f).join(''));
    console.log('Rookie careers, seeds 1 to ' + seeds + ', the same in every column; step 1/' + (process.env.W3_STEP || 60) + '; ' + Math.round((Date.now() - t0) / 1000) + ' s');
    for (const style of styles.concat(styles.length > 1 ? [''] : [])) {
      console.log('\n' + (style || 'ALL').padEnd(34) + ARMS.map((a) => a.padStart(12)).join(''));
      const L = (arm) => of(style, arm).flatMap((r) => r.lines);
      for (const at of DERBIES) row('first try ' + at, (arm) => pct(of(style, arm).map((r) => first(r, at)).filter(Boolean)));
      row('all derby tries', (arm) => pct(L(arm).filter((l) => DERBIES.includes(l.at))));
      row('  of those, against a plan', (arm) => pct(L(arm).filter((l) => l.tactic)));
      for (const at of BOSSES) row('tries at ' + at, (arm) => mean(of(style, arm).filter((r) => first(r, at)).map((r) => r.lines.filter((l) => l.at === at).length)));
      row('every match won', (arm) => pct(L(arm)));
      for (const k of ['specials', 'specialGoals', 'goals', 'saves', 'fired']) row((k === 'fired' ? 'duos fired' : k) + ' a match', (arm) => mean(L(arm).map((l) => l[k])));
      for (const id of ['bue', 'par', 'tour']) row('stars ' + id, (arm) => mean(of(style, arm).map((r) => r.stars[id]).filter((n) => n !== undefined)));
      row('given up', (arm) => String(of(style, arm).filter((r) => r.stuck).length).padStart(12));
    }
    const ids = {};
    for (const l of of('', 'plans').flatMap((r) => r.lines)) if (l.tactic) (ids[l.at + ' ' + l.tactic] = ids[l.at + ' ' + l.tactic] || []).push(l);
    console.log('\nPlans met (every try)');
    for (const k of Object.keys(ids).sort()) console.log(k.padEnd(34) + pct(ids[k]));
    const seen = DERBIES.map((at) => at + ' ' + of('', 'plans').filter((r) => (first(r, at) || {}).tactic).length + '/' + of('', 'plans').filter((r) => first(r, at)).length);
    console.log('careers with a plan: ' + seen.join(', '));
  });
}
