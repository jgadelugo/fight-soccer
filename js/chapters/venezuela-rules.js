'use strict';
// Fight Soccer — World Tour, Venezuela: what the opponent does in each match, and
// what beats it. docs/legends/venezuela.md and venezuela-interface.md (m.ven).
// Only positions, timing and decisions: no better shooting, keeping or running for
// the rival. A player a person holds is never moved. Everything is wrapped onto that
// one match: nothing shared is written to.
(function () {
  const FS = window.FS;
  const R = (FS.VenezuelaRules = {});
  const hyp = Math.hypot;
  const clamp = FS.clamp;

  // Every number. Times are seconds of play, lengths are pitch units.
  R.TUNING = {
    call: { dur: 2.2, gap: 2.5, wait: 2.6 }, // wait: how long a shout may queue behind the last
    mark: 72, // an opponent this close to you: you are marked
    lane: 24, // and this close to the line of the pass: it is shut
    press: {
      r: 100, // inside this of the carrier is the trap
      near: 210, // the arrow waits until a chaser is this close
      // patio: hold before it starts, how long it chases, how long before the next
      patio: { hold: 0.5, on: 4.6, rest: 3.5, first: 1.5, gap: 2.4, slow: 0.8, teach: 2, grace: 1.3, tackle: 0.5, later: { on: 4.2, rest: 3.5, gap: 2.1, grace: 0.45, tackle: 0.9 } },
      // rayo: three marks of `mark` seconds, then the hard press
      rayo: { hold: 0.45, mark: 0.7, on: 2.6, rest: 16, first: 2, gap: 1.6, wait: 92, grace: 0, tackle: 2.6, hobble: 0.75, carry: 0.3, cover: 0.15 },
      quick: 5, // a goal this soon after beating one was a quick one
      // for the patio; the lake's own are above
      hobble: 0.5, // a beaten chaser's pace while out of place
      carry: 0.55, // how long they run on the wrong way
      cover: 0.45, // and the third man stays with his own that long
    },
    cabina: {
      wide: 6.5, cross: 5, rest: 4, hold: 0.6,
      edge: 0.24, // the lane: this much of the pitch from a touchline
      x0: 0.42, x1: 0.95,
      narrow: 36, // half the width of their block
      shift: 2.6, // how long the block takes to start moving once you are wide
      slide: 0.35, // and the pace it moves at
      hole: 4, // a goal this soon after beating it went through it
    },
    viento: {
      first: 1.5, hold: 0.6, rest: 4.5,
      tell: 1.3, // the kites lean this long before anybody runs
      crowd: 4.4, // and they stay on that wing this long
      out: 0.4, // you have to be this near a touchline for them to bother
      second: 0.14, third: 0.27, // how far from it the two without the ball stand
      away: 0.66, // the other side starts this much of the pitch from the touchline they crowd
      x0: 0.28, x1: 0.96,
      lag: 1.1, // once the ball is over there, how long they still lean
      slow: 0.5, // and at what pace
      tackle: 1.2, // on the wing they crowd, tackles count this much more often
      hole: 4, // a goal this soon after the switch went round them
    },
    foto: {
      first: 5, rest: 9, // seconds before the first photo, and between two
      slow: 2.1, pose: 1.6, // how long he stands still: the first time, and after
      range: 470, near: 170, // from this far out, and no nearer than this
      spot: 330, // where he waits for the ball, from the goal
      room: 74, // with one of yours this close he does not even start
      calm: 0.3, close: 46, // and once posing, this close makes him hurry
      power: 0.76, err: 14, aim: 0.6, low: 14, // struck as Valeria strikes hers, not so near the post
      lean: 0.35, // your keeper can see the frame too, and leans this far towards it
      hurry: 0.5, wild: 90, // a hurried one
      polite: 95, // yours stand this far out of the picture when nobody has the idea
      half: 24, // half the width of the frame at his feet
      look: 2.2, // how long he looks at the photo
      show: 3.4, // and at a spoilt one, with the other two come to see it
      hole: 7, // a goal this soon after spoiling it came from that
    },
    pase: {
      first: 2, hold: 0.15, rest: 1.5,
      x0: 0.24, // from here up the pitch they start coming
      lure: 4.5, // how long two of them stay on the scorer
      follow: 3.4, // and how long they go on following once the ball has gone
      tight: 40, // how close the marker stands
      tackle: 0.3, // the second one tackles this much as often as usual
      hole: 5,
    },
    salto: {
      pace: 0.85, coachPace: 1.55, // on the ball before the pass: the ring
      wind: 0.9, coachWind: 1.65,
      back: 0.45, // the return to her takes this long to set up
      range: 540, // she winds up from inside this
      near: 320, coachNear: 240, // closer than this their side may just shoot
      lost: 4, // a sequence nobody touches for this long is over
      gap: 3, coachGap: 4.5, // how long their runner stays forward
      coachErr: 40, // and how far her coached shot strays
      power: 0.76, // a well struck shot, kept low
      last: 400, // how much she would rather be the third touch
      aim: 0.95, // how far to the side the keeper is not on: 1 is the post
      low: 14, // how high it is aimed
      err: 14,
      rest: 5, coachRest: 3, // then they play their ordinary game for a while
    },
    // How often a computer player on your side knows the answer.
    wise: 0.6,
    wiseSalto: 0.2, // and in the final, where the answer should be yours
    wiseFoto: 0.25, // and whether one of them steps into the photo
  };

  const outfield = (p) => p.role !== 'gk' && p.state !== 'bin';
  const fit = (p) => outfield(p) && p.state !== 'down' && !(p.frozen > 0) && !(p.scared > 0);
  const quiet = (m) => m.phase === 'play' && !m.pens && !m.fight && !m.magic;
  const squad = (m, t) => m.players.filter((p) => p.team === t && fit(p));
  const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
  const nearest = (list, x, y) => list.reduce((a, o) => (!a || hyp(o.x - x, o.y - y) < hyp(a.x - x, a.y - y) ? o : a), null);

  // How far (x, y) is from the line a to b.
  function off(x, y, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return hyp(x - ax - dx * t, y - ay - dy * t);
  }
  // Nobody of the other side within `mark` of him.
  const unmarked = (m, q) => !m.players.some((o) => o.team !== q.team && fit(o) && dist(o, q) < R.TUNING.mark);
  const clear = (m, a, b) => !m.players.some((o) => o.team !== a.team && fit(o) && off(o.x, o.y, a.x, a.y, b.x, b.y) < R.TUNING.lane);

  // ---------------------------------------------------------------- the match
  R.apply = function (m, plan) {
    const rule = plan && plan.rules && plan.rules.ven;
    if (!rule || m.ven) return m;
    const T = R.TUNING;
    const ven = (m.ven = {
      kind: rule.kind, tactic: rule.tactic || null, coach: !!rule.coach, stars: (rule.stars || []).map((s) => ({ id: s.id, text: s.text })),
      arrow: null, press: null, lane: null, wind: null, photo: null, mark: null, seq: null, call: null, goal: null, got: {},
    });
    let now = 0; // seconds of play so far
    // What the tracker counts. A match nobody watches counts into thin air.
    const spare = { escapes: 0, kept: 0, quick: false, tactic_runs: 0, tactic_beaten: 0, through: false, seq: { runs: 0, full: 0, cut: 0, shots: 0, saved: 0, goals: 0 }, photo: { taken: 0, rushed: 0, saved: 0, blocked: 0, goals: 0 } };
    const seen = () => m.venSeen || spare;

    // ---- shouts
    let said = -9;
    let queued = null;
    const call = (txt, sub, kind) => (queued = { txt, sub, kind, at: now });
    // What it told you to do is done: the order comes down (the gap still counts).
    function hush() {
      if (ven.call && ven.call.kind !== 'good') ven.call = null;
      if (queued && queued.kind !== 'good') queued = null;
    }
    function calls(dt) {
      const c = ven.call;
      if (c && (c.t += dt) >= c.of) ven.call = null;
      if (!queued) return;
      if (now - queued.at > T.call.wait) queued = null;
      else if (now - said >= T.call.gap) {
        ven.call = { txt: queued.txt, sub: queued.sub, kind: queued.kind, t: 0, of: T.call.dur };
        said = now;
        queued = null;
      }
    }

    // Your outfielders who have had it since they last touched it. The rules keep
    // their own: a match plays the same whether anybody watches or not.
    const mine = new Set();
    const has = () => (quiet(m) && m.ball.owner && m.ball.owner.role !== 'gk' ? m.ball.owner : null);
    // A computer player of yours, who is nobody's to move.
    const helper = (p) => p.team === 0 && !m.seatOf(p);
    // Whether a computer player of yours has the answer this time: once per `q`.
    const knows = (q) => (q.knows === undefined ? (q.knows = Math.random() < (ven.kind === 'salto' ? T.wiseSalto : ven.kind === 'foto' ? T.wiseFoto : T.wise)) : q.knows);

    // The town plays its own trick. In the derby your rival has brought one along.
    const trick = ven.kind === 'derbi' ? ven.tactic : ven.kind;
    const rulebook = ven.kind === 'patio' ? press('patio') : ven.kind === 'salto' ? salto() : trick === 'cabina' ? cabina() : trick === 'rayo' ? press('rayo') : trick === 'viento' ? viento() : trick === 'foto' ? foto() : trick === 'pase' ? pase() : null;
    if (!rulebook) return m;

    // ---- the stars that are counted
    const NEEDS = FS.VenezuelaTrack.NEEDS;
    let saves = 0; // your keeper's
    const so = { beat: () => seen().tactic_beaten, block: () => seen().photo.saved + seen().photo.blocked, save: () => saves };

    // ---- the one star that matters now
    const scorers = new Set();
    function objective() {
      const id = rulebook.star();
      const s = id && !ven.got[id] && ven.stars.find((q) => q.id === id);
      // How far along: 'text · 1 of 3', for the one that is counted.
      const of = id === 'keep' ? FS.VenezuelaTrack.KEEPS : NEEDS[id];
      const text = s && s.text + (of ? ' · ' + (id === 'keep' ? rulebook.kept() : so[id]()) + ' of ' + of : '');
      if (!s) ven.goal = null;
      else if (!ven.goal || ven.goal.text !== text) ven.goal = { id: s.id, text, got: false };
    }

    // ---- wiring
    function wipe() {
      rulebook.reset();
      ven.arrow = ven.press = ven.lane = ven.wind = ven.photo = ven.mark = ven.seq = null;
      ven.goal = null;
      queued = null;
      seen().through = seen().quick = false;
    }

    const update = m.update;
    m.update = function (dt) {
      const step = this.slow > 0 ? dt * 0.35 : dt;
      update.call(this, dt);
      if (this.pens || this.phase === 'fulltime' || this.phase === 'break') {
        if (ven.press || ven.lane || ven.wind || ven.photo || ven.mark || ven.seq || ven.arrow || ven.call || ven.goal) {
          wipe();
          ven.call = null;
        }
        return;
      }
      if (this.fight || this.magic || this.phase === 'replay') return;
      // The shout goes on while the goal is celebrated.
      now += step;
      calls(step);
      if (this.phase !== 'play') return;
      const o = this.ball.owner;
      if (o && o.role === 'gk') wipe(); // a keeper's hold: everybody starts again
      else {
        rulebook.tick(step);
        objective();
      }
    };

    for (const name of ['kickoff', 'startBreak']) {
      const real = m[name];
      m[name] = function (...a) {
        mine.clear();
        wipe();
        return real.apply(this, a);
      };
    }
    const startFight = m.startFight;
    m.startFight = function (a, d) {
      const was = this.fight;
      startFight.call(this, a, d);
      if (this.fight && this.fight !== was) {
        mine.clear();
        wipe();
      }
    };

    const give = m.give;
    m.give = function (p) {
      if (!this.pens && p.team === 1) mine.clear();
      else if (!this.pens && p.role !== 'gk') mine.add(p);
      if (!this.pens && this.phase === 'play') rulebook.control(p);
      return give.call(this, p);
    };
    const credit = m.credit;
    m.credit = function (p, what, info) {
      credit.call(this, p, what, info);
      if (p && p.team === 1 && (what === 'steal' || what === 'block' || what === 'save')) mine.clear();
      if (p && !this.pens && this.phase === 'play') rulebook.heard(p, what);
    };
    const pass = m.pass;
    m.pass = function (p, q, by) {
      const before = { x: p.x, y: p.y };
      pass.call(this, p, q, by);
      if (!this.pens) rulebook.passed(p, q, before);
    };

    const scoreGoal = m.scoreGoal;
    m.scoreGoal = function (side) {
      if (this.pens) return scoreGoal.call(this, side);
      const team = 1 - side;
      seen().through = team === 0 && rulebook.through();
      seen().quick = team === 0 && !!rulebook.quick && rulebook.quick();
      // As scoreGoal has it: straight in from a tackle is the tackler's.
      const b = this.ball;
      const by = b.lastKicker && b.lastKicker.team !== team && b.lastTeam === team && b.robber ? b.robber : b.lastKicker;
      const out = scoreGoal.call(this, side);
      rulebook.scored(team, by);
      if (team === 0 && mine.size > 2) got('trio');
      mine.clear();
      const g = this.tally && this.tally.goals[this.tally.goals.length - 1];
      if (g && g.team === 0 && !g.own) {
        scorers.add(g.key);
        if (g.assist) got('assist');
        if (scorers.size > 1) got('two');
        // Where it came from is the watcher's to say.
        const w = m.venSeen && m.venSeen.goals[m.venSeen.goals.length - 1];
        for (const id of ['cross', 'def', 'quick', 'switch', 'chip', 'late', 'relay']) if (w && w[id]) got(id);
      }
      wipe();
      return out;
    };

    function got(id) {
      if (so[id] && so[id]() < NEEDS[id]) return; // not often enough yet
      if (ven.stars.some((s) => s.id === id)) ven.got[id] = true;
    }

    const aiOutfield = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      if (quiet(this) && rulebook.steer(p, dt)) return;
      aiOutfield.call(this, p, dt);
    };
    const aiCarrier = m.aiCarrier;
    m.aiCarrier = function (p, dt, D) {
      if (quiet(this) && !p.trick && !p.charging && rulebook.carry(p, dt, D)) return;
      aiCarrier.call(this, p, dt, D);
    };
    const speedOf = m.speedOf;
    m.speedOf = function (p, dt) {
      const sp = speedOf.call(this, p, dt);
      return this.pens ? sp : sp * rulebook.pace(p);
    };

    // Runs somewhere, the way the computer runs. face: what he keeps his eyes on.
    function run(p, x, y, sprint, k) {
      const d = m.moveTo(p, clamp(x, 14, FS.PITCH.w - 14), clamp(y, 14, FS.PITCH.h - 14), sprint);
      if (k !== undefined) {
        p.ix *= k;
        p.iy *= k;
      }
      return d;
    }
    // A player with a job still has his special and his moves.
    function busy(p, dt) {
      const cpu = m.teams[p.team].human === null;
      if (m.stars && cpu && m.aiSignature(p, dt)) return true;
      return !!(m.mvs && m.mvs.length && FS.Moves.react(m, p, cpu ? m.diff : FS.DIFF.normal, dt));
    }
    // Slides in, the way a chaser does, `rate` times as keen as this level is.
    function tackle(p, o, dt, rate) {
      const d = dist(p, o);
      if (d < 80 && d > 24 && p.cdSlide <= 0 && p.z <= 0 && Math.random() < m.diff.tackle * rate * dt) m.startSlide(p, o.x - p.x, o.y - p.y);
    }
    function nothing() {}
    const crowded = (p) => squad(m, 1).some((o) => dist(o, p) < 90 && o.x > p.x - 20);

    // ============================================================ the double press
    function press(sort) {
      const P = T.press;
      const C = P[sort];
      let q = null; // the press that is on
      let rest = C.first;
      let held = 0;
      let done = 0; // how often you have broken it
      let started = 0;
      let flying = null; // your pass on its way out of it
      let hole = 0; // seconds the way to goal is still open
      let kept = 0; // how many you have come out of with the ball
      let since = -1; // seconds since you beat one, with the ball yours ever since
      const lag = (k) => (C[k] === undefined ? P[k] : C[k]);
      const slowly = () => sort === 'patio' && started <= C.teach;
      const num = (k) => (sort === 'patio' && !slowly() ? C.later[k] : C[k]);

      function reset() {
        q = null;
        held = 0;
        flying = null;
        hole = 0;
        since = -1;
        rest = Math.max(rest, 1.5);
        ven.press = ven.arrow = null;
      }
      function stop(wait) {
        q = null;
        flying = null;
        rest = wait;
        ven.press = ven.arrow = null;
      }

      // Two go for him: the nearest, and the next, who comes from the passing side.
      function choose(o) {
        const them = squad(m, 1).sort((a, b) => dist(a, o) - dist(b, o));
        const mine = squad(m, 0).filter((p) => p !== o);
        if (them.length < 2 || !mine.length) return false;
        q.one = them[0];
        q.two = them[1];
        q.cover = them[2] || null;
        mates(o);
        return true;
      }
      // Who the third of them marks, and so who is left over.
      function mates(o) {
        const mine = squad(m, 0).filter((p) => p !== o);
        q.marked = q.cover && mine.length > 1 ? nearest(mine, q.cover.x, q.cover.y) : null;
        const rest2 = mine.filter((p) => p !== q.marked);
        q.free = rest2.sort((a, b) => dist(b, q.one) + dist(b, q.two) - dist(a, q.one) - dist(a, q.two))[0] || null;
        // With nobody to mark there is nobody left to shut off: the two split the man.
        q.shut = q.marked || mine.find((p) => p !== q.free) || null;
      }
      const phase = (name, of) => {
        q.phase = name;
        q.t = 0;
        q.of = of;
      };

      function start(o) {
        q = { phase: '', t: 0, of: 0, at: { x: o.x, y: o.y }, carrier: o };
        started++;
        if (!choose(o)) return stop(1);
        if (sort === 'rayo') {
          phase('count', C.mark * 3);
          seen().tactic_runs++;
          call('¡RELÁMPAGO!', 'Pass before the lights go out', 'warn');
        } else phase('on', num('on'));
      }

      function beaten() {
        hush();
        done++;
        seen().escapes++;
        if (sort === 'rayo') {
          seen().tactic_beaten++;
          got('beat');
        }
        ven.arrow = null;
        for (const p of [q.one, q.two]) {
          const v = hyp(p.vx, p.vy);
          const ax = v > 40 ? p.vx / v : q.at.x >= p.x ? 1 : -1;
          const ay = v > 40 ? p.vy / v : 0;
          p.venOver = { x: clamp(p.x + ax * 130, 20, FS.PITCH.w - 20), y: clamp(p.y + ay * 130, 20, FS.PITCH.h - 20) };
        }
        phase('gap', num('gap'));
        hole = q.of + 2.5;
        since = 0;
        flying = null;
        call(sort === 'rayo' ? '¡SE FUERON!' : '¡QUÉ FINO!', 'The way to goal is open', 'good');
      }

      // From the first mark until the two are out of it, and the ball never theirs.
      function keep() {
        if (sort !== 'rayo' || since < 0) return;
        seen().kept++;
        if (++kept >= FS.VenezuelaTrack.KEEPS) got('keep');
      }

      // Is q's free man worth an arrow right now?
      function open(o) {
        const ok = (p) => p && p !== o && fit(p) && dist(p, o) > P.r && unmarked(m, p) && clear(m, o, p);
        if (ok(q.free)) return q.free;
        return squad(m, 0).filter(ok).sort((a, b) => b.x - a.x)[0] || null;
      }

      function tick(dt) {
        const o = has();
        if (rest > 0) rest -= dt;
        if (hole > 0) hole -= dt;
        if (since >= 0) since = (o && o.team === 1) || since > P.quick ? -1 : since + dt;
        if (flying && m.time - flying.time > 1.7) flying = null;
        if (!q) {
          held = o && o.team === 0 ? held + dt : 0;
          if (held >= C.hold && rest <= 0) start(o);
        } else {
          q.t += dt;
          if (q.phase === 'gap') {
            if (q.t >= q.of) {
              keep();
              stop(num('rest'));
            }
          } else if ((o && o.team === 1) || m.ball.lastTeam === 1 && !m.ball.owner) stop(num('rest') * 0.6);
          else if (![q.one, q.two].every(fit)) stop(1.5);
          else {
            if (o && o !== q.carrier) {
              q.carrier = o;
              mates(o);
            }
            if (o) q.at = { x: o.x, y: o.y };
            if (q.phase === 'count' && q.t >= q.of) phase('on', C.on);
            else if (q.phase === 'on' && q.t >= q.of && !flying) stop(num('rest'));
          }
        }
        if (!q) {
          ven.press = ven.arrow = null;
          return;
        }
        ven.press = {
          phase: q.phase, marks: q.phase === 'count' ? clamp(Math.ceil((q.of - q.t) / C.mark - 1e-6), 0, 3) : 0,
          t: Math.min(q.t, q.of), of: q.of, on: [q.one, q.two], r: P.r,
        };
        let free = null;
        const carrier = o && o.team === 0 ? o : null;
        if (carrier && q.phase !== 'gap' && !(sort === 'patio' && done >= C.teach)) {
          const close = Math.min(dist(q.one, carrier), dist(q.two, carrier));
          if (q.phase === 'count' || close < P.near) free = open(carrier);
        }
        if (free && !ven.arrow && sort === 'patio') call('¡PÁSALA!', 'Pass to the free one', 'tip');
        ven.arrow = free ? { p: free } : null;
      }

      // The third of them: stays with his man, goal side.
      function marker(p, o) {
        const who = q.marked;
        if (!who || !fit(who)) return false;
        run(p, who.x + (FS.PITCH.w - who.x) * 0.25 + (o.x - who.x) * 0.1, who.y + (o.y - who.y) * 0.12, dist(p, who) > 110);
        return true;
      }

      function chase(p, dt) {
        const o = has();
        const b = m.ball;
        const out = o && o.team === 0 ? o : null;
        if (q.phase === 'gap') {
          if (p === q.cover) return q.t < lag('cover') && out && marker(p, out);
          if (q.t < lag('carry')) run(p, p.venOver.x, p.venOver.y, true);
          else {
            const h = m.homeTarget(p, false);
            run(p, h.x, h.y, false);
          }
          return true;
        }
        // A loose ball is anybody's: they go back to being themselves.
        if (!out && !(b.passTo && b.passTo.team === 0 && !b.owner)) return false;
        const at = out || q.at; // while your pass flies they are still committed
        if (p === q.cover) return out ? marker(p, out) : false;
        if (busy(p, dt)) return true;
        const first = p === q.one;
        let tx = at.x;
        let ty = at.y;
        if (q.phase === 'count') {
          // Lining up where you can see them, not tackling yet.
          const from = first ? { x: FS.PITCH.w, y: at.y } : q.shut || { x: at.x, y: at.y + 100 };
          const l = hyp(from.x - at.x, from.y - at.y) || 1;
          tx += ((from.x - at.x) / l) * C.wait;
          ty += ((from.y - at.y) / l) * C.wait;
          run(p, tx, ty, dist(p, at) > 260);
          return true;
        }
        // The second comes down the line of the easy pass, so you can see it shut.
        if (!first && q.shut && dist(p, at) > 46) {
          const l = hyp(q.shut.x - at.x, q.shut.y - at.y) || 1;
          const k = Math.min(62, l * 0.5);
          tx += ((q.shut.x - at.x) / l) * k;
          ty += ((q.shut.y - at.y) / l) * k;
        }
        const d = run(p, tx, ty, sort === 'rayo' || !slowly());
        if (d < 30 && out) run(p, out.x, out.y, false);
        if (out && q.t > num('grace')) tackle(p, out, dt, num('tackle'));
        return true;
      }

      // Your own, when the computer has them: the free one gets properly free.
      function support(p, o) {
        if (p !== q.free) return false;
        const H = FS.PITCH.h;
        const W = FS.PITCH.w;
        const side = o.y > H / 2 ? -1 : 1;
        run(p, clamp(o.x + 110, 120, W - 160), clamp(o.y + side * 230, 70, H - 70), dist(p, o) < P.r + 90);
        return true;
      }

      return {
        tick,
        reset,
        control(p) {
          if (!flying) return;
          const b = m.ball;
          if (p.team === 0 && p !== flying.from && p.role !== 'gk' && b.kickId === flying.kick && b.lastKicker === flying.from) {
            // Outside the trap he was passed out of, and nobody on him.
            if (hyp(p.x - flying.x, p.y - flying.y) > P.r && unmarked(m, p) && q && q.phase !== 'gap') beaten();
          }
          flying = null;
        },
        heard(p, what) {
          if (p.team === 1 && (what === 'steal' || what === 'block')) {
            flying = null;
            hole = 0;
            since = -1;
          }
        },
        passed(p, mate, at) {
          if (p.team !== 0 || p.role === 'gk' || !q || q.phase === 'gap' || p.state === 'bin') return;
          // Out of the press: announced, or a chaser is really on him.
          if (sort === 'patio' && Math.min(dist(q.one, at), dist(q.two, at)) > P.r * 2) return;
          flying = { from: p, x: at.x, y: at.y, kick: m.ball.kickId, time: m.time };
        },
        through() {
          if (q && q.phase === 'on' && sort === 'rayo') {
            seen().tactic_beaten++; // carried it through them and scored
            got('beat');
            since = 0;
            keep();
            return true;
          }
          if (q && q.phase === 'gap') keep();
          return hole > 0 && m.ball.lastTeam === 0;
        },
        kept: () => kept,
        quick: () => sort === 'rayo' && since >= 0 && since <= P.quick,
        scored: nothing,
        steer(p, dt) {
          if (!q || m.ball.owner === p || m.ball.passTo === p) return false;
          if (p.team === 1) return (p === q.one || p === q.two || p === q.cover) && chase(p, dt);
          const o = has();
          return !!o && o.team === 0 && helper(p) && q.phase !== 'gap' && support(p, o);
        },
        carry(p, dt) {
          if (!q || q.phase === 'gap' || !helper(p)) return false;
          if (q.seenBy !== p) {
            q.seenBy = p;
            q.knows = undefined;
            q.react = q.phase === 'count' ? 0.5 + Math.random() * 1.4 : 0.25 + Math.random() * 0.6;
          }
          if (!knows(q) || !ven.arrow) return false;
          if ((q.react -= dt) > 0) return false;
          m.pass(p, ven.arrow.p);
          return true;
        },
        pace(p) {
          return q && q.phase === 'gap' && (p === q.one || p === q.two) ? lag('hobble') : q && p.team === 1 && (p === q.one || p === q.two) && slowly() ? C.slow : 1;
        },
        star() {
          if (sort === 'rayo') {
            const goal = since >= 0 ? 'quick' : q ? 'keep' : '';
            if (ven.kind === 'rayo') return goal && !ven.got[goal] ? goal : since >= 0 && q ? 'keep' : '';
            if (q && q.phase !== 'gap') return 'beat';
          } else if (ven.arrow) return 'assist';
          return later();
        },
      };
    }

    // What else is worth saying when the tactic is quiet.
    function later() {
      const b = m.ball;
      const o = b.owner;
      const W = FS.PITCH.w;
      if (ven.kind === 'patio') {
        if (o && o.team === 0 && o.x > W * 0.55) {
          if (!ven.got.assist) return 'assist';
          const id = o.look.legend ? 'captain' : o.look.id;
          if (!ven.got.two && scorers.size && !scorers.has(id)) return 'two';
        }
        return '';
      }
      return ven.kind === 'derbi' && m.score[1] === 0 && b.lastTeam === 1 && b.x < W * 0.42 ? 'clean' : '';
    }

    // ============================================================ the shut middle
    function cabina() {
      const C = T.cabina;
      let q = null; // the lane that is lit
      let rest = 1.5;
      let held = 0;
      let hole = 0;
      let flying = null;
      let last = 'near';

      function reset() {
        q = null;
        held = 0;
        hole = 0;
        flying = null;
        rest = Math.max(rest, 1.2);
        ven.lane = null;
      }
      function stop(wait) {
        q = null;
        rest = wait;
        flying = null;
        ven.lane = null;
      }
      const band = (side) => (side === 'far' ? [0, FS.PITCH.h * C.edge] : [FS.PITCH.h * (1 - C.edge), FS.PITCH.h]);
      const inLane = (p) => !!q && p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 - 8 && p.y <= q.y1 + 8;
      const middle = (p) => Math.abs(p.y - FS.PITCH.h / 2) < FS.PITCH.h * 0.24 && p.x > FS.PITCH.w * 0.5;

      // The side with the most room, and not the same one for ever.
      function light(o) {
        const W = FS.PITCH.w;
        const count = (side) => {
          const [y0, y1] = band(side);
          return squad(m, 1).filter((p) => p.y >= y0 - 60 && p.y <= y1 + 60 && p.x > o.x - 60).length;
        };
        let side = last === 'far' ? 'near' : 'far';
        if (count(side) > count(last)) side = last;
        last = side;
        const [y0, y1] = band(side);
        q = { side, x0: W * C.x0, x1: W * C.x1, y0, y1, t: 0, of: C.wide, stage: 'wide', beaten: false };
        seen().tactic_runs++;
        call('¡POR LA BANDA!', 'Go out to the lit side', 'tip');
      }
      function cross() {
        hush();
        q.stage = 'cross';
        q.t = 0;
        q.of = C.cross;
        flying = null;
        call('¡AL MEDIO!', 'Now bring it back inside', 'tip');
      }
      function beat() {
        if (q.beaten) return;
        q.beaten = true;
        hush();
        hole = C.hole;
        seen().tactic_beaten++;
        got('beat');
        call('¡QUÉ FINO!', 'Their middle is beaten', 'good');
      }

      function tick(dt) {
        const o = has();
        if (rest > 0) rest -= dt;
        if (hole > 0) hole -= dt;
        if (flying && m.time - flying.time > 1.7) flying = null;
        if ((o && o.team === 1) || m.ball.lastTeam === 1) {
          held = 0;
          hole = 0;
          if (q) stop(C.rest);
        }
        if (!q) {
          held = o && o.team === 0 && o.x > FS.PITCH.w * 0.22 ? held + dt : 0;
          if (held >= C.hold && rest <= 0) light(o);
        } else {
          q.t += dt;
          if (q.stage === 'wide' && o && o.team === 0 && inLane(o)) cross();
          else if (q.t >= q.of && !flying) stop(q.beaten ? C.rest + 2 : C.rest);
        }
        ven.lane = q ? { side: q.side, x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1, t: Math.min(q.t, q.of), of: q.of, stage: q.stage } : null;
      }

      // Their three: narrow, between the ball and goal, and slow to leave.
      function block(p, dt) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        const b = m.ball;
        const three = squad(m, 1).sort((a, c) => a.y - c.y);
        const i = three.indexOf(p);
        if (i < 0) return false;
        // The one in front: whoever is nearest the ball.
        const front = nearest(three, b.x, b.y);
        const wide = q && q.stage === 'cross';
        const free = wide && q.t > C.shift; // at last they have turned
        let cy = H / 2 + (b.y - H / 2) * 0.08;
        if (free) cy += ((q.side === 'far' ? q.y1 : q.y0) - H / 2) * 0.5;
        const back = clamp(b.x + 170, W * 0.5, W * 0.86);
        const o = has();
        if (p === front) {
          // Their ordinary chaser, except that he is late leaving the middle.
          if (!wide || free) return false;
          run(p, clamp(b.x + 110, W * 0.45, W * 0.84), cy, false);
          return true;
        }
        const others = three.filter((c) => c !== front);
        const j = others.indexOf(p);
        const y = others.length > 1 ? cy + (j ? 1 : -1) * C.narrow : cy;
        const d = run(p, back, y, false);
        p.sprint = d > 80;
        // Right on top of one of them in the middle: he is tackled.
        if (o && Math.abs(o.y - H / 2) < C.narrow + 50) tackle(p, o, dt, 0.45);
        return true;
      }

      // Your own: one goes out to the lit side, then one waits in the middle.
      function support(p, o) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        const mates = squad(m, 0).filter((c) => c !== o && helper(c));
        if (!mates.length) return false;
        const mid = (q.y0 + q.y1) / 2;
        if (q.stage === 'wide') {
          const w = mates.reduce((a, c) => (Math.abs(c.y - mid) < Math.abs(a.y - mid) ? c : a));
          if (p !== w) return false;
          run(p, clamp(o.x + 120, W * 0.5, W * 0.8), mid, true);
        } else {
          const w = mates.reduce((a, c) => (c.x > a.x ? c : a));
          if (p !== w) return false;
          run(p, W * 0.8, H / 2 + (q.side === 'far' ? 40 : -40), dist(p, o) > 150);
        }
        return true;
      }

      return {
        tick,
        reset,
        control(p) {
          if (flying && q && p.team === 0 && p !== flying.from && p.role !== 'gk' && m.ball.lastKicker === flying.from && m.ball.kickId === flying.kick) {
            if (middle(p)) beat();
            else if (q.stage === 'wide' && inLane(p)) cross();
          }
          flying = null;
        },
        heard(p, what) {
          if (p.team === 1 && (what === 'steal' || what === 'block' || what === 'save')) {
            flying = null;
            hole = 0;
          }
        },
        passed(p, mate, at) {
          if (p.team !== 0 || p.role === 'gk' || !q) return;
          if (q.stage === 'cross' && inLane(at)) flying = { from: p, time: m.time, kick: m.ball.kickId };
          else if (q.stage === 'wide' && inLane(mate)) flying = { from: p, time: m.time, kick: m.ball.kickId };
        },
        through() {
          if (q && q.stage === 'cross' && m.ball.lastTeam === 0) beat();
          return hole > 0 && m.ball.lastTeam === 0;
        },
        scored: nothing,
        steer(p, dt) {
          const b = m.ball;
          if (b.owner === p || b.passTo === p) return false;
          const o = has();
          const flight = !b.owner && b.passTo && b.passTo.team === 0;
          if (p.team === 1) return ((o && o.team === 0 && (o.x > FS.PITCH.w * 0.3 || !!q)) || flight) && block(p, dt);
          return !!q && !!o && o.team === 0 && helper(p) && support(p, o);
        },
        carry(p, dt) {
          if (!q || !helper(p) || !knows(q)) return false;
          const W = FS.PITCH.w;
          const H = FS.PITCH.h;
          const mates = squad(m, 0).filter((c) => c !== p && clear(m, p, c));
          p.venThink = (p.venThink || 0) - dt;
          if (q.stage === 'wide') {
            const out = mates.find((c) => inLane(c) && c.x > p.x - 40);
            if (out && p.venThink <= 0) {
              p.venThink = 0.5;
              m.pass(p, out);
              return true;
            }
            // Or takes it out there.
            if (crowded(p)) return false;
            run(p, Math.max(p.x + 90, W * 0.5), (q.y0 + q.y1) / 2, true);
            return true;
          }
          const inside = mates.find((c) => middle(c) && c.x > W * 0.6);
          if (inside && (p.x > W * 0.6 || q.t > 1.2) && p.venThink <= 0) {
            p.venThink = 0.5;
            m.pass(p, inside);
            return true;
          }
          if (q.t < q.of - 1.2 && p.x < W * 0.76 && !crowded(p)) {
            run(p, W * 0.82, inLane(p) ? (q.y0 + q.y1) / 2 : H / 2, false);
            return true;
          }
          return false;
        },
        pace(p) {
          return q && q.stage === 'cross' && p.team === 1 && p.role !== 'gk' ? C.slide : 1;
        },
        star() {
          if (ven.kind === 'cabina') {
            // Out on the wing: the pass across. Otherwise, whoever plays at the back sets it up.
            const o = m.ball.owner;
            if (q && !ven.got.cross) return 'cross';
            return o && o.team === 0 && o.role === 'def' && o.x > FS.PITCH.w * 0.4 ? 'def' : '';
          }
          return q ? 'beat' : later();
        },
      };
    }

    // ============================================================ the wind
    // The kites lean over the wing they are about to crowd: yours. Then all three of
    // them go there, and the other side is empty until they have turned round.
    function viento() {
      const C = T.viento;
      const W = FS.PITCH.w;
      const H = FS.PITCH.h;
      let q = null; // { side, phase: 'tell' | 'crowd' | 'open', t, of }
      let rest = C.first;
      let held = 0;
      let hole = 0;

      function stop(wait) {
        q = null;
        held = 0;
        rest = wait;
        ven.wind = null;
      }
      function reset() {
        stop(Math.max(rest, 1.2));
        hole = 0;
      }
      // y, this much of the pitch from the touchline they crowd.
      const from = (k) => (q.side === 'far' ? H * k : H * (1 - k));
      const over = (p) => p.x > W * C.x0 && (q.side === 'far' ? p.y : H - p.y) > H * C.away;
      const phase = (name, of) => {
        q.phase = name;
        q.t = 0;
        q.of = of;
      };

      function start(o) {
        q = { side: o.y < H / 2 ? 'far' : 'near', phase: '', t: 0, of: 0 };
        phase('tell', C.tell);
        seen().tactic_runs++;
        call('¡OJO AL VIENTO!', 'The kites show where they will run', 'warn');
      }
      function beat() {
        hush();
        hole = C.hole;
        phase('open', C.lag + 1);
        seen().tactic_beaten++;
        got('beat');
        call('¡A FAVOR!', 'This side is empty. Go!', 'good');
      }

      function tick(dt) {
        const o = has();
        if (rest > 0) rest -= dt;
        if (hole > 0) hole -= dt;
        if ((o && o.team === 1) || m.ball.lastTeam === 1) {
          held = 0;
          hole = 0;
          if (q) stop(C.rest);
        }
        if (!q) {
          held = o && o.team === 0 && o.x > W * 0.2 && Math.min(o.y, H - o.y) < H * C.out ? held + dt : 0;
          if (held >= C.hold && rest <= 0) start(o);
        } else {
          q.t += dt;
          if (q.phase === 'tell' && q.t >= q.of) {
            phase('crowd', C.crowd);
            call('¡CAMBIA!', 'Switch to the other side', 'tip');
          }
          // Over there with the ball, however it got there. Early is fine: they had made up their minds.
          if (q.phase === 'crowd' && o && o.team === 0 && over(o)) beat();
          else if (q.phase !== 'tell' && q.t >= q.of) stop(C.rest);
        }
        ven.wind = q ? { side: q.side, phase: q.phase, t: Math.min(q.t, q.of), of: q.of, x0: W * C.x0, x1: W * C.x1, y0: Math.min(from(0), from(1 - C.away)), y1: Math.max(from(0), from(1 - C.away)), o0: Math.min(from(1), from(C.away)), o1: Math.max(from(1), from(C.away)) } : null;
      }

      // Their three. One goes for the ball, one shuts the wing, one stands on the way inside.
      function crowd(p, dt) {
        const b = m.ball;
        const three = squad(m, 1).sort((a, c) => dist(a, b) - dist(c, b));
        const i = three.indexOf(p);
        if (i < 0) return false;
        const o = has();
        const tell = q.phase === 'tell';
        if (q.phase === 'open' && q.t > C.lag) return false; // they have turned round
        if (i === 0 && q.phase !== 'open') {
          if (!tell && o) tackle(p, o, dt, C.tackle);
          return false; // their ordinary chaser
        }
        const x = i === 1 ? clamp(b.x + 80, W * 0.3, W * 0.86) : clamp(b.x + 190, W * 0.5, W * 0.88);
        run(p, x, from(i === 1 ? C.second : C.third), !tell || q.t > C.tell * 0.5);
        return true;
      }

      // Your own: one waits on the empty side, then one goes for the middle.
      function support(p, o) {
        const mates = squad(m, 0).filter((c) => c !== o && helper(c));
        if (!mates.length) return false;
        if (q.phase === 'open') {
          const w = mates.reduce((a, c) => (c.x > a.x ? c : a));
          if (p !== w) return false;
          run(p, W * 0.8, H / 2 + (from(1) - H / 2) * 0.15, true);
          return true;
        }
        const y = from(0.85);
        const w = mates.reduce((a, c) => (Math.abs(c.y - y) < Math.abs(a.y - y) ? c : a));
        if (p !== w) return false;
        run(p, clamp(o.x + 60, W * 0.36, W * 0.8), y, true);
        return true;
      }

      return {
        tick,
        reset,
        control: nothing,
        heard(p, what) {
          if (p.team === 1 && (what === 'steal' || what === 'block' || what === 'save')) hole = 0;
        },
        passed: nothing,
        through: () => hole > 0 && m.ball.lastTeam === 0,
        scored: nothing,
        steer(p, dt) {
          const b = m.ball;
          if (!q || b.owner === p || b.passTo === p) return false;
          const o = has();
          const flight = !b.owner && b.passTo && b.passTo.team === 0;
          if (p.team === 1) return ((o && o.team === 0) || flight) && crowd(p, dt);
          return !!o && o.team === 0 && helper(p) && support(p, o);
        },
        carry(p, dt) {
          if (!q || q.phase === 'open' || !helper(p) || !knows(q)) return false;
          if (q.react === undefined) q.react = 0.5 + Math.random() * 1.6;
          if ((q.react -= dt) > 0) return false;
          p.venThink = (p.venThink || 0) - dt;
          const mate = squad(m, 0).find((c) => c !== p && over(c) && clear(m, p, c));
          if (mate && p.venThink <= 0) {
            p.venThink = 0.5;
            m.pass(p, mate);
            return true;
          }
          if (crowded(p)) return false;
          run(p, Math.max(p.x + 30, W * 0.36), from(0.85), true); // or takes it there
          return true;
        },
        pace(p) {
          return q && q.phase === 'open' && q.t < C.lag && p.team === 1 && p.role !== 'gk' ? C.slow : 1;
        },
        star() {
          if (ven.kind !== 'viento') return q ? 'beat' : later();
          if ((q || hole > 0) && !ven.got.switch) return 'switch';
          const o = m.ball.owner;
          return o && o.team === 0 && o.x > W * 0.6 ? 'chip' : '';
        },
      };
    }

    // ============================================================ the photo
    // Saint Selfie stands still to line his shot up, and a frame shows where it goes.
    // Get into the picture, or get so close that he hurries. Then he looks at the photo.
    function foto() {
      const C = T.foto;
      const him = m.players.find((p) => p.team === 1 && p.look.legend) || null;
      let q = null; // the pose: { t, of, aim }
      let look = 0; // seconds he goes on looking at his screen
      let show = 0; // and the other two with him
      let shot = null; // his photo on its way
      let rest = C.first;
      let hole = 0;
      let poses = 0;
      let late = false;

      // His special is the photo, and only the photo.
      const aiSignature = m.aiSignature;
      if (aiSignature) m.aiSignature = function (p, dt) {
        return p === him ? false : aiSignature.call(this, p, dt);
      };

      const aiKeeper = m.aiKeeper;
      m.aiKeeper = function (p, dt) {
        aiKeeper.call(this, p, dt);
        const g = this.goal(0);
        if (q && p.team === 0 && quiet(this) && p.state === 'free') this.moveTo(p, g.x + 26, g.cy + (this.aimY(him, q.aim) - g.cy) * C.lean, false);
      };

      function reset() {
        q = null;
        shot = null;
        look = show = hole = 0;
        rest = Math.max(rest, 1.5);
        ven.photo = null;
      }
      const range = () => {
        const g = m.goal(0);
        return hyp(him.x - g.x, him.y - g.cy);
      };
      const pressure = () => {
        const e = nearest(squad(m, 0), him.x, him.y);
        return e ? dist(e, him) : 1e9;
      };

      function pose() {
        const k = m.players.find((c) => c.team === 0 && c.role === 'gk');
        poses++;
        q = { t: 0, of: poses === 1 ? C.slow : C.pose, aim: (k && k.y > m.goal(0).cy ? -1 : 1) * C.aim };
        seen().tactic_runs++;
        call('¡UNA FOTO!', 'Get into the picture', 'warn');
      }
      // Good for you: he is out of it, and there is one fewer of them.
      function spoil(txt, sub) {
        hush();
        hole = C.hole;
        look = show = C.show;
        seen().tactic_beaten++;
        call(txt, sub, 'good');
      }
      function fire(rushed) {
        const b = m.ball;
        const at = q.aim;
        q = null;
        m.shoot(him, rushed ? C.hurry : C.power, at, rushed ? C.wild : C.err, false);
        m.markSpecial(him);
        m.mvSoft = b.kickId; // a body stops this one too
        if (!b.fire && b.lob !== b.kickId) {
          const t = clamp(him.x / (hyp(b.vx, b.vy) || 1), 0.08, 0.85);
          b.vz = clamp((C.low - b.z + 0.5 * m.ballG() * t * t) / t, -250, 640);
        }
        const s = seen().photo;
        if (s) {
          s.taken++;
          if (rushed) s.rushed++;
        }
        m.banner = { txt: '🤳 ' + him.name.toUpperCase() + ': ' + him.sig.name + ' 🤳', color: '#7fe9ff', t: 0, dur: 1.4, team: 1 };
        shot = { kick: b.kickId, t: 0, aim: at };
        look = C.look;
        rest = C.rest;
      }

      function tick(dt) {
        const o = has();
        if (rest > 0) rest -= dt;
        if (hole > 0) hole -= dt;
        if (look > 0) look -= dt;
        if (show > 0) show -= dt;
        if (o && o.team === 1) hole = 0;
        if (shot && ((shot.t += dt) > 1.6 || m.ball.kickId !== shot.kick)) shot = null;
        if (!late && m.clock <= FS.VenezuelaTrack.LATE) {
          late = true;
          call('¡LA ÚLTIMA FOTO!', 'Final 15 seconds. Score now', 'tip');
        }
        if (q) {
          if (o !== him || him.state !== 'free') {
            // Taken off him in the middle of it: no photo at all.
            const lost = !!o && o.team === 0;
            q = null;
            rest = C.rest;
            if (lost) spoil('¡SALIÓ MOVIDA!', 'He is checking the photo. Go!');
          } else {
            q.t += dt;
            if (q.t >= q.of) fire(false);
            else if (q.t > C.calm && pressure() < C.close) fire(true);
          }
        }
        const g = m.goal(0);
        const from = q || shot;
        ven.photo = him && (from || look > 0) ? {
          phase: q ? 'pose' : shot ? 'flash' : 'look', p: him,
          t: q ? q.t : shot ? shot.t : look, of: q ? q.of : shot ? 1.6 : C.show, show: show > 0,
          x0: q ? him.x : shot ? shot.x : 0, y0: q ? him.y : shot ? shot.y : 0, x1: g.x, y1: from ? m.aimY(him, from.aim) : 0, half: C.half,
        } : null;
        if (shot && shot.x === undefined) Object.assign(shot, { x: him.x, y: him.y });
        if (ven.photo && shot) Object.assign(ven.photo, { x0: shot.x, y0: shot.y });
      }

      // Yours: when one of them has the idea, into the picture. Otherwise, out of it.
      function guard(p) {
        const two = squad(m, 0).filter(helper);
        if (!two.length) return false;
        const g = m.goal(0);
        const y1 = m.aimY(him, q.aim);
        const dx = g.x - him.x;
        const dy = y1 - him.y;
        const spot = (c) => clamp(((c.x - him.x) * dx + (c.y - him.y) * dy) / (dx * dx + dy * dy || 1), 0.18, 0.7);
        const far = (c) => hyp(him.x + dx * spot(c) - c.x, him.y + dy * spot(c) - c.y);
        const inside = two.reduce((a, c) => (far(c) < far(a) ? c : a));
        const k = spot(p);
        const x = him.x + dx * k;
        const y = him.y + dy * k;
        if (p === inside && knows(q)) run(p, x, y, true);
        else {
          // Very politely, one step to the side.
          const up = p.y < y || (p.y === y && p.y > FS.PITCH.h / 2);
          run(p, p.x, y + (up ? -C.polite : C.polite), false);
        }
        return true;
      }

      return {
        tick,
        reset,
        control: nothing,
        heard(p, what) {
          if (p.team !== 0 || !shot || m.ball.kickId !== shot.kick || (what !== 'save' && what !== 'block' && what !== 'steal')) return;
          const save = what === 'save';
          const s = seen().photo;
          if (s) s[save ? 'saved' : 'blocked']++;
          shot = null;
          got('block');
          if (save) spoil('¡ATAJADA!', 'He is checking the photo. Go!');
          else spoil('¡FOTOBOMBA!', 'Right in the picture. Go!');
        },
        passed: nothing,
        through: () => hole > 0 && m.ball.lastTeam === 0,
        scored(team) {
          const s = seen().photo;
          if (team === 1 && shot && m.ball.kickId === shot.kick && s) s.goals++;
        },
        steer(p, dt) {
          const b = m.ball;
          if (!him || b.owner === p) return false;
          if (p === him) {
            if (look > 0) {
              p.ix = p.iy = 0; // admiring it
              return true;
            }
            // They have it and he is ready: to where the light is good.
            const o = has();
            if (rest > 0 || b.passTo === p || !o || o.team !== 1) return false;
            const y = p.y < FS.PITCH.h / 2 ? FS.PITCH.h * 0.32 : FS.PITCH.h * 0.68;
            run(p, C.spot, y, true);
            return true;
          }
          if (p.team === 1) {
            // Everybody wants to see it.
            if (show <= 0 || dist(p, him) < 60) return show > 0;
            run(p, him.x, him.y, true);
            return true;
          }
          return !!q && b.owner === him && helper(p) && guard(p);
        },
        carry(p, dt) {
          if (p.team !== 1 || !him) return false;
          if (p === him) {
            if (q) {
              p.ix = p.iy = 0;
              p.dir = p.faceX = -1;
              p.faceY = 0;
              return true;
            }
            const d = range();
            if (rest > 0 || d > C.range || d < C.near || pressure() < C.room) return false;
            pose();
            return true;
          }
          // They look for him: it is his ninety seconds.
          if (rest > 0 || look > 0 || !fit(him) || him.x > C.range + 60) return false;
          p.venThink = (p.venThink || 0) - dt;
          if (p.venThink > 0) return false;
          p.venThink = 0.45;
          if (!clear(m, p, him) || pressure() < C.room) return false;
          m.pass(p, him);
          return true;
        },
        pace: () => 1,
        star() {
          if (m.clock <= FS.VenezuelaTrack.LATE && !ven.got.late) return 'late';
          return q || shot ? 'block' : '';
        },
      };
    }

    // ============================================================ the last scorer
    // One of them goes wherever your last scorer goes. Give that one the ball and a
    // second comes too, and they keep following the player when the ball has gone.
    function pase() {
      const C = T.pase;
      const W = FS.PITCH.w;
      const H = FS.PITCH.h;
      // Before anybody has scored: whoever is on the poster.
      let who = m.players.find((p) => p.team === 0 && p.look.legend) || m.players.find((p) => p.team === 0 && p.role !== 'gk') || null;
      let scored = false;
      let q = null; // { phase: 'lure' | 'open', t, of, two }
      let glue = null;
      let rest = C.first;
      let held = 0;
      let hole = 0;
      let to = null; // your pass out of it

      function stop(wait) {
        q = null;
        to = null;
        held = 0;
        rest = wait;
        ven.arrow = null;
      }
      function reset() {
        stop(Math.max(rest, 1));
        glue = null;
        hole = 0;
        ven.mark = null;
      }
      const free = (c) => c !== who && unmarked(m, c);
      function arrow() {
        let best = null;
        let bs = -1e9;
        for (const c of squad(m, 0)) {
          if (!free(c) || !clear(m, who, c)) continue;
          const s = c.x - Math.abs(c.y - H / 2) * 0.3;
          if (s > bs) {
            bs = s;
            best = c;
          }
        }
        return best;
      }

      function tick(dt) {
        const o = has();
        const b = m.ball;
        if (rest > 0) rest -= dt;
        if (hole > 0) hole -= dt;
        if ((o && o.team === 1) || b.lastTeam === 1) {
          hole = 0;
          glue = null;
          if (q) stop(C.rest);
        }
        const on = who && fit(who);
        const them = squad(m, 1);
        if (!on || !them.length) glue = null;
        else if (!glue || !fit(glue)) glue = nearest(them, who.x, who.y);
        if (!q) {
          held = on && o === who && who.x > W * C.x0 ? held + dt : 0;
          if (held >= C.hold && rest <= 0 && them.length > 1) {
            const two = them.sort((a, c) => dist(a, who) - dist(c, who)).slice(0, 2);
            glue = two[0];
            q = { phase: 'lure', t: 0, of: C.lure, two };
            seen().tactic_runs++;
            call('¡DOS ENCIMA!', scored ? 'Two want the scorer. Pass it' : 'Two want your captain. Pass it', 'tip');
          }
        } else {
          q.t += dt;
          if (q.phase === 'lure') {
            ven.arrow = null;
            if (o === who) {
              const c = arrow();
              if (c) ven.arrow = { p: c };
            }
            if (to && o === to) {
              // It got there, and the two of them are still going after the other one.
              hush();
              ven.arrow = null;
              q.phase = 'open';
              q.t = 0;
              q.of = C.follow;
              hole = C.hole;
              seen().tactic_beaten++;
              call('¡ENTRADA!', 'They followed the wrong one. Go!', 'good');
            } else if (q.t >= q.of || (o && o !== who)) stop(C.rest);
          } else if (q.t >= q.of) stop(C.rest);
        }
        ven.mark = on ? { p: who, scored, phase: q ? q.phase : 'watch', by: q ? q.two.slice() : glue ? [glue] : [], t: q ? q.t : 0, of: q ? q.of : 0 } : null;
      }

      // Their three, while you have it.
      function follow(p, dt) {
        const o = has();
        const g = m.goal(1);
        const side = () => {
          const d = hyp(g.x - who.x, g.cy - who.y) || 1;
          return { x: who.x + ((g.x - who.x) / d) * C.tight, y: who.y + ((g.cy - who.y) / d) * C.tight };
        };
        if (q && q.two.includes(p)) {
          if (q.phase === 'lure' && o === who) {
            if (p === q.two[0]) return false; // their ordinary chaser
            run(p, who.x + who.vx * 0.2, who.y + who.vy * 0.2, dist(p, who) > 60);
            tackle(p, who, dt, C.tackle);
            return true;
          }
          const s = side(); // the ball has gone. They have not noticed
          run(p, s.x, s.y + (p === q.two[0] ? -18 : 18), true);
          return true;
        }
        if (p === glue && o !== who) {
          const s = side();
          run(p, s.x, s.y, dist(p, who) > 90);
          return true;
        }
        // The ball still needs somebody, when the one it would be is busy.
        if (glue && m.teams[1].chaser === glue && o && o !== who) {
          const rest = squad(m, 1).filter((c) => c !== glue && !(q && q.two.includes(c)));
          if (p !== nearest(rest, o.x, o.y)) return false;
          run(p, o.x + o.vx * 0.2, o.y + o.vy * 0.2, dist(p, o) > 60);
          tackle(p, o, dt, 1);
          return true;
        }
        return false;
      }

      // Yours: somewhere to pass to while the two are busy.
      function support(p) {
        const mates = squad(m, 0).filter((c) => c !== who && helper(c)).sort((a, c) => c.x - a.x);
        const i = mates.indexOf(p);
        if (i < 0) return false;
        const up = who.y < H / 2;
        if (i === 0) run(p, clamp(who.x + 190, W * 0.45, W * 0.84), up ? H * 0.72 : H * 0.28, true);
        else run(p, clamp(who.x + 20, W * 0.3, W * 0.7), up ? H * 0.8 : H * 0.2, true);
        return true;
      }

      return {
        tick,
        reset,
        control: nothing,
        heard(p, what) {
          if (p.team === 1 && (what === 'steal' || what === 'block' || what === 'save')) hole = 0;
          if (p.team === 0 && what === 'save') {
            saves++;
            got('save');
          }
        },
        passed(p, c) {
          to = q && q.phase === 'lure' && p === who && c && c.team === 0 && c.role !== 'gk' ? c : null;
        },
        through: () => hole > 0 && m.ball.lastTeam === 0,
        scored(team, k) {
          if (team !== 0 || !k || k.team !== 0 || k.role === 'gk') return;
          const changed = !scored || k !== who;
          who = k;
          scored = true;
          rest = Math.max(rest, 1);
          if (changed) call('¡A TI TE VIERON!', 'They will follow ' + k.name + ' now', 'tip');
        },
        steer(p, dt) {
          const b = m.ball;
          if (!who || !fit(who) || b.owner === p || b.passTo === p) return false;
          const o = has();
          const ours = (o && o.team === 0) || (!b.owner && b.passTo && b.passTo.team === 0);
          if (!ours) return false;
          if (p.team === 1) return follow(p, dt);
          return !!q && q.phase === 'lure' && o === who && helper(p) && support(p);
        },
        carry(p, dt) {
          if (!q || q.phase !== 'lure' || p !== who || !helper(p) || !knows(q)) return false;
          if (q.react === undefined) q.react = 0.35 + Math.random() * 1.1;
          if ((q.react -= dt) > 0) return false;
          const c = ven.arrow && ven.arrow.p;
          if (!c) return false;
          m.pass(p, c);
          return true;
        },
        pace: () => 1,
        star() {
          const o = m.ball.owner;
          if (scored && !ven.got.relay && (q || o === who)) return 'relay';
          return o && o.team === 1 && o.x < W * 0.42 ? 'save' : '';
        },
      };
    }

    // ============================================================ the waterfall
    function salto() {
      const C = T.salto;
      const her = m.players.find((p) => p.team === 1 && p.look.legend) || null;
      const pace = ven.coach ? C.coachPace : C.pace;
      const wind = ven.coach ? C.coachWind : C.wind;
      const open = ven.coach ? C.coachGap : C.gap;
      const near = ven.coach ? C.coachNear : C.near;
      const calm = ven.coach ? C.coachRest : C.rest;
      const had = new Set(); // who of theirs has had it
      let q = fresh();
      let shot = null; // her shot on its way
      let gap = null;
      let rest = 0;

      function fresh() {
        return { holder: null, next: null, hold: 0, of: pace, wind: -1, aim: 0, idle: 0, full: false };
      }
      function empty() {
        had.clear();
        q = fresh();
        ven.seq = null;
      }
      function reset() {
        empty();
        shot = null;
        gap = null;
      }

      // You took it off them: the steps empty, and their runner is caught forward.
      function won(p) {
        const n = had.size;
        if (!n) return;
        hush();
        if (q.full) {
          seen().seq.cut++;
          got('cut');
        }
        const loser = q.holder;
        empty();
        rest = calm;
        if (n < 2) return;
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        const them = squad(m, 1).filter((o) => o !== loser);
        if (!them.length) return;
        const runner = them.reduce((a, o) => (o.x < a.x ? o : a));
        const far = runner.y < H / 2;
        gap = {
          runner, at: { x: clamp(Math.min(runner.x, W * 0.3), 80, W * 0.4), y: far ? H * 0.16 : H * 0.84 },
          x0: W * 0.45, x1: W * 0.96, y0: far ? 0 : H * 0.56, y1: far ? H * 0.44 : H, t: 0, of: open,
        };
        call('¡CONTRA!', 'Their side is open. Go!', 'good');
      }

      // The one who has not had it, with the most room.
      function pickNext(o) {
        let best = null;
        let bs = -1e9;
        for (const c of squad(m, 1)) {
          if (c === o || had.has(c)) continue;
          let room = 1e9;
          for (const e of squad(m, 0)) room = Math.min(room, dist(e, c));
          // She comes last when she can: one, two, Valeria.
          const s = Math.min(room, 200) + (clear(m, o, c) ? 80 : 0) - dist(o, c) * 0.1 - (c === her && had.size < 2 ? C.last : 0);
          if (s > bs) {
            bs = s;
            best = c;
          }
        }
        return best;
      }

      function take(p) {
        if (p.team !== 1 || p.role === 'gk') return;
        q.idle = 0;
        if (q.holder === p) return;
        q.holder = p;
        q.wind = -1;
        if (!had.has(p)) {
          had.add(p);
          gap = null;
          if (had.size === 2) {
            seen().seq.runs++;
            call('¡OJO!', 'Two passes. Get in the way', 'warn');
          } else if (had.size === 3) {
            seen().seq.full++;
            q.full = true;
          }
        }
        if (q.full) {
          q.next = p !== her && her && fit(her) ? her : null;
          q.of = q.hold = C.back;
        } else {
          q.next = pickNext(p);
          q.of = q.hold = pace;
        }
      }

      function line(p) {
        const g = m.goal(0);
        return { p, x0: p.x, y0: p.y, x1: g.x, y1: m.aimY(p, q.aim), k: clamp(q.wind / wind, 0, 1) };
      }

      function fire(p) {
        const b = m.ball;
        m.shoot(p, C.power, q.aim, ven.coach ? C.coachErr : C.err, false);
        // Low: up off the ground a little and no more.
        if (!b.fire && b.lob !== b.kickId) {
          const t = clamp((p.x - 0) / (hyp(b.vx, b.vy) || 1), 0.08, 0.85);
          b.vz = clamp((C.low - b.z + 0.5 * m.ballG() * t * t) / t, -250, 640);
        }
        seen().seq.shots++;
        shot = { kick: b.kickId, t: 0 };
        empty();
        rest = calm;
      }

      function tick(dt) {
        const o = has();
        if (rest > 0) rest -= dt;
        if (shot && ((shot.t += dt) > 2 || m.ball.kickId !== shot.kick)) shot = null;
        if (gap && ((gap.t += dt) >= gap.of || (o && o.team === 1))) gap = null;
        if (had.size) {
          if (o && o === q.holder) {
            q.idle = 0;
            if (q.wind >= 0) {
              q.wind += dt;
              if (q.wind >= wind) fire(o);
            } else q.hold = Math.max(0, q.hold - dt);
          } else {
            // Loose or in the air: she has not got it, so she is not winding up.
            q.wind = -1;
            if ((q.idle += dt) > C.lost) empty();
          }
        }
        if (q.next && !fit(q.next)) q.next = o && !q.full ? pickNext(o) : null;
        const seq = had.size || gap ? {
          n: had.size,
          next: had.size && q.wind < 0 && o === q.holder ? q.next : null,
          ring: had.size && q.of ? clamp(q.hold / q.of, 0, 1) : 0,
          shot: q.wind >= 0 && o === q.holder ? line(o) : null,
          gap: gap ? { y0: gap.y0, y1: gap.y1, x0: gap.x0, x1: gap.x1, t: gap.t, of: gap.of } : null,
        } : null;
        ven.seq = seq;
      }

      // Their man with it: keeps it, shows who is next, and goes on time.
      function link(p, dt) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        if (p !== q.holder) take(p);
        const g = m.goal(0);
        const foe = nearest(squad(m, 0), p.x, p.y);
        const nd = foe ? dist(foe, p) : 1e9;
        const dG = hyp(g.x - p.x, g.cy - p.y);
        if (q.wind >= 0) {
          p.ix = p.iy = 0;
          p.dir = p.faceX = -1;
          p.faceY = 0;
          return true;
        }
        if (dG < near && !q.full) return false; // on top of goal: just play
        if (q.full && (p === her || !her || !fit(her))) {
          if (dG < C.range) {
            const k = m.players.find((c) => c.team === 0 && c.role === 'gk');
            q.aim = (k && k.y > g.cy ? -1 : 1) * C.aim;
            q.wind = 0;
            p.ix = p.iy = 0;
            call('¡TAPA EL TIRO!', 'Block the shot', 'warn');
          } else run(p, g.x + 200, H / 2 + (p.y - H / 2) * 0.5, true);
          return true;
        }
        // Away from whoever is coming, and gently up the pitch.
        let vx = -0.35;
        let vy = (H / 2 - p.y) / H;
        for (const e of squad(m, 0)) {
          const d = dist(e, p) || 1;
          if (d > 130) continue;
          vx += ((p.x - e.x) / d) * ((130 - d) / 130) * 1.6;
          vy += ((p.y - e.y) / d) * ((130 - d) / 130) * 1.6;
        }
        if (p.x < 90) vx += 0.8;
        if (p.x > W - 90) vx -= 0.8;
        if (p.y < 60) vy += 0.9;
        if (p.y > H - 60) vy -= 0.9;
        const l = Math.max(1, hyp(vx, vy));
        p.ix = vx / l;
        p.iy = vy / l;
        p.sprint = nd < 70;
        // Over a slide, the way their carrier always would.
        if (foe && foe.state === 'slide' && nd < 64 && p.z <= 0 && Math.random() < 6 * dt && m.startTrick(p, p.ix, p.iy)) return true;
        if (q.next && (q.hold <= 0 || (q.hold < q.of * 0.55 && nd < 62))) m.pass(p, q.next);
        else if (!q.next && q.hold <= 0) {
          if (q.full && her && fit(her) && p !== her) q.next = her;
          else if (!(q.next = pickNext(p))) return false; // nobody left to add
        }
        return true;
      }

      // Where their two without it stand: apart, so a pass has to cross grass.
      function shape(p, o) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        const two = squad(m, 1).filter((c) => c !== o).sort((a, c) => a.y - c.y);
        const i = two.indexOf(p);
        if (i < 0) return false;
        const far = two.length > 1 ? i === 0 : o.y > H / 2;
        const x = p === her ? o.x + 110 : o.x - 140;
        run(p, clamp(x, W * 0.2, W * 0.86), far ? H * 0.2 : H * 0.8, false);
        p.sprint = p === q.next && q.full && dist(p, o) > 300;
        return true;
      }

      // Your own without the ball: one steps into the lane, or onto the shot.
      function guard(p, o, dt) {
        const b = m.ball;
        const two = squad(m, 0).filter(helper);
        if (two.length < 2 && q.wind < 0) return false;
        const chaser = nearest(two, o.x, o.y);
        const other = two.find((c) => c !== chaser);
        if (q.wind >= 0) {
          if (!knows(q)) return false;
          const s = line(o);
          if (p === chaser && dist(p, o) < 130) {
            run(p, o.x, o.y, true);
            tackle(p, o, dt, 2.2);
          } else {
            const dx = s.x1 - s.x0;
            const dy = s.y1 - s.y0;
            const k = clamp(((p.x - s.x0) * dx + (p.y - s.y0) * dy) / (dx * dx + dy * dy || 1), 0.1, 0.55);
            run(p, s.x0 + dx * k, s.y0 + dy * k, true);
          }
          return true;
        }
        if (p !== other || !q.next || had.size < 1 || !knows(q) || b.owner !== o) return false;
        run(p, o.x + (q.next.x - o.x) * 0.6, o.y + (q.next.y - o.y) * 0.6, true);
        return true;
      }

      // While their side is open nobody but the chaser goes into it.
      function caught(p) {
        const W = FS.PITCH.w;
        const H = FS.PITCH.h;
        if (p === gap.runner) {
          run(p, gap.at.x, gap.at.y, false);
          return true;
        }
        const o = has();
        const chaser = m.teams[1].chaser;
        if (p === chaser && o && dist(p, o) < 90) return false;
        const far = gap.y0 === 0;
        const b = m.ball;
        if (p === chaser) return false;
        run(p, clamp(b.x + 200, W * 0.5, W * 0.88), far ? H * 0.68 : H * 0.32, false);
        return true;
      }

      // Your own going down the open side.
      function counter(p, o) {
        const W = FS.PITCH.w;
        const mid = (gap.y0 + gap.y1) / 2;
        const mates = squad(m, 0).filter((c) => c !== o && helper(c));
        if (!mates.length || p !== mates.reduce((a, c) => (Math.abs(c.y - mid) < Math.abs(a.y - mid) ? c : a))) return false;
        run(p, clamp(o.x + 220, W * 0.55, W * 0.85), mid, true);
        return true;
      }

      return {
        tick,
        reset,
        control(p) {
          if (p.team === 0) won(p);
          else if (p.role === 'gk') empty();
          else if (!shot && rest <= 0) take(p);
        },
        heard(p, what) {
          if (p.team !== 0) return;
          if (what === 'save' && shot && m.ball.kickId === shot.kick) {
            seen().seq.saved++;
            shot = null;
          } else if (what === 'steal') won(p);
        },
        passed: nothing,
        through: () => !!gap && m.ball.lastTeam === 0,
        scored(team) {
          if (team === 1 && shot && m.ball.kickId === shot.kick) seen().seq.goals++;
        },
        steer(p, dt) {
          const b = m.ball;
          if (b.owner === p || b.passTo === p) return false;
          const o = has();
          if (p.team === 1) {
            if (gap) return caught(p);
            return had.size > 0 && !!o && o.team === 1 && shape(p, o);
          }
          if (!o || !helper(p)) return false;
          if (o.team === 1) return o === q.holder && guard(p, o, dt);
          return !!gap && counter(p, o);
        },
        carry(p, dt) {
          if (p.team === 1) return (rest <= 0 || had.size > 0) && !shot && link(p, dt);
          if (!helper(p)) return false;
          // The ball down the open side.
          if (gap) {
            const on = squad(m, 0).find((c) => c !== p && c.x > p.x + 60 && c.y >= gap.y0 && c.y <= gap.y1 && clear(m, p, c));
            if (on && knows(gap)) {
              m.pass(p, on);
              return true;
            }
          }
          // Looks for the one who has not had it: all three, then score.
          if (mine.size === 2) {
            const third = squad(m, 0).find((c) => !mine.has(c) && clear(m, p, c) && unmarked(m, c));
            if (p.venFor !== mine.size) {
              p.venFor = mine.size;
              p.venYes = Math.random() < T.wise;
            }
            if (third && p.venYes) {
              m.pass(p, third);
              return true;
            }
          }
          return false;
        },
        pace: () => 1,
        star() {
          if (gap) return 'trio';
          if (had.size >= 2) return 'cut';
          return mine.size >= 2 ? 'trio' : later();
        },
      };
    }

    return m;
  };
})();
