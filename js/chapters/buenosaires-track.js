'use strict';
// Fight Soccer — Chapter 2: watches one match and says what happened in it, for
// the stars. docs/legends/buenos-aires.md. It only looks: every wrapper calls
// the real method and draws no random numbers, so a watched match is the same
// match as an unwatched one.
(function () {
  const FS = window.FS;
  const T = (FS.BueTrack = {});

  // Who a player is, the way Facts names them.
  const idOf = (p) => (!p ? '' : p.look.legend ? 'captain' : p.look.id);

  // Wraps a method on this one match. It keeps whatever is there already, so the
  // chapter's rules can wrap the same ones before or after.
  function wrap(m, name, make) {
    const real = m[name];
    m[name] = make(real);
  }

  T.watch = function (m, plan) {
    if (m.bueSeen) return;
    const wants = (plan && plan.rules && plan.rules.short && plan.rules.short.you) || 0;
    const seen = (m.bueSeen = {
      goals: [], fights: [], punches: 0, slides: 0, trailed: 0,
      kick: null, // the last shot: { id, team, strike, green }
      starter: null, back: false, // who began in the bin, and whether he is out
    });

    wrap(m, 'shoot', (real) => function (p, power, aim, err, strike) {
      // Judged before the kick, the way shoot() judges it.
      const zone = this.zone(p);
      const at = FS.clamp(power, 0, 1);
      const green = !strike && at >= zone.lo && at <= zone.hi;
      const how = !strike ? '' : p.z > 18 ? 'bicycle' : 'volley';
      const out = real.apply(this, arguments);
      seen.kick = { id: this.ball.kickId, team: p.team, strike: how, green };
      return out;
    });

    // Once somebody has the ball under control, that kick is over, though the
    // ball keeps its number until the next one.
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
      const short = this.players.some((p) => p.team === 0 && p.state === 'bin');
      const start = !!seen.starter && !seen.back && seen.starter.state === 'bin';
      const clock = Math.max(0, Math.round(this.clock));
      const out = real.apply(this, arguments);
      seen.goals.push({
        team, own, by: idOf(k),
        special: !own && !!this.goalInfo.star, // the game's own word on it: the big show
        strike: kick ? kick.strike : '', green: !!kick && kick.green,
        short, start, clock,
      });
      seen.trailed = Math.max(seen.trailed, this.score[1] - this.score[0]);
      return out;
    });

    wrap(m, 'decideFight', (real) => function () {
      const f = this.fight;
      const out = real.apply(this, arguments);
      if (!this.pens && f && f.winner) {
        const mine = f.a.team === 0 ? f.a : f.d;
        const theirs = mine === f.a ? f.d : f.a;
        seen.fights.push({ won: f.winner.team === 0, you: idOf(mine), foe: idOf(theirs), byYou: f.a.team === 0 });
      }
      return out;
    });

    // Only a person's punches: team-mates on the computer swing on their own.
    wrap(m, 'startPunch', (real) => function (p) {
      if (p.team === 0 && !this.pens && this.seatOf(p)) seen.punches++;
      return real.apply(this, arguments);
    });

    wrap(m, 'slideCheck', (real) => function (p) {
      const had = this.stats[p.team].steals;
      const out = real.apply(this, arguments);
      if (p.team === 0 && !this.pens && this.stats[0].steals > had) seen.slides++;
      return out;
    });

    // The one who starts short: the first of yours sent off for exactly that long
    // (no card and no fight uses the same time).
    wrap(m, 'bin', (real) => function (p, secs) {
      if (!seen.starter && wants && p.team === 0 && secs === wants) seen.starter = p;
      return real.apply(this, arguments);
    });
    wrap(m, 'unbin', (real) => function (p) {
      if (p === seen.starter) seen.back = true;
      return real.apply(this, arguments);
    });
  };

  // Plain JSON, all of it fresh.
  T.facts = function (m) {
    const seen = m.bueSeen;
    if (!seen) return null;
    const mine = m.stats[0]; // after a shootout these are the match's own again
    return {
      v: 1,
      attempt: m.career || '',
      score: m.score.slice(),
      pens: m.pens ? m.pens.n.slice() : null,
      winner: m.winner,
      goals: seen.goals.map((g) => Object.assign({}, g)),
      fights: seen.fights.map((f) => Object.assign({}, f)),
      punches: seen.punches,
      slides: seen.slides,
      reds: mine.red,
      yellows: mine.yellow,
      trailed: seen.trailed,
      conceded: m.score[1],
      wall: (m.bue && m.bue.wall) || 0,
    };
  };
})();
