'use strict';
// Fight Soccer — the forwards' moves. So far: Becks. The curled pass is also the
// captain's BENDING CROSS (js/moves/captain.js).
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp, rand } = FS;
  const hyp = Math.hypot;

  // ---------------------------------------------------------------- the curled pass
  // Round one defender. bulge: how far out it goes. sp: slow enough to cut out.
  K.curl = function ({ bulge, sp, wind, shout }) {
    // The defender most in the way of a straight ball to him.
    function blocker(m, p, q) {
      let best = null;
      let bd = 90;
      for (const o of K.foes(m, p)) {
        const s = K.seg(o.x, o.y, p.x, p.y, q.x, q.y);
        if (s.t > 0.1 && s.t < 0.95 && s.d < bd) {
          bd = s.d;
          best = o;
        }
      }
      return best;
    }
    // The line from his feet to where the team-mate will be, bent away from the blocker.
    function track(m, p, plan) {
      const q = m.players[plan.to];
      const b = m.ball;
      const x1 = clamp(q.x + q.vx * 0.35, 14, K.W() - 14);
      const y1 = clamp(q.y + q.vy * 0.35, 14, K.H() - 14);
      const dx = x1 - b.x;
      const dy = y1 - b.y;
      const d = hyp(dx, dy) || 1;
      if (!plan.side) {
        const o = blocker(m, p, { x: x1, y: y1 });
        // Round the other side from him; with nobody there, through the middle of the pitch.
        plan.side = o ? (dx * (o.y - b.y) - dy * (o.x - b.x) > 0 ? -1 : 1) : (b.y + y1) / 2 > K.H() / 2 ? (dx > 0 ? -1 : 1) : dx > 0 ? 1 : -1;
      }
      const k = Math.min(bulge * 2, d * 0.9);
      Object.assign(plan, { x0: b.x, y0: b.y, x1, y1, cx: clamp((b.x + x1) / 2 - (dy / d) * k * plan.side, 10, K.W() - 10), cy: clamp((b.y + y1) / 2 + (dx / d) * k * plan.side, 10, K.H() - 10) });
    }
    return {
      wind,
      shout,
      sig: { when: 'ball' },
      can: (m, p) => (K.mates(m, p).length ? '' : 'Nobody to pass to'),
      aim(m, p, mx, my) {
        const q = m.passTarget(p, mx, my);
        return { to: m.players.indexOf(q), side: 0 };
      },
      track,
      fire(m, p, plan) {
        const q = m.players[plan.to];
        track(m, p, plan);
        const len = hyp(plan.cx - plan.x0, plan.cy - plan.y0) + hyp(plan.x1 - plan.cx, plan.y1 - plan.cy);
        const T = clamp(len / (sp * (p.perk.pass || 1)), 0.25, 1.5);
        K.release(m, p, q);
        m.mvBall = { t: 0, T, sp, kick: m.ball.kickId, x0: plan.x0, y0: plan.y0, cx: plan.cx, cy: plan.cy, x1: plan.x1, y1: plan.y1 };
        // The price: the one it is meant for has to set himself and wait for it.
        K.add(m, p, 'waiting', { dur: T + 0.3, to: plan.to, kick: m.ball.kickId, x: plan.x1, y: plan.y1, x0: plan.x0, y0: plan.y0, cx: plan.cx, cy: plan.cy });
      },
      // Worth it when the straight ball is shut and he is no worse placed.
      ai(m, p) {
        const g = m.goal(1 - p.team);
        for (const q of K.mates(m, p)) {
          const d = K.dist(p, q);
          if (d < 130 || d > 620 || hyp(g.x - q.x, g.cy - q.y) > hyp(g.x - p.x, g.cy - p.y) + 90) continue;
          if (!blocker(m, p, q)) continue;
          // The wind-up wants room: anyone near enough to slide will have it.
          if (K.foes(m, p).some((o) => K.dist(o, q) < 60 || K.dist(o, p) < 115)) continue;
          return { mx: (q.x - p.x) / d, my: (q.y - p.y) / d };
        }
        return null;
      },
    };
  };
  // The receiver, slowed while the ball is on its way.
  Mv.KINDS.waiting = {
    step(m, e, p) {
      const q = m.players[e.to];
      const b = m.ball;
      if (b.owner || b.kickId !== e.kick) {
        if (b.owner === q) m.mvNote(p, 'good');
        q.mvK = 0;
        q.mvDo = null;
        return false;
      }
      q.mvK = 0.4;
      // Nobody's to steer: he goes to the end of the curl and waits there.
      if (!m.seatOf(q)) {
        const d = hyp(e.x - q.x, e.y - q.y);
        const v = Math.min(110, d * 6);
        q.mvDo = d > 4 && hyp(b.x - q.x, b.y - q.y) > 60 ? { lock: true, vx: ((e.x - q.x) / d) * v, vy: ((e.y - q.y) / d) * v } : null;
      }
      return true;
    },
    end(m, e) {
      m.players[e.to].mvK = 0;
      m.players[e.to].mvDo = null;
    },
    // A defender who reads it gets to the far end.
    react(m, e, p, o) {
      if (o.team === p.team || e.t > 0.9 || K.near(K.foes(m, p), e.x, e.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x, e.y, true);
      return true;
    },
  };
  Mv.DEFS['becks.corner'] = K.curl({ bulge: 150, sp: 560, wind: 0.45, shout: 'ROUND THE CORNER!' });

  // ---------------------------------------------------------------- BACKSPIN
  // A high chip that drops short of the keeper and rolls back for a runner.
  const spot = (m, p, q) => {
    const d = K.dir(p);
    const x = d > 0 ? clamp(q.x + 190, 120, K.W() - 130) : clamp(q.x - 190, 130, K.W() - 120);
    return { x, y: clamp(q.y + (m.goal(1 - p.team).cy - q.y) * 0.35, 40, K.H() - 40) };
  };
  const RUSH = { beginner: 0.2, easy: 0.35, normal: 0.55, hard: 0.75 };
  Mv.DEFS['becks.backspin'] = {
    wind: 0.4,
    shout: 'BACKSPIN!',
    sig: { when: 'ball' },
    can: (m, p) => (K.mates(m, p).length ? '' : 'Nobody to run onto it'),
    aim(m, p, mx, my) {
      const d = K.dir(p);
      const q = K.stick(mx, my) ? m.passTarget(p, mx, my) : K.mates(m, p).reduce((a, c) => ((c.x - a.x) * d > 0 ? c : a));
      return { to: m.players.indexOf(q) };
    },
    track(m, p, plan) {
      Object.assign(plan, spot(m, p, m.players[plan.to]));
    },
    fire(m, p, plan) {
      const q = m.players[plan.to];
      const T = 1.1;
      K.release(m, p, q);
      m.ball.z = Math.max(m.ball.z, 4);
      K.loft(m, plan.x, plan.y, T);
      K.drop(m, p, { x: plan.x, y: plan.y, T, back: 60, damp: 0.08 });
      // Their keeper reads it and comes: the chip's great enemy.
      const k = K.keeper(m, 1 - p.team);
      const g = m.goal(1 - p.team);
      if (k && Math.abs(plan.x - g.x) < 230 && Math.random() < RUSH[K.skill(m, k.team)]) K.add(m, k, 'rush', { dur: T + 0.6, x: plan.x, y: plan.y });
      if (!m.seatOf(q)) K.add(m, q, 'run', { dur: T + 0.3, x: plan.x, y: plan.y, kick: m.ball.kickId });
    },
    ai(m, p) {
      const d = K.dir(p);
      const g = m.goal(1 - p.team);
      const k = K.keeper(m, 1 - p.team);
      for (const q of K.mates(m, p)) {
        const to = spot(m, p, q);
        if (hyp(g.x - to.x, g.cy - to.y) > 440 || (to.x - p.x) * d < 80 || (k && K.dist(k, to) < 90)) continue;
        if (K.foes(m, p).some((o) => K.dist(o, to) < 60)) continue;
        const l = K.dist(p, q) || 1;
        return { mx: (q.x - p.x) / l, my: (q.y - p.y) / l };
      }
      return null;
    },
  };
  // A computer player told to run to a spot: a backspin's runner, a keeper coming out.
  const goer = {
    step(m, e, p) {
      if (m.ball.owner || (e.kick !== undefined && m.ball.kickId !== e.kick)) return false;
      const d = hyp(e.x - p.x, e.y - p.y);
      const v = Math.min(p.role === 'gk' ? 260 : 250, d * 8);
      p.mvDo = d > 4 ? { lock: true, vx: ((e.x - p.x) / d) * v, vy: ((e.y - p.y) / d) * v } : { lock: true, vx: 0, vy: 0 };
      return true;
    },
    end(m, e, p) {
      p.mvDo = null;
    },
  };
  Mv.KINDS.run = goer;
  Mv.KINDS.rush = goer;

  // ---------------------------------------------------------------- SATELLITE KICK
  // A long wind-up anyone can see, then the deepest curl there is.
  function orbit(m, p, my) {
    const g = m.goal(1 - p.team);
    const b = m.ball;
    const side = K.side(m, p, my);
    const ty = g.cy + side * (g.y1 - g.cy) * 0.55;
    const sp = 870 * (p.sig.speed || 1);
    const dx = g.x - b.x;
    const t = clamp(hyp(dx, ty - b.y) / sp, 0.25, 1.1);
    // It swings out by bow * t / 4: no further than the wall leaves room for.
    let out = side;
    const room = (s) => (s > 0 ? K.H() - 24 - Math.max(b.y, ty) : Math.min(b.y, ty) - 24);
    if (room(out) < 90 && room(-out) > room(out)) out = -out;
    const bow = out * Math.max(0, Math.min(1100, (room(out) * 4) / t));
    return { x0: b.x, y0: b.y, x1: g.x, y1: ty, cx: (b.x + g.x) / 2, cy: (b.y + ty) / 2 + (bow * t) / 2, t, bow };
  }
  Mv.DEFS['becks.satellite'] = {
    wind: 1.3,
    pose: 'wind',
    shout: 'COUNTDOWN…',
    sig: { when: 'ball' },
    variant: ['speed', 'keep'],
    can(m, p) {
      const g = m.goal(1 - p.team);
      return hyp(g.x - p.x, g.cy - p.y) > 720 ? 'Too far from goal' : '';
    },
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      Object.assign(plan, orbit(m, p, plan.my));
    },
    fire(m, p, plan) {
      const q = orbit(m, p, plan.my);
      const b = m.ball;
      const hT = rand(24, 56);
      b.vx = (q.x1 - b.x) / q.t;
      b.vy = (q.y1 - b.y) / q.t + q.bow;
      b.vz = clamp((hT - b.z + 0.5 * m.ballG() * q.t * q.t) / q.t, -600, 640);
      K.shot(m, p, false);
      b.curve = { id: b.kickId, a: (-2 * q.bow) / q.t, steer: false };
      m.say('LIFT OFF! 🛰️', p.x, p.y, 150, '#7fe9ff', 40);
      m.slow = Math.max(m.slow, 0.25);
    },
    // Only with time on the ball: anyone close will have it off him.
    ai(m, p) {
      const g = m.goal(1 - p.team);
      const d = hyp(g.x - p.x, g.cy - p.y);
      return d < 640 && d > 190 && !K.foes(m, p).some((o) => K.dist(o, p) < 105) ? { mx: 0, my: 0 } : null;
    },
  };
})();
