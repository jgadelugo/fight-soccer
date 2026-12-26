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
        if (hyp(g.x - to.x, g.cy - to.y) > 540 || (to.x - p.x) * d < 40 || (k && K.dist(k, to) < 60)) continue;
        if (K.foes(m, p).some((o) => K.dist(o, to) < 45)) continue;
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
      return d < 700 && d > 160 && !K.foes(m, p).some((o) => K.dist(o, p) - Math.max(0, ((p.x - o.x) * o.vx + (p.y - o.y) * o.vy) / (K.dist(o, p) || 1)) * 0.6 < 110) ? { mx: 0, my: 0 } : null;
    },
  };
})();

// ---------------------------------------------------------------- O Rei, El Diez, La Pulga
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp } = FS;
  const hyp = Math.hypot;
  const goalOf = (m, p) => m.goal(1 - p.team);
  const goalDist = (m, p) => hyp(goalOf(m, p).x - p.x, goalOf(m, p).cy - p.y);
  // The nearest opponent in front of him, within r.
  const ahead = (m, p, r) => {
    const o = K.near(K.foes(m, p).filter((q) => (q.x - p.x) * K.dir(p) > -12), p.x, p.y);
    return o && K.dist(o, p) < r ? o : null;
  };
  const stop = {
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
    },
  };
  // Quick feet for a moment afterwards.
  const burst = (m, p, v, dur) => K.add(m, p, 'burst', { dur, v });
  Mv.KINDS.burst = {
    step(m, e, p) {
      p.mvK = e.v;
      return true;
    },
    end(m, e, p) {
      p.mvK = 0;
    },
  };

  // ---------------------------------------------------------------- O Rei
  // ROYAL VOLLEY: up early to meet it. Miss, and he lands in a heap.
  function meet(m, p) {
    const b = m.ball;
    if (b.owner || hyp(b.x - p.x, b.y - p.y) < 34) return null;
    for (let t = 0.2; t <= 0.8; t += 0.05) {
      const x = b.x + b.vx * t;
      const y = b.y + b.vy * t;
      const z = Math.max(0, b.z + b.vz * t - 0.5 * m.ballG() * t * t);
      if (z < 170 && x > 0 && x < K.W() && y > 0 && y < K.H() && hyp(x - p.x, y - p.y) < 330 * t + 26) return { x, y, t };
    }
    return null;
  }
  Mv.DEFS['rei.royal'] = {
    shout: 'ROYAL VOLLEY!',
    sig: { when: 'any' },
    can: (m, p) => (goalDist(m, p) > 820 ? 'Too far from goal' : meet(m, p) ? '' : 'No cross coming'),
    aim: meet,
    fire(m, p, q) {
      K.add(m, p, 'volley', { own: true, dur: q.t + 0.9, x: q.x, y: q.y, at: q.t, hit: false });
      p.mvPose = 'royal';
      p.mvDo = { lock: true, vx: (q.x - p.x) / q.t, vy: (q.y - p.y) / q.t };
      p.vz = Math.min(560, (m.gP * q.t) / 1.2);
      p.z = 1;
      FS.Audio.sfx('jump');
    },
    ai(m, p) {
      return meet(m, p) ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.volley = {
    step(m, e, p) {
      if (p.state !== 'free' && !(e.hit && p.state === 'kick')) return false;
      const b = m.ball;
      if (!e.hit && !b.owner && b.z < 180 && hyp(b.x - p.x, b.y - p.y) < 50) {
        e.hit = true;
        m.shoot(p, 0.9, K.side(m, p, 0) * 0.8, 8, true);
        m.markSpecial(p);
        m.mvNote(p, 'shot', { kick: b.kickId });
        m.mvNote(p, 'good');
        m.puff('star', b.x, b.y, b.z, 14, '#ffd60a');
        m.shake = Math.max(m.shake, 9);
        return false;
      }
      if (e.t < e.at + 0.15) return true;
      // Nothing there: down, and slow to get up.
      p.mvPose = 'flop';
      p.mvDo = { lock: true, vx: 0, vy: 0 };
      return true;
    },
    end: stop.end,
    react(m, e, p, o) {
      // Get there before him.
      if (o.team === p.team || e.hit || K.near(K.foes(m, p), e.x, e.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x, e.y, true);
      return true;
    },
  };

  // CROWN FLICK: up and over one man, down for a team-mate.
  const blocker = (m, p, q) => K.foes(m, p).find((o) => {
    const s = K.seg(o.x, o.y, p.x, p.y, q.x, q.y);
    return s.d < 60 && s.t > 0.08 && s.t < 0.75;
  });
  Mv.DEFS['rei.crown'] = {
    wind: 0.25,
    shout: 'A CROWN FOR YOU!',
    sig: { when: 'ball' },
    can: (m, p) => (K.mates(m, p).some((q) => K.dist(p, q) > 90) ? '' : 'Nobody to flick it to'),
    aim(m, p, mx, my) {
      let q = m.passTarget(p, mx, my);
      if (K.dist(p, q) < 90) q = K.mates(m, p).find((o) => K.dist(p, o) >= 90);
      return { to: m.players.indexOf(q) };
    },
    track(m, p, plan) {
      const q = m.players[plan.to];
      Object.assign(plan, { x0: m.ball.x, y0: m.ball.y, x: clamp(q.x + q.vx * 0.5 + K.dir(p) * 26, 20, K.W() - 20), y: clamp(q.y + q.vy * 0.5, 20, K.H() - 20) });
    },
    fire(m, p, plan) {
      this.track(m, p, plan);
      const q = m.players[plan.to];
      const T = 0.85;
      K.release(m, p, q);
      m.ball.z = 30;
      K.loft(m, plan.x, plan.y, T);
      K.drop(m, p, { x: plan.x, y: plan.y, T, damp: 0.2, x0: plan.x0, y0: plan.y0, crown: true });
      if (!m.seatOf(q)) K.add(m, q, 'run', { dur: T + 0.2, x: plan.x, y: plan.y, kick: m.ball.kickId });
      burst(m, p, 1.2, 1);
    },
    ai(m, p) {
      for (const q of K.mates(m, p)) {
        const d = K.dist(p, q);
        const better = hyp(goalOf(m, p).x - q.x, goalOf(m, p).cy - q.y) < goalDist(m, p) - 60;
        if (d < 100 || d > 460 || (!blocker(m, p, q) && !better) || K.foes(m, p).some((o) => K.dist(o, q) < 50 || K.dist(o, p) < 36)) continue;
        if (hyp(goalOf(m, p).x - q.x, goalOf(m, p).cy - q.y) > goalDist(m, p) + 120) continue;
        return { mx: (q.x - p.x) / d, my: (q.y - p.y) / d };
      }
      return null;
    },
  };

  // SOLAR BICYCLE: up he hangs, the sun behind him, and everyone sees the line.
  Mv.DEFS['rei.solar'] = {
    wind: 0.95,
    pose: 'hang',
    shout: 'HERE COMES THE SUN!',
    variant: ['speed', 'keep'],
    sig: { when: 'ball' },
    can: (m, p) => (goalDist(m, p) > 640 ? 'Too far from goal' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      const g = goalOf(m, p);
      Object.assign(plan, { x0: p.x, y0: p.y, x1: g.x, y1: g.cy + K.side(m, p, plan.my) * 68 });
    },
    fire(m, p, plan) {
      this.track(m, p, plan);
      m.ball.z = 55;
      const T = K.launch(m, p, plan.x1, plan.y1, 1150, 46, true);
      K.add(m, p, 'flight', { dur: T + 0.15, x0: plan.x0, y0: plan.y0, x1: plan.x1, y1: plan.y1, kick: m.ball.kickId, sun: true });
      p.vz = 260;
      p.z = 1;
      m.shake = 16;
      m.puff('fire', p.x, p.y, 90, 24, '#ffb02e');
      FS.Audio.sfx('boom');
    },
    ai(m, p) {
      const d = goalDist(m, p);
      return d < 600 && d > 140 && !K.foes(m, p).some((o) => K.dist(o, p) < 60) ? { mx: 0, my: 0 } : null;
    },
  };

  // ---------------------------------------------------------------- El Diez
  // SNEAKY SWITCH: a swing at nothing, and the heel sends it back.
  const behind = (m, p) => K.mates(m, p).filter((q) => (p.x - q.x) * K.dir(p) > 30 && K.dist(p, q) < 520).sort((a, b) => K.dist(a, p) - K.dist(b, p))[0] || null;
  Mv.DEFS['diez.switch'] = {
    wind: 0.3,
    shout: 'SHOOTING!',
    sig: { when: 'ball' },
    can: (m, p) => (behind(m, p) ? '' : 'Nobody behind him'),
    aim: (m, p) => ({ to: m.players.indexOf(behind(m, p)) }),
    fire(m, p, plan) {
      const q = m.players[plan.to];
      // Everybody in front bites on the shot that never comes.
      for (const o of K.foes(m, p)) {
        if ((o.x - p.x) * K.dir(p) < -10 || K.dist(o, p) > 140) continue;
        o.dizzy = Math.max(o.dizzy, 0.55);
        m.puff('star', o.x, o.y, 84, 3, '#ffe94a');
      }
      K.release(m, p, q);
      const b = m.ball;
      const d = hyp(q.x - b.x, q.y - b.y) || 1;
      b.vx = ((q.x - b.x) / d) * 560;
      b.vy = ((q.y - b.y) / d) * 560;
      b.vz = 0;
      m.say('HEEL!', p.x, p.y, 120, '#ffffff', 32);
      K.add(m, p, 'heel', { dur: 0.6, x: p.x, y: p.y, x1: q.x, y1: q.y });
      burst(m, p, 1.35, 1.1);
      m.mvNote(p, 'good');
      m.mvNote(p, 'feat:skill');
    },
    ai(m, p) {
      return behind(m, p) && ahead(m, p, 110) ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.heel = { step: () => true };

  // STREET LAWYER: an arm across him and the ball is past. Now and then: FWEEP.
  const RISK = 0.18;
  Mv.DEFS['diez.lawyer'] = {
    shout: 'OBJECTION!',
    wind: 0.25,
    sig: { when: 'ball', risk: RISK },
    can: (m, p) => (ahead(m, p, 100) ? '' : 'Nobody close enough to argue with'),
    aim(m, p, mx, my) {
      const o = ahead(m, p, 100);
      const way = Math.abs(my) > 0.3 ? Math.sign(my) : o.y > p.y ? -1 : 1;
      return { who: m.players.indexOf(o), way };
    },
    fire(m, p, plan) {
      const o = m.players[plan.who];
      const b = m.ball;
      o.dizzy = Math.max(o.dizzy, 0.45);
      o.noBallT = 0.7;
      b.owner = null; b.shot = false; b.passTo = p; b.passAt = m.time; b.curve = null;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      b.vx = K.dir(p) * 330;
      b.vy = plan.way * 130;
      b.vz = 90;
      p.noBallT = 0.2;
      K.add(m, p, 'law', { dur: 1, who: plan.who, way: plan.way, judged: false });
      burst(m, p, 1.45, 1);
      m.mvNote(p, 'feat:skill');
      FS.Audio.sfx('whoosh');
    },
    ai: (m, p) => (ahead(m, p, 90) ? { mx: 0, my: 0 } : null),
  };
  Mv.KINDS.law = {
    step(m, e, p) {
      const o = m.players[e.who];
      if (!e.judged && e.t > 0.35) {
        e.judged = true;
        if (Math.random() < RISK && o.state !== 'bin') {
          // Against him: their ball.
          o.noBallT = 0;
          m.give(o);
          p.dizzy = 0.6;
          m.say('FWEEP! FOUL!', p.x, p.y, 130, '#ffe100', 34);
          FS.Audio.sfx('whistle');
          return false;
        }
      }
      if (e.t > 0.9 && m.ball.owner === p) m.mvNote(p, 'good');
      return true;
    },
  };

  // DIVINE LOB: up into the clouds and down under the bar. The keeper who stays
  // back has it, and the referee may not care for the hand in it.
  Mv.DEFS['diez.divine'] = {
    wind: 0.45,
    pose: 'hang',
    shout: 'LOOK UP!',
    variant: ['speed', 'safe', 'keep'],
    sig: { when: 'ball', risk: 0.15 },
    can: (m, p) => (goalDist(m, p) > 620 ? 'Too far from goal' : goalDist(m, p) < 150 ? 'Too close to lob' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      const g = goalOf(m, p);
      Object.assign(plan, { x0: m.ball.x, y0: m.ball.y, x: g.x - K.dir(p) * 14, y: g.cy + K.side(m, p, plan.my) * 56 });
    },
    fire(m, p, plan) {
      this.track(m, p, plan);
      const b = m.ball;
      const T = 1.55 / (p.sig.speed || 1);
      b.z = 70;
      b.vx = (plan.x - b.x) / T;
      b.vy = (plan.y - b.y) / T;
      b.vz = (40 - b.z + 0.5 * m.ballG() * T * T) / T;
      K.shot(m, p, false);
      b.lob = b.kickId;
      K.add(m, p, 'divine', { dur: T + 0.1, T, x: plan.x, y: plan.y, kick: b.kickId });
      p.vz = 420;
      p.z = 1;
      if (!p.sig.safe && Math.random() < p.sig.risk) m.sawHand(p);
    },
    ai(m, p) {
      const g = goalOf(m, p);
      const k = K.keeper(m, 1 - p.team);
      const d = goalDist(m, p);
      if (d > 580 || d < 170 || K.foes(m, p).some((o) => K.dist(o, p) < 70)) return null;
      return !k || Math.abs(k.x - g.x) > 24 || d < 420 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.divine = { step: (m, e) => m.ball.kickId === e.kick && !m.ball.owner };

  // ---------------------------------------------------------------- La Pulga
  // NUTMEG TUNNEL: through his legs, and loose on the far side.
  Mv.DEFS['pulga.nutmeg'] = {
    shout: 'NUTMEG!',
    wind: 0.25,
    sig: { when: 'ball' },
    can: (m, p) => (ahead(m, p, 100) ? '' : 'No legs close enough'),
    aim: (m, p) => ({ who: m.players.indexOf(ahead(m, p, 100)) }),
    fire(m, p, plan) {
      const o = m.players[plan.who];
      const b = m.ball;
      const l = K.dist(o, p) || 1;
      const x = clamp(o.x + ((o.x - p.x) / l) * 85, 14, K.W() - 14);
      const y = clamp(o.y + ((o.y - p.y) / l) * 85, 14, K.H() - 14);
      const T = 0.3;
      o.noBallT = 0.6;
      o.dizzy = Math.max(o.dizzy, 0.6);
      b.owner = null; b.shot = false; b.passTo = p; b.passAt = m.time; b.curve = null;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      b.z = 0;
      b.vx = (x - b.x) / T;
      b.vy = (y - b.y) / T;
      b.vz = 0;
      p.noBallT = 0.15;
      K.add(m, p, 'meg', { dur: 1.1, T, x, y, x0: b.x, y0: b.y, ox: o.x, oy: o.y, kick: b.kickId, slowed: false });
      burst(m, p, 1.4, 1);
      m.mvNote(p, 'feat:skill');
      FS.Audio.sfx('whoosh');
    },
    ai(m, p) {
      const o = ahead(m, p, 90);
      return o && K.foes(m, p).filter((q) => K.dist(q, p) < 200).length < 2 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.meg = {
    step(m, e, p) {
      const b = m.ball;
      if (b.kickId !== e.kick || b.owner) {
        if (b.owner === p) m.mvNote(p, 'good');
        return false;
      }
      if (!e.slowed && e.t >= e.T) {
        e.slowed = true;
        b.vx *= 0.2;
        b.vy *= 0.2;
      }
      return true;
    },
  };

  // STOP ON A DIME: brakes. The man sliding in goes by, and then he has to start again.
  const coming = (m, p) => K.foes(m, p).find((o) => {
    const d = K.dist(o, p) || 1;
    const speed = (o.vx * (p.x - o.x) + o.vy * (p.y - o.y)) / d;
    return (o.state === 'slide' && d < 150 && speed > 0) || (d < 80 && speed > 90);
  });
  Mv.DEFS['pulga.dime'] = {
    shout: 'SCREECH!',
    sig: { when: 'ball' },
    can: (m, p) => (coming(m, p) ? '' : 'Nobody is diving in'),
    fire(m, p) {
      K.add(m, p, 'dime', { own: true, dur: 0.55, passed: [] });
      p.mvPose = 'dime';
      p.mvDo = { lock: true, vx: 0, vy: 0 };
      p.vx = p.vy = 0;
      m.puff('dust', p.x, p.y, 0, 10, '#ffffff');
      m.mvNote(p, 'feat:skill');
      FS.Audio.sfx('whoosh');
    },
    ai: (m, p) => (coming(m, p) ? { mx: 0, my: 0 } : null),
  };
  Mv.KINDS.dime = {
    step(m, e, p) {
      if (p.state !== 'free' || m.ball.owner !== p) return false;
      // Whoever came running cannot stop as fast as he did.
      for (const o of K.foes(m, p)) {
        const i = m.players.indexOf(o);
        if (e.passed.includes(i) || o.state !== 'free' || K.dist(o, p) > 90 || hyp(o.vx, o.vy) < 90) continue;
        e.passed = e.passed.concat([i]);
        o.dizzy = Math.max(o.dizzy, 0.55);
        o.vx *= 1.4;
        o.vy *= 1.4;
        m.mvNote(p, 'good');
        m.say('WHOA!', o.x, o.y, 100, '#ffffff', 28);
      }
      return true;
    },
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
      burst(m, p, 0.6, 0.9); // the price: he has to get going again
    },
  };

  // FIREFLY SLALOM: little lit-up cuts, each of them wrong-footing one man once.
  Mv.DEFS['pulga.firefly'] = {
    shout: 'FIREFLIES!',
    variant: ['time', 'boost'],
    sig: { when: 'ball', time: 4, boost: 1.2 },
    can: () => '',
    fire(m, p) {
      K.add(m, p, 'firefly', { own: true, dur: p.sig.time, trail: [], cut: [], next: 0, side: 1 });
    },
    ai: (m, p) => (ahead(m, p, 170) ? { mx: 0, my: 0 } : null),
  };
  Mv.KINDS.firefly = {
    step(m, e, p) {
      if (m.ball.owner !== p || p.state !== 'free') return false;
      p.mvK = p.sig.boost;
      if (e.t >= e.next) {
        e.next = e.t + 0.12;
        e.trail = e.trail.concat([{ x: p.x, y: p.y, born: e.t }]).slice(-14);
      }
      for (const o of K.foes(m, p)) {
        const i = m.players.indexOf(o);
        if (e.cut.includes(i) || o.state !== 'free' || K.dist(o, p) > 68) continue;
        e.cut = e.cut.concat([i]);
        o.dizzy = Math.max(o.dizzy, 0.5);
        e.side = o.y > p.y ? -1 : 1;
        p.y = clamp(p.y + e.side * 26, 8, K.H() - 8);
        m.say('CUT!', p.x, p.y, 110, '#d8ff5a', 26);
        m.puff('spark', p.x, p.y, 30, 10, '#d8ff5a');
        m.mvNote(p, 'good');
        m.mvNote(p, 'feat:skill');
      }
      return true;
    },
    end(m, e, p) {
      p.mvK = 0;
    },
    // Stand in his way rather than chase his boots.
    react(m, e, p, o) {
      if (o.team === p.team || m.teams[o.team].chaser !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, p.x + K.dir(p) * 90, p.y, true);
      return true;
    },
  };
})();
