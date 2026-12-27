'use strict';
// Wave 5A report: the parts of the view that need no page. Words, numbers as text, state and choosing rows.
// No statistic is worked out here: every figure comes from W5.metrics.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  if (typeof module !== 'undefined' && !W5.contract) require('../contract.js');
  const C = W5.contract;
  const V = (W5.view = {});

  V.SIDE = ['Blue', 'Red'];
  V.SOURCE = { synthetic: 'Synthetic', 'cpu-sim': 'CPU simulation', 'human-playtest': 'Human playtest' };
  V.BANNER = {
    synthetic: 'Synthetic data: invented matches that test the arithmetic only. No evidence about players or balance.',
    'cpu-sim': 'CPU simulation data: computer players only. It does not show how people play.',
    'human-playtest': 'Human playtest data: matches recorded from people playing.',
  };
  V.SLOT = { gk: 'keeper', def: 'defender', fwdA: 'forward A', fwdB: 'forward B' };
  V.OUTCOME = { goal: 'Goal', save: 'Saved', block: 'Blocked', post: 'Post', off: 'Off target', unknown: 'Outcome unknown' };
  V.PERIOD = { reg: 'Regulation', golden: 'Golden goal', et1: 'Extra time 1', et2: 'Extra time 2', pens: 'Shootout' };
  V.ENDING = { regulation: 'in regulation', draw: 'draw', golden: 'golden goal', extra: 'extra time', pens: 'penalties' };
  V.STATUS = { completed: 'Completed', quit: 'Quit', disconnect: 'Disconnected', interrupted: 'Interrupted', unknown: 'Status unknown' };
  V.REASON = { 'fight-loss': 'lost a fight', 'second-yellow': 'second yellow', other: 'other reason' };
  V.TYPE = { ordinary: 'Ordinary', chip: 'Chip', timed: 'Timed', volley: 'Volley', special: 'Special', unclassified: 'Unclassified' };
  V.KEEPER = { line: 'On the line', near: 'Just off it', out: 'Out', unknown: 'Unknown' };
  V.MEASURE = {
    chipConversion: 'Chips scored', ordinaryConversion: 'Ordinary shots scored', specialConversion: 'Specials scored',
    shotsPerMinute: 'Shots a minute', goalsPerMinute: 'Goals a minute', goalsUpAPlayer: 'Goals a minute, a player up',
    fightsPerMinute: 'Fights a minute', initiatorWins: 'Fights won by who started', leadChanges: 'Lead changes a match',
    comebacks: 'Comebacks', completion: 'Matches completed',
  };
  V.FILTERS = [
    ['builds', 'Build'], ['modes', 'Mode'], ['rulesets', 'Ruleset'], ['difficulties', 'Difficulty'],
    ['controls', 'Controls'], ['venues', 'Venue'], ['statuses', 'Status'], ['scenarios', 'Scenario'],
  ];

  // A recorded match's ID is 34 characters of chance: the start of it is enough to tell them apart on a button.
  V.shortId = (id) => (/^m-[0-9a-f]{32}$/.test(id) ? id.slice(0, 10) + '…' : id);

  // Times round down, as a match clock does.
  V.time = function (ms) {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  V.plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const fixed = (v, places) => v.toFixed(places).replace('-', '−');

  // A measure as { value, detail, missing, sparse }. null is "unavailable", never 0.
  V.measure = function (m) {
    if (!m) return { value: 'unavailable', detail: 'not recorded', missing: true, sparse: false };
    let value = 'unavailable';
    let detail;
    const has = m.value !== null;
    if (m.kind === 'share') {
      if (has) value = Math.round(m.value * 100) + '%';
      detail = m.num + ' of ' + m.den;
    } else if (m.kind === 'timeShare') {
      if (has) value = Math.round(m.value * 100) + '%';
      detail = V.time(m.num) + ' of ' + V.time(m.den);
    } else if (m.kind === 'perMinute') {
      if (has) value = fixed(m.value, 2);
      detail = m.num + ' in ' + V.time(m.den);
    } else {
      if (has) value = fixed(m.value, 2);
      detail = m.num + ' in ' + V.plural(m.den, 'match', 'matches');
    }
    return { value, detail, missing: !has, sparse: m.sparse };
  };

  V.UNIT = { pp: 'points', perMinute: 'a minute', perMatch: 'a match' };
  V.signed = function (v, unit) {
    const places = unit === 'pp' ? 1 : 2;
    const text = fixed(v, places);
    return Number(v.toFixed(places)) > 0 ? '+' + text : text.replace(/^−(0\.0+)$/, '$1');
  };
  V.diff = (row) => (row.diff === null ? 'unavailable' : V.signed(row.diff, row.diffUnit) + ' ' + (V.UNIT[row.diffUnit] || row.diffUnit));
  V.interval = (row) => (!row.interval ? 'no interval'
    : V.signed(row.interval.lo, row.diffUnit) + ' to ' + V.signed(row.interval.hi, row.diffUnit));
  // Under the difference. Units that all agree give an interval of no width: that is no spread to judge by, not certainty.
  V.intervalLine = function (row) {
    if (!row.interval) return 'no interval';
    const units = ' (' + V.plural(row.interval.units, 'unit') + ')';
    if (row.interval.hi - row.interval.lo < 1e-9) return 'the same difference in every unit' + units + ', so no interval';
    return '95% interval ' + V.interval(row) + units;
  };
  // How many matches a figure rests on.
  V.coverageLine = function (what, part) {
    const all = part.eligible + part.excluded;
    return part.eligible + ' of ' + V.plural(all, 'match', 'matches') + (part.eligible === 1 ? ' records ' : ' record ') + what + ' completely'
      + (part.excluded ? '; ' + part.excluded + ' left out.' : '.');
  };
  V.sparseTime = (sparse) => (sparse.timeShare === sparse.perMinute ? 'Under ' + V.time(sparse.perMinute) + ' of live time.'
    : 'Under ' + V.time(sparse.timeShare) + ' for shares of time, ' + V.time(sparse.perMinute) + ' for rates.');

  // One scale for the rows of a unit, so their lengths can be compared. Zero stays in the middle.
  V.diffExtent = function (measures, unit) {
    let top = 0;
    for (const r of measures) {
      if (r.diffUnit !== unit) continue;
      for (const v of [r.diff, r.interval && r.interval.lo, r.interval && r.interval.hi]) {
        if (typeof v === 'number') top = Math.max(top, Math.abs(v));
      }
    }
    return top || 1;
  };

  // The chosen values of the filter row; '' means any.
  V.noFilter = () => Object.fromEntries(V.FILTERS.map(([k]) => [k, '']));
  V.toFilter = function (source, chosen) {
    const f = { sources: source ? [source] : null };
    for (const [k] of V.FILTERS) f[k] = chosen[k] ? [chosen[k]] : null;
    return f;
  };
  V.sourcesIn = (matches) => C.SOURCES.filter((s) => matches.some((m) => m.source === s));
  V.pickSource = function (matches, wanted) {
    const have = V.sourcesIn(matches);
    return have.includes(wanted) ? wanted : have[0] || null;
  };
  V.options = function (matches, source) {
    const mine = matches.filter((m) => m.source === source);
    return Object.fromEntries(V.FILTERS.map(([k]) => [k, [...new Set(mine.map(C.FILTER_FIELDS[k]))].sort()]));
  };

  // The loaded files. Every change makes a new list, and the whole list is imported again.
  V.addFiles = (files, more) => files.concat(more);
  V.removeFile = (files, index) => files.filter((_, i) => i !== index);

  V.score = (m) => m.finalScore[0] + '–' + m.finalScore[1] + (m.pens ? ' (pens ' + m.pens[0] + '–' + m.pens[1] + ')' : '');
  V.result = function (m) {
    if (m.status !== 'completed') return V.STATUS[m.status] + ' at ' + V.time(m.liveMs);
    if (m.winner === null) return 'Draw';
    return V.SIDE[m.winner] + ' won, ' + V.ENDING[m.ending];
  };

  // Puts overlapping bars in different rows.
  V.stackRows = function (bars) {
    const ends = [];
    return bars.map((b) => {
      let row = ends.findIndex((end) => end <= b.fromMs);
      if (row < 0) row = ends.length;
      ends[row] = b.toMs;
      return row;
    });
  };

  // What one match shows: the record's events, with what the analysis knows about each.
  V.matchModel = function (record, summary, source) {
    const mine = (list) => new Map(list.filter((x) => x.matchId === record.matchId).map((x) => [x.id, x]));
    const shotInfo = mine(source.shots.list);
    const fightInfo = mine(source.fights.list);
    const coverage = record.coverage;
    const liveMs = record.result.liveMs;
    const events = record.events.map((e) => Object.assign({}, e, {
      key: record.matchId + '/' + e.id,
      info: e.type === 'shot' ? shotInfo.get(e.id) || null : e.type === 'fight' ? fightInfo.get(e.id) || null : null,
    }));
    const back = new Map(events.filter((e) => e.type === 'return').map((e) => [e.departId, e]));
    const departures = events.filter((e) => e.type === 'depart').map((e) => ({
      key: e.key, id: e.id, side: e.side, slot: e.slot, reason: e.reason, fightId: e.fightId,
      fromMs: e.t, toMs: back.has(e.id) ? back.get(e.id).t : liveMs, open: !back.has(e.id),
    }));
    return {
      matchId: record.matchId,
      summary,
      coverage,
      liveMs,
      domainMs: Math.max(liveMs, record.setup.durationMs),
      durationMs: record.setup.durationMs,
      unfinished: record.result.status !== 'completed',
      periods: record.periods,
      events,
      departures,
    };
  };

  V.describe = function (e) {
    const who = V.SIDE[e.side] + (e.slot ? ' ' + V.SLOT[e.slot] : '');
    const at = e.period === 'pens' ? 'Shootout' : V.time(e.t);
    switch (e.type) {
      case 'shot': return at + ' ' + who + ' shot: ' + V.OUTCOME[e.outcome].toLowerCase();
      case 'goal': return at + ' Goal for ' + V.SIDE[e.side] + (e.ownGoal ? ' (own goal)' : e.slot ? ', ' + V.SLOT[e.slot] : '');
      case 'fight': return at + ' ' + who + ' started a fight' + (e.winnerSide === null ? '; winner unknown' : '; ' + V.SIDE[e.winnerSide] + ' won');
      case 'card': return at + ' ' + (e.color === 'red' ? 'Red' : 'Yellow') + ' card, ' + who;
      case 'depart': return at + ' ' + who + ' left: ' + V.REASON[e.reason];
      case 'return': return at + ' ' + who + ' came back';
      case 'kick': return 'Shootout: ' + who + (e.scored ? ' scored' : ' missed');
      default: return at + ' ' + e.type;
    }
  };

  V.flags = function (flags) {
    const on = C.FLAGS.filter((f) => flags[f] === true).map((f) => V.TYPE[f].toLowerCase());
    if (on.length) return on.join(', ');
    return C.FLAGS.some((f) => flags[f] === null) ? 'unclassified' : 'ordinary';
  };

  if (typeof module !== 'undefined') module.exports = V;
})(typeof globalThis !== 'undefined' ? globalThis : window);
