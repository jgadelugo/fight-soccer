'use strict';
// Fight Soccer — World Tour, Venezuela: watches one match and says what happened in
// it, for the stars. docs/legends/venezuela-interface.md, Facts. It only looks: every
// wrapper calls the real method and draws no random numbers, so a watched match is
// the same match as an unwatched one. What only the rules can know (a press beaten,
// a sequence cut) they write into m.venSeen themselves.
(function () {
  const FS = window.FS;
  const T = (FS.VenezuelaTrack = {});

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
      // written by js/chapters/venezuela-rules.js
      through: false, escapes: 0, tactic_runs: 0, tactic_beaten: 0,
      seq: { runs: 0, full: 0, cut: 0, shots: 0, saved: 0, goals: 0 },
    });
    const reset = () => {
      seen.side = -1;
      seen.had.clear();
    };
    const theirs = (p) => {
      if (seen.side === p.team) return;
      seen.side = p.team;
      seen.had.clear();
    };
    const had = (p) => {
      theirs(p);
      if (p.role !== 'gk') seen.had.add(p);
    };

    wrap(m, 'give', (real) => function (p) {
      if (!this.pens) had(p);
      seen.kick = null; // somebody has it under control: that kick is over
      return real.apply(this, arguments);
    });

    // A tackle, a block or a save by the other side ends a possession too.
    wrap(m, 'credit', (real) => function (p, what) {
      if (p && !this.pens && (what === 'steal' || what === 'block' || what === 'save')) theirs(p);
      return real.apply(this, arguments);
    });

    wrap(m, 'shoot', (real) => function (p, power, aim, err, strike) {
      if (!this.pens) had(p); // a volley is a touch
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
      const through = team === 0 && !own && seen.through;
      const out = real.apply(this, arguments);
      // The tally has heard of it by now.
      const line = this.tally && this.tally.goals[this.tally.goals.length - 1];
      seen.goals.push({
        team, own, by: idOf(k), assist: !own && line && line.assist ? line.assist : '', clock,
        special: !own && !!this.goalInfo.star, chip: !!kick && kick.chip, green: !!kick && kick.green,
        trio, tactic: through,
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
      seq: Object.assign({}, s.seq),
    };
  };
})();
