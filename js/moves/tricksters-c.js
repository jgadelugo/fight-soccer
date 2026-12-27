'use strict';
// Fight Soccer — more forwards' moves, third part: Magic Juan, Chipi, Migueldinho.
// What they share is in tricksters.js.
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const T = Mv.tk;
  const { clamp, rand } = FS;
  const hyp = Math.hypot;
  const { goal, range, nearest, free } = T;

  // ================================================================ MAGIC JUAN
  // VANISHING BALL: up into the hat, where it can still be seen, and out again at a
  // spot the hat has been pointing at all along.
  const HIDE = 0.55;
  Mv.DEFS['magic.vanish'] = {
    shout: 'NOTHING UP MY SLEEVE!',
    sig: { when: 'ball' },
    fire(m, p, plan) {
      void plan;
      const o = K.near(K.foes(m, p), p.x, p.y);
      const s = m.seatOf(p);
      let way = s && Math.abs(s.inp.my) > 0.3 ? Math.sign(s.inp.my) : o && o.y > p.y ? -1 : 1;
      if (p.y + way * 130 < 30 || p.y + way * 130 > K.H() - 30) way = -way;
      K.release(m, p, null);
      const b = m.ball;
      p.noBallT = 0.2;
      K.add(m, p, 'vanish', { own: true, dur: 2, x: clamp(p.x + K.dir(p) * 150, 30, K.W() - 30), y: p.y + way * 120, kick: b.kickId, out: false });
      m.puff('star', p.x, p.y, 110, 12, '#c79bff');
    },
    ai(m, p) {
      const d = nearest(m, p);
      return d < 110 && d > 30 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.vanish = {
    step(m, e, p) {
      const b = m.ball;
      if (b.kickId !== e.kick || !T.up(p)) return false;
      if (b.owner) {
        if (b.owner.team === p.team) m.mvNote(p, 'good');
        return false;
      }
      if (e.t < HIDE) {
        b.x = p.x;
        b.y = p.y + 1;
        b.z = 128;
        b.vx = b.vy = b.vz = 0;
        p.noBallT = 0.2;
        return true;
      }
      if (!e.out) {
        e.out = true;
        b.x = e.x;
        b.y = e.y;
        b.z = 30;
        b.vz = 130;
        b.vx = K.dir(p) * 40;
        b.vy = 0;
        b.passTo = p;
        b.passAt = m.time;
        p.noBallT = 0;
        m.puff('confetti', e.x, e.y, 30, 18, '#c79bff');
        m.say('TA-DA!', e.x, e.y, 110, '#c79bff', 32);
        FS.Audio.sfx('whoosh');
      }
      p.mvK = 1.45;
      return true;
    },
    end(m, e, p) {
      p.mvK = 0;
    },
    // Who has read the hat waits where it points.
    react(m, e, p, o) {
      // The computer that hid it goes to get it. A person runs there himself.
      if (o !== p && (o.team === p.team || K.near(K.foes(m, p), e.x, e.y) !== o || !K.heeds(m, e, o))) return false;
      m.moveTo(o, e.x, e.y, true);
      return true;
    },
  };

  // PICK A CARD: three lanes, the stick picks one, and the ball goes down it.
  const LANES = [-0.62, 0, 0.62];
  const laneEnd = (p, i) => {
    const d = K.dir(p);
    return { x: clamp(p.x + d * Math.cos(LANES[i]) * 330, 30, K.W() - 30), y: clamp(p.y + Math.sin(LANES[i]) * 330, 30, K.H() - 30) };
  };
  // How good a lane looks: a team mate near the end of it and nobody on the way.
  const lane = (m, p, i) => {
    const q = laneEnd(p, i);
    const mate = K.near(K.mates(m, p), q.x, q.y);
    if (!mate || hyp(mate.x - q.x, mate.y - q.y) > 340) return 0;
    return K.foes(m, p).some((o) => K.seg(o.x, o.y, p.x, p.y, q.x, q.y).d < 32) ? 0 : 400 - hyp(mate.x - q.x, mate.y - q.y);
  };
  Mv.DEFS['magic.card'] = {
    wind: 0.3,
    pose: 'wind',
    shout: 'PICK A CARD!',
    sig: { when: 'ball' },
    can: (m, p) => (K.mates(m, p).length ? '' : 'Nobody to pass to'),
    aim: (m, p, mx, my) => ({ pick: my < -0.3 ? 0 : my > 0.3 ? 2 : 1 }),
    track(m, p, plan) {
      const q = laneEnd(p, plan.pick);
      Object.assign(plan, { sx: p.x, sy: p.y, ex: q.x, ey: q.y });
    },
    fire(m, p, plan) {
      const q = laneEnd(p, plan.pick);
      const mate = K.near(K.mates(m, p), q.x, q.y);
      const b = m.ball;
      K.release(m, p, mate);
      const l = hyp(q.x - b.x, q.y - b.y) || 1;
      b.vx = ((q.x - b.x) / l) * 640;
      b.vy = ((q.y - b.y) / l) * 640;
      b.vz = 60;
      if (mate && !m.seatOf(mate)) K.add(m, mate, 'run', { dur: l / 640 + 0.3, x: q.x, y: q.y, kick: b.kickId });
      K.add(m, p, 'deal', { dur: 1.4, sx: p.x, sy: p.y, ex: q.x, ey: q.y, pick: plan.pick, kick: b.kickId });
    },
    ai(m, p) {
      if (nearest(m, p) < 75 || nearest(m, p) > 360) return null;
      const best = [0, 1, 2].reduce((a, i) => (lane(m, p, i) > lane(m, p, a) ? i : a), 1);
      return lane(m, p, best) > 0 ? { mx: K.dir(p), my: best - 1 } : null;
    },
  };
  Mv.KINDS.deal = {
    step(m, e, p) {
      const o = m.ball.owner;
      if (o) {
        if (o.team === p.team && o !== p) m.mvNote(p, 'good');
        return false;
      }
      return m.ball.kickId === e.kick;
    },
  };

  // GRAND FINALE: HOCUS POCUS with narrower windows. Both right and it corkscrews in
  // under fireworks; a keeper can still reach it (js/stars.js).
  Mv.DEFS['magic.finale'] = {
    shout: 'AND FOR MY LAST TRICK…',
    sig: { when: 'ball', wide: 0.76 },
    can: (m, p) => (range(m, p) > 700 ? 'Too far from goal' : m.magic ? 'Still going' : ''),
    fire(m, p) {
      m.startMagic(p);
      m.puff('confetti', p.x, p.y, 90, 40, '#ffd60a');
    },
    // js/stars.js magicEnd, after the ball has left.
    trick(m, p, q) {
      const b = m.ball;
      m.mvNote(p, 'shot', { kick: b.kickId });
      if (!q.ag || !q.pg) return;
      const g = goal(m, p);
      const t = clamp(Math.abs(g.x - b.x) / Math.max(200, Math.abs(b.vx)), 0.15, 1.2);
      const bow = (b.y > g.cy ? -1 : 1) * 520;
      b.vy += bow;
      b.curve = { id: b.kickId, a: (-2 * bow) / t, steer: false };
      K.add(m, p, 'fireworks', { dur: t + 0.6, kick: b.kickId, next: 0 });
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 150 && d < 520 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.fireworks = {
    step(m, e, p) {
      if (e.t >= e.next) {
        e.next = e.t + 0.16;
        const c = ['#ffd60a', '#ff7ad9', '#7fe9ff', '#6dfc9a'][Math.floor(e.t * 9) % 4];
        m.puff('spark', m.ball.x + rand(-60, 60), m.ball.y, rand(60, 190), 16, c);
        m.puff('star', m.ball.x, m.ball.y, m.ball.z, 2, c);
      }
      return m.ball.kickId === e.kick;
    },
  };

  // ================================================================ CHIPI
  // FALSE DELIVERY: three passes leave at once. Only the one off her foot is real.
  Mv.DEFS['chipi.false'] = {
    wind: 0.3,
    shout: 'SPECIAL DELIVERY!',
    sig: { when: 'ball' },
    can: (m, p) => (K.mates(m, p).length ? '' : 'Nobody to pass to'),
    aim: (m, p, mx, my) => ({ to: m.players.indexOf(m.passTarget(p, mx, my)) }),
    track(m, p, plan) {
      const q = m.players[plan.to];
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      const l = clamp(K.dist(p, q), 180, 520);
      const end = (k) => ({ x: clamp(p.x + Math.cos(a + k) * l, 30, K.W() - 30), y: clamp(p.y + Math.sin(a + k) * l, 30, K.H() - 30) });
      Object.assign(plan, { ax: end(0.75).x, ay: end(0.75).y, bx: end(-0.75).x, by: end(-0.75).y, sx: p.x, sy: p.y, ex: q.x, ey: q.y });
    },
    fire(m, p, plan) {
      const q = m.players[plan.to];
      const b = m.ball;
      const x0 = b.x;
      const y0 = b.y;
      m.pass(p, q);
      m.mvNote(p, 'pass', { kick: b.kickId });
      K.add(m, p, 'shells', { dur: 1, x0, y0, ax: plan.ax, ay: plan.ay, bx: plan.bx, by: plan.by, sp: hyp(b.vx, b.vy), to: plan.to });
      m.puff('confetti', p.x, p.y, 30, 16, '#ff7ad9');
    },
    ai(m, p) {
      const d = nearest(m, p);
      if (d > 220 || d < 55) return null;
      const q = m.bestPass(p);
      if (!q) return null;
      const l = K.dist(p, q) || 1;
      return { mx: (q.x - p.x) / l, my: (q.y - p.y) / l };
    },
  };
  Mv.KINDS.shells = {
    step(m, e, p) {
      if (m.ball.owner === m.players[e.to]) {
        m.mvNote(p, 'good');
        return false;
      }
      return !m.ball.owner;
    },
    react(m, e, p, o) {
      const i = m.players.indexOf(o);
      return T.lured(m, e, p, o, i % 2 ? e.ax : e.bx, i % 2 ? e.ay : e.by);
    },
  };

  // MIRROR ESCAPE: two more of her peel off to the sides, none with a ball of their
  // own. Her first sharp turn, or anything done with the ball, shows which is her.
  Mv.DEFS['chipi.escape'] = {
    shout: 'FIND ME!',
    sig: { when: 'ball', time: 2.6 },
    fire(m, p) {
      const l = hyp(p.faceX, p.faceY) || 1;
      K.add(m, p, 'escape', { own: true, dur: p.sig.time, hx: p.faceX / l, hy: p.faceY / l, spread: 0, gone: 0 });
      m.puff('confetti', p.x, p.y, 40, 24, '#c79bff');
    },
    ai(m, p) {
      const d = nearest(m, p);
      return d < 200 && d > 40 ? { mx: 0, my: 0 } : null;
    },
  };
  // Where the two others are.
  T.twins = (p, e) =>
    [-1, 1].map((s, i) => ({ i, x: clamp(p.x - e.hy * s * e.spread, 8, K.W() - 8), y: clamp(p.y + e.hx * s * e.spread, 8, K.H() - 8) })).filter((q) => !(e.gone & (1 << q.i)));
  Mv.KINDS.escape = {
    step(m, e, p, dt) {
      if (m.ball.owner !== p || p.state !== 'free') return false;
      e.spread = Math.min(150, e.spread + 300 * dt);
      p.mvK = 1.2;
      const v = hyp(p.vx, p.vy);
      if (e.t > 0.5 && v > 80 && (p.vx * e.hx + p.vy * e.hy) / v < 0.4) {
        m.say('THERE SHE IS!', p.x, p.y, 120, '#ffffff', 28);
        return false;
      }
      for (const c of T.twins(p, e)) {
        for (const o of K.foes(m, p)) {
          if (o.state !== 'slide' || hyp(o.x - c.x, o.y - c.y) > 34) continue;
          e.gone |= 1 << c.i;
          m.puff('confetti', c.x, c.y, 40, 24, '#c79bff');
        }
      }
      return true;
    },
    end(m, e, p) {
      const b = m.ball;
      if (b.owner === p || (!b.owner && b.lastTeam === p.team && b.passTo)) m.mvNote(p, 'good');
      free(p);
    },
    react(m, e, p, o) {
      const c = T.twins(p, e);
      const q = c[m.players.indexOf(o) % (c.length || 1)];
      return !!q && m.ball.owner === p && T.lured(m, e, p, o, q.x, q.y);
    },
  };

  // CHIPIVERSE: a whole crowd of her, a long wait, and one shot out of all of them.
  // Get to the real one before it goes.
  Mv.DEFS['chipi.verse'] = {
    wind: 0.65,
    pose: 'wind',
    shout: 'CHIPIVERSE!',
    variant: ['time', 'keep'],
    sig: { when: 'ball' },
    can: (m, p) => (range(m, p) > 560 ? 'Too far from goal' : ''),
    aim: (m, p, mx, my) => ({ my }),
    fire(m, p, plan) {
      const g = goal(m, p);
      const to = T.corner(m, p, plan.my);
      const from = { x: m.ball.x, y: m.ball.y };
      T.strike(m, p, to.x, to.y, rand(20, 55), 1260, false);
      const fakes = [];
      for (let i = 0; i < 7; i++) fakes.push({ x: clamp(from.x + rand(-170, 170), 30, K.W() - 30), y: clamp(from.y + rand(-200, 200), 30, K.H() - 30), ty: g.cy + rand(-1, 1) * (g.y1 - g.cy) });
      K.add(m, p, 'verse', { dur: 0.8, fakes, gx: g.x, kick: m.ball.kickId });
      // Their keeper may step the wrong way for one of them.
      const k = K.keeper(m, 1 - p.team);
      if (k && Math.random() < (k.perk.calm ? 0.2 : 0.5)) K.add(m, k, 'bite', { dur: 0.22, x: k.x, y: clamp(k.y - Math.sign(to.y - g.cy) * 70, g.y0, g.y1) });
      m.say('ALL OF ME!', p.x, p.y, 160, '#ff7ad9', 40);
      m.puff('confetti', p.x, p.y, 60, 40, '#ff7ad9');
      m.slow = Math.max(m.slow, 0.3);
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 140 && d < 580 && nearest(m, p) > 88 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.verse = { step: (m, e) => m.ball.kickId === e.kick && !m.ball.owner };

  // ================================================================ MIGUELDINHO
  // CHAIN LIGHTNING: from his boot to the nearest, and on to whoever stands close
  // to that one. Three at most, a short jolt each. Spread out.
  function links(m, p) {
    const d = K.dir(p);
    const open = (o) => K.open(o, p) && o.z < 30;
    const out = [];
    let from = p;
    let reach = 250;
    while (out.length < 3) {
      const o = K.near(m.players.filter((q) => open(q) && !out.includes(q) && (out.length || (q.x - p.x) * d > -60)), from.x, from.y);
      if (!o || K.dist(o, from) > reach) break;
      out.push(o);
      from = o;
      reach = 150;
    }
    return out;
  }
  Mv.DEFS['migue.chain'] = {
    wind: 0.35,
    shout: 'ZZZAP!',
    sig: { when: 'ball' },
    can: (m, p) => (links(m, p).length ? '' : 'Nobody close enough to zap'),
    aim: () => ({}),
    fire(m, p) {
      const hit = links(m, p);
      let n = 0;
      const pts = [{ x: p.x, y: p.y }];
      for (const o of hit) {
        const from = pts[pts.length - 1];
        const l = hyp(o.x - from.x, o.y - from.y) || 1;
        pts.push({ x: o.x, y: o.y });
        if (!K.knock(m, p, o, 0.75, ((o.x - from.x) / l) * 110, ((o.y - from.y) / l) * 110)) continue;
        n++;
        m.mvNote(p, 'feat:zap');
        m.puff('spark', o.x, o.y, 50, 14, '#7fe9ff');
      }
      K.add(m, p, 'bolt', { dur: 0.6, pts });
      if (n) m.mvNote(p, 'good');
      m.shake = Math.max(m.shake, 10);
      FS.Audio.sfx('freeze');
    },
    ai(m, p) {
      const hit = links(m, p);
      return hit.length > 1 || (hit.length && K.dist(hit[0], p) < 120) ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.bolt = { step: () => true };

  // GROUND WIRE: a shot along a lit lane on the floor. A body on the line stops it;
  // a jump lets it through.
  Mv.DEFS['migue.wire'] = {
    wind: 0.5,
    shout: 'LIVE WIRE!',
    sig: { when: 'ball' },
    can: (m, p) => (range(m, p) > 640 ? 'Too far from goal' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      const g = goal(m, p);
      Object.assign(plan, { sx: p.x + K.dir(p) * 16, sy: p.y, ex: g.x, ey: g.cy + K.side(m, p, plan.my || 0) * (g.y1 - g.cy - 9) });
    },
    fire(m, p, plan) {
      const b = m.ball;
      const t = clamp(hyp(plan.ex - b.x, plan.ey - b.y) / 1400, 0.12, 1);
      b.z = 0;
      b.vx = (plan.ex - b.x) / t;
      b.vy = (plan.ey - b.y) / t;
      b.vz = 0;
      K.shot(m, p, true);
      K.add(m, p, 'wire', { dur: t + 0.15, sx: b.x, sy: b.y, ex: plan.ex, ey: plan.ey, kick: b.kickId });
    },
    ai(m, p) {
      const g = goal(m, p);
      const d = range(m, p);
      if (d > 630 || d < 140 || nearest(m, p) < 30) return null;
      const ey = g.cy + K.side(m, p, 0) * (g.y1 - g.cy - 16);
      return K.foes(m, p).some((o) => K.seg(o.x, o.y, p.x, p.y, g.x, ey).d < 30) ? null : { mx: 0, my: 0 };
    },
  };
  Mv.KINDS.wire = { step: (m, e) => m.ball.kickId === e.kick && !m.ball.owner };

  // THUNDERHEAD 21: a storm that grows over his head, then comes out as a ball in a
  // black cloud. Tackle him while it grows; a block leaves it loose.
  Mv.DEFS['migue.thunderhead'] = {
    wind: 0.6,
    pose: 'wind',
    shout: 'STORM WARNING…',
    variant: ['speed', 'keep'],
    sig: { when: 'ball' },
    can: (m, p) => (range(m, p) > 660 ? 'Too far from goal' : ''),
    aim: (m, p, mx, my) => ({ my }),
    fire(m, p, plan) {
      const to = T.corner(m, p, plan.my);
      T.strike(m, p, to.x, to.y, 34, 960, true);
      K.add(m, p, 'storm', { dur: 1.6, kick: m.ball.kickId, next: 0 });
      m.say('⛈️ THUNDERHEAD 21 ⛈️', p.x, p.y, 170, '#7fe9ff', 40);
      m.shake = 18;
      m.slow = Math.max(m.slow, 0.35);
      FS.Audio.sfx('boom');
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 150 && d < 640 && nearest(m, p) > 118 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.storm = {
    step(m, e) {
      const b = m.ball;
      if (b.kickId !== e.kick || b.owner) return false;
      if (e.t >= e.next) {
        e.next = e.t + 0.07;
        m.puff('spark', b.x + rand(-40, 40), b.y, b.z + rand(-10, 50), 2, '#7fe9ff');
      }
      return true;
    },
  };
})();
