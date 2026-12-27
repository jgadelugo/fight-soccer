'use strict';
// Fight Soccer — World Tour, Venezuela: watches one match and says what happened in
// it, for the stars. docs/legends/venezuela-interface.md, Facts. It only looks: every
// wrapper calls the real method and draws no random numbers, so a watched match is
// the same match as an unwatched one. What only the rules can know (a press beaten,
// a sequence cut) they write into m.venSeen themselves.
(function () {
  const FS = window.FS;
  const T = (FS.VenezuelaTrack = {});

  // How far across the pitch a pass has to go to be a cross-field one: from a wing to the middle.
  T.ACROSS = 170;
  // How many presses to come out of with the ball, for the lake's star.
  T.KEEPS = 3;
  // And for the stars that once was enough for, which was in nearly every match: their
  // tactic beaten, his special saved or blocked, a save by your keeper.
  T.NEEDS = { beat: 3, block: 3, save: 4 };
  // How much of the pitch from a touchline is that wing.
  T.WING = 0.3;
  // The rooftop's last seconds on the clock.
  T.LATE = 15;

  // Who a player is, the way Facts names them.
  const idOf = (p) => (!p ? '' : p.look.legend ? 'captain' : p.look.id);

  function wrap(m, name, make) {
    m[name] = make(m[name]);
  }

  T.watch = function (m, plan) {
    if (m.venSeen) return;
    const rule = (plan && plan.rules && plan.rules.ven) || {};
    const seen = (m.venSeen = {
      kind: rule.kind || '', tactic: rule.tactic || null, coach: !!rule.coach,
      goals: [], kick: null,
      // the outfielders of one side who have had it since it last changed hands
      side: -1, had: new Set(),
      // the wings the ball has been on in that time
      far: false, near: false,
      // the pass on its way, and the last one that arrived
      pass: null, feed: null,
      // written by js/chapters/venezuela-rules.js
      photo: { taken: 0, rushed: 0, saved: 0, blocked: 0, goals: 0 },
      // saves by your keeper, and who of yours scored last
      saves: 0, scorer: '',
      through: false, quick: false, kept: 0, escapes: 0, tactic_runs: 0, tactic_beaten: 0,
      seq: { runs: 0, full: 0, cut: 0, shots: 0, saved: 0, goals: 0 },
    });
    const reset = () => {
      seen.pass = seen.feed = null;
      seen.side = -1;
      seen.had.clear();
      seen.far = seen.near = false;
    };
    const theirs = (p) => {
      if (seen.side === p.team) return;
      seen.side = p.team;
      seen.had.clear();
      seen.far = seen.near = false;
    };
    const had = (p) => {
      theirs(p);
      if (p.role !== 'gk') seen.had.add(p);
      wing(p);
    };
    const wing = (p) => {
      if (p.y < FS.PITCH.h * T.WING) seen.far = true;
      if (p.y > FS.PITCH.h * (1 - T.WING)) seen.near = true;
    };

    // It reaches somebody, at his feet or on the volley. from: whose pass it was, across: how far over.
    const arrive = (p, b) => {
      const q = seen.pass;
      if (q && q.kick === b.kickId && p === q.from) return;
      if (q && q.kick === b.kickId && p.team === q.from.team) seen.feed = { from: q.from, to: p, across: Math.abs(p.y - q.y) };
      else if (seen.feed && seen.feed.to !== p) seen.feed = null;
      seen.pass = null;
    };

    wrap(m, 'pass', (real) => function (p) {
      const y = p.y;
      if (!this.pens && seen.side === p.team) wing(p); // where it was carried to
      const out = real.apply(this, arguments);
      if (!this.pens) seen.pass = p.role === 'gk' ? null : { from: p, y, kick: this.ball.kickId };
      return out;
    });

    wrap(m, 'give', (real) => function (p) {
      if (!this.pens) {
        had(p);
        arrive(p, this.ball);
      }
      seen.kick = null; // somebody has it under control: that kick is over
      return real.apply(this, arguments);
    });

    // A tackle, a block or a save by the other side ends a possession too.
    wrap(m, 'credit', (real) => function (p, what) {
      if (p && !this.pens && (what === 'steal' || what === 'block' || what === 'save')) theirs(p);
      if (p && !this.pens && what === 'save' && p.team === 0) seen.saves++;
      return real.apply(this, arguments);
    });

    wrap(m, 'shoot', (real) => function (p, power, aim, err, strike) {
      if (!this.pens) {
        had(p); // a volley is a touch
        arrive(p, this.ball);
      }
      const zone = this.zone(p);
      const at = FS.clamp(power, 0, 1);
      const green = !strike && at >= zone.lo && at <= zone.hi;
      const out = real.apply(this, arguments);
      seen.kick = { id: this.ball.kickId, team: p.team, green, chip: this.ball.lob === this.ball.kickId };
      return out;
    });

    for (const name of ['kickoff', 'startBreak']) {
      wrap(m, name, (real) => function () {
        reset(); // before: kickoff() gives the ball to whoever takes it
        return real.apply(this, arguments);
      });
    }
    wrap(m, 'startFight', (real) => function () {
      const was = this.fight;
      const out = real.apply(this, arguments);
      if (this.fight && this.fight !== was) reset();
      return out;
    });

    wrap(m, 'scoreGoal', (real) => function (side) {
      if (this.pens) return real.apply(this, arguments); // the shootout never counts
      const b = this.ball;
      const team = 1 - side;
      let k = b.lastKicker;
      // Straight in from a tackle: the tackler scored it, as scoreGoal has it.
      if (k && k.team !== team && b.lastTeam === team && b.robber) k = b.robber;
      const own = !!k && k.team !== team;
      const kick = seen.kick && seen.kick.id === b.kickId && !b.owner && !own && seen.kick.team === team ? seen.kick : null;
      const clock = Math.max(0, Math.round(this.clock));
      const trio = !own && seen.side === team && seen.had.size >= 3;
      const both = !own && seen.side === team && seen.far && seen.near;
      const through = team === 0 && !own && seen.through;
      const quick = team === 0 && !own && seen.quick;
      const feed = !own && seen.feed && seen.feed.to === k ? seen.feed : null;
      const out = real.apply(this, arguments);
      // The tally has heard of it by now.
      const line = this.tally && this.tally.goals[this.tally.goals.length - 1];
      const passer = !own && line && line.assist ? this.players.find((p) => p.team === team && idOf(p) === line.assist) : null;
      const assist = !own && line && line.assist ? line.assist : '';
      // Set up by whoever had scored your last one.
      const relay = team === 0 && !!assist && assist === seen.scorer;
      if (team === 0 && !own) seen.scorer = idOf(k);
      seen.goals.push({
        team, own, by: idOf(k), assist, clock,
        special: !own && !!this.goalInfo.star, chip: !!kick && kick.chip, green: !!kick && kick.green,
        trio, tactic: through, quick, switch: both, relay, late: team === 0 && !own && this.clock <= T.LATE,
        cross: !!passer && !!feed && feed.from === passer && feed.across >= T.ACROSS,
        // The one who plays at the back, or anybody who is a defender by trade.
        def: !!passer && (passer.role === 'def' || (passer.role !== 'gk' && passer.look.pos === 'def')),
      });
      reset();
      return out;
    });
  };

  // Plain JSON, all of it fresh.
  T.facts = function (m) {
    const s = m.venSeen;
    if (!s) return null;
    return {
      v: 1,
      attempt: m.career || '',
      score: m.score.slice(),
      pens: m.pens ? m.pens.n.slice() : null,
      winner: m.winner,
      conceded: m.score[1],
      kind: s.kind, tactic: s.tactic, coach: s.coach,
      goals: s.goals.map((g) => Object.assign({}, g)),
      escapes: s.escapes,
      tactic_runs: s.tactic_runs,
      tactic_beaten: s.tactic_beaten,
      kept: s.kept,
      saves: s.saves,
      photo: Object.assign({}, s.photo),
      seq: Object.assign({}, s.seq),
    };
  };
})();
