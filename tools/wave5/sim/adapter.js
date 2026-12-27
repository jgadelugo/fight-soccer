'use strict';
// Wave 5B: turns matches of the balance bench into the records of ../contract.md. Not a check itself.
//   const S = require('./adapter.js');
//   const watch = S.loadRecorder(g);                  // js/playlog.js of THIS checkout, put into the bench's game
//   S.play(bench, g, q, meta, watch)                  // -> { match, bench, differences, refused }
//   S.fromBench(benchRecord, meta)                    // without a recorder -> { match, refused }
//   S.compare(benchRecord, match, counts)             // -> [{ what, side, bench, recorded }]
//   S.matchId(meta)                                   // 'sim-…'
// meta: { build, scenario, seed, sides } (or those three in meta.pairing). Plain Node, no packages; it never
// loads the game or the bench itself, so it says nothing about which checkout is measured.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../contract.js');

const RECORDER = path.join(__dirname, '..', '..', '..', 'js', 'playlog.js');
const PLAYERS = 4; // a side, in every match of the game
// The bench's name for a counter, then the recorder's (rec.counts.credited). Both are by the side
// of the player the engine credited, so an own goal is under the man who put it in.
const COUNTERS = [['goals', 'goals'], ['own', 'own'], ['shots', 'shots'], ['saves', 'saves'], ['fightsWon', 'fights'], ['yellow', 'yellow'], ['red', 'red']];

const copy = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
const isCode = (v) => typeof v === 'string' && C.CODE.test(v);

// The pairing of a meta, checked. A string says what is wrong with it.
function pairingOf(meta, seed) {
  const p = (meta && (meta.pairing || meta)) || {};
  const at = { scenario: p.scenario, seed: p.seed === undefined ? seed : p.seed, sides: p.sides, pairKey: p.pairKey };
  if (!meta || !isCode(meta.build) || meta.build.startsWith('syn-')) return 'no build id';
  if (!isCode(at.scenario)) return 'no scenario code';
  if (!Number.isSafeInteger(at.seed) || at.seed < 0) return 'no seed';
  if (seed !== undefined && at.seed !== seed) return 'the seed of the pairing is not the seed of the match';
  if (at.sides !== 'normal' && at.sides !== 'swapped') return 'no side assignment';
  // One key for a seed pair: both side assignments, in every build. So no build in it.
  if (at.pairKey === undefined) at.pairKey = at.scenario + '-' + at.seed;
  if (!isCode(at.pairKey)) return 'the pair key is no code';
  return at;
}

function matchId(meta) {
  const p = pairingOf(meta);
  if (typeof p === 'string') throw new Error(p);
  return 'sim-' + crypto.createHash('sha256').update(JSON.stringify([meta.build, p.scenario, p.seed, p.sides])).digest('hex').slice(0, 32);
}

// The recorder is a page script. It runs inside the game the bench opened, but it is read from this
// checkout even when the bench measures another one: an old build has no recorder of its own.
function loadRecorder(g, file) {
  const at = path.resolve(file || RECORDER);
  new vm.Script(fs.readFileSync(at, 'utf8'), { filename: at }).runInContext(g.w);
  const log = vm.runInContext('window.FS.PlayLog', g.w);
  if (!log || typeof log.watch !== 'function') throw new Error(path.basename(at) + ' gives no FS.PlayLog.watch');
  const json = vm.runInContext('JSON', g.w);
  return (m, meta) => log.watch(m, json.parse(JSON.stringify(meta))); // the game's own objects, not Node's
}

function compare(record, match, counts) {
  const out = [];
  const differ = (what, side, bench, recorded) => {
    if (bench !== recorded) out.push({ what, side, bench, recorded });
  };
  const r = match.result;
  for (let s = 0; s < 2; s++) differ('score', s, record.score[s], r.finalScore[s]);
  for (let s = 0; s < 2; s++) differ('pens', s, record.pens ? record.pens.n[s] : null, r.pens ? r.pens[s] : null);
  // What the engine credited, never what the events say: a save nobody was credited with is still
  // the outcome of its shot, and the bench cannot know of it.
  if (counts !== undefined) {
    const c = (counts && (counts.credited || counts)) || {};
    for (const [bench, mine] of COUNTERS) {
      for (let s = 0; s < 2; s++) differ(mine, s, record.team[s][bench], c[mine] ? c[mine][s] : null);
    }
  }
  return out;
}

function play(bench, g, q, meta, watch) {
  const refuse = (refused, record) => ({ match: null, bench: record || null, differences: [], refused });
  const pairing = pairingOf(meta, q.seed);
  if (typeof pairing === 'string') return refuse(pairing);
  const about = {
    matchId: matchId({ build: meta.build, pairing }), build: meta.build, source: 'cpu-sim', authority: 'bench',
    pairing, mode: 'bench', controls: ['cpu', 'cpu'],
  };
  let rec = null;
  let broke = null;
  const record = bench.match(g, Object.assign({}, q, {
    // After the bench's own listener and whatever q sets up: the recorder wraps last.
    setup(m, game) {
      if (q.setup) q.setup(m, game);
      try {
        rec = watch(m, about);
      } catch (e) {
        broke = 'the recorder failed to start: ' + e.message;
      }
    },
  }));
  if (!rec) return refuse(broke || 'the recorder would not watch this match', record);
  if (record.nan) return refuse('a number in the match was none', record);
  // A match that never finished is still what was measured: it keeps that status.
  const match = copy(rec.record('unknown'));
  const counts = copy(rec.counts);
  if (rec.stop) rec.stop();
  if (!match) return refuse('the recorder gave no record', record);
  const differences = compare(record, match, counts || {});
  return { match, bench: record, differences, refused: null, trouble: copy(rec.trouble) || [] };
}

// A bench record holds totals and nothing of when or where. So no events, every family absent, and
// only the lengths the rules fix. meta: also setup { venue, difficulty, ruleset, durationMs,
// etPart (FS.Match.ET.part, for extra time), startScore (0-0 unless the plan said otherwise) }.
function fromBench(record, meta) {
  const refuse = (refused) => ({ match: null, refused });
  if (!record || typeof record !== 'object') return refuse('no record');
  if (record.stuck) return refuse('the match never finished');
  if (record.nan) return refuse('a number in the match was none');
  const pairing = pairingOf(meta, record.seed);
  if (typeof pairing === 'string') return refuse(pairing);
  const setup = meta.setup || {};
  const { venue, difficulty, ruleset, durationMs } = setup;
  if (!isCode(venue) || !C.DIFFICULTIES.includes(difficulty) || !C.RULESETS.includes(ruleset) || !Number.isSafeInteger(durationMs)) return refuse('the setup is not given');
  const whole = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isSafeInteger(n) && n >= 0);
  const score = record.score;
  const pens = record.pens ? record.pens.n : null;
  if (!whole(score) || (record.pens && !whole(pens))) return refuse('a score is no whole number');
  const start = setup.startScore || [0, 0];
  const level = score[0] === score[1];
  const margin = Math.abs(score[0] - score[1]);

  let ending;
  let extra = false;
  if (pens) {
    if (!level || pens[0] === pens[1] || (ruleset !== 'pens' && ruleset !== 'extra')) return refuse('a shootout these rules do not give');
    ending = 'pens';
    extra = ruleset === 'extra';
  } else if (ruleset === 'golden') {
    // By one goal it was the clock or a golden goal, and the record does not say which.
    if (margin < 2) return refuse('a golden goal may have decided it, and its length is not known');
    ending = 'regulation';
  } else if (ruleset === 'extra') {
    return refuse('the record does not say whether extra time was played');
  } else if (level) {
    if (ruleset !== 'draw') return refuse('level, with no shootout to end it');
    ending = 'draw';
  } else ending = 'regulation';

  const periods = [{ period: 'reg', fromMs: 0, toMs: durationMs }];
  if (extra) {
    if (!(setup.etPart > 0)) return refuse('the length of extra time is not given');
    const half = Math.round((durationMs * setup.etPart) / 2);
    for (const period of ['et1', 'et2']) {
      const from = periods[periods.length - 1].toMs;
      periods.push({ period, fromMs: from, toMs: from + half });
    }
  }
  const decider = pens || score;
  const winner = decider[0] === decider[1] ? null : decider[0] > decider[1] ? 0 : 1;
  if (record.won !== undefined && record.won !== (winner === null ? 0.5 : 1 - winner)) return refuse('the winner does not fit the score');
  const side = () => ({ control: 'cpu', humans: 0, cpus: PLAYERS, activeSlots: null });
  return {
    refused: null,
    match: {
      matchId: matchId({ build: meta.build, pairing }), build: meta.build, source: 'cpu-sim', authority: 'bench', pairing,
      setup: { mode: 'bench', ruleset, venue, difficulty, durationMs, sides: [side(), side()] },
      periods,
      result: { status: 'completed', ending, startScore: start.slice(), finalScore: score.slice(), winner, pens: pens ? pens.slice() : null, liveMs: periods[periods.length - 1].toMs },
      coverage: Object.fromEntries(C.FAMILIES.map((f) => [f, 'absent'])),
      events: [],
    },
  };
}

module.exports = { play, fromBench, compare, matchId, loadRecorder, RECORDER };
