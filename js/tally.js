'use strict';
// Fight Soccer — who did what in one career match. docs/legends/chapter-interface.md, Report.
// It only listens: the match calls credit() as it goes and plays out the same.
(function () {
  const FS = window.FS;
  const T = (FS.Tally = {});
  const COUNTS = ['goals', 'assists', 'own', 'shots', 'saves', 'steals', 'blocks', 'fights', 'lost', 'skills', 'specials', 'specialGoals', 'green', 'greenGoals', 'chips', 'volleys', 'items', 'touches', 'yellow', 'red', 'hurt'];
  const ASSIST = 5; // seconds a pass still counts for the goal
  const LATE = 10; // seconds from the end
  const EDGE = 4; // what winning is worth towards player of the match
  // What credit() calls a thing, and the count it adds to.
  const SIMPLE = { save: 'saves', steal: 'steals', block: 'blocks', skill: 'skills', special: 'specials', item: 'items', hurt: 'hurt' };
  // The moves that are a bicycle kick. Otherwise it is a first-time strike with both feet
  // off the ground, which is when the game shouts BICICLETA: a volley is not one.
  const BICI = ['rei.rei', 'rei.solar'];
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // Seconds played. A golden goal comes with the clock stopped.
  function played(m) {
    if (m.period !== 1 && m.period !== 2) return m.duration - m.clock;
    const part = (m.duration * FS.Match.ET.part) / 2;
    return m.duration + m.period * part - m.clock;
  }

  T.watch = function (m) {
    const lines = m.players.map((p, i) => {
      const line = { key: p.look.legend ? 'captain' : p.look.id, team: p.team, place: i % 4, pos: p.look.pos || p.role, legend: !!p.look.legend, winner: 0 };
      for (const k of COUNTS) line[k] = 0;
      return line;
    });
    const start = m.score.slice(); // a fixture may begin with goals on the board
    const s = (m.tally = { lines, start, goals: [], fights: [], cards: [], trailed: Math.max(0, start[1] - start[0]), led: Math.max(0, start[0] - start[1]) });
    const line = (p) => lines[m.players.indexOf(p)];
    let holder = null; // who had it last
    let feeder = null; // the team-mate it came to him from, and when
    let shot = null; // the latest shot, to know how a goal was struck

    function control(p) {
      if (holder === p) return;
      feeder = holder && holder.team === p.team ? { p: holder, at: m.time } : null;
      holder = p;
    }
    // from kicked it last: he had it, even if nothing said so at the time.
    function take(p, from) {
      if (from && from !== p) control(from);
      control(p);
    }

    function goal(p, info) {
      const a = feeder && holder === p && !info.own && feeder.p !== p && feeder.p.team === p.team && m.time - feeder.at <= ASSIST ? feeder.p : null;
      const hit = shot && shot.p === p && shot.kick === m.ball.kickId && !info.own ? shot : null;
      const me = line(p);
      if (info.own) me.own++;
      else {
        me.goals++;
        if (info.star) me.specialGoals++;
        if (hit && hit.green) me.greenGoals++;
      }
      if (a) line(a).assists++;
      const diff = m.score[0] - m.score[1];
      s.led = Math.max(s.led, diff);
      s.trailed = Math.max(s.trailed, -diff);
      s.goals.push({
        team: info.team, key: me.key, assist: a ? line(a).key : null, own: !!info.own, clock: played(m), special: !!info.star,
        green: !!(hit && hit.green), chip: !!(hit && hit.chip), volley: !!(hit && hit.volley), bici: !!(hit && hit.bici), score: m.score.slice(),
      });
      holder = feeder = shot = null;
    }

    m.credit = function (p, what, info) {
      // The shootout is not part of anybody's numbers.
      if (!p || m.pens) return;
      const me = line(p);
      if (!me) return;
      if (own(SIMPLE, what)) me[SIMPLE[what]]++;
      else if (what === 'touch') {
        // Set down for a kick-off: nobody earned that one.
        if (m.phase !== 'play') {
          holder = p;
          feeder = null;
          return;
        }
        me.touches++;
        take(p, info);
      } else if (what === 'shot') {
        const q = info || {};
        take(p, q.from);
        me.shots++;
        if (q.sweet) me.green++;
        if (q.chip) me.chips++;
        if (q.strike) me.volleys++;
        // An ordinary shot is counted before the ball has left, a special after.
        shot = { p, kick: m.ball.kickId + (q.special ? 0 : 1), green: !!q.sweet, chip: !!q.chip, volley: !!q.strike, bici: q.special ? BICI.includes(p.mv && p.mv.id) : !!q.strike && !!q.air };
      } else if (what === 'goal') goal(p, info || {});
      else if (what === 'fight') {
        me.fights++;
        const foe = info && line(info);
        if (foe) foe.lost++;
        s.fights.push({ team: p.team, key: me.key, foe: foe ? foe.key : '', clock: played(m) });
      } else if (what === 'card') {
        // One card shown. A second yellow counts as a yellow and a red, as in the match numbers.
        const red = !!(info && info.red);
        me.yellow++;
        if (red) me.red++;
        s.cards.push({ team: p.team, key: me.key, red, clock: played(m) });
      }
    };
  };

  // How good a match he had, whatever his job: the same points that earn XP.
  function points(q, m) {
    const clean = m.score[1 - q.team] === 0;
    const did = FS.CareerGrowth.worth(q, q.pos, clean).reduce((a, w) => a + w.n, 0);
    return did + (m.winner === q.team ? EDGE : 0) - q.own * 4 - q.red * 3;
  }

  T.report = function (m) {
    const s = m && m.tally;
    if (!s) return null;
    const players = s.lines.map((q) => Object.assign({}, q));
    const team = [0, 1].map((t) => COUNTS.reduce((o, k) => ((o[k] = players.reduce((a, q) => a + (q.team === t ? q[k] : 0), 0)), o), {}));
    const score = m.score.slice();
    const winner = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
    // The goal that decided it: the one that took the winners past what the others ended with.
    let late = false;
    if (winner >= 0) {
      const need = score[1 - winner] + 1 - s.start[winner];
      const g = need > 0 ? s.goals.filter((q) => q.team === winner)[need - 1] : null;
      if (g && g.clock >= m.duration - LATE) {
        late = true;
        const scorer = !g.own && players.find((q) => q.team === winner && q.key === g.key);
        if (scorer) scorer.winner = 1;
      }
    }
    const best = players.reduce((a, q) => {
      const d = points(q, m) - points(a, m);
      return d > 0 || (d === 0 && q.goals > a.goals) ? q : a;
    });
    const won = m.winner === 0;
    return {
      v: 1, score, pens: m.pens ? m.pens.n.slice() : null, won, team, players,
      goals: s.goals.map((q) => Object.assign({}, q, { score: q.score.slice() })),
      fights: s.fights.map((q) => Object.assign({}, q)),
      cards: s.cards.map((q) => Object.assign({}, q)),
      trailed: s.trailed, led: s.led, comeback: won && s.trailed > 0, late, clean: score[1] === 0,
      potm: { team: best.team, key: best.key },
    };
  };
})();
