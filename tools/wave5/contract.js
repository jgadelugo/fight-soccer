'use strict';
// Wave 5A: the codes, limits and small shared sums of the analytics format. contract.md says what they mean.
// Runs in Node and in a page. Pure: no clock, no random numbers, no storage, no network.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  const C = (W5.contract = {});

  C.FORMAT = 'fight-soccer-analytics';
  C.SCHEMA_VERSION = 1;
  C.RESULT_VERSION = 1;
  C.LIMITS = { fileChars: 20000000, matches: 5000, events: 5000 };
  C.CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
  C.MATCH_ID = {
    synthetic: /^syn-[a-z0-9-]{1,60}$/,
    'cpu-sim': /^sim-[a-z0-9-]{1,60}$/,
    'human-playtest': /^m-[0-9a-f]{32}$/,
  };

  C.SOURCES = ['synthetic', 'cpu-sim', 'human-playtest'];
  C.AUTHORITIES = ['fixture', 'bench', 'local', 'host', 'server'];
  C.MODES = ['cpu', 'two', 'online', 'room', 'career', 'friendly', 'bench'];
  C.RULESETS = ['golden', 'extra', 'pens', 'draw'];
  C.DIFFICULTIES = ['beginner', 'easy', 'normal', 'hard'];
  C.CONTROLS = ['cpu', 'keyboard', 'pad', 'touch', 'mixed', 'unknown'];
  C.SLOTS = ['gk', 'def', 'fwdA', 'fwdB'];
  C.STATUSES = ['completed', 'quit', 'disconnect', 'interrupted', 'unknown'];
  C.ENDINGS = ['regulation', 'draw', 'golden', 'extra', 'pens'];
  C.PERIODS = ['reg', 'golden', 'et1', 'et2', 'pens'];
  C.COVERAGE = ['complete', 'partial', 'absent'];
  C.FAMILIES = ['goals', 'shots', 'fights', 'cards', 'presence', 'kicks'];
  // Which coverage an event type falls under.
  C.FAMILY_OF = { goal: 'goals', shot: 'shots', fight: 'fights', card: 'cards', depart: 'presence', return: 'presence', kick: 'kicks' };
  C.FLAGS = ['chip', 'timed', 'volley', 'special'];
  C.OUTCOMES = ['goal', 'save', 'block', 'post', 'off', 'unknown'];
  C.DEPART_REASONS = ['fight-loss', 'second-yellow', 'other'];
  C.DIAGNOSTICS = ['bad-json', 'bad-format', 'bad-version', 'too-large', 'unexpected-field', 'missing-field', 'bad-value', 'bad-time', 'bad-order', 'bad-reference', 'bad-score', 'bad-result', 'bad-coverage', 'duplicate', 'conflict'];
  C.COMPARE_MEASURES = ['chipConversion', 'ordinaryConversion', 'specialConversion', 'shotsPerMinute', 'goalsPerMinute', 'goalsUpAPlayer', 'fightsPerMinute', 'initiatorWins', 'leadChanges', 'comebacks', 'completion'];

  C.PITCH = { w: 1250, h: 568, goalY0: 0.3768, goalY1: 0.6232 };
  C.ZONES = { x: [0, 0.5, 0.65, 0.75, 0.85, 1], y: [0, 0.2, 0.3768, 0.6232, 0.8, 1] };
  C.KEEPER = { line: 0.96, near: 0.88 };
  C.THRESHOLDS = {
    lateMs: 10000, // the last this much of regulation is late
    fightWindowMs: 15000,
    whistleMs: 5000, // how long a shot on its way may hold the whistle up
    checkpoints: [0.25, 0.5, 0.75],
    intervalUnits: 10, // fewer units than this: no interval
    sparse: { share: 30, timeShare: 600000, perMinute: 600000, perMatch: 20 },
  };

  // One way to write a value down, whatever the order of its keys.
  C.canonical = function canonical(v) {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (v && typeof v === 'object') {
      const keys = Object.keys(v).sort();
      return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
    }
    return JSON.stringify(v);
  };

  C.controlKey = (m) => m.setup.sides.map((s) => s.control).sort().join('+');

  // What each field of a filter looks at.
  const FIELDS = (C.FILTER_FIELDS = {
    sources: (m) => m.source,
    builds: (m) => m.build,
    modes: (m) => m.setup.mode,
    rulesets: (m) => m.setup.ruleset,
    difficulties: (m) => m.setup.difficulty || 'none',
    controls: C.controlKey,
    venues: (m) => m.setup.venue,
    statuses: (m) => m.result.status,
    scenarios: (m) => (m.pairing ? m.pairing.scenario : 'none'),
    matchIds: (m) => m.matchId,
  });
  // All ten fields, each null (any) or a sorted list.
  C.normalizeFilter = function (filter) {
    const f = filter || {};
    for (const k of Object.keys(f)) {
      if (!Object.prototype.hasOwnProperty.call(FIELDS, k)) throw new Error('No such filter: ' + k);
      if (f[k] != null && !Array.isArray(f[k])) throw new Error('A filter is a list: ' + k);
    }
    const out = {};
    for (const k of Object.keys(FIELDS)) out[k] = f[k] == null ? null : [...new Set(f[k])].sort();
    return out;
  };
  C.applyFilter = function (matches, filter) {
    const f = C.normalizeFilter(filter);
    const use = Object.keys(FIELDS).filter((k) => f[k] !== null);
    return matches.filter((m) => use.every((k) => f[k].includes(FIELDS[k](m))));
  };

  C.measure = function (kind, num, den) {
    const least = C.THRESHOLDS.sparse[kind];
    if (least === undefined) throw new Error('No such kind of measure: ' + kind);
    const by = kind === 'perMinute' ? den / 60000 : den;
    return { kind, num, den, value: den > 0 ? num / by : null, sparse: den < least };
  };

  function band(edges, v) {
    let i = 0;
    while (i < edges.length - 2 && v >= edges[i + 1]) i++;
    return i;
  }
  C.zoneOf = (p) => (p ? { x: band(C.ZONES.x, p.x), y: band(C.ZONES.y, p.y) } : null);
  C.keeperBand = (p) => (!p ? 'unknown' : p.x >= C.KEEPER.line ? 'line' : p.x >= C.KEEPER.near ? 'near' : 'out');

  if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : window);
