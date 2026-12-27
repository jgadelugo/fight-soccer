'use strict';
// Wave 5A: made-up matches for the checks and for the dashboard's demo. None comes from a real game.
// Built by code with no randomness and no clock, so the bytes are the same every time.
(function (root) {
  const W5 = (root.W5 = root.W5 || {});
  if (typeof module !== 'undefined' && !W5.contract) require('../contract.js'); // needed first
  const C = W5.contract;

  const round = (v) => Math.round(v * 1000) / 1000;
  const at = (x, y) => ({ x: round(x), y: round(y) });
  const keeperAt = (x, y) => at(x, y === undefined ? 0.5 : y);
  const PLAIN = { chip: false, timed: false, volley: false, special: false };
  const CHIP = { chip: true };
  const SPECIAL = { special: true };

  // ---- building one match ----

  function side(control, extra) {
    const humans = control === 'cpu' ? 0 : 1;
    return { control, humans, cpus: 4 - humans, activeSlots: C.SLOTS.slice(), ...extra };
  }

  // Events may be added in any order of time; done() sorts them, keeping the order added when times tie.
  function match(id, opts) {
    const o = { build: 'syn-demo', mode: 'cpu', ruleset: 'golden', venue: 'rio', difficulty: 'normal', durationMs: 90000, controls: ['keyboard', 'cpu'], ...opts };
    const events = [];
    const used = {};
    const add = (type, letter, period, t, s, slot, more) => {
      used[letter] = (used[letter] || 0) + 1;
      const e = { id: letter + used[letter], seq: 0, type, period, t, side: s, slot, ...more };
      events.push(e);
      return e.id;
    };
    const g = {
      // o2: { keeper, flags, outcome, deflected, move, reboundOf, period }
      shot(t, s, slot, origin, outcome, o2) {
        const x = o2 || {};
        return add('shot', 's', x.period || 'reg', t, s, slot, {
          origin,
          keeper: x.keeper === undefined ? keeperAt(0.97) : x.keeper,
          flags: { ...PLAIN, ...x.flags },
          deflected: !!x.deflected,
          move: x.move || null,
          outcome,
          reboundOf: x.reboundOf || null,
        });
      },
      goal(t, s, slot, shotId, period) {
        return add('goal', 'g', period || 'reg', t, s, slot, { ownGoal: false, shotId });
      },
      // A shot and the goal it gives, half a second later.
      strike(t, s, slot, origin, o2) {
        const shotId = g.shot(t - 500, s, slot, origin, 'goal', o2);
        g.goal(t, s, slot, shotId, o2 && o2.period);
        return shotId;
      },
      ownGoal(t, s, slot, period) {
        return add('goal', 'g', period || 'reg', t, s, slot, { ownGoal: true, shotId: null });
      },
      fight(t, s, slot, foeSlot, winnerSide) {
        return add('fight', 'f', 'reg', t, s, slot, { foeSlot, winnerSide });
      },
      card(t, s, slot, color, fightId) {
        return add('card', 'c', 'reg', t, s, slot, { color, fightId });
      },
      depart(t, s, slot, reason, fightId) {
        return add('depart', 'd', 'reg', t, s, slot, { reason, fightId });
      },
      back(t, s, slot, departId) {
        return add('return', 'r', 'reg', t, s, slot, { departId });
      },
      kick(t, s, slot, scored) {
        return add('kick', 'k', 'pens', t, s, slot, { scored });
      },
      // Works out the score, winner and ending from what happened.
      done() {
        const ordered = events.slice().sort((a, b) => a.t - b.t);
        ordered.forEach((e, i) => (e.seq = i + 1));
        const start = o.startScore || [0, 0];
        const score = start.slice();
        const pens = [0, 0];
        let kicked = false;
        for (const e of ordered) {
          if (e.type === 'goal') score[e.side]++;
          if (e.type === 'kick') {
            kicked = true;
            if (e.scored) pens[e.side]++;
          }
        }
        const status = o.status || 'completed';
        const periods = o.periods || [['reg', o.liveMs || o.durationMs]];
        const liveMs = periods[periods.length - 1][1];
        let ending = null;
        let winner = null;
        if (status === 'completed') {
          if (kicked) ending = 'pens';
          else if (periods.length > 1) ending = o.ruleset;
          else ending = score[0] === score[1] ? 'draw' : 'regulation';
          const d = kicked ? pens : score;
          if (d[0] !== d[1]) winner = d[0] > d[1] ? 0 : 1;
        }
        const record = {
          matchId: 'syn-' + id,
          build: o.build,
          source: 'synthetic',
          authority: 'fixture',
          pairing: o.pairing || null,
          setup: {
            mode: o.mode,
            ruleset: o.ruleset,
            venue: o.venue,
            difficulty: o.difficulty,
            durationMs: o.durationMs,
            sides: o.sides || o.controls.map((c) => side(c)),
          },
        };
        if (o.context) record.context = o.context;
        record.periods = periods.map((p, i) => ({ period: p[0], fromMs: i ? periods[i - 1][1] : 0, toMs: p[1] }));
        record.result = { status, ending, startScore: start.slice(), finalScore: score, winner, pens: kicked ? pens : null, liveMs };
        record.coverage = Object.fromEntries(C.FAMILIES.map((f) => [f, (o.coverage && o.coverage[f]) || 'complete']));
        record.events = ordered;
        return record;
      },
    };
    return g;
  }

  // ---- the small fixtures ----

  function goldenGoal() {
    const g = match('golden-par', {
      venue: 'par',
      mode: 'two',
      difficulty: null,
      controls: ['keyboard', 'pad'],
      periods: [['reg', 90000], ['golden', 104500]],
    });
    g.shot(8200, 1, 'fwdA', at(0.72, 0.44), 'save');
    g.strike(21500, 0, 'fwdB', at(0.84, 0.57));
    g.shot(37000, 0, 'fwdA', at(0.66, 0.25), 'off');
    const f = g.fight(46000, 1, 'def', 'fwdA', 0);
    g.card(46000, 1, 'def', 'yellow', f);
    const d = g.depart(46000, 1, 'def', 'fight-loss', f);
    g.strike(58300, 1, 'fwdB', at(0.88, 0.18), { flags: CHIP, keeper: keeperAt(0.91, 0.45) });
    g.back(61000, 1, 'def', d);
    g.shot(79000, 1, 'fwdA', at(0.8, 0.5), 'post');
    g.shot(96800, 0, 'fwdA', at(0.79, 0.39), 'save', { period: 'golden' });
    g.strike(104500, 0, 'fwdB', at(0.9, 0.61), { period: 'golden', flags: { volley: true } });
    return [g.done()];
  }

  function extraTime() {
    const g = match('extra-bue', {
      venue: 'bue',
      ruleset: 'extra',
      difficulty: 'hard',
      controls: ['pad', 'cpu'],
      periods: [['reg', 91200], ['et1', 121200], ['et2', 151200]],
    });
    g.strike(17000, 1, 'fwdA', at(0.83, 0.41));
    g.shot(33000, 0, 'fwdB', at(0.69, 0.72), 'block');
    g.strike(52400, 0, 'fwdA', at(0.87, 0.52), { flags: { timed: true } });
    g.shot(70500, 1, 'fwdB', at(0.58, 0.5), 'save');
    g.shot(90900, 0, 'fwdA', at(0.91, 0.45), 'post');
    g.strike(104000, 0, 'fwdB', at(0.78, 0.35), { period: 'et1' });
    g.shot(113000, 1, 'fwdA', at(0.74, 0.6), 'off', { period: 'et1' });
    g.strike(129500, 1, 'fwdA', at(0.86, 0.79), { period: 'et2', flags: CHIP, keeper: keeperAt(0.9, 0.55) });
    g.strike(147800, 0, 'fwdA', at(0.93, 0.48), { period: 'et2' });
    return [g.done()];
  }

  function shootout() {
    const g = match('shootout-mad', { venue: 'mad', ruleset: 'pens', mode: 'friendly', difficulty: 'easy', controls: ['touch', 'cpu'] });
    g.shot(12000, 0, 'fwdA', at(0.76, 0.46), 'save');
    g.shot(24500, 1, 'fwdB', at(0.71, 0.68), 'off');
    g.shot(41000, 0, 'fwdB', at(0.85, 0.3), 'post', { flags: CHIP, keeper: keeperAt(0.92) });
    g.shot(55500, 1, 'fwdA', at(0.89, 0.55), 'save', { flags: SPECIAL, move: 'meteor' });
    g.shot(73000, 0, 'def', at(0.47, 0.51), 'block');
    g.shot(88000, 1, 'fwdA', at(0.81, 0.4), 'save', { keeper: keeperAt(0.95, 0.46) });
    const takers = ['fwdA', 'fwdB', 'def', 'fwdA', 'fwdB'];
    const results = [[true, true], [true, false], [false, true], [true, true], [true, false]];
    results.forEach((r, i) => r.forEach((ok, s) => g.kick(90000, s, takers[i], ok)));
    return [g.done()];
  }

  function nonzeroStart() {
    const roster = [
      { slot: 'gk', rating: 72, moves: [], evolution: 0 },
      { slot: 'def', rating: 68, moves: ['slide'], evolution: null },
      { slot: 'fwdA', rating: 81, moves: ['meteor', 'slide'], evolution: 1 },
      { slot: 'fwdB', rating: null, moves: [], evolution: null },
    ];
    const g = match('nonzero-ldn', {
      venue: 'ldn',
      mode: 'career',
      difficulty: 'hard',
      startScore: [0, 1],
      sides: [side('keyboard', { roster }), side('cpu')],
      context: { fixture: 'cup-semi', attempt: 2, assistance: 'none', replay: false, tactic: 'press' },
    });
    g.shot(9000, 0, 'fwdA', at(0.68, 0.34), 'save');
    g.shot(26000, 1, 'fwdB', at(0.77, 0.64), 'off');
    g.strike(44500, 0, 'fwdA', at(0.86, 0.47), { flags: SPECIAL, move: 'meteor' });
    g.shot(62000, 1, 'fwdA', at(0.82, 0.5), 'save');
    g.strike(83600, 0, 'fwdB', at(0.9, 0.24), { flags: CHIP, keeper: keeperAt(0.93, 0.44) });
    return [g.done()];
  }

  function quit() {
    const g = match('quit-rio', { liveMs: 47000, status: 'quit', difficulty: 'beginner', controls: ['touch', 'cpu'] });
    g.strike(14000, 1, 'fwdA', at(0.84, 0.38));
    g.shot(29000, 0, 'fwdB', at(0.63, 0.55), 'off');
    g.strike(40200, 1, 'fwdB', at(0.92, 0.57));
    return [g.done()];
  }

  function disconnect() {
    const g = match('disconnect-par', { venue: 'par', mode: 'online', difficulty: null, controls: ['keyboard', 'touch'], liveMs: 63000, status: 'disconnect' });
    g.shot(11000, 0, 'fwdA', at(0.74, 0.49), 'save');
    g.strike(32500, 0, 'fwdA', at(0.88, 0.43));
    g.shot(57000, 1, 'fwdB', at(0.8, 0.14), 'post', { flags: CHIP, keeper: keeperAt(0.89, 0.42) });
    return [g.done()];
  }

  // Two out at once on both sides, then on one side, then a winner sent off for a second yellow.
  function doubleDismissal() {
    const g = match('double-bue', { venue: 'bue', mode: 'room', difficulty: null, controls: ['pad', 'pad'], durationMs: 120000 });
    const f1 = g.fight(15000, 1, 'fwdA', 'def', 1);
    g.card(15000, 1, 'fwdA', 'yellow', f1);
    const d1 = g.depart(15000, 0, 'def', 'fight-loss', f1);
    const f2 = g.fight(21000, 0, 'fwdA', 'fwdB', 0);
    const d2 = g.depart(21000, 1, 'fwdB', 'fight-loss', f2);
    g.strike(24000, 1, 'fwdA', at(0.85, 0.44));
    const f3 = g.fight(27000, 1, 'def', 'fwdB', 1);
    const d3 = g.depart(27000, 0, 'fwdB', 'fight-loss', f3);
    g.back(30000, 0, 'def', d1);
    g.back(36000, 1, 'fwdB', d2);
    g.back(42000, 0, 'fwdB', d3);
    g.shot(50000, 0, 'fwdA', at(0.73, 0.62), 'save');
    const f4 = g.fight(61000, 0, 'fwdA', 'fwdA', 1);
    g.card(61000, 1, 'fwdA', 'red', f4);
    const d4 = g.depart(61000, 0, 'fwdA', 'fight-loss', f4);
    const d5 = g.depart(61000, 1, 'fwdA', 'second-yellow', f4);
    g.strike(70000, 0, 'fwdB', at(0.9, 0.2), { flags: CHIP, keeper: keeperAt(0.92, 0.45) });
    g.back(76000, 0, 'fwdA', d4);
    g.back(91000, 1, 'fwdA', d5);
    g.strike(108000, 0, 'fwdA', at(0.87, 0.55));
    return [g.done()];
  }

  function fullBench() {
    const g = match('bench-mad', { venue: 'mad', difficulty: 'hard', ruleset: 'draw' });
    const f1 = g.fight(18000, 1, 'fwdA', 'def', 1);
    const d1 = g.depart(18000, 0, 'def', 'fight-loss', f1);
    const f2 = g.fight(23000, 1, 'fwdB', 'fwdB', 1);
    const d2 = g.depart(23000, 0, 'fwdB', 'fight-loss', f2);
    g.strike(26500, 1, 'fwdA', at(0.86, 0.5));
    g.fight(29000, 0, 'fwdA', 'fwdA', 1); // lost with two already out: nobody leaves
    g.back(33000, 0, 'def', d1);
    g.back(38000, 0, 'fwdB', d2);
    g.shot(55000, 0, 'fwdA', at(0.79, 0.36), 'save');
    g.strike(74000, 0, 'fwdB', at(0.83, 0.58));
    return [g.done()];
  }

  function openBin() {
    const g = match('openbin-rio', { difficulty: 'easy', controls: ['touch', 'cpu'] });
    g.strike(36000, 0, 'fwdA', at(0.81, 0.53));
    g.shot(64000, 1, 'fwdB', at(0.67, 0.29), 'block');
    const f = g.fight(81000, 0, 'def', 'fwdA', 0);
    g.depart(81000, 1, 'fwdA', 'fight-loss', f);
    g.shot(87500, 0, 'fwdB', at(0.88, 0.67), 'save');
    return [g.done()];
  }

  function ownGoal() {
    const g = match('owngoal-ldn', { venue: 'ldn', mode: 'two', difficulty: null, controls: ['keyboard', 'keyboard'] });
    g.ownGoal(19000, 1, 'def');
    g.strike(38000, 0, 'fwdA', at(0.78, 0.45), { deflected: true });
    const post = g.shot(56000, 0, 'fwdB', at(0.84, 0.33), 'post');
    g.strike(57800, 0, 'fwdA', at(0.93, 0.52), { reboundOf: post, flags: { volley: true }, keeper: keeperAt(0.94, 0.4) });
    g.shot(79000, 1, 'fwdA', at(0.7, 0.56), 'save');
    return [g.done()];
  }

  function missingFamilies() {
    const g = match('missing-par', {
      ruleset: 'draw',
      venue: 'par',
      mode: 'online',
      difficulty: null,
      sides: [side('unknown'), side('touch', { activeSlots: null })],
      coverage: { shots: 'partial', fights: 'absent', cards: 'absent', presence: 'absent' },
    });
    const unknown = { chip: null, timed: null, volley: null, special: null };
    g.shot(13000, 0, 'fwdA', null, 'unknown', { keeper: null, flags: unknown });
    g.strike(27000, 0, null, null, { keeper: null });
    g.shot(48000, 1, 'fwdB', at(0.75, 0.5), 'unknown', { keeper: null, flags: { chip: false, special: null } });
    g.goal(66000, 1, 'fwdA', null); // the goal was seen, the strike was not
    g.shot(78000, 0, 'fwdB', at(0.89, 0.12), 'save', { flags: CHIP });
    return [g.done()];
  }

  // ---- the two builds ----

  // Counts for each of the twelve seed pairs. Each list adds up to half the pinned total, one half for each side assignment.
  const CHIPS = [2, 1, 3, 2, 2, 3, 1, 2, 2, 3, 1, 2];
  const ORDINARY = [4, 3, 5, 4, 4, 5, 3, 4, 4, 5, 3, 4];
  const CHIP_FROM = [[0.86, 0.14], [0.9, 0.84], [0.88, 0.22], [0.84, 0.79], [0.92, 0.17], [0.87, 0.9], [0.83, 0.1]];
  const SHOT_FROM = [[0.82, 0.45], [0.74, 0.56], [0.88, 0.5], [0.68, 0.34], [0.91, 0.62], [0.79, 0.4], [0.57, 0.5], [0.86, 0.3], [0.77, 0.72]];
  const VENUES = ['rio', 'bue', 'par', 'mad', 'ldn'];
  const MISSES = ['save', 'off', 'save', 'block', 'post'];
  const DURATION = 120000; // one duration, control pair and ruleset, so the two builds compare in one stratum

  const benchOpts = (build, pairKey, seed, sides, venue) => ({
    build: 'syn-' + build,
    mode: 'bench',
    ruleset: 'draw', // a tie stays a tie, so both builds keep the same events whatever the score
    venue,
    difficulty: 'normal',
    durationMs: DURATION,
    controls: ['cpu', 'cpu'],
    pairing: { scenario: 'wide-chips', seed, sides, pairKey },
  });

  // Both builds play the same events; in syn-b some chips that scored in syn-a do not.
  function pairedBuild(build) {
    const out = [];
    let chip = 0; // counted over the whole build
    let chipGoal = 0;
    let ordinary = 0;
    for (let p = 0; p < 12; p++) {
      for (let s = 0; s < 2; s++) {
        const m = p * 2 + s;
        const pairKey = 'wc-' + String(p + 1).padStart(2, '0');
        const g = match(build + '-' + pairKey + '-' + (s ? 'swapped' : 'normal'), benchOpts(build, pairKey, 100 + p, s ? 'swapped' : 'normal', VENUES[p % VENUES.length]));

        const plan = [];
        for (let i = 0; i < CHIPS[p]; i++) plan.push('chip');
        for (let i = 0; i < ORDINARY[p]; i++) plan.push('ordinary');
        if (m % 3 === 0) plan.push('special');
        if (m % 4 === 1) plan.push('timed');
        if (m % 5 === 2) plan.push('volley');
        // A fixed shuffle that differs from match to match.
        const order = plan.map((kind, i) => ({ kind, key: (i * 37 + m * 11) % 101 })).sort((a, b) => a.key - b.key);

        const gap = Math.floor(108000 / order.length);
        order.forEach(({ kind }, i) => {
          let t = 6000 + i * gap + ((m * 7 + i * 13) % 9) * 400;
          if (i === order.length - 1 && m % 4 === 3) t = 112000 + p * 300; // a late chance
          const sd = (i + p + Math.floor(i / 3) + s) % 2;
          const slot = (i + m) % 3 === 0 ? 'fwdB' : 'fwdA';
          const keeperY = 0.46 + ((i + m) % 5) * 0.02;
          let scores;
          let from;
          let flags = {};
          let keeper = keeperAt(0.94 + ((i + p) % 6) * 0.01, keeperY);
          let move = null;
          if (kind === 'chip') {
            scores = [0, 1, 2, 4, 5].includes(chip % 8); // 30 of 48
            if (scores) {
              if (build === 'b' && [1, 3].includes(chipGoal % 5)) scores = false; // 12 of the 30
              chipGoal++;
            }
            from = CHIP_FROM[(chip + p) % CHIP_FROM.length];
            flags = CHIP;
            keeper = keeperAt(0.89 + (chip % 4) * 0.015, keeperY);
            chip++;
          } else if (kind === 'ordinary') {
            scores = ordinary % 4 === 1; // 24 of 96
            from = SHOT_FROM[(ordinary * 4 + m) % SHOT_FROM.length];
            ordinary++;
          } else {
            scores = (m + i) % 3 === 0;
            from = SHOT_FROM[(m + i) % SHOT_FROM.length];
            flags = { [kind]: true };
            if (kind === 'special') move = m % 2 ? 'comet' : 'meteor';
          }
          const origin = at(from[0], from[1]);
          if (scores) g.strike(t + 500, sd, slot, origin, { flags, keeper, move });
          else g.shot(t, sd, slot, origin, MISSES[(m + i) % MISSES.length], { flags, keeper, move });
        });

        // Fights are lost by a defender, who never shoots, so nobody shoots from the bin.
        const fights = m % 6 === 1 ? 2 : m % 2 === 0 ? 1 : 0;
        for (let n = 0; n < fights; n++) {
          const t = 22000 + ((m * 5) % 7) * 6000 + n * 40000;
          const starter = (p + n + s) % 2;
          const winner = m % 3 === 1 ? 1 - starter : starter;
          const loser = 1 - winner;
          const id = g.fight(t, starter, winner === starter ? 'fwdB' : 'def', winner === starter ? 'def' : 'fwdB', winner);
          if (n === 0 && m % 4 === 0) g.card(t, starter, winner === starter ? 'fwdB' : 'def', 'yellow', id);
          const gone = g.depart(t, loser, 'def', 'fight-loss', id);
          g.back(t + 15000, loser, 'def', gone);
        }
        out.push(g.done());
      }
    }
    return out;
  }

  const pairedBuilds = () => [...pairedBuild('a'), ...pairedBuild('b')];

  function unmatched() {
    const g = match('a-wc-99-normal', benchOpts('a', 'wc-99', 199, 'normal', 'rio'));
    g.strike(30000, 0, 'fwdA', at(0.87, 0.16), { flags: CHIP, keeper: keeperAt(0.9, 0.47) });
    g.shot(62000, 1, 'fwdA', at(0.8, 0.51), 'save');
    g.strike(95000, 1, 'fwdB', at(0.85, 0.41));
    g.shot(111000, 0, 'fwdB', at(0.89, 0.83), 'post', { flags: CHIP, keeper: keeperAt(0.91, 0.52) });
    return [g.done()];
  }

  // ---- what import must refuse ----

  function plain(id, venue) {
    const g = match(id, { venue });
    g.strike(30000, 0, 'fwdA', at(0.84, 0.46));
    g.shot(68000, 1, 'fwdB', at(0.72, 0.6), 'save');
    return g.done();
  }

  const file = (name, matches, version) => ({ name, text: JSON.stringify({ format: C.FORMAT, schemaVersion: version || C.SCHEMA_VERSION, matches }) });

  function duplicate() {
    const m = plain('copy-rio', 'rio');
    return [file('duplicate-first.json', [m, m]), file('duplicate-second.json', [m])];
  }

  function conflict() {
    return [
      file('conflict-first.json', [plain('clash-bue', 'bue'), plain('clash-good', 'par')]),
      file('conflict-second.json', [plain('clash-bue', 'mad')]),
    ];
  }

  function malformed() {
    const named = plain('bad-name', 'rio');
    named.setup.sides[0].playerName = 'Made Up Person';
    const late = plain('bad-time', 'rio');
    late.events[late.events.length - 1].t = 500000;
    const lost = plain('bad-reference', 'rio');
    lost.events.find((e) => e.type === 'goal').shotId = 'nothing';
    const wrong = plain('bad-score', 'rio');
    wrong.result.finalScore = [3, 0];
    return [
      { name: 'not-json.json', text: '{ "format": "' + C.FORMAT + '", "matches": [' },
      file('wrong-version.json', [plain('bad-version', 'rio')], C.SCHEMA_VERSION + 1),
      file('mixed.json', [plain('good-among-bad', 'ldn'), named, late, lost, wrong]),
    ];
  }

  // ---- the list ----

  // In the order shown. `matches` builds a valid fixture, `files` one that import must partly refuse.
  const DEFS = [
    { id: 'golden-goal', title: 'Golden goal', about: 'Level after 90 s, won by the next goal.', accepted: 1, matches: goldenGoal },
    { id: 'extra-time', title: 'Extra time', about: 'Level after regulation, decided over two extra periods.', accepted: 1, matches: extraTime },
    { id: 'shootout', title: 'Shootout', about: 'Scoreless in play, decided on penalties.', accepted: 1, matches: shootout },
    { id: 'nonzero-start', title: 'Comeback from a head start', about: 'Starts 0-1 and side 0 comes back.', accepted: 1, matches: nonzeroStart },
    { id: 'quit', title: 'Quit', about: 'Unfinished: not in win rates, in completion.', accepted: 1, matches: quit },
    { id: 'disconnect', title: 'Disconnect', about: 'An online match that dropped.', accepted: 1, matches: disconnect },
    { id: 'double-dismissal', title: 'Two out at once', about: 'Overlapping departures and a second yellow for a fight winner.', accepted: 1, matches: doubleDismissal },
    { id: 'full-bench', title: 'Full bench', about: 'A fight lost with two already out: nobody leaves.', accepted: 1, matches: fullBench },
    { id: 'open-bin', title: 'Open bin', about: 'A player still out at the final whistle.', accepted: 1, matches: openBin },
    { id: 'own-goal', title: 'Own goal, deflection, rebound', about: 'The goals that are not simply one clean shot.', accepted: 1, matches: ownGoal },
    { id: 'missing-families', title: 'Missing data', about: 'Partial shots, and no fights, cards or presence recorded.', accepted: 1, matches: missingFamilies },
    { id: 'paired-builds', title: 'Two builds, same seeds', about: 'syn-a and syn-b over twelve seed pairs: only chip finishing differs.', accepted: 48, matches: pairedBuilds },
    { id: 'unmatched', title: 'An unmatched seed', about: 'A syn-a match whose seed pair syn-b never played.', accepted: 1, matches: unmatched },
    { id: 'duplicate', title: 'Duplicates', about: 'One match twice in a file and again in a second.', files: duplicate, expect: [1, 2, 0, 0] },
    { id: 'conflict', title: 'Conflict', about: 'Two versions of one ID, and one good match.', files: conflict, expect: [1, 0, 2, 0] },
    { id: 'malformed', title: 'Broken files', about: 'Not JSON, a wrong version, and broken records around a good one.', files: malformed, expect: [1, 0, 0, 4] },
  ];
  const DEMO = { id: 'demo', title: 'Demo', about: 'Every valid fixture in one file. All of it is made up.' };

  const counts = (e) => ({ accepted: e[0], duplicates: e[1], conflicts: e[2], rejected: e[3] });
  const entry = (d, expect) => ({ id: d.id, title: d.title, about: d.about, valid: !d.files, expect: counts(expect) });

  function list() {
    const total = DEFS.reduce((n, d) => n + (d.accepted || 0), 0);
    return [entry(DEMO, [total, 0, 0, 0]), ...DEFS.map((d) => entry(d, d.expect || [d.accepted, 0, 0, 0]))];
  }

  function get(id) {
    if (id === DEMO.id) return [file('demo.json', DEFS.filter((d) => d.matches).flatMap((d) => d.matches()))];
    const d = DEFS.find((x) => x.id === id);
    if (!d) throw new Error('No such fixture: ' + id);
    return d.files ? d.files() : [file(d.id + '.json', d.matches())];
  }

  W5.fixtures = { list, get };
  if (typeof module !== 'undefined') module.exports = W5.fixtures;
})(typeof globalThis !== 'undefined' ? globalThis : window);
