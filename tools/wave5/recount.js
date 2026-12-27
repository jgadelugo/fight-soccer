'use strict';
// Wave 5A: counts a set of matches again in the slowest, plainest way, to check the metrics against.
// It walks every live millisecond and looks up the score and who is on the pitch then. It shares nothing with
// metrics/, so a mistake would have to be made twice. Only for matches where every family is complete.
const push = (o, k, n) => (o[k] = (o[k] || 0) + n);

function match(m) {
  const goals = m.events.filter((e) => e.type === 'goal');
  const moves = m.events.filter((e) => e.type === 'depart' || e.type === 'return');
  const n0 = m.setup.sides.map((s) => s.activeSlots.length);
  // Players and score after every event that comes before this place in the list.
  const playersAt = (before) => {
    const n = n0.slice();
    for (const e of moves) if (before(e)) n[e.side] += e.type === 'return' ? 1 : -1;
    return n;
  };
  const scoreAt = (before) => {
    const s = m.result.startScore.slice();
    for (const e of goals) if (before(e)) s[e.side]++;
    return s;
  };
  const out = { liveMs: 0, tiedMs: 0, leadMs: [0, 0], states: [{}, {}], goalsFor: [{}, {}], shotsFor: [{}, {}] };
  for (let t = 0; t < m.result.liveMs; t++) {
    // The millisecond from t to t + 1: everything stamped t has happened.
    const s = scoreAt((e) => e.t <= t);
    const n = playersAt((e) => e.t <= t);
    out.liveMs++;
    if (s[0] === s[1]) out.tiedMs++;
    else out.leadMs[s[0] > s[1] ? 0 : 1]++;
    push(out.states[0], n[0] + 'v' + n[1], 1);
    push(out.states[1], n[1] + 'v' + n[0], 1);
  }
  for (const e of m.events) {
    if (e.type !== 'goal' && e.type !== 'shot') continue;
    const n = playersAt((x) => x.seq < e.seq);
    push((e.type === 'goal' ? out.goalsFor : out.shotsFor)[e.side], n[e.side] + 'v' + n[1 - e.side], 1);
  }
  return out;
}

// A share of shots, straight from the events.
function shots(matches, want) {
  let attempts = 0;
  let resolved = 0;
  let goals = 0;
  for (const m of matches) {
    for (const e of m.events) {
      if (e.type !== 'shot' || !want(e)) continue;
      attempts++;
      if (e.outcome !== 'unknown') resolved++;
      if (e.outcome === 'goal') goals++;
    }
  }
  return { attempts, resolved, goals };
}

module.exports = { match, shots };
