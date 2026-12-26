'use strict';
// Fight Soccer — the Legend Tour: how each crew plays, and what one match is
// remembered for. docs/legends/legend-tour.md. Everything is wrapped onto that one
// match. Nobody gets quicker, stronger or more accurate: they only choose
// differently, and each choice can be seen and beaten.
(function () {
  const FS = window.FS;
  const R = (FS.TourRules = {});
  const hyp = Math.hypot;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Rio. edge: how far up you must be, as part of the pitch, before they come out.
  // lag: seconds the wall takes to slide after the ball. A pass that goes `wide` or
  // more across the pitch leaves them standing for `stuck` seconds.
  const WALL = { front: 0.66, back: 0.82, edge: 0.44, lag: 1.2, squeeze: 0.55, wide: 230, stuck: 0.8, gap: 4 };
  // Street Kings: how much more often than usual they punch and slide. Pass while
  // they close in (within `close`) and they run on for `fooled` seconds.
  const KINGS = { punch: 1.6, tackle: 1.2, close: 160, fooled: 0.8 };
  // The final. recover: seconds it takes them to get home after losing the ball.
  const PUSH = { fwd: 0.2, def: 0.4, recover: 3, gap: 14 };
  const CHEER = 7; // Paris: meter points for defending
  const COUNTER = 4; // seconds after winning the ball that a goal is a counter
  Object.assign(R, { WALL, KINGS, PUSH, CHEER });

  function after(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      const out = real.apply(this, a);
      fn.apply(this, a);
      return out;
    };
  }
  function before(m, name, fn) {
    const real = m[name];
    m[name] = function (...a) {
      fn.apply(this, a);
      return real.apply(this, a);
    };
  }
  const banner = (m, txt, color, dur) => (m.banner = { txt, color, t: 0, dur, team: 1 });

  // Their player thinks with somebody else as the one who goes for the ball.
  function chasing(m, ai, p, dt, chaser) {
    const team = m.teams[1];
    const was = team.chaser;
    team.chaser = chaser;
    ai.call(m, p, dt);
    team.chaser = was;
  }

  // Wrong-footed: each of them runs on to a spot, or stands where he is, and cannot
  // think of anything else until the time is up.
  function wrongFoot(m) {
    const off = new Map();
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      const q = off.get(p);
      if (!q || this.time >= q.until || this.ball.owner === p) return ai.call(this, p, dt);
      if (q.spot) this.moveTo(p, q.spot.x, q.spot.y, true);
      else p.ix = p.iy = 0;
      return undefined;
    };
    return (players, secs, spot) => players.forEach((p) => off.set(p, { until: m.time + secs, spot }));
  }
  const outfield = (m) => m.players.filter((p) => p.team === 1 && p.role !== 'gk' && p.state === 'free');

  // ---------------------------------------------------------------- Rio: the wall
  function wall(m) {
    let lag = FS.PITCH.h / 2;
    const home = m.homeTarget;
    m.homeTarget = function (p, has) {
      const t = home.call(this, p, has);
      if (p.team !== 1 || has) return t;
      // Their goal is on the right.
      t.x = FS.PITCH.w * (p.role === 'def' ? WALL.back : WALL.front);
      t.y = clamp(lag + (t.y - FS.PITCH.h / 2) * WALL.squeeze, 30, FS.PITCH.h - 30);
      return t;
    };
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      const o = this.ball.owner;
      // Nobody comes out to meet you: they wait.
      if (p.team === 1 && o && o.team === 0 && o.x < FS.PITCH.w * WALL.edge) return chasing(this, ai, p, dt, null);
      return ai.call(this, p, dt);
    };
    after(m, 'update', (dt) => (lag += (m.ball.y - lag) * Math.min(1, dt / WALL.lag)));
    const stick = wrongFoot(m);
    let last = -99;
    after(m, 'pass', (p, to) => {
      if (p.team !== 0 || !to || Math.abs(to.y - p.y) < WALL.wide || m.time - last < WALL.gap) return;
      last = m.time;
      stick(outfield(m), WALL.stuck, null);
      m.say('WRONG SIDE!', m.ball.x, m.ball.y, 150, '#6dfc9a', 28);
    });
  }

  // ---------------------------------------------------------------- Street Kings: in pairs
  // The nearest of theirs to the ball who is not the one chasing already.
  function second(m) {
    const first = m.teams[1].chaser;
    let best = null;
    let near = 1e9;
    for (const p of m.players) {
      if (p.team !== 1 || p === first || p.role === 'gk' || p.state !== 'free' || p.frozen > 0) continue;
      const d = hyp(m.ball.x - p.x, m.ball.y - p.y);
      if (d < near) {
        near = d;
        best = p;
      }
    }
    return best;
  }
  function pairs(m) {
    m.diff = Object.assign({}, m.diff, { punch: m.diff.punch * KINGS.punch, tackle: m.diff.tackle * KINGS.tackle });
    const ai = m.aiOutfield;
    m.aiOutfield = function (p, dt) {
      const o = this.ball.owner;
      if (p.team === 1 && o && o.team === 0 && o.role !== 'gk' && p === second(this)) return chasing(this, ai, p, dt, p);
      return ai.call(this, p, dt);
    };
    const fool = wrongFoot(m);
    after(m, 'pass', (p, to) => {
      if (p.team !== 0 || !to) return;
      const rushing = outfield(m).filter((q) => hyp(q.x - p.x, q.y - p.y) < KINGS.close);
      if (!rushing.length) return;
      fool(rushing, KINGS.fooled, { x: p.x, y: p.y });
      if (rushing.length > 1) m.say('BOTH FOOLED!', p.x, p.y, 150, '#6dfc9a', 28);
    });
  }

  // ---------------------------------------------------------------- Paris: the crowd
  // The meter is Paris's own. On top of it, winning the ball back gets a cheer.
  function crowd(m, rule) {
    if (!FS.ParisFlair) return;
    FS.ParisFlair.start(m, rule);
    if (FS.ParisHud) m.paint = FS.ParisHud;
    after(m, 'credit', (p, what) => {
      if (!p || p.team !== 0 || m.pens || (what !== 'steal' && what !== 'save' && what !== 'block')) return;
      const S = m.par.flair[0];
      if (S.ovation) return;
      // Not all the way: the next fine thing with the ball brings the house down.
      S.v = Math.max(S.v, Math.min(99, S.v + CHEER));
      S.total += CHEER;
      m.say('NICE DEFENDING! +' + CHEER, p.x, p.y, 150, '#19e6c8', 26);
    });
  }

  // ---------------------------------------------------------------- the final: all forward
  function push(m) {
    let lost = -99; // when they last lost the ball
    let had = false;
    let told = -99;
    const home = m.homeTarget;
    m.homeTarget = function (p, has) {
      const t = home.call(this, p, has);
      if (p.team !== 1) return t;
      // They attack to the left.
      const up = FS.PITCH.w * (p.role === 'def' ? PUSH.def : PUSH.fwd);
      if (has) t.x = up;
      else if (this.time - lost < PUSH.recover) t.x = up + (t.x - up) * ((this.time - lost) / PUSH.recover);
      return t;
    };
    after(m, 'update', () => {
      const o = m.ball.owner;
      if (!o) return;
      if (o.team === 0 && had) {
        lost = m.time;
        if (m.phase === 'play' && !m.pens && !m.banner && m.time - told > PUSH.gap) {
          told = m.time;
          banner(m, 'THEY ARE ALL UP FRONT! PASS IT LONG!', '#6dfc9a', 2.2);
        }
      }
      had = o.team === 1;
    });
  }

  // ---------------------------------------------------------------- what happened
  // Only looks: a watched match is the same match as an unwatched one.
  function watch(m) {
    const seen = (m.tourSeen = { punches: 0, counters: 0, won: -99, last: 0 });
    before(m, 'startPunch', (p) => p.team === 0 && seen.punches++);
    before(m, 'give', (p) => {
      if (p.team === 0 && seen.last === 1) seen.won = m.time;
      seen.last = p.team;
    });
    before(m, 'scoreGoal', (side) => {
      if (!m.pens && side === 1 && m.time - seen.won <= COUNTER) seen.counters++;
    });
    after(m, 'kickoff', () => {
      seen.won = -99;
      seen.last = 0;
    });
  }
  // Plain JSON, once m.done.
  R.facts = function (m) {
    const seen = m.tourSeen;
    if (!seen) return null;
    const t = m.tally || { goals: [], cards: [] };
    return {
      v: 1,
      attempt: m.career || '',
      conceded: m.score[1],
      margin: m.score[0] - m.score[1],
      punches: seen.punches,
      reds: t.cards.filter((c) => c.team === 0 && c.red).length,
      assisted: t.goals.filter((g) => g.team === 0 && g.assist && !g.own).length,
      first: t.goals.length > 0 && t.goals[0].team === 0,
      counters: seen.counters,
      ovations: m.par && m.par.flair[0] ? m.par.flair[0].ovations : 0,
    };
  };

  // ---------------------------------------------------------------- the match
  const INTRO = {
    wall: ['THE WALL: a long pass to the other side fools them!', '#ff6a1f'],
    pairs: ['TWO AT ONCE: pass as they rush you, and they run past!', '#c79bff'],
    crowd: ['PARIS IS WATCHING: mix it up, and defend well!', '#ff7ad9'],
    push: ['ALL FORWARD: win the ball and pass it long!', '#ffd60a'],
  };
  R.apply = function (m, plan) {
    const rules = (plan && plan.rules) || {};
    watch(m); // first, so it sees what the rules do
    if (rules.wall) wall(m);
    if (rules.pairs) pairs(m);
    if (rules.crowd) crowd(m, rules.crowd);
    if (rules.push) push(m);
    // Help for somebody who keeps losing the final: a head start on the star meter.
    if (rules.help) m.meter = [Math.max(m.meter[0], 0.5), m.meter[1]];
    for (const [key, [txt, color]] of Object.entries(INTRO)) if (rules[key]) banner(m, txt, color, 3.4);
    return m;
  };
})();
