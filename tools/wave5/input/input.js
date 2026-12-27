'use strict';
// Wave 5A: reads analytics files and refuses whatever is not exactly what contract.md says.
// Runs in Node and in a page. Pure, and safe on hostile text: it never throws and never repeats a refused value.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  if (typeof module !== 'undefined' && !W5.contract) require('../contract.js'); // needed first
  const C = W5.contract;

  const MAX_DIAGNOSTICS = 20; // per record; the rest are only counted
  const MAX_SCORE = 99;
  const SEQUENCES = [['reg', 'golden'], ['reg', 'et1', 'et2']];
  const OVERTIME_OF = { golden: 'golden', et1: 'extra', et2: 'extra' }; // the ruleset each period needs

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const shownKey = (k) => k.slice(0, 40).replace(/[\u0000-\u001f\u007f]/g, '?');
  const join = (path, k) => (path ? path + '.' + k : k);

  const diagnostic = (severity, code, file, index, matchId, path, message) => ({ severity, code, file, index, matchId, path, message });

  const rightId = (id, source) => {
    if (typeof id !== 'string') return false;
    const forms = C.SOURCES.includes(source) ? [C.MATCH_ID[source]] : C.SOURCES.map((s) => C.MATCH_ID[s]);
    return forms.some((re) => re.test(id));
  };

  // ---- one record ----

  function validateMatch(record) {
    const found = [];
    let more = 0;
    let moreCode = null;
    const matchId = isObject(record) && has(record, 'matchId') && rightId(record.matchId, record.source) ? record.matchId : null;
    const bad = (code, path, message) => {
      if (found.length < MAX_DIAGNOSTICS) found.push(diagnostic('error', code, null, null, matchId, path, message));
      else {
        more++;
        moreCode = moreCode || code;
      }
    };
    checkMatch(record, bad);
    if (more) found.push(diagnostic('error', moreCode, null, null, matchId, '', 'And ' + more + ' more errors in this record.'));
    return found;
  }

  // ---- field checks: each says whether the value is good, and reports it if not ----

  function checkers(bad) {
    const fail = (code, path, message) => {
      bad(code, path, message);
      return false;
    };
    const test = (pass, message, code) => (v, path) => pass(v) || fail(code || 'bad-value', path, message);
    const k = {};
    k.fail = fail;
    k.code = test((v) => typeof v === 'string' && C.CODE.test(v), 'Expected a code.');
    k.oneOf = (list, code) => test((v) => list.includes(v), 'Not one of the allowed values.', code);
    k.int = (min, max, code) => test((v) => Number.isSafeInteger(v) && v >= min && v <= max, 'Expected a whole number in range.', code);
    k.number = (min, max) => test((v) => typeof v === 'number' && v >= min && v <= max, 'Expected a number in range.');
    k.bool = test((v) => typeof v === 'boolean', 'Expected true or false.');
    k.orNull = (check) => (v, path) => v === null || check(v, path);
    k.list = (check, max) => (v, path) => {
      if (!Array.isArray(v)) return fail('bad-value', path, 'Expected a list.');
      if (max !== undefined && v.length > max) return fail('too-large', path, 'The list is too long.');
      let good = true;
      for (let i = 0; i < v.length; i++) good = check(v[i], path + '[' + i + ']') && good;
      return good;
    };
    // Checks an object's keys and values. Gives back only the good fields, or null if it is not an object.
    k.fields = (v, path, spec, optional) => {
      if (!isObject(v)) {
        bad('bad-value', path, 'Expected an object.');
        return null;
      }
      for (const key of Object.keys(v)) {
        if (!has(spec, key)) bad('unexpected-field', join(path, shownKey(key)), 'This field is not allowed.');
      }
      const good = {};
      for (const key of Object.keys(spec)) {
        if (!has(v, key)) {
          if (!optional || !optional.includes(key)) bad('missing-field', join(path, key), 'This field is missing.');
        } else if (spec[key](v[key], join(path, key))) good[key] = v[key];
      }
      return good;
    };
    k.object = (spec, optional) => (v, path) => {
      const good = k.fields(v, path, spec, optional);
      return good !== null && Object.keys(good).length === Object.keys(v).length;
    };
    return k;
  }

  function checkMatch(record, bad) {
    const k = checkers(bad);
    const score = k.int(0, MAX_SCORE);
    const pair = (v, path) => (Array.isArray(v) && v.length === 2 ? k.list(score)(v, path) : k.fail('bad-value', path, 'Expected two numbers.'));
    const any = () => true; // looked into afterwards

    const match = k.fields(
      record,
      '',
      {
        matchId: any,
        build: k.code,
        source: k.oneOf(C.SOURCES),
        authority: k.oneOf(C.AUTHORITIES),
        pairing: any,
        setup: any,
        context: k.object(
          {
            fixture: k.code,
            attempt: k.int(1, Number.MAX_SAFE_INTEGER),
            assistance: k.code,
            replay: k.bool,
            tactic: k.code,
            rematchOf: (v, path) => rightId(v) || k.fail('bad-value', path, 'Expected a match ID.'),
          },
          ['fixture', 'attempt', 'assistance', 'replay', 'tactic', 'rematchOf']
        ),
        periods: any,
        result: any,
        coverage: any,
        events: any,
      },
      ['context']
    );
    if (!match) return;
    const given = (key) => has(record, key);
    const { source, build, authority } = match;

    if (given('matchId') && !rightId(record.matchId, source)) bad('bad-value', 'matchId', 'Not a match ID of this source.');
    if (source && build && (source === 'synthetic') !== build.startsWith('syn-')) {
      bad('bad-value', 'build', 'Synthetic builds start with syn-, and only they do.');
    }
    if (source && authority && ((source === 'synthetic') !== (authority === 'fixture') || (source === 'cpu-sim') !== (authority === 'bench'))) {
      bad('bad-value', 'authority', 'This authority does not record this source.');
    }

    if (given('pairing')) {
      if (record.pairing !== null) {
        k.fields(record.pairing, 'pairing', {
          scenario: k.code,
          seed: k.int(0, Number.MAX_SAFE_INTEGER),
          sides: k.oneOf(['normal', 'swapped']),
          pairKey: k.code,
        });
        if (source === 'human-playtest') bad('bad-value', 'pairing', 'A human playtest has no pairing.');
      } else if (source === 'cpu-sim') bad('bad-value', 'pairing', 'A CPU simulation needs its pairing.');
    }

    const coverage = given('coverage')
      ? k.fields(record.coverage, 'coverage', Object.fromEntries(C.FAMILIES.map((f) => [f, k.oneOf(C.COVERAGE)]))) || {}
      : {};

    const sides = [{}, {}];
    const setup = given('setup')
      ? k.fields(record.setup, 'setup', {
          mode: k.oneOf(C.MODES),
          ruleset: k.oneOf(C.RULESETS),
          venue: k.code,
          difficulty: k.orNull(k.oneOf(C.DIFFICULTIES)),
          durationMs: k.int(10000, 3600000),
          sides: (v, path) => (Array.isArray(v) && v.length === 2) || k.fail('bad-value', path, 'Expected exactly two sides.'),
        }) || {}
      : {};
    if (setup.sides) {
      const activeSlots = (v, path) => {
        if (v === null) return true;
        if (!k.list(k.oneOf(C.SLOTS), C.SLOTS.length)(v, path)) return false;
        return new Set(v).size === v.length || k.fail('bad-value', path, 'A slot is listed twice.');
      };
      const roster = k.list(
        k.object({
          slot: k.oneOf(C.SLOTS),
          rating: k.orNull(k.number(0, 200)),
          moves: k.list(k.code),
          evolution: k.orNull(k.int(0, Number.MAX_SAFE_INTEGER)),
        })
      );
      for (let i = 0; i < 2; i++) {
        const path = 'setup.sides[' + i + ']';
        sides[i] =
          k.fields(
            setup.sides[i],
            path,
            { control: k.oneOf(C.CONTROLS), humans: k.int(0, 4), cpus: k.int(0, 4), activeSlots, roster },
            ['roster']
          ) || {};
        if (sides[i].activeSlots === null && coverage.presence === 'complete') {
          bad('bad-coverage', path + '.activeSlots', 'Complete presence needs the slots at kick-off.');
        }
      }
    }

    const result = given('result')
      ? k.fields(record.result, 'result', {
          status: k.oneOf(C.STATUSES),
          ending: k.orNull(k.oneOf(C.ENDINGS)),
          startScore: pair,
          finalScore: pair,
          winner: (v, path) => v === null || v === 0 || v === 1 || k.fail('bad-value', path, 'Expected 0, 1 or null.'),
          pens: k.orNull(pair),
          liveMs: k.int(0, Number.MAX_SAFE_INTEGER, 'bad-time'),
        }) || {}
      : {};

    const periods = given('periods') ? checkPeriods(record.periods, setup, result, k, bad) : null;
    checkResult(setup, result, periods, bad);

    if (!given('events')) return;
    if (!Array.isArray(record.events)) return bad('bad-value', 'events', 'Expected a list.');
    if (record.events.length > C.LIMITS.events) return bad('too-large', 'events', 'Too many events.');
    checkEvents(record.events, { coverage, sides, result, periods }, k, bad);
  }

  // Gives the periods by name when they make sense together, otherwise null.
  function checkPeriods(list, setup, result, k, bad) {
    if (!Array.isArray(list) || list.length < 1 || list.length > 3) {
      bad('bad-time', 'periods', 'Expected one to three periods.');
      return null;
    }
    const at = k.int(0, Number.MAX_SAFE_INTEGER, 'bad-time');
    const periods = list.map((p, i) => k.fields(p, 'periods[' + i + ']', { period: k.oneOf(C.PERIODS.slice(0, -1), 'bad-time'), fromMs: at, toMs: at }) || {});
    if (!SEQUENCES.some((s) => periods.every((p, i) => p.period === s[i]))) {
      bad('bad-time', 'periods', 'Periods run reg, then golden or et1 and et2.');
      return null;
    }
    let end = 0;
    let whole = true;
    periods.forEach((p, i) => {
      const path = 'periods[' + i + ']';
      if (p.fromMs === undefined || p.toMs === undefined) {
        whole = false;
        end = p.toMs;
        return;
      }
      if (end !== undefined && p.fromMs !== end) bad('bad-time', path + '.fromMs', 'A period starts where the last one ended.');
      if (p.toMs < p.fromMs) bad('bad-time', path + '.toMs', 'A period ends before it starts.');
      end = p.toMs;
      if (setup.ruleset && p.period !== 'reg' && OVERTIME_OF[p.period] !== setup.ruleset) {
        bad('bad-time', path + '.period', 'The ruleset has no such period.');
      }
    });
    const last = periods[periods.length - 1];
    if (last.toMs !== undefined && result.liveMs !== undefined && last.toMs !== result.liveMs) {
      bad('bad-time', 'periods[' + (periods.length - 1) + '].toMs', 'The last period ends at liveMs.');
    }
    const reg = periods[0];
    if (reg.toMs !== undefined && setup.durationMs !== undefined) {
      const late = reg.toMs > setup.durationMs + C.THRESHOLDS.whistleMs;
      const early = result.status === 'completed' && reg.toMs < setup.durationMs;
      if (late || early) bad('bad-time', 'periods[0].toMs', 'Regulation does not fit the scheduled duration.');
    }
    return { names: periods.map((p) => p.period), byName: new Map(periods.map((p) => [p.period, p])), whole };
  }

  // The ending table, and what a shootout needs.
  function checkResult(setup, result, periods, bad) {
    const { status, ending, winner, pens, finalScore, startScore } = result;
    const ruleset = setup.ruleset;
    const no = (field, message) => bad('bad-result', 'result.' + field, message);
    const level = finalScore && finalScore[0] === finalScore[1];
    if (startScore && finalScore && (finalScore[0] < startScore[0] || finalScore[1] < startScore[1])) {
      bad('bad-score', 'result.finalScore', 'A score cannot fall.');
    }
    if (pens) {
      if (ruleset && ruleset !== 'pens' && ruleset !== 'extra') no('pens', 'The ruleset has no shootout.');
      if (finalScore && !level) no('pens', 'A shootout follows a level score.');
    }
    if (status === undefined || ending === undefined) return;
    if (status !== 'completed') {
      if (ending !== null) no('ending', 'An unfinished match has no ending.');
      if (winner !== undefined && winner !== null) no('winner', 'An unfinished match has no winner.');
      return;
    }
    if (ending === null) return no('ending', 'A completed match needs its ending.');

    const needs = { draw: 'draw', golden: 'golden' }[ending];
    if (ruleset) {
      const fits = needs ? ruleset === needs : ending === 'extra' ? ruleset === 'extra' : ending === 'pens' ? ruleset === 'pens' || ruleset === 'extra' : true;
      if (!fits) no('ending', 'The ruleset does not end this way.');
    }
    if (periods && ruleset) {
      const overtime = ending === 'golden' ? ['golden'] : ending === 'extra' || (ending === 'pens' && ruleset === 'extra') ? ['et1', 'et2'] : [];
      if (periods.names.join() !== ['reg', ...overtime].join()) no('ending', 'The periods played do not fit this ending.');
    }
    if (pens !== undefined) {
      if (ending === 'pens' && pens === null) no('pens', 'This ending needs the shootout score.');
      if (ending !== 'pens' && pens !== null) no('pens', 'This ending has no shootout.');
    }
    if (!finalScore || winner === undefined) return;
    if (ending === 'draw') {
      if (!level) no('ending', 'A draw has level scores.');
      if (winner !== null) no('winner', 'A draw has no winner.');
      return;
    }
    let decider = finalScore;
    if (ending === 'pens') {
      if (!level) no('ending', 'A shootout follows a level score.');
      if (!pens) return;
      decider = pens;
    }
    if (decider[0] === decider[1]) return no('ending', 'This ending needs scores that differ.');
    if (winner !== (decider[0] > decider[1] ? 0 : 1)) no('winner', 'The winner is the side with more.');
    if (ending === 'golden' && Math.abs(decider[0] - decider[1]) !== 1) no('ending', 'Golden goal is won by exactly one goal.');
  }

  function checkEvents(events, ctx, k, bad) {
    const { coverage, sides, result, periods } = ctx;
    const present = coverage.presence === 'complete';
    const onPitch = sides.map((s) => (s.activeSlots ? new Set(s.activeSlots) : null));
    const seen = new Map(); // id -> the good fields of that event
    const scoringShots = new Set(); // shot ids that already have their goal
    const goals = [0, 0];
    const scored = [0, 0];
    const returned = new Set();
    let lastSeq = -Infinity;
    let lastT = -Infinity;
    let lastPeriod = 0;

    const slot = k.orNull(k.oneOf(C.SLOTS));
    const coordinate = k.number(0, 1);
    const point = k.orNull(k.object({ x: coordinate, y: coordinate }));
    const flag = k.orNull(k.bool);
    const side = (v, path) => v === 0 || v === 1 || k.fail('bad-value', path, 'Expected side 0 or 1.');
    const reference = (type, nullable) => (v, path) => {
      if (v === null && nullable) return true;
      const e = typeof v === 'string' ? seen.get(v) : undefined;
      return (e !== undefined && e.type === type) || k.fail('bad-reference', path, 'Must point to an earlier event of the right type.');
    };
    const extra = {
      shot: {
        origin: point,
        keeper: point,
        flags: k.object(Object.fromEntries(C.FLAGS.map((f) => [f, flag]))),
        deflected: k.bool,
        move: k.orNull(k.code),
        outcome: k.oneOf(C.OUTCOMES),
        reboundOf: reference('shot', true),
      },
      goal: { ownGoal: k.bool, shotId: reference('shot', true) },
      fight: { foeSlot: slot, winnerSide: k.orNull(side) },
      card: { color: k.oneOf(['yellow', 'red']), fightId: reference('fight', true) },
      depart: { reason: k.oneOf(C.DEPART_REASONS), fightId: reference('fight', true) },
      return: { departId: reference('depart', false) },
      kick: { scored: k.bool },
    };
    const common = {
      id: k.code,
      seq: k.int(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'bad-order'),
      type: k.oneOf(Object.keys(extra)),
      period: k.oneOf(C.PERIODS, 'bad-time'),
      t: k.int(0, Number.MAX_SAFE_INTEGER, 'bad-time'),
      side,
      slot,
    };

    for (let i = 0; i < events.length; i++) {
      const raw = events[i];
      const path = 'events[' + i + ']';
      if (!isObject(raw)) {
        bad('bad-value', path, 'Expected an object.');
        continue;
      }
      const type = has(raw, 'type') && typeof raw.type === 'string' && has(extra, raw.type) ? raw.type : null;
      // Without a known type there is no telling which other keys belong, so only the common ones are read.
      let fields = raw;
      if (!type) fields = Object.fromEntries(Object.keys(raw).filter((key) => has(common, key)).map((key) => [key, raw[key]]));
      const e = k.fields(fields, path, type ? { ...common, ...extra[type] } : common);
      const at = (field) => path + '.' + field;

      if (e.seq !== undefined) {
        if (e.seq <= lastSeq) bad('bad-order', at('seq'), 'seq must rise.');
        lastSeq = e.seq;
      }
      if (e.t !== undefined) {
        if (e.t < lastT) bad('bad-order', at('t'), 'Time went back.');
        lastT = e.t;
      }
      if (e.period !== undefined) {
        const order = C.PERIODS.indexOf(e.period);
        if (order < lastPeriod) bad('bad-order', at('period'), 'An earlier period after a later one.');
        lastPeriod = order;
        if (type && (type === 'kick') !== (e.period === 'pens')) bad('bad-time', at('period'), 'Kicks, and only kicks, are in pens.');
        if (e.period === 'pens') {
          if (e.t !== undefined && result.liveMs !== undefined && e.t !== result.liveMs) bad('bad-time', at('t'), 'A kick is taken at liveMs.');
        } else if (periods) {
          const p = periods.byName.get(e.period);
          if (!p) bad('bad-time', at('period'), 'This period was not played.');
          else if (e.t !== undefined && periods.whole && (e.t < p.fromMs || e.t > p.toMs)) bad('bad-time', at('t'), 'Outside its period.');
        }
      }

      if (type) {
        const family = C.FAMILY_OF[type];
        if (coverage[family] === 'absent') bad('bad-coverage', path, 'An event of a family marked absent.');
      }
      if (type === 'goal') {
        if (e.side !== undefined) goals[e.side]++;
        const shot = typeof e.shotId === 'string' ? seen.get(e.shotId) : null;
        if (e.ownGoal === true && typeof e.shotId === 'string') bad('bad-reference', at('shotId'), 'An own goal has no shot.');
        else if (shot) {
          if (scoringShots.has(e.shotId)) bad('bad-reference', at('shotId'), 'This shot already has its goal.');
          if (shot.side !== undefined && e.side !== undefined && shot.side !== e.side) bad('bad-reference', at('shotId'), 'The shot is by the other side.');
          if (shot.outcome !== undefined && shot.outcome !== 'goal') bad('bad-reference', at('shotId'), 'The shot did not score.');
          scoringShots.add(e.shotId);
        }
      } else if (type === 'kick') {
        if (result.pens === null) bad('bad-result', path, 'A kick without a shootout.');
        if (e.side !== undefined && e.scored === true) scored[e.side]++;
      } else if (type === 'depart' && present) {
        const on = e.side !== undefined ? onPitch[e.side] : null;
        if (on && e.slot !== undefined) {
          if (!on.delete(e.slot)) bad('bad-reference', at('slot'), 'This slot is not on the pitch.');
        }
      } else if (type === 'return' && present && typeof e.departId === 'string') {
        const left = seen.get(e.departId);
        if (returned.has(e.departId)) bad('bad-reference', at('departId'), 'Already back.');
        else if ((e.side !== undefined && e.side !== left.side) || (e.slot !== undefined && e.slot !== left.slot)) {
          bad('bad-reference', at('departId'), 'Not the one that left.');
        } else if (left.side !== undefined && left.slot && onPitch[left.side]) {
          onPitch[left.side].add(left.slot);
        }
        returned.add(e.departId);
      }

      if (e.id !== undefined) {
        if (seen.has(e.id)) bad('bad-reference', at('id'), 'An id is used twice.');
        else seen.set(e.id, { ...e, type });
      }
    }

    const { startScore, finalScore, pens } = result;
    if (startScore && finalScore && (coverage.goals === 'complete' || coverage.goals === 'partial')) {
      const sum = [startScore[0] + goals[0], startScore[1] + goals[1]];
      const wrong = coverage.goals === 'complete' ? sum[0] !== finalScore[0] || sum[1] !== finalScore[1] : sum[0] > finalScore[0] || sum[1] > finalScore[1];
      if (wrong) bad('bad-score', 'result.finalScore', 'The goals do not add up to the final score.');
    }
    if (pens) {
      const over = scored[0] > pens[0] || scored[1] > pens[1];
      const short = coverage.kicks === 'complete' && (scored[0] < pens[0] || scored[1] < pens[1]);
      if (over || short) bad('bad-score', 'result.pens', 'The kicks do not add up to the shootout score.');
    }
    if (coverage.goals === 'complete' && coverage.shots === 'complete') {
      for (let i = 0; i < events.length; i++) {
        const raw = events[i];
        if (isObject(raw) && raw.type === 'shot' && raw.outcome === 'goal' && !scoringShots.has(raw.id)) {
          bad('bad-score', 'events[' + i + '].outcome', 'A scoring shot without its goal.');
        }
      }
    }
  }

  // ---- files ----

  // The matches of one file, or the one reason none of it can be read.
  function openFile(text) {
    const no = (code, path, message) => ({ error: { code, path, message } });
    if (typeof text !== 'string') return no('bad-json', '', 'Not a text file.');
    if (text.length > C.LIMITS.fileChars) return no('too-large', '', 'The file is too large.');
    let data;
    try {
      data = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
    } catch (err) {
      return no('bad-json', '', 'Not JSON.'); // the parser's message would quote the file
    }
    if (!isObject(data) || !has(data, 'format') || data.format !== C.FORMAT) return no('bad-format', 'format', 'Not an analytics file.');
    if (!has(data, 'schemaVersion') || data.schemaVersion !== C.SCHEMA_VERSION) return no('bad-version', 'schemaVersion', 'Unknown schema version.');
    const extra = Object.keys(data).find((key) => !['format', 'schemaVersion', 'matches'].includes(key));
    if (extra !== undefined) return no('unexpected-field', shownKey(extra), 'This field is not allowed.');
    if (!has(data, 'matches') || !Array.isArray(data.matches)) return no('bad-format', 'matches', 'No list of matches.');
    if (data.matches.length > C.LIMITS.matches) return no('too-large', 'matches', 'Too many matches.');
    return { matches: data.matches };
  }

  function importFiles(files) {
    const list = Array.isArray(files) ? files : [];
    const counts = { files: list.length, read: 0, accepted: 0, duplicates: 0, conflicts: 0, rejected: 0 };
    const diagnostics = [];
    const valid = []; // { record, canon, file, index }

    for (const f of list) {
      const name = f && typeof f.name === 'string' ? f.name : '';
      const opened = openFile(f ? f.text : undefined);
      if (opened.error) {
        const { code, path, message } = opened.error;
        diagnostics.push(diagnostic('error', code, name, null, null, path, message));
        continue;
      }
      opened.matches.forEach((record, index) => {
        counts.read++;
        const errors = validateMatch(record);
        if (errors.length) {
          counts.rejected++;
          for (const d of errors) diagnostics.push({ ...d, file: name, index });
        } else valid.push({ record, canon: C.canonical(record), file: name, index });
      });
    }

    const byId = new Map();
    for (const v of valid) {
      const id = v.record.matchId;
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push(v);
    }
    const matches = [];
    const left = new Map(); // entry -> why it is left out
    for (const id of [...byId.keys()].sort()) {
      const group = byId.get(id);
      if (group.some((v) => v.canon !== group[0].canon)) {
        for (const v of group) left.set(v, 'conflict');
        continue;
      }
      // Copies may differ in key order: keep the same one whatever order the files came in.
      let keep = group[0];
      if (group.length > 1) {
        let best = JSON.stringify(keep.record);
        for (const v of group) {
          const s = JSON.stringify(v.record);
          if (s < best) {
            keep = v;
            best = s;
          }
        }
      }
      matches.push(keep.record);
      counts.accepted++;
      // The diagnostic points at the later copies, in the order read.
      for (const v of group.slice(1)) left.set(v, 'duplicate');
    }
    for (const v of valid) {
      const why = left.get(v);
      if (!why) continue;
      const conflict = why === 'conflict';
      counts[conflict ? 'conflicts' : 'duplicates']++;
      const message = conflict ? 'Another record has this ID and differs, so all of them are left out.' : 'An exact copy of a match already read.';
      diagnostics.push(diagnostic(conflict ? 'error' : 'info', why, v.file, v.index, v.record.matchId, 'matchId', message));
    }
    return { matches, counts, diagnostics };
  }

  W5.input = { importFiles, validateMatch };
  if (typeof module !== 'undefined') module.exports = W5.input;
})(typeof globalThis !== 'undefined' ? globalThis : window);
