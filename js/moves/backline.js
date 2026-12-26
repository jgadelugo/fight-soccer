'use strict';
// Fight Soccer — the rest of the defenders' moves. After captain.js: they build on
// its guard, wall shot and leap.
// ---------------------------------------------------------------- Il Capitano, Hombre Bala, Tarzán, Juancho, Caroloca
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp } = FS;
  const hyp = Math.hypot;
  const goalOf = (m, p) => m.goal(1 - p.team);
  const goalDist = (m, p, o) => hyp(goalOf(m, p).x - (o || p).x, goalOf(m, p).cy - (o || p).y);
  const still = {
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
    },
  };
  const variant = (d, evos) => Object.assign(d, { variant: evos });

  // ---------------------------------------------------------------- Il Capitano
  Mv.DEFS['capitano.lockdown'] = K.guard({ r: 56, time: 3, reach: 300, shout: 'LOCKED!' });
  Mv.DEFS['capitano.sweep'] = K.charge({ wind: 0.4, run: 0.42, sp: 500, skid: 0.6, knock: 0.8, shout: 'MIND YOUR ANKLES!', sweep: true });
  Mv.DEFS['capitano.rampart'] = variant(K.charge({ wind: 0.55, run: 0.85, sp: 620, skid: 1.25, knock: 1, shout: 'LAST RAMPART!', wall: true }), ['wide', 'keep']);

  // ---------------------------------------------------------------- Hombre Bala
  Mv.DEFS['bala.ricochet'] = K.bank({ sp: 1150, wind: 0.5, far: 700, shout: 'FIRE THE CANNON!' });

  // FUSE BALL: it dawdles, fizzing, and then it goes.
  const FUSE = 0.8;
  Mv.DEFS['bala.fuse'] = {
    wind: 0.3,
    shout: 'LIGHT IT!',
    sig: { when: 'ball' },
    can: (m, p) => (goalDist(m, p) > 700 ? 'Too far from goal' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      const g = goalOf(m, p);
      Object.assign(plan, { x0: m.ball.x, y0: m.ball.y, x1: g.x, y1: g.cy + K.side(m, p, plan.my) * 66 });
    },
    fire(m, p, plan) {
      this.track(m, p, plan);
      const b = m.ball;
      const d = hyp(plan.x1 - b.x, plan.y1 - b.y) || 1;
      // Slow along the floor: anyone in the way can have it.
      const v = Math.min(300, (d * 0.65) / FUSE);
      b.vx = ((plan.x1 - b.x) / d) * v;
      b.vy = ((plan.y1 - b.y) / d) * v;
      b.vz = 0;
      K.shot(m, p, true);
      K.add(m, p, 'fuse', { dur: FUSE + 1.4, burst: FUSE, kick: b.kickId, x1: plan.x1, y1: plan.y1, gone: false });
    },
    ai(m, p) {
      const d = goalDist(m, p);
      return d < 700 && d > 120 && !K.foes(m, p).some((o) => K.dist(o, p) < 55) ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.fuse = {
    step(m, e, p) {
      const b = m.ball;
      if (b.kickId !== e.kick || b.owner || (!e.gone && b.vx * (e.x1 - b.x) < 0)) return false; // knocked back: the fuse is out
      if (!e.gone) {
        m.puff('spark', b.x, b.y, b.z + 16, 1, e.t % 0.2 < 0.1 ? '#ffd24a' : '#ff5a3c');
        if (e.t >= e.burst) {
          e.gone = true;
          const d = hyp(e.x1 - b.x, e.y1 - b.y) || 1;
          const sp = 1200 * (p.sig.speed || 1);
          b.vx = ((e.x1 - b.x) / d) * sp;
          b.vy = ((e.y1 - b.y) / d) * sp;
          b.vz = clamp((40 - b.z) * 3 + 0.5 * m.ballG() * (d / sp), 0, 500);
          b.shot = true;
          m.mvSoft = -1;
          m.say('BOOM!', b.x, b.y, 70, '#ff7a1f', 36);
          m.puff('fire', b.x, b.y, b.z, 18, '#ff7a1f');
          m.shake = Math.max(m.shake, 10);
          FS.Audio.sfx('boom');
        }
      }
      return true;
    },
    // While it dawdles, somebody gets to it.
    react(m, e, p, o) {
      if (e.gone || o.team === p.team || K.near(K.foes(m, p), m.ball.x, m.ball.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, m.ball.x + m.ball.vx * 0.2, m.ball.y + m.ball.vy * 0.2, true);
      return true;
    },
  };

  // CORKSCREW: out one way, back the other, in at the corner. Both turns are marked.
  const at = (e, u) => {
    const v = 1 - u;
    const c = (a, b, c2, d) => v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c2 + u * u * u * d;
    return { x: c(e.x0, e.ax, e.bx, e.x1), y: c(e.y0, e.ay, e.by, e.y1) };
  };
  function screw(m, p, my) {
    const g = goalOf(m, p);
    const b = m.ball;
    const side = K.side(m, p, my);
    const y1 = g.cy + side * 62;
    const dx = g.x - b.x;
    const swing = 190 * (p.sig.wide || 1);
    const y = (v) => clamp(v, 20, K.H() - 20);
    return { x0: b.x, y0: b.y, ax: b.x + dx * 0.33, ay: y(b.y - side * swing), bx: b.x + dx * 0.66, by: y(y1 + side * swing), x1: g.x, y1, T: clamp(hyp(dx, y1 - b.y) / (620 * (p.sig.speed || 1)), 0.4, 1.3) };
  }
  Mv.DEFS['bala.corkscrew'] = {
    wind: 0.55,
    shout: 'WIND IT UP!',
    variant: ['speed', 'wide', 'keep'],
    sig: { when: 'ball' },
    can: (m, p) => (goalDist(m, p) > 660 ? 'Too far from goal' : goalDist(m, p) < 170 ? 'Too close to wind up' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      Object.assign(plan, screw(m, p, plan.my));
    },
    fire(m, p, plan) {
      const q = screw(m, p, plan.my);
      K.shot(m, p, true);
      K.add(m, p, 'screw', Object.assign(q, { dur: q.T + 0.2, kick: m.ball.kickId, age: 0 }));
    },
    ai(m, p) {
      const d = goalDist(m, p);
      return d < 660 && d > 175 && !K.foes(m, p).some((o) => K.dist(o, p) < 55) ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.screw = {
    step: (m, e) => m.ball.kickId === e.kick && !m.ball.owner && m.ball.shot && e.age < e.T,
    ball(m, e, dt) {
      const b = m.ball;
      if (b.kickId !== e.kick || b.owner || !b.shot || e.age >= e.T) return;
      e.age += dt;
      const u = Math.min(1, e.age / e.T);
      const q = at(e, u);
      b.vx = (q.x - b.x) / dt;
      b.vy = (q.y - b.y) / dt;
      b.z = 14 + 22 * Math.abs(Math.sin(u * Math.PI * 3));
      b.vz = 0;
      // Off the end of it, straight on the way it was going.
      if (u >= 1) {
        const was = at(e, 0.97);
        const l = hyp(q.x - was.x, q.y - was.y) || 1;
        b.vx = ((q.x - was.x) / l) * 900;
        b.vy = ((q.y - was.y) / l) * 900;
      }
    },
  };

  // ---------------------------------------------------------------- Tarzán
  Mv.DEFS['tarzan.leap'] = K.leap({ far: 270, air: 0.66, rest: 0.65, catchR: 66, shout: 'AAAH-EE-AAH!', all: true });

  // JUNGLE CALL: a long thin shout, straight ahead.
  const CALL = { wind: 0.5, len: 430, half: 36, sp: 1100 };
  const lanePoint = (m, p, mx, my, lead) => {
    const s = K.stick(mx, my);
    if (s) return s;
    const b = m.ball;
    const o = b.owner && b.owner.team !== p.team ? b.owner : b;
    const x = o.x + (o.vx || 0) * lead - p.x;
    const y = o.y + (o.vy || 0) * lead - p.y;
    const l = hyp(x, y) || 1;
    return { x: x / l, y: y / l };
  };
  Mv.DEFS['tarzan.call'] = {
    shout: 'JUNGLE CALL!',
    sig: { when: 'def' },
    can(m, p) {
      const o = m.ball.owner;
      return o && o.team !== p.team && K.dist(o, p) < CALL.len ? '' : 'Nobody to shout at';
    },
    aim: (m, p, mx, my) => lanePoint(m, p, mx, my, CALL.wind),
    fire(m, p, v) {
      K.add(m, p, 'call', { own: true, dur: CALL.wind + CALL.len / CALL.sp + 0.35, wind: CALL.wind, sp: CALL.sp, len: CALL.len, half: CALL.half, x0: p.x, y0: p.y, dx: v.x, dy: v.y, hit: [] });
      p.mvPose = 'chest';
      p.mvDo = { lock: true, vx: 0, vy: 0 };
      p.dir = v.x >= 0 ? 1 : -1;
    },
    ai(m, p) {
      const o = m.ball.owner;
      if (!o || o.team === p.team || o.role === 'gk') return null;
      const d = K.dist(p, o);
      return d > 50 && d < CALL.len * 0.8 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.call = {
    step(m, e, p) {
      if (p.state !== 'free') return false;
      if (e.t < e.wind) return true;
      p.mvPose = 'shout';
      const front = Math.min(e.len, (e.t - e.wind) * e.sp);
      for (const o of K.foes(m, p)) {
        const i = m.players.indexOf(o);
        const a = (o.x - e.x0) * e.dx + (o.y - e.y0) * e.dy;
        const n = Math.abs(-(o.x - e.x0) * e.dy + (o.y - e.y0) * e.dx);
        if (e.hit.includes(i) || a < 10 || a > front || n > e.half || o.z > 60) continue;
        e.hit = e.hit.concat([i]);
        const had = m.ball.owner === o;
        if (K.knock(m, p, o, 0.9, e.dx * 220, e.dy * 220)) {
          m.mvNote(p, 'good');
          if (had) {
            m.stats[p.team].steals++;
            m.credit(p, 'steal');
          }
        }
      }
      return true;
    },
    end: still.end,
    react(m, e, p, o) {
      if (o.team === p.team || e.t < 0.18 || e.t > e.wind + 0.3) return false;
      const a = (o.x - e.x0) * e.dx + (o.y - e.y0) * e.dy;
      const n = -(o.x - e.x0) * e.dy + (o.y - e.y0) * e.dx;
      if (a < 0 || a > e.len || Math.abs(n) > e.half + 14 || !K.heeds(m, e, o)) return false;
      const way = n >= 0 ? 1 : -1;
      m.moveTo(o, o.x - e.dy * way * 90, clamp(o.y + e.dx * way * 90, 14, K.H() - 14), true);
      return true;
    },
  };

  // KING OF THE JUNGLE: he thumps the ground and a wave rolls the length of it.
  Mv.DEFS['tarzan.king'] = {
    shout: 'KING OF THE JUNGLE!',
    variant: ['wide', 'long', 'keep'],
    sig: { when: 'def' },
    can(m, p) {
      const o = m.ball.owner;
      return o && o.team !== p.team ? '' : 'Nobody to shake';
    },
    aim: (m, p) => ({ way: (m.ball.owner ? m.ball.owner.x : m.ball.x) >= p.x ? 1 : -1 }),
    fire(m, p, v) {
      const len = 520 * (p.sig.wide || 1);
      K.add(m, p, 'quake', { own: true, dur: 0.75 + len / 470 + 0.1, wind: 0.75, sp: 470, len, x0: p.x, y0: p.y, way: v.way, hit: [] });
      p.mvPose = 'fists';
      p.mvDo = { lock: true, vx: 0, vy: 0 };
      p.dir = v.way;
    },
    ai(m, p) {
      const o = m.ball.owner;
      if (!o || o.team === p.team || o.role === 'gk') return null;
      const d = Math.abs(o.x - p.x);
      return d > 40 && d < 420 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.quake = {
    step(m, e, p) {
      if (e.t < e.wind) return p.state === 'free';
      if (!e.on) {
        e.on = true;
        p.mvPose = 'thump';
        m.shake = 20;
        FS.Audio.sfx('boom');
      }
      if (e.t > e.wind + 0.3 && (p.mvPose === 'thump' || p.mvDo)) {
        p.mvPose = '';
        p.mvDo = null;
      }
      const front = e.x0 + e.way * Math.min(e.len, (e.t - e.wind) * e.sp);
      m.puff('dust', front, (e.t * 977) % K.H(), 0, 2, '#c9a56a');
      for (const o of K.foes(m, p)) {
        const i = m.players.indexOf(o);
        const past = (front - o.x) * e.way;
        if (e.hit.includes(i) || past < 0 || past > 40 || (o.x - e.x0) * e.way < 0 || o.z > 10) continue;
        e.hit = e.hit.concat([i]);
        const had = m.ball.owner === o;
        if (K.knock(m, p, o, Math.min(2.2, 0.9 * (p.sig.long || 1)), e.way * 160, 0)) {
          m.mvNote(p, 'good');
          if (had) {
            m.stats[p.team].steals++;
            m.credit(p, 'steal');
          }
        }
      }
      return true;
    },
    end: still.end,
    // Jump it.
    react(m, e, p, o) {
      if (o.team === p.team || e.t < e.wind || o.z > 0) return false;
      const gap = (o.x - (e.x0 + e.way * Math.min(e.len, (e.t - e.wind) * e.sp))) * e.way;
      if (gap > 0 && gap < 80 && K.heeds(m, e, o)) o.vz = 450;
      return false;
    },
  };

  // ---------------------------------------------------------------- Juancho
  // HAUNTED BALL: a ghost goes one way first, the real one the other.
  Mv.DEFS['juancho.haunted'] = {
    wind: 0.35,
    shout: 'WOOOOO…',
    sig: { when: 'ball' },
    can: (m, p) => (goalDist(m, p) < 450 || K.mates(m, p).length ? '' : 'Nobody to haunt'),
    aim(m, p, mx, my) {
      if (goalDist(m, p) < 450) return { my };
      return { to: m.players.indexOf(m.passTarget(p, mx, my)) };
    },
    track(m, p, plan) {
      const b = m.ball;
      const q = plan.to === undefined ? null : m.players[plan.to];
      const g = goalOf(m, p);
      const y1 = q ? clamp(q.y + q.vy * 0.3, 14, K.H() - 14) : g.cy + K.side(m, p, plan.my) * 62;
      const x1 = q ? clamp(q.x + q.vx * 0.3, 14, K.W() - 14) : g.x;
      // The fake: mirrored across the line he is facing down.
      const gy = q ? clamp(y1 + (y1 < K.H() / 2 ? 170 : -170), 14, K.H() - 14) : 2 * g.cy - y1;
      Object.assign(plan, { x0: b.x, y0: b.y, x1, y1, gx: x1, gy });
    },
    fire(m, p, plan) {
      this.track(m, p, plan);
      const q = plan.to === undefined ? null : m.players[plan.to];
      if (q) {
        K.release(m, p, q);
        const d = hyp(plan.x1 - m.ball.x, plan.y1 - m.ball.y) || 1;
        m.ball.vx = ((plan.x1 - m.ball.x) / d) * 620;
        m.ball.vy = ((plan.y1 - m.ball.y) / d) * 620;
        m.ball.vz = 60;
      } else K.launch(m, p, plan.x1, plan.y1, 880, 34, true);
      K.add(m, p, 'ghost', { dur: 0.75, x0: plan.x0, y0: plan.y0, x1: plan.gx, y1: plan.gy, kick: m.ball.kickId });
      FS.Audio.sfx('whoosh');
    },
    ai(m, p) {
      const g = goalOf(m, p);
      if (goalDist(m, p) < 420) return K.foes(m, p).some((o) => K.dist(o, p) < 60) ? null : { mx: 0, my: 0 };
      for (const q of K.mates(m, p)) {
        const d = K.dist(p, q);
        if (d < 140 || d > 500 || hyp(g.x - q.x, g.cy - q.y) > goalDist(m, p) || K.foes(m, p).some((o) => K.dist(o, p) < 90)) continue;
        return { mx: (q.x - p.x) / d, my: (q.y - p.y) / d };
      }
      return null;
    },
  };
  Mv.KINDS.ghost = {
    step(m, e, p) {
      const o = m.ball.owner;
      if (o && o !== p && o.team === p.team) m.mvNote(p, 'good'); // it got to one of his
      return m.ball.kickId === e.kick || e.t < 0.45;
    },
    // Whoever is taken in runs at the one that is not there.
    react(m, e, p, o) {
      if (o.team === p.team || e.t > 0.55 || K.near(K.foes(m, p), e.x1, e.y1) !== o || K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x1, e.y1, true);
      return true;
    },
  };

  // BOO!: a shadow on the lane, and then he is standing in it.
  const POP = 0.55;
  Mv.DEFS['juancho.boo'] = {
    shout: '…',
    sig: { when: 'def' },
    can: (m, p) => (m.ball.owner === p ? 'Not with the ball' : K.lane(m, p, 0, 0, 420) ? '' : 'No passing lane to haunt'),
    aim: (m, p, mx, my) => K.lane(m, p, mx, my, 420) || K.lane(m, p, 0, 0, 420),
    fire(m, p, q) {
      K.add(m, p, 'boo', { own: true, dur: POP + 0.05, x: q.x, y: q.y, to: q.to, from: m.players.indexOf(m.ball.owner) });
    },
    ai(m, p) {
      const o = m.ball.owner;
      if (!o || o.team === p.team || o.role === 'gk') return null;
      const q = K.lane(m, p, 0, 0, 420);
      return q && hyp(q.x - p.x, q.y - p.y) > 90 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.boo = {
    step(m, e, p) {
      if (p.state !== 'free') return false;
      if (e.t < POP) return true;
      m.puff('dust', p.x, p.y, 20, 12, '#5a3a8a');
      p.x = e.x;
      p.y = e.y;
      p.vx = p.vy = 0;
      m.puff('dust', p.x, p.y, 20, 16, '#5a3a8a');
      m.say('BOO!', p.x, p.y, 120, '#c79bff', 44);
      FS.Audio.sfx('boom');
      K.add(m, p, 'guard', { own: true, dur: 2, x: e.x, y: e.y, to: e.to, from: e.from, r: 66, v: 260 });
      p.mvPose = 'guard';
      p.mvDo = { lock: true, vx: 0, vy: 0 };
      return false; // once
    },
  };

  // MIDNIGHT: the lights go out round their goal and the keeper sees shots that are
  // not there. He can still move; he is only late.
  Mv.DEFS['juancho.midnight'] = {
    shout: 'MIDNIGHT!',
    variant: ['long', 'keep'],
    sig: { when: 'any' },
    can: () => '',
    fire(m, p) {
      const k = K.keeper(m, 1 - p.team);
      K.add(m, p, 'midnight', { own: true, dur: 3.2 * (p.sig.long || 1), keeper: m.players.indexOf(k) });
      FS.Audio.sfx('freeze');
    },
    ai(m, p) {
      const o = m.ball.owner;
      return o && o.team === p.team && goalDist(m, p, o) < 460 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.midnight = {
    step(m, e, p) {
      // His side got a shot away in the dark.
      const b = m.ball;
      if (b.shot && !b.owner && b.lastKicker && b.lastKicker.team === p.team) m.mvNote(p, 'good');
      return true;
    },
  };

  // ---------------------------------------------------------------- Caroloca
  // REWIND: back to where she was. Only her: the ball stays where it is.
  const BACK = 1.4;
  const was = (m, p) => (p.mvTrail || []).find((q) => m.time - q.t <= BACK);
  Mv.DEFS['caroloca.rewind'] = {
    shout: '⏪ REWIND!',
    sig: { when: 'any' },
    can(m, p) {
      const q = was(m, p);
      return q && hyp(q.x - p.x, q.y - p.y) > 70 ? '' : 'She has not moved enough';
    },
    fire(m, p) {
      const q = was(m, p);
      const b = m.ball;
      if (b.owner === p) {
        b.owner = null;
        b.vx = p.vx * 0.3; b.vy = p.vy * 0.3; b.vz = 80;
      }
      K.add(m, p, 'rewound', { dur: 3, x: p.x, y: p.y, x1: q.x, y1: q.y });
      p.x = q.x;
      p.y = q.y;
      p.vx = p.vy = p.vz = p.z = 0;
      p.noBallT = 0.15;
      m.puff('spark', p.x, p.y, 30, 18, '#7fe9ff');
      FS.Audio.sfx('whoosh');
    },
    // The ball has gone past her, and where she was is better placed for it.
    ai(m, p) {
      const q = was(m, p);
      const b = m.ball;
      if (!q || (b.owner && (b.owner === p || b.owner.team === p.team))) return null;
      const t = b.owner || b;
      return hyp(q.x - t.x, q.y - t.y) < hyp(p.x - t.x, p.y - t.y) - 55 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.rewound = {
    step(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good'); // back in time to get it
      return true;
    },
  };

  // RUSH HOUR: her pass comes with a taxi. Whoever takes it is off, until a shot.
  Mv.DEFS['caroloca.rush'] = {
    shout: 'TAXI!',
    sig: { when: 'ball' },
    can: (m, p) => (K.mates(m, p).length ? '' : 'Nobody to pass to'),
    aim: (m, p, mx, my) => ({ to: m.players.indexOf(m.passTarget(p, mx, my)) }),
    fire(m, p, plan) {
      const q = m.players[plan.to];
      K.release(m, p, q);
      const b = m.ball;
      const x = clamp(q.x + q.vx * 0.35, 14, K.W() - 14) - b.x;
      const y = clamp(q.y + q.vy * 0.35, 14, K.H() - 14) - b.y;
      const d = hyp(x, y) || 1;
      const sp = 640 * (p.perk.pass || 1);
      b.vx = (x / d) * sp;
      b.vy = (y / d) * sp;
      b.vz = 40;
      K.add(m, p, 'taxi', { own: true, dur: 4, to: plan.to, kick: b.kickId, on: 0 });
    },
    ai(m, p) {
      const d = K.dir(p);
      for (const q of K.mates(m, p)) {
        const l = K.dist(p, q);
        if (l < 110 || l > 520 || (q.x - p.x) * d < 20 || K.foes(m, p).some((o) => K.seg(o.x, o.y, p.x, p.y, q.x, q.y).d < 45 || K.dist(o, q) < 70)) continue;
        return { mx: (q.x - p.x) / l, my: (q.y - p.y) / l };
      }
      return null;
    },
  };
  Mv.KINDS.taxi = {
    step(m, e, p, dt) {
      const q = m.players[e.to];
      const b = m.ball;
      if (!e.on) {
        if (b.owner === q) {
          e.on = 0.001;
          e.t = 0;
          e.dur = 2.4;
          m.say('GO GO GO!', q.x, q.y, 120, '#ffd60a', 32);
          m.mvNote(p, 'good');
          FS.Audio.sfx('item');
        } else if (b.kickId !== e.kick) return false;
        return true;
      }
      // A shot ends the ride, and so does losing the ball to them.
      if ((b.shot && b.lastKicker === q) || (b.owner && b.owner.team !== p.team)) return false;
      q.mvK = 1.45;
      q.stamina = 1;
      q.tired = false;
      m.puff('spark', q.x, q.y, 10, 1, '#ffd60a');
      return true;
    },
    end(m, e) {
      m.players[e.to].mvK = 0;
    },
    react(m, e, p, o) {
      // Stand in front of the taxi.
      const q = m.players[e.to];
      if (!e.on || o.team === p.team || K.near(K.foes(m, p), q.x, q.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, q.x + K.dir(q) * 70, q.y, true);
      return true;
    },
  };

  // TIME TUNNEL: a lane where everybody wades, friend and foe and her.
  Mv.DEFS['caroloca.tunnel'] = {
    shout: 'TIME TUNNEL!',
    variant: ['time', 'keep'],
    sig: { when: 'any', time: 4 },
    can: () => '',
    aim(m, p, mx, my) {
      const v = lanePoint(m, p, mx, my, 0.4);
      return v;
    },
    fire(m, p, v) {
      const len = 600;
      // Centred a little way out from her, so it covers the man she is after.
      const x0 = p.x + v.x * 20;
      const y0 = p.y + v.y * 20;
      K.add(m, p, 'tunnel', { own: true, dur: p.sig.time, x0, y0, x1: x0 + v.x * len, y1: y0 + v.y * len, half: 62 });
      FS.Audio.sfx('freeze');
    },
    ai(m, p) {
      const o = m.ball.owner;
      if (!o || o.team === p.team || o.role === 'gk') return null;
      const d = K.dist(p, o);
      return d > 60 && d < 330 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.tunnel = {
    step(m, e, p) {
      for (const o of m.players) {
        if (o.role === 'gk' || o.state === 'bin' || K.seg(o.x, o.y, e.x0, e.y0, e.x1, e.y1).d > e.half) continue;
        o.slowT = Math.max(o.slowT || 0, 0.08);
        if (o.team !== p.team && m.ball.owner === o) m.mvNote(p, 'good');
      }
      return true;
    },
    // Go round it.
    react(m, e, p, o) {
      if (o.team === p.team || m.ball.owner !== o) return false;
      const s = K.seg(o.x, o.y, e.x0, e.y0, e.x1, e.y1);
      if (s.d > e.half + 40 || !K.heeds(m, e, o)) return false;
      const l = hyp(o.x - s.x, o.y - s.y) || 1;
      m.moveTo(o, o.x + ((o.x - s.x) / l) * 90 + K.dir(o) * 40, o.y + ((o.y - s.y) / l) * 90, true);
      return true;
    },
  };
})();
