'use strict';
// Fight Soccer — Chapter 3: watches one match and says what happened in it, for
// the stars and the judges. docs/legends/paris.md. It only looks: every wrapper
// calls the real method and draws no random numbers, so a watched match is the
// same match as an unwatched one.
(function () {
  const FS = window.FS;
  const T = (FS.ParisTrack = {});

  // Who a player is, the way Facts names them.
  const idOf = (p) => (!p ? '' : p.look.legend ? 'captain' : p.look.id);

  function wrap(m, name, make) {
    m[name] = make(m[name]);
  }

  T.watch = function (m) {
    if (m.parSeen) return;
    const seen = (m.parSeen = { goals: [], trailed: 0, kick: null });

    wrap(m, 'shoot', (real) => function (p, power, aim, err, strike) {
      // Judged before the kick, the way shoot() judges it.
      const zone = this.zone(p);
      const at = FS.clamp(power, 0, 1);
      const green = !strike && at >= zone.lo && at <= zone.hi;
      const how = !strike ? '' : p.z > 18 ? 'bicycle' : 'volley';
      const out = real.apply(this, arguments);
      seen.kick = { id: this.ball.kickId, team: p.team, strike: how, green, chip: this.ball.lob === this.ball.kickId };
      return out;
    });

    // Once somebody has the ball under control, that kick is over.
    wrap(m, 'give', (real) => function () {
      seen.kick = null;
      return real.apply(this, arguments);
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
      const out = real.apply(this, arguments);
      // The flair and the tally have both heard of it by now.
      const q = this.par && this.par.goal && this.par.goal.time === this.time && this.par.goal.team === team ? this.par.goal : null;
      const line = this.tally && this.tally.goals[this.tally.goals.length - 1];
      const flag = (name) => !!q && !own && !!q[name];
      seen.goals.push({
        team, own, by: idOf(k), assist: !own && line && line.assist ? line.assist : '', clock,
        special: !own && !!this.goalInfo.star, // the game's own word on it: the big show
        strike: kick ? kick.strike : '', chip: !!kick && kick.chip, green: !!kick && kick.green,
        trick: flag('trick'), chain: flag('chain'), lit: flag('lit'), ovation: flag('ovation'), chicken: flag('chicken'),
        mark: q && !own && team === 0 ? q.mark : 0,
      });
      seen.trailed = Math.max(seen.trailed, this.score[1] - this.score[0]);
      return out;
    });
  };

  // Plain JSON, all of it fresh.
  T.facts = function (m) {
    const seen = m.parSeen;
    if (!seen) return null;
    const s = m.par || {};
    const flair = s.flair || [null, null];
    const you = flair[0];
    const moves = you ? Object.keys(you.moves).map((id) => ({ id, n: you.moves[id].n, pts: Math.round(you.moves[id].pts) })) : [];
    return {
      v: 1,
      attempt: m.career || '',
      score: m.score.slice(),
      pens: m.pens ? m.pens.n.slice() : null,
      winner: m.winner,
      conceded: m.score[1],
      trailed: seen.trailed,
      goals: seen.goals.map((g) => Object.assign({}, g)),
      style: [0, 1].map((t) => (flair[t] ? Math.round(flair[t].total) : 0)),
      rank: you ? you.rank : 0,
      ovations: you ? you.ovations : 0,
      wants: you ? you.wants : 0,
      moves: moves.sort((a, b) => b.pts - a.pts || (a.id < b.id ? -1 : 1)),
      dodges: s.dodges || 0,
      mobbed: s.mobbed || 0,
      pecked: s.pecked || 0,
      duos: FS.ParisChem ? FS.ParisChem.fired(m) : 0,
    };
  };
})();
