'use strict';
// Human playtest records for the store's checks, made from the synthetic example. Development only.
const example = require('../example.json');

const id = (n) => 'm-' + n.toString(16).padStart(32, '0');

// opts: over: top-level fields to change. A number n names the match.
function record(n, over) {
  const m = JSON.parse(JSON.stringify(example.matches[0]));
  Object.assign(m, { matchId: id(n), build: 'v37', source: 'human-playtest', authority: 'local', pairing: null }, over);
  return m;
}

// The same match half way through, as a recorder would give it then.
function halfway(n) {
  const m = record(n);
  const t = 30000;
  m.events = m.events.filter((e) => e.t <= t);
  const goals = [0, 0];
  for (const e of m.events) if (e.type === 'goal') goals[e.side]++;
  Object.assign(m.result, { status: 'unknown', ending: null, winner: null, finalScore: goals, pens: null, liveMs: t });
  m.periods = [{ period: 'reg', fromMs: 0, toMs: t }];
  return m;
}

module.exports = { id, record, halfway };
