'use strict';
// Wave 5A: the statistics behind the dashboard. contract.md (Measures, Analysis, Comparison) says what each means.
// Matches arrive validated. Pure: the same matches in any order give the same result, and nothing is shared with them.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  if (typeof module !== 'undefined' && !W5.contract) require('../contract.js'); // needed first
  const C = W5.contract;

  const OVERTIME = ['golden', 'extra', 'pens'];
  const SITUATIONS = ['trailing', 'level', 'leading', 'unknown'];
  const AFTER = ['goalsFor', 'goalsAgainst', 'shotsFor', 'shotsAgainst'];

  const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const byId = (matches) => matches.slice().sort((a, b) => order(a.matchId, b.matchId));
  const distinct = (list) => [...new Set(list)].sort();
  const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const count = (list, f) => sum(list, (x) => (f(x) ? 1 : 0));
  const complete = (m, family) => m.coverage[family] === 'complete';
  const point = (p) => (p ? { x: p.x, y: p.y } : null);
  const coverageOf = (m) => Object.fromEntries(C.FAMILIES.map((f) => [f, m.coverage[f]]));
  const thresholds = () => JSON.parse(JSON.stringify(C.THRESHOLDS));

  // ---- One match ----------------------------------------------------------

  // Everything the sums need from one match, read in one pass in the order of seq.
  function study(m) {
    const has = {};
    for (const f of C.FAMILIES) has[f] = complete(m, f);
    const liveMs = m.result.liveMs;
    const score = m.result.startScore.slice();
    const players = has.presence ? m.setup.sides.map((s) => s.activeSlots.length) : null;
    const goals = []; // { t, side, period, score after }
    const shots = [];
    const fights = [];
    const segments = []; // live time between departures and returns: { ms, players }
    const events = []; // goals and shots with who was on the pitch: { type, side, players }
    const fightById = new Map();
    const departById = new Map();
    let from = 0;
    let fight = null; // the fight whose window is running

    const cut = (to) => {
      if (to > from) segments.push({ fromMs: from, toMs: to, players: players.slice() });
      from = to;
    };
    const tally = (e, forKey, againstKey) => {
      if (players) events.push({ type: e.type, side: e.side, players: players.slice() });
      if (fight && e.t <= fight.windowEndMs) fight.after[e.side === fight.side ? forKey : againstKey]++;
    };

    for (const e of m.events) {
      if (e.type === 'goal') {
        tally(e, 'goalsFor', 'goalsAgainst');
        score[e.side]++;
        goals.push({ t: e.t, side: e.side, period: e.period, score: score.slice() });
      } else if (e.type === 'shot') {
        tally(e, 'shotsFor', 'shotsAgainst');
        shots.push({
          matchId: m.matchId,
          build: m.build,
          id: e.id,
          t: e.t,
          period: e.period,
          side: e.side,
          slot: e.slot,
          origin: point(e.origin),
          keeper: point(e.keeper),
          flags: Object.fromEntries(C.FLAGS.map((f) => [f, e.flags[f]])),
          deflected: e.deflected,
          move: e.move,
          outcome: e.outcome,
          zone: C.zoneOf(e.origin),
          keeperBand: C.keeperBand(e.keeper),
          players: players ? [players[e.side], players[1 - e.side]] : null,
        });
      } else if (e.type === 'fight') {
        // The next fight closes the window of the one before.
        if (fight) fight.windowEndMs = Math.min(fight.windowEndMs, e.t);
        const margin = has.goals ? score[e.side] - score[1 - e.side] : null;
        fight = {
          matchId: m.matchId,
          build: m.build,
          id: e.id,
          t: e.t,
          period: e.period,
          side: e.side,
          slot: e.slot,
          foeSlot: e.foeSlot,
          winnerSide: e.winnerSide,
          marginBefore: margin,
          situation: margin === null ? 'unknown' : margin < 0 ? 'trailing' : margin > 0 ? 'leading' : 'level',
          windowEndMs: Math.min(e.t + C.THRESHOLDS.fightWindowMs, liveMs),
          cards: has.cards ? [] : null,
          departures: has.presence ? [] : null,
          after: { goalsFor: 0, goalsAgainst: 0, shotsFor: 0, shotsAgainst: 0 },
        };
        fights.push(fight);
        fightById.set(e.id, fight);
      } else if (e.type === 'card') {
        const f = e.fightId === null ? null : fightById.get(e.fightId);
        if (f && f.cards) f.cards.push({ side: e.side, slot: e.slot, color: e.color });
      } else if (e.type === 'depart' && players) {
        cut(e.t);
        players[e.side]--;
        const d = { side: e.side, slot: e.slot, reason: e.reason, fromMs: e.t, toMs: liveMs, open: true };
        departById.set(e.id, d);
        if (e.fightId !== null && fightById.has(e.fightId)) fightById.get(e.fightId).departures.push(d);
      } else if (e.type === 'return' && players) {
        cut(e.t);
        players[e.side]++;
        const d = departById.get(e.departId);
        d.toMs = e.t;
        d.open = false;
      }
    }
    if (players) cut(liveMs);
    // A family nobody fully watched says nothing about what followed a fight.
    for (const f of fights) {
      if (!has.goals) f.after.goalsFor = f.after.goalsAgainst = null;
      if (!has.shots) f.after.shotsFor = f.after.shotsAgainst = null;
    }
    return { m, has, goals, shots, fights, segments, events, flow: has.goals ? flowOf(m, goals) : null };
  }

  const leader = (score) => (score[0] > score[1] ? 0 : score[1] > score[0] ? 1 : null);

  function flowOf(m, goals) {
    const { durationMs } = m.setup;
    const { liveMs, winner, ending, status, startScore } = m.result;
    const states = [{ t: 0, score: startScore }, ...goals];
    let last = leader(startScore);
    let leadChanges = 0;
    let tiedMs = 0;
    const leadMs = [0, 0];
    const led = [false, false];
    states.forEach((s, i) => {
      const who = leader(s.score);
      const ms = (i + 1 < states.length ? states[i + 1].t : liveMs) - s.t;
      if (who === null) tiedMs += ms;
      else {
        leadMs[who] += ms;
        led[who] = true;
        if (last !== null && who !== last) leadChanges++;
        last = who;
      }
    });
    const inPlay = status === 'completed' && winner !== null && ending !== 'pens';
    const checkpoints = C.THRESHOLDS.checkpoints.map((fraction) => {
      const t = fraction * durationMs;
      if (liveMs < t) return null;
      let score = startScore;
      for (const g of goals) if (g.t <= t) score = g.score;
      return { fraction, t, score: score.slice(), margin: score[0] - score[1] };
    });
    return {
      firstGoal: goals.length ? { t: goals[0].t, side: goals[0].side } : null,
      leadChanges,
      comeback: inPlay && led[1 - winner],
      lateGoals: count(goals, (g) => g.period === 'reg' && g.t >= durationMs - C.THRESHOLDS.lateMs),
      extraGoals: count(goals, (g) => g.period !== 'reg'),
      tiedMs,
      leadMs,
      checkpoints,
    };
  }

  // ---- The sums of one source ----------------------------------------------

  function median(values) {
    if (!values.length) return null;
    const v = values.slice().sort((a, b) => a - b);
    const mid = v.length >> 1;
    return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  }

  function completionOf(studies) {
    const out = { total: studies.length };
    for (const s of C.STATUSES) out[s] = count(studies, (x) => x.m.result.status === s);
    out.share = C.measure('share', out.completed, out.total);
    return out;
  }

  function flowSum(studies) {
    const use = studies.filter((x) => x.has.goals);
    const done = use.filter((x) => x.m.result.status === 'completed');
    const first = use.filter((x) => x.flow.firstGoal);
    const firstDone = first.filter((x) => x.m.result.status === 'completed');
    const won = (side, pens) => count(done, (x) => x.m.result.winner === side && (x.m.result.ending === 'pens') === pens);
    return {
      eligible: use.length,
      excluded: studies.length - use.length,
      firstGoal: {
        matches: first.length,
        medianMs: median(first.map((x) => x.flow.firstGoal.t)),
        scorerWon: C.measure('share', count(firstDone, (x) => x.m.result.winner === x.flow.firstGoal.side && x.m.result.ending !== 'pens'), firstDone.length),
      },
      leadChanges: C.measure('perMatch', sum(use, (x) => x.flow.leadChanges), use.length),
      tied: C.measure('timeShare', sum(use, (x) => x.flow.tiedMs), sum(use, (x) => x.m.result.liveMs)),
      comebacks: C.measure('share', count(done, (x) => x.flow.comeback), done.length),
      lateGoals: C.measure('share', sum(use, (x) => x.flow.lateGoals), sum(use, (x) => count(x.goals, (g) => g.period === 'reg'))),
      overtime: C.measure('share', count(done, (x) => OVERTIME.includes(x.m.result.ending)), done.length),
      extraGoals: sum(use, (x) => x.flow.extraGoals),
      shootouts: count(use, (x) => x.m.result.pens !== null),
      rematches: count(use, (x) => x.m.context && x.m.context.rematchOf),
      results: { side0: won(0, false), side1: won(1, false), draws: count(done, (x) => x.m.result.winner === null), pens0: won(0, true), pens1: won(1, true) },
      checkpoints: C.THRESHOLDS.checkpoints.map((fraction, i) => {
        const at = use.map((x) => x.flow.checkpoints[i]);
        return {
          fraction,
          tied: count(at, (c) => c && c.margin === 0),
          side0: count(at, (c) => c && c.margin > 0),
          side1: count(at, (c) => c && c.margin < 0),
          unavailable: count(at, (c) => !c),
        };
      }),
    };
  }

  function group(shots) {
    const known = shots.filter((s) => s.outcome !== 'unknown');
    return {
      attempts: shots.length,
      unresolved: shots.length - known.length,
      unlocated: count(shots, (s) => !s.origin),
      conversion: C.measure('share', count(known, (s) => s.outcome === 'goal'), known.length),
    };
  }

  function shotsSum(studies) {
    const use = studies.filter((x) => x.has.shots);
    const list = use.flatMap((x) => x.shots);
    const of = (test) => group(list.filter(test));
    const flags = (s) => C.FLAGS.map((f) => s.flags[f]);
    const zones = [];
    for (let x = 0; x < C.ZONES.x.length - 1; x++) {
      for (let y = 0; y < C.ZONES.y.length - 1; y++) {
        const g = of((s) => s.zone && s.zone.x === x && s.zone.y === y);
        if (g.attempts) zones.push({ x, y, ...g });
      }
    }
    return {
      eligible: use.length,
      excluded: studies.length - use.length,
      all: group(list),
      // Flags are independent, so these types overlap.
      byType: {
        ordinary: of((s) => flags(s).every((v) => v === false)),
        ...Object.fromEntries(C.FLAGS.map((f) => [f, of((s) => s.flags[f] === true)])),
        unclassified: of((s) => !flags(s).includes(true) && flags(s).includes(null)),
      },
      byKeeper: Object.fromEntries(['line', 'near', 'out', 'unknown'].map((b) => [b, of((s) => s.keeperBand === b)])),
      bySide: [0, 1].map((side) => of((s) => s.side === side)),
      byZone: zones,
      list,
    };
  }

  // A state holds live time and, for each family, the time it was watched and the events seen.
  const state = (own, opp) => ({ own, opp, exposureMs: 0, goalMs: 0, shotMs: 0, goalsFor: 0, goalsAgainst: 0, shotsFor: 0, shotsAgainst: 0 });

  const stateRow = (s) => ({
    own: s.own,
    opp: s.opp,
    exposureMs: s.exposureMs,
    goalsFor: C.measure('perMinute', s.goalsFor, s.goalMs),
    goalsAgainst: C.measure('perMinute', s.goalsAgainst, s.goalMs),
    shotsFor: C.measure('perMinute', s.shotsFor, s.shotMs),
    shotsAgainst: C.measure('perMinute', s.shotsAgainst, s.shotMs),
  });

  function table(states) {
    const roll = (test) => {
      const total = state(null, null);
      for (const s of states.filter(test)) {
        for (const k of Object.keys(total)) if (k !== 'own' && k !== 'opp') total[k] += s[k];
      }
      return stateRow(total);
    };
    return {
      states: states
        .slice()
        .sort((a, b) => b.own - a.own || b.opp - a.opp)
        .map(stateRow),
      rollup: { up: roll((s) => s.own > s.opp), level: roll((s) => s.own === s.opp), down: roll((s) => s.own < s.opp) },
    };
  }

  function manpowerSum(studies) {
    const use = studies.filter((x) => x.has.presence);
    const tables = [new Map(), new Map()];
    const both = new Map();
    // The two cells one side's moment counts in: its own table and both together.
    const cells = (side, players) => {
      const own = players[side];
      const opp = players[1 - side];
      const key = own + ':' + opp;
      return [tables[side], both].map((t) => {
        if (!t.has(key)) t.set(key, state(own, opp));
        return t.get(key);
      });
    };
    for (const x of use) {
      for (const seg of x.segments) {
        const ms = seg.toMs - seg.fromMs;
        for (const side of [0, 1]) {
          for (const c of cells(side, seg.players)) {
            c.exposureMs += ms;
            if (x.has.goals) c.goalMs += ms;
            if (x.has.shots) c.shotMs += ms;
          }
        }
      }
      for (const e of x.events) {
        if (e.type === 'goal' ? !x.has.goals : !x.has.shots) continue;
        const what = e.type === 'goal' ? 'goals' : 'shots';
        for (const side of [0, 1]) {
          for (const c of cells(side, e.players)) c[what + (e.side === side ? 'For' : 'Against')]++;
        }
      }
    }
    return {
      eligible: use.length,
      excluded: studies.length - use.length,
      both: table([...both.values()]),
      sides: tables.map((t) => table([...t.values()])),
    };
  }

  // The initiator's share of the fights somebody is known to have won.
  function initiatorWins(fights) {
    const known = fights.filter((f) => f.winnerSide !== null);
    return C.measure('share', count(known, (f) => f.winnerSide === f.side), known.length);
  }

  function situation(fights) {
    const out = { fights: fights.length, initiatorWins: initiatorWins(fights), windowMs: sum(fights, (f) => f.windowEndMs - f.t) };
    for (const k of AFTER) {
      const seen = fights.filter((f) => f.after[k] !== null);
      out[k] = C.measure('perMinute', sum(seen, (f) => f.after[k]), sum(seen, (f) => f.windowEndMs - f.t));
    }
    return out;
  }

  function fightsSum(studies) {
    const use = studies.filter((x) => x.has.fights);
    const list = use.flatMap((x) => x.fights);
    const carded = use.filter((x) => x.has.cards);
    const cards = carded.flatMap((x) => x.fights.flatMap((f) => f.cards.map((c) => ({ color: c.color, initiator: c.side === f.side }))));
    const present = use.filter((x) => x.has.presence);
    const judged = present.flatMap((x) => x.fights).filter((f) => f.winnerSide !== null);
    return {
      eligible: use.length,
      excluded: studies.length - use.length,
      total: list.length,
      unknownWinner: count(list, (f) => f.winnerSide === null),
      initiatorWins: initiatorWins(list),
      cards: {
        eligible: carded.length,
        yellow: count(cards, (c) => c.color === 'yellow'),
        red: count(cards, (c) => c.color === 'red'),
        initiator: count(cards, (c) => c.initiator),
        foe: count(cards, (c) => !c.initiator),
      },
      dismissals: {
        eligible: present.length,
        fights: judged.length,
        loserOut: count(judged, (f) => f.departures.some((d) => d.side !== f.winnerSide)),
        winnerOut: count(judged, (f) => f.departures.some((d) => d.side === f.winnerSide)),
        nobodyOut: count(judged, (f) => !f.departures.length),
      },
      bySituation: Object.fromEntries(SITUATIONS.map((s) => [s, situation(list.filter((f) => f.situation === s))])),
      list,
    };
  }

  // Joins neighbours with the same players; time of no length was never kept.
  function manpowerLine(segments) {
    const out = [];
    for (const s of segments) {
      const last = out[out.length - 1];
      if (last && last.players[0] === s.players[0] && last.players[1] === s.players[1]) last.toMs = s.toMs;
      else out.push({ fromMs: s.fromMs, toMs: s.toMs, players: s.players.slice() });
    }
    return out;
  }

  function matchRow(x) {
    const { m } = x;
    const r = m.result;
    return {
      matchId: m.matchId,
      build: m.build,
      status: r.status,
      ending: r.ending,
      durationMs: m.setup.durationMs,
      liveMs: r.liveMs,
      startScore: r.startScore.slice(),
      finalScore: r.finalScore.slice(),
      winner: r.winner,
      pens: r.pens ? r.pens.slice() : null,
      coverage: coverageOf(m),
      flow: x.flow,
      scoreline: x.has.goals ? [{ t: 0, score: r.startScore.slice() }, ...x.goals.map((g) => ({ t: g.t, score: g.score.slice() }))] : null,
      manpower: x.has.presence ? manpowerLine(x.segments) : null,
    };
  }

  function sourceSum(source, studies) {
    return {
      source,
      builds: distinct(studies.map((x) => x.m.build)),
      authorities: distinct(studies.map((x) => x.m.authority)),
      matchIds: studies.map((x) => x.m.matchId),
      completion: completionOf(studies),
      coverage: Object.fromEntries(
        C.FAMILIES.map((f) => [f, Object.fromEntries(C.COVERAGE.map((c) => [c, count(studies, (x) => x.m.coverage[f] === c)]))])
      ),
      flow: flowSum(studies),
      shots: shotsSum(studies),
      manpower: manpowerSum(studies),
      fights: fightsSum(studies),
      matches: studies.map(matchRow),
    };
  }

  function analyze(matches, filter) {
    const chosen = byId(C.applyFilter(matches, filter));
    const sources = [];
    for (const source of C.SOURCES) {
      const own = chosen.filter((m) => m.source === source);
      if (own.length) sources.push(sourceSum(source, own.map(study)));
    }
    return {
      resultVersion: C.RESULT_VERSION,
      schemaVersion: C.SCHEMA_VERSION,
      filter: C.normalizeFilter(filter),
      thresholds: thresholds(),
      matchCount: chosen.length,
      sources,
    };
  }

  // ---- Two builds -----------------------------------------------------------

  // The families a compared measure needs complete. In a pair both halves need them, or neither half counts.
  const NEEDS = {
    chipConversion: ['shots'],
    ordinaryConversion: ['shots'],
    specialConversion: ['shots'],
    shotsPerMinute: ['shots'],
    goalsPerMinute: ['goals'],
    goalsUpAPlayer: ['goals', 'presence'],
    fightsPerMinute: ['fights'],
    initiatorWins: ['fights'],
    leadChanges: ['goals'],
    comebacks: ['goals'],
    completion: [],
  };
  const usable = (m, id) => NEEDS[id].every((f) => complete(m, f));

  // Every compared measure is one sum over another, so a match can be taken out by subtracting its two numbers.
  const COMPARED = {
    chipConversion: ['share', (s) => s.shots.byType.chip.conversion],
    ordinaryConversion: ['share', (s) => s.shots.byType.ordinary.conversion],
    specialConversion: ['share', (s) => s.shots.byType.special.conversion],
    shotsPerMinute: ['perMinute', (s, x) => perLive(x, x.shots.length)],
    goalsPerMinute: ['perMinute', (s, x) => perLive(x, x.goals.length)],
    goalsUpAPlayer: ['perMinute', (s) => s.manpower.both.rollup.up.goalsFor],
    fightsPerMinute: ['perMinute', (s, x) => perLive(x, x.fights.length)],
    initiatorWins: ['share', (s) => s.fights.initiatorWins],
    leadChanges: ['perMatch', (s) => s.flow.leadChanges],
    comebacks: ['share', (s) => s.flow.comebacks],
    completion: ['share', (s) => s.completion.share],
  };

  const perLive = (x, n) => ({ num: n, den: x.m.result.liveMs });

  // What one match adds to each compared measure.
  function contribution(m) {
    const x = study(m);
    const s = sourceSum(m.source, [x]);
    return C.COMPARE_MEASURES.map((id) => {
      const { num, den } = COMPARED[id][1](s, x);
      return [num, den];
    });
  }

  // Student's t at 0.975, by the Cornish-Fisher series: within 0.001 from 9 degrees of freedom up.
  function tQuantile(df) {
    const z = 1.959963984540054;
    const z3 = z ** 3;
    const z5 = z ** 5;
    const z7 = z ** 7;
    const z9 = z ** 9;
    return (
      z +
      (z3 + z) / (4 * df) +
      (5 * z5 + 16 * z3 + 3 * z) / (96 * df ** 2) +
      (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / (384 * df ** 3) +
      (79 * z9 + 776 * z7 + 1482 * z5 - 1920 * z3 - 945 * z) / (92160 * df ** 4)
    );
  }

  const add = (pairs) => pairs.reduce((t, p) => [t[0] + p[0], t[1] + p[1]], [0, 0]);
  const less = (total, part) => [total[0] - part[0], total[1] - part[1]];

  // The jackknife standard error of leave-one-out values, or null when one is unavailable.
  function jackknife(values) {
    const n = values.length;
    if (values.some((v) => v === null)) return null;
    const mean = sum(values, (v) => v) / n;
    return Math.sqrt(((n - 1) / n) * sum(values, (v) => (v - mean) ** 2));
  }

  // sides: for each build a list of units, each unit a list of what its matches add. In pairs unit n of one build
  // is unit n of the other. Only units with something to measure are in there, so units is the n of the interval.
  function compareMeasure(i, sides, paired) {
    const id = C.COMPARE_MEASURES[i];
    const units = Math.min(sides[0].length, sides[1].length);
    const kind = COMPARED[id][0];
    const scale = kind === 'share' ? 100 : 1; // shares differ in percentage points
    const parts = sides.map((list) => list.map((unit) => add(unit.map((c) => c[i]))));
    const totals = parts.map(add);
    const [a, b] = totals.map(([num, den]) => C.measure(kind, num, den));
    const value = (pair) => C.measure(kind, pair[0], pair[1]).value;
    const between = (va, vb) => (va === null || vb === null ? null : (vb - va) * scale);
    const diff = between(a.value, b.value);

    let interval = null;
    if (diff !== null && units >= C.THRESHOLDS.intervalUnits) {
      let se;
      if (paired) {
        se = jackknife(parts[0].map((p, u) => between(value(less(totals[0], p)), value(less(totals[1], parts[1][u])))));
      } else {
        const each = parts.map((list, s) => jackknife(list.map((p) => value(less(totals[s], p)))));
        se = each.includes(null) ? null : Math.hypot(each[0], each[1]) * scale;
      }
      if (se !== null) {
        const half = tQuantile(units - 1) * se;
        interval = { lo: diff - half, hi: diff + half, level: 0.95, units, method: 'jackknife' };
      }
    }
    return { id, a, b, diff, diffUnit: kind === 'share' ? 'pp' : kind, interval };
  }

  const keyOf = (m) => JSON.stringify([m.pairing.pairKey, m.pairing.seed, m.pairing.sides]);

  // Splits a paired stratum into the matches with exactly one partner and the rest.
  function pairUp(lists) {
    const seen = lists.map((list) => {
      const n = new Map();
      for (const m of list) n.set(keyOf(m), (n.get(keyOf(m)) || 0) + 1);
      return n;
    });
    const single = (m) => seen.every((n) => n.get(keyOf(m)) === 1);
    return { matched: lists.map((l) => l.filter(single)), unmatched: lists.map((l) => l.filter((m) => !single(m))) };
  }

  function stratum(key, fields, lists) {
    const paired = fields.scenario !== null;
    const { matched, unmatched } = paired ? pairUp(lists) : { matched: lists, unmatched: [[], []] };
    const pairKeys = paired ? distinct(matched[0].map((m) => m.pairing.pairKey)) : null;
    const units = paired ? pairKeys.length : Math.min(matched[0].length, matched[1].length);
    const comparable = matched[0].length > 0 && matched[1].length > 0;
    let measures = [];
    if (comparable) {
      const adds = new Map(matched.flat().map((m) => [m, contribution(m)]));
      measures = C.COMPARE_MEASURES.map((id, i) => {
        let use = matched.map((list) => list.filter((m) => usable(m, id)));
        if (!paired) return compareMeasure(i, use.map((list) => list.map((m) => [adds.get(m)])), paired);
        const keys = use.map((list) => new Set(list.map(keyOf)));
        use = use.map((list, s) => list.filter((m) => keys[1 - s].has(keyOf(m))));
        const sides = use.map((list) => {
          const unit = new Map(pairKeys.map((k) => [k, []]));
          for (const m of list) unit.get(m.pairing.pairKey).push(adds.get(m));
          return [...unit.values()].filter((u) => u.length);
        });
        return compareMeasure(i, sides, paired);
      });
    }
    return {
      key,
      ...fields,
      paired,
      comparable,
      matched: { a: matched[0].length, b: matched[1].length, units },
      unmatched: { a: unmatched[0].map((m) => m.matchId), b: unmatched[1].map((m) => m.matchId) },
      measures,
    };
  }

  function compare(matches, filter, builds) {
    const { a, b } = builds || {};
    if (!a || !b || a === b) throw new Error('A comparison needs two different builds');
    const chosen = byId(C.applyFilter(matches, { ...filter, builds: null }));
    const strata = new Map();
    for (const m of chosen) {
      const side = m.build === a ? 0 : m.build === b ? 1 : null;
      if (side === null) continue;
      const fields = {
        source: m.source,
        mode: m.setup.mode,
        ruleset: m.setup.ruleset,
        difficulty: m.setup.difficulty,
        controls: C.controlKey(m),
        durationMs: m.setup.durationMs,
        scenario: m.pairing ? m.pairing.scenario : null,
      };
      const key = Object.values(fields).map((v) => (v === null ? 'none' : v)).join('|');
      if (!strata.has(key)) strata.set(key, { fields, lists: [[], []] });
      strata.get(key).lists[side].push(m);
    }
    return {
      resultVersion: C.RESULT_VERSION,
      a,
      b,
      filter: C.normalizeFilter({ ...filter, builds: null }), // the builds are a and b
      thresholds: thresholds(),
      strata: [...strata.keys()].sort().map((key) => stratum(key, strata.get(key).fields, strata.get(key).lists)),
    };
  }

  W5.metrics = { analyze, compare };
  if (typeof module !== 'undefined') module.exports = W5.metrics;
})(typeof globalThis !== 'undefined' ? globalThis : window);
