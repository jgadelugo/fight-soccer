'use strict';
// Fight Soccer — the playtest recorder: what happened in one match, as tools/wave5/contract.md
// writes it. tools/wave5/capture.md says what each word means. It only listens: it wraps
// methods on the one match, writes nothing to it and draws no random numbers, so the
// match plays out the same with it as without. Nothing personal goes into a record: no
// names, nothing of a career or a seat. A special is told by the game's own code for the move.
// Checked by node tools/wave5/capture/check.js
(function () {
  const FS = window.FS;
  const T = (FS.PlayLog = {});

  const MAX_EVENTS = 4900; // under the format's 5,000
  const REBOUND = 3000; // live ms after a shot ends in which the next one can be its rebound
  const DEAD = 40; // a ball on the ground this slow is going nowhere
  const FAMILIES = ['goals', 'shots', 'fights', 'cards', 'presence', 'kicks'];
  const CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
  const IDS = { synthetic: /^syn-[a-z0-9-]{1,60}$/, 'cpu-sim': /^sim-[a-z0-9-]{1,60}$/, 'human-playtest': /^m-[0-9a-f]{32}$/ };
  const AUTHORITIES = ['fixture', 'bench', 'local', 'host', 'server'];
  const MODES = ['cpu', 'two', 'career', 'friendly', 'online', 'room', 'bench'];
  // What people played: which matches each kind of device runs. Only the one that runs a
  // match sees it whole; the others draw pictures of it. tools/wave5/online.md
  const RUNS = { local: ['cpu', 'two', 'career', 'friendly'], host: ['online', 'friendly'], server: ['room'] };
  const CONTROLS = ['cpu', 'keyboard', 'pad', 'touch', 'mixed', 'unknown'];
  const UNFINISHED = ['quit', 'interrupted', 'disconnect', 'unknown'];
  const taken = new WeakSet(); // matches that have had a recorder

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const code = (v) => typeof v === 'string' && CODE.test(v);
  const unit = (v) => {
    if (!Number.isFinite(v)) throw new Error('not a place');
    return Math.round(Math.max(0, Math.min(1, v)) * 1e4) / 1e4;
  };

  T.newId = function () {
    const c = window.crypto;
    if (!c || !c.getRandomValues) return null;
    return 'm-' + Array.from(c.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  };

  // A place on the pitch as the shooting side sees it: its own line at x 0. Side 1 is
  // turned half round. The pitch is the one of the match that is stepping.
  T.point = function (x, y, side) {
    const u = x / FS.PITCH.w;
    const v = y / FS.PITCH.h;
    return { x: unit(side === 0 ? u : 1 - u), y: unit(side === 0 ? v : 1 - v) };
  };

  // What of meta goes into the record, copied; or null when it is not to be trusted.
  function read(meta) {
    if (!meta || typeof meta !== 'object') return null;
    const { matchId, build, source, authority, mode, controls } = meta;
    const q = meta.pairing;
    if (!has(IDS, source) || typeof matchId !== 'string' || !IDS[source].test(matchId) || !code(build)) return null;
    if (!AUTHORITIES.includes(authority) || (source === 'synthetic') !== (authority === 'fixture') || (source === 'cpu-sim') !== (authority === 'bench')) return null;
    if ((source === 'synthetic') !== build.startsWith('syn-') || !MODES.includes(mode)) return null;
    if (source === 'human-playtest' && !(has(RUNS, authority) && RUNS[authority].includes(mode))) return null;
    if (!Array.isArray(controls) || controls.length !== 2 || !controls.every((c) => CONTROLS.includes(c))) return null;
    let pairing = null;
    if (q !== null && q !== undefined) {
      if (source === 'human-playtest' || !code(q.scenario) || !Number.isSafeInteger(q.seed) || q.seed < 0 || (q.sides !== 'normal' && q.sides !== 'swapped') || !code(q.pairKey)) return null;
      pairing = { scenario: q.scenario, seed: q.seed, sides: q.sides, pairKey: q.pairKey };
    } else if (source === 'cpu-sim') return null;
    return { matchId, build, source, authority, pairing, mode, controls: controls.slice() };
  }

  // Has anything happened yet?
  const begun = (m) => m.clock < m.duration || m.period !== 0 || m.half !== 1 || !!m.golden || !!m.pens || !!m.done || m.phase === 'fulltime';

  // Does the match run where this record says it does? m.net.side: 0 the host, 1 a guest, -1 the family server.
  const runsHere = (m, authority) => !m.room && (authority === 'host' ? !!m.net && m.net.side === 0 : authority === 'server' ? !!m.net && m.net.side === -1 : !m.net);

  T.watch = function (m, meta) {
    try {
      const about = read(meta);
      if (!about || !m || !m.ball || !Array.isArray(m.players) || taken.has(m)) return null;
      if (m.prac || m.attract || !runsHere(m, about.authority) || begun(m)) return null;
      const ms = m.duration * 1000;
      if (!(ms >= 10000 && ms <= 3600000) || !code(m.venueKey)) return null;
      const rec = listen(m, about);
      taken.add(m);
      return rec;
    } catch (e) {
      return null;
    }
  };

  function listen(m, about) {
    const durMs = Math.round(m.duration * 1000);
    const part = (m.duration * FS.Match.ET.part) / 2; // seconds of one half of extra time
    const et1End = Math.round((m.duration + part) * 1000);
    const events = [];
    const trouble = [];
    const coverage = {};
    for (const f of FAMILIES) coverage[f] = 'complete';
    const two = () => [0, 0];
    const counts = { shots: two(), saves: two(), goals: two(), own: two(), fights: two(), yellow: two(), red: two() };
    const startScore = m.score.slice();
    const setup = {
      mode: about.mode,
      ruleset: m.ending,
      venue: m.venueKey,
      difficulty: about.controls.includes('cpu') ? m.diffKey : null,
      durationMs: durMs,
      sides: [0, 1].map((t) => {
        const control = about.controls[t];
        const humans = control === 'cpu' ? 0 : Math.max(1, Math.min(4, (m.seats || []).filter((s) => s.team === t).length));
        return { control, humans, cpus: 4 - humans, activeSlots: m.players.filter((p) => p.team === t && p.state !== 'bin').map((p) => p.slot) };
      }),
    };

    let live = 0; // live ms, never falling
    let goldMs = 0; // golden goal comes with the clock stopped
    let goldenSeen = false;
    let etSeen = 0; // how many halves of extra time have begun
    let over = false;
    let frozen = null; // the match as it stood when the recorder was stopped
    let n = 0;
    let full = false;

    let open = null; // the shot still on its way
    const latest = [null, null]; // each side's latest shot, for its goal and its rebound
    let stepping = false; // inside stepBall
    const fightIds = new WeakMap(); // the engine's fight -> the id of its event
    let deciding = null; // the fight being settled: its card is shown now
    let ending = null; // the fight whose outro may fill the bin now
    const off = new Map(); // player in the bin -> the id of his depart, or true when there is none
    const sentOff = new WeakSet(); // shown a second yellow that empties his place

    function mark(families, why) {
      for (const f of families) coverage[f] = 'partial';
      if (!trouble.includes(why)) trouble.push(why);
    }
    // A mistake in here is ours alone: the match plays on.
    function guard(families, f) {
      try {
        f();
      } catch (e) {
        mark(families, 'hook-error');
      }
    }

    for (const p of m.players) {
      if (p.state !== 'bin') continue;
      off.set(p, true);
      mark(['presence'], 'started-short');
    }

    function now() {
      if (!m.pens && m.period !== 3) {
        const at = m.golden ? durMs + goldMs : (m.period ? m.duration + m.period * part - m.clock : m.duration - m.clock) * 1000;
        if (Math.round(at) > live) live = Math.round(at);
      }
      if (m.golden) goldenSeen = true;
      if (m.period === 1 || m.period === 2) etSeen = Math.max(etSeen, m.period);
      return live;
    }

    const periodName = () => (m.period === 3 ? 'pens' : m.golden ? 'golden' : m.period ? 'et' + m.period : 'reg');

    function push(type, side, slot, more) {
      if (full) return null;
      if (events.length >= MAX_EVENTS) {
        full = true;
        mark(FAMILIES, 'too-many-events');
        return null;
      }
      const t = now();
      n++;
      const e = Object.assign({ id: 'e' + n, seq: n, type, period: periodName(), t, side, slot }, more);
      events.push(e);
      return e;
    }

    // ---- shots

    const sameKick = (s) => !!s && s.kick === m.ball.kickId;

    // The first thing that happens to a shot settles it. Only its goal comes over that.
    function settle(s, outcome) {
      if (!s || s.ev.outcome) return;
      s.ev.outcome = outcome;
      s.endT = now();
      if (open === s) open = null;
    }
    // p has the ball, or has turned it away.
    function metBy(p) {
      if (open) settle(open, p.team === open.side ? 'off' : p.role === 'gk' ? 'save' : 'block');
    }
    // The ball has been kicked again without anybody having held it, or taken by Kenta.
    function rekicked() {
      if (!open || sameKick(open)) return;
      const b = m.ball;
      const by = b.lastKicker;
      if (!by || (m.dog && m.dog.mood === 'carry')) return settle(open, 'off');
      metBy(by);
    }
    // Off the end wall already: whoever touches it next is too late to save it.
    function atWall() {
      const b = m.ball;
      if (open && stepping && !b.owner && b.inNet === null && (b.x <= 0 || b.x >= FS.PITCH.w)) settle(open, 'off');
    }

    function moveCode(p) {
      const v = (p.mv && p.mv.id) || (p.sig && p.sig.k);
      return code(v) ? v : null;
    }

    function shot(p, info) {
      const q = info || {};
      const b = m.ball;
      const side = p.team;
      rekicked();
      metBy(p); // a first-time strike takes it off whoever had it on its way
      if (latest[1 - side]) latest[1 - side].otherHad = true;
      const special = !!q.special;
      const prev = latest[side];
      const t = now();
      const rebound = prev && !prev.otherHad && ['save', 'block', 'post'].includes(prev.ev.outcome) && t - prev.endT <= REBOUND;
      latest[side] = null;
      const keeper = m.players.find((o) => o.team !== side && o.role === 'gk');
      const ev = push('shot', side, p.slot, {
        origin: T.point(b.x, b.y, side),
        keeper: keeper && keeper.state !== 'bin' ? T.point(keeper.x, keeper.y, side) : null,
        flags: { chip: !!q.chip, timed: !!q.sweet, volley: !!q.strike, special },
        deflected: false,
        move: special ? moveCode(p) : null,
        outcome: null, // 'unknown' in a record until something settles it
        reboundOf: rebound ? prev.ev.id : null,
      });
      if (!ev) return;
      // An ordinary shot is counted before the ball has left, a special after.
      open = latest[side] = { ev, side, shooter: p, kick: b.kickId + (special ? 0 : 1), held: false, touched: false, otherHad: false, endT: 0 };
    }

    function goal(p, info) {
      const side = info.team;
      const s = latest[side];
      // His shot only if nobody has held the ball since: walked in or tackled in is not one.
      const hit = !info.own && sameKick(s) && !s.held ? s : null;
      const ev = push('goal', side, p ? p.slot : null, { ownGoal: !!info.own, shotId: hit ? hit.ev.id : null });
      if (ev && hit) {
        hit.ev.outcome = 'goal';
        hit.endT = ev.t;
        if (hit.touched) hit.ev.deflected = true;
        if (open === hit) open = null;
      }
      if (open) settle(open, 'off');
    }

    function credit(p, what, info) {
      if (m.pens) {
        if (what === 'goal' && m.pens.p) guard(['kicks'], () => push('kick', info.team, m.pens.p.slot, { scored: true }));
        return;
      }
      if (what === 'shot') {
        if (!p) return;
        counts.shots[p.team]++;
        if (!over && m.phase === 'play') guard(['shots'], () => shot(p, info));
      } else if (what === 'goal') {
        if (p) counts[info.own ? 'own' : 'goals'][p.team]++;
        if (!over) guard(['goals', 'shots'], () => goal(p, info));
      } else if (what === 'save' || what === 'block') {
        if (!p) return;
        if (what === 'save') counts.saves[p.team]++;
        if (over) return;
        guard(['shots'], () => {
          rekicked();
          atWall();
          // A body has turned it: if it still goes in, it went in off him.
          for (const s of latest) if (sameKick(s) && !s.held) s.touched = true;
          if (!open) return;
          if (p.team !== open.side) metBy(p);
          // A team-mate in the way of a cannon-off has not taken it: it goes on, turned.
          else if (what === 'block' && !m.ball.owner) open.ev.deflected = true;
        });
      } else if (what === 'fight') {
        if (p) counts.fights[p.team]++;
      } else if (what === 'card') {
        if (!p) return;
        const red = !!(info && info.red);
        counts.yellow[p.team]++;
        if (red) counts.red[p.team]++;
        if (over) return;
        guard(['cards'], () => {
          if (red) sentOff.add(p);
          push('card', p.team, p.slot, { color: red ? 'red' : 'yellow', fightId: (deciding && fightIds.get(deciding)) || null });
        });
      }
    }

    // ---- the match as it steps

    function after() {
      now();
      guard(['shots'], () => {
        if (!open) return;
        const b = m.ball;
        if (m.phase !== 'play') return settle(open, 'unknown');
        rekicked();
        if (!open) return;
        if (b.owner) return metBy(b.owner);
        if (m.fight || m.magic || b.z > 0 || Math.abs(b.vz) > 1 || Math.hypot(b.vx, b.vy) >= DEAD) return;
        // Some moves hold a shot still before it goes on.
        if (!(m.mvs && m.mvs.some((e) => e.kick === b.kickId))) settle(open, 'off');
      });
      guard(['presence'], () => {
        if (over || m.pens) return;
        for (const p of m.players) if ((p.state === 'bin') !== off.has(p)) mark(['presence'], 'presence-mismatch');
      });
    }

    // before and after get the arguments; the real method is called once, with them.
    function wrap(name, families, before, done) {
      const real = m[name];
      if (typeof real !== 'function') return mark(families, 'missing-method');
      m[name] = function (...args) {
        if (this !== m || frozen) return real.apply(this, args); // the replay draws from a copy of the match
        let kept;
        if (before) guard(families, () => (kept = before(...args)));
        const out = real.apply(this, args);
        if (done) guard(families, () => done(kept, ...args));
        return out;
      };
    }

    wrap('update', FAMILIES, (dt) => {
      if (m.golden && m.phase === 'play' && !m.fight && !m.magic && !m.pens) goldMs += dt * (m.slow > 0 ? 0.35 : 1) * 1000;
    }, () => after());

    wrap('credit', FAMILIES, (p, what, info) => credit(p, what, info));

    wrap('give', ['shots'], (p) => {
      if (over || m.pens) return;
      rekicked();
      atWall();
      for (const s of latest) {
        if (!s) continue;
        if (sameKick(s)) s.held = true;
        if (p.team !== s.side) s.otherHad = true;
      }
      metBy(p);
    });

    // A shot taken in the middle of a special is marked after it has been counted.
    wrap('markSpecial', ['shots'], null, (k, p) => {
      if (!sameKick(open) || open.shooter !== p) return;
      open.ev.flags.special = true;
      open.ev.move = moveCode(p);
    });

    const stepBall = m.stepBall;
    m.stepBall = function (...args) {
      if (this !== m || frozen) return stepBall.apply(this, args);
      stepping = true;
      try {
        return stepBall.apply(this, args);
      } finally {
        guard(['shots'], () => {
          rekicked();
          atWall();
        });
        stepping = false;
      }
    };

    wrap('say', ['shots'], (txt) => {
      if (stepping && sameKick(open) && (txt === 'POST!' || txt === 'CROSSBAR!')) settle(open, 'post');
    });

    // Play stops and everything is set down again: a shot on its way is not known, and
    // nothing after this is its rebound.
    for (const name of ['kickoff', 'startBreak']) {
      wrap(name, ['shots'], () => {
        now();
        settle(open, 'unknown');
        latest[0] = latest[1] = null;
      });
    }

    wrap('endMatch', FAMILIES, () => {
      now();
      settle(open, 'unknown');
    }, () => (over = true));

    wrap('penMiss', ['kicks'], () => {
      const q = m.pens;
      push('kick', q.team, q.p.slot, { scored: false });
    });

    wrap('startFight', ['fights'], () => m.fight, (was, a, d) => {
      const f = m.fight;
      if (!f || f === was || over || m.pens) return;
      const ev = push('fight', a.team, a.slot, { foeSlot: d.slot, winnerSide: null });
      if (ev) fightIds.set(f, ev.id);
    });
    wrap('decideFight', ['fights'], () => (deciding = m.fight), () => {
      const f = deciding;
      deciding = null;
      const ev = events.find((e) => e.id === fightIds.get(f));
      if (ev) ev.winnerSide = f.winner.team;
    });
    wrap('updateFight', ['presence'], () => (ending = m.fight), () => (ending = null));

    // ---- the sin bin: who is really off, whatever card was shown

    wrap('bin', ['presence'], (p) => p.state === 'bin', (was, p) => {
      if (was || p.state !== 'bin' || over || m.pens) return;
      const f = ending;
      const lost = !!f && f.loser === p;
      const second = (!!f && f.winner === p && f.red) || (!lost && sentOff.has(p));
      sentOff.delete(p);
      off.set(p, true);
      const ev = push('depart', p.team, p.slot, { reason: lost ? 'fight-loss' : second ? 'second-yellow' : 'other', fightId: (f && fightIds.get(f)) || null });
      if (ev) off.set(p, ev.id);
    });
    wrap('unbin', ['presence'], null, (k, p) => {
      if (over || m.pens) return;
      const id = off.get(p);
      off.delete(p);
      // He was off before anybody was listening: there is no departure to come back from.
      if (typeof id === 'string') push('return', p.team, p.slot, { departId: id });
      else mark(['presence'], id ? 'started-short' : 'presence-mismatch');
    });

    // ---- the record

    function facts() {
      return { liveMs: now(), score: m.score.slice(), pens: m.pens ? m.pens.n.slice() : null, winner: m.winner, golden: goldenSeen, et: etSeen };
    }

    function periods(q) {
      const reg = { period: 'reg', fromMs: 0, toMs: Math.min(q.liveMs, durMs) };
      if (q.golden) return [reg, { period: 'golden', fromMs: durMs, toMs: q.liveMs }];
      if (!q.et) return [reg];
      const list = [reg, { period: 'et1', fromMs: durMs, toMs: q.et > 1 ? et1End : q.liveMs }];
      if (q.et > 1) list.push({ period: 'et2', fromMs: et1End, toMs: q.liveMs });
      return list;
    }

    function record(status) {
      const q = frozen || facts();
      const done = over;
      const how = !done ? null : q.pens ? 'pens' : q.golden ? 'golden' : q.et ? 'extra' : q.winner < 0 ? 'draw' : 'regulation';
      const cover = Object.assign({}, coverage);
      let list = events;
      // The score the events tell has to be the score on the board.
      const told = startScore.slice();
      const kicked = [0, 0];
      for (const e of events) {
        if (e.type === 'goal') told[e.side]++;
        else if (e.type === 'kick' && e.scored) kicked[e.side]++;
      }
      if (told[0] !== q.score[0] || told[1] !== q.score[1]) {
        cover.goals = 'partial';
        // More goals than the board has: none of them can be believed.
        if (told[0] > q.score[0] || told[1] > q.score[1]) list = events.filter((e) => e.type !== 'goal');
      }
      if (q.pens && (kicked[0] !== q.pens[0] || kicked[1] !== q.pens[1])) cover.kicks = 'partial';
      return {
        matchId: about.matchId,
        build: about.build,
        source: about.source,
        authority: about.authority,
        pairing: about.pairing && Object.assign({}, about.pairing),
        setup: Object.assign({}, setup, { sides: setup.sides.map((s) => Object.assign({}, s, { activeSlots: s.activeSlots.slice() })) }),
        periods: periods(q),
        result: {
          status: done ? 'completed' : UNFINISHED.includes(status) ? status : 'unknown',
          ending: how,
          startScore: startScore.slice(),
          finalScore: q.score.slice(),
          winner: done && q.winner >= 0 ? q.winner : null,
          pens: q.pens && q.pens.slice(),
          liveMs: q.liveMs,
        },
        coverage: cover,
        events: list.map((e) => {
          const c = Object.assign({}, e);
          if (c.type === 'shot') {
            c.origin = Object.assign({}, c.origin);
            c.keeper = c.keeper && Object.assign({}, c.keeper);
            c.flags = Object.assign({}, c.flags);
            c.outcome = c.outcome || 'unknown';
          }
          return c;
        }),
      };
    }

    return {
      get over() {
        return over;
      },
      get trouble() {
        return trouble.slice();
      },
      get counts() {
        const credited = {};
        for (const k of Object.keys(counts)) credited[k] = counts[k].slice();
        return { credited };
      },
      record,
      stop() {
        if (!frozen) frozen = facts();
      },
    };
  }
})();
