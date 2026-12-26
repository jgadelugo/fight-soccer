'use strict';
// Fight Soccer — more forwards' moves. Here: what they share, El Bicho, Dinho and
// Zizou. tricksters-b.js: Kyky, A Rainha, Josedelu. tricksters-c.js: Magic Juan,
// Chipi, Migueldinho. Drawings: fx-a.js.
//
// Notes for js/movetrack.js (the names it lists), all sent with m.mvNote:
//   'feat:air'    El Bicho meets this ball in the air; before the shot
//   'feat:first'  Josedelu strikes a team mate's pass first time; before the shot
//   'feat:zap'    once for each man Migueldinho's chain lightning zaps
//   'feat:skill'  A Rainha's SAMBA CIRCLE counts as a skill move
//   'feat:fight'  Zizou's COUNTERATTACK won him a fight the match did not count
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp, rand } = FS;
  const hyp = Math.hypot;

  // ---------------------------------------------------------------- shared
  const T = (Mv.tk = {});
  // On his feet: free, or just letting go of the ball.
  T.up = (p) => p.state === 'free' || p.state === 'kick';
  const goal = (T.goal = (m, p) => m.goal(1 - p.team));
  const range = (T.range = (m, p) => {
    const g = goal(m, p);
    return hyp(g.x - p.x, g.cy - p.y);
  });
  const nearest = (T.nearest = (m, p) => {
    const o = K.near(K.foes(m, p), p.x, p.y);
    return o ? K.dist(o, p) : 1e9;
  });
  // A corner of their goal: the stick's, else away from the keeper.
  T.corner = (m, p, my) => {
    const g = goal(m, p);
    return { x: g.x, y: g.cy + K.side(m, p, my || 0) * (g.y1 - g.cy - rand(14, 30)) };
  };
  // Struck from wherever the ball is now, to (x, y), h high, at sp a second.
  T.strike = function (m, p, x, y, h, sp, soft) {
    const b = m.ball;
    const t = clamp(hyp(x - b.x, y - b.y) / (sp * (p.sig.speed || 1)), 0.12, 1.2);
    b.vx = (x - b.x) / t;
    b.vy = (y - b.y) / t;
    b.vz = clamp((h - b.z + 0.5 * m.ballG() * t * t) / t, -900, 700);
    K.shot(m, p, soft);
    return t;
  };
  // A team mate's pass to him, turned into a cross that arrives h off the ground (at
  // the spot, if he is running to one).
  T.loft = function (m, p, e, h, at) {
    at = at || p;
    const b = m.ball;
    if (b.owner || b.passTo !== p || e.cross === b.kickId) return;
    e.cross = b.kickId;
    const t = clamp(hyp(at.x - b.x, at.y - b.y) / 520, 0.3, 1.2);
    b.vx = (at.x - b.x) / t;
    b.vy = (at.y - b.y) / t;
    b.vz = (h - b.z + 0.5 * m.ballG() * t * t) / t;
  };
  // A computer team mate with the ball sends it over. A person passes when they like.
  Mv.KINDS.cue = {
    step(m, e, p) {
      const q = m.ball.owner;
      if (!q || q === p || q.team !== p.team) return !e.sent;
      if (e.t < e.wait || e.sent || m.seatOf(q) || q.trick || q.state !== 'free') return true;
      e.sent = true;
      m.pass(q, p, m.seatOf(p));
      return false;
    },
  };
  T.cue = (m, p, wait, dur) => K.add(m, p, 'cue', { dur, wait, sent: false });
  // Is the loose ball at him, no further than r and between the heights lo and hi?
  T.atHim = (m, p, r, lo, hi) => {
    const b = m.ball;
    return !b.owner && b.z >= lo && b.z <= hi && hyp(b.x - p.x, b.y - p.y) < r;
  };
  // The computer players who fall for a fake run at it; the one next to the ball
  // is never fooled for long.
  T.lured = function (m, e, p, o, x, y) {
    if (o.team === p.team || K.heeds(m, e, o) || (m.ball.owner && K.dist(o, m.ball.owner) < 45)) return false;
    m.moveTo(o, x, y, true);
    return true;
  };
  T.still = { lock: true, vx: 0, vy: 0 };
  T.run = (p, x, y, v) => {
    const d = hyp(x - p.x, y - p.y);
    const s = Math.min(v, d * 9);
    p.mvDo = d > 5 ? { lock: true, vx: ((x - p.x) / d) * s, vy: ((y - p.y) / d) * s } : T.still;
    return d;
  };
  const free = (p) => {
    p.mvPose = '';
    p.mvDo = null;
    p.mvK = 0;
  };
  T.free = free;

  // ================================================================ EL BICHO
  // METEOR HEADER: flicked up, headed down into the ground, and it kicks up wild.
  Mv.DEFS['bicho.meteor'] = {
    wind: 0.4,
    pose: 'crouch',
    shout: 'METEOR!',
    sig: { when: 'ball' },
    can: (m, p) => (range(m, p) > 560 ? 'Too far from goal' : range(m, p) < 130 ? 'Too close' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      const g = goal(m, p);
      Object.assign(plan, { sx: g.x - K.dir(p) * 105, sy: clamp(g.cy + (p.y - g.cy) * 0.25 + (plan.my || 0) * 60, 30, K.H() - 30) });
    },
    fire(m, p, plan) {
      const b = m.ball;
      p.vz = 520;
      p.z = 1;
      b.z = 130;
      const t = clamp(hyp(plan.sx - b.x, plan.sy - b.y) / 850, 0.2, 0.7);
      b.vx = (plan.sx - b.x) / t;
      b.vy = (plan.sy - b.y) / t;
      b.vz = (0.5 * m.ballG() * t * t - b.z) / t;
      m.mvNote(p, 'feat:air');
      K.shot(m, p, true);
      K.add(m, p, 'meteor', { dur: t + 0.8, fall: t, x: plan.sx, y: plan.sy, kick: b.kickId, hit: false, my: plan.my || 0 });
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 170 && d < 560 && nearest(m, p) > 68 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.meteor = {
    step(m, e, p) {
      const b = m.ball;
      if (b.kickId !== e.kick || b.owner || (!e.hit && !b.shot)) return false; // blocked on the way down
      if (!e.hit && e.t >= e.fall - 0.01) {
        e.hit = true;
        const g = goal(m, p);
        const y = g.cy + K.side(m, p, e.my) * (g.y1 - g.cy) * rand(0.2, 1.05);
        const t = clamp(hyp(g.x - b.x, y - b.y) / 760, 0.1, 0.4);
        b.z = 2;
        b.vx = (g.x - b.x) / t;
        b.vy = (y - b.y) / t;
        b.vz = rand(300, 520);
        b.shot = true;
        m.puff('fire', b.x, b.y, 4, 18, '#ff7a1f');
        m.puff('dust', b.x, b.y, 0, 12, '#d8d2c4');
        m.shake = Math.max(m.shake, 10);
        FS.Audio.sfx('boom');
      }
      return true;
    },
    // Somebody gets to the crater to meet it.
    react(m, e, p, o) {
      if (o.team === p.team || e.hit || K.near(K.foes(m, p), e.x, e.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x, e.y, true);
      return true;
    },
  };

  // HANG TIME: he stays up there and waits. Any pass to him becomes a cross, and he
  // nods it at goal or on to a team mate. He lands slowly.
  const HANG = 92;
  Mv.DEFS['bicho.hang'] = {
    shout: 'HANG TIME!',
    sig: { when: 'any' },
    can(m, p) {
      const o = m.ball.owner;
      if (o === p) return 'He needs a cross, not the ball';
      return o && o.team === p.team ? '' : 'A team mate needs the ball';
    },
    fire(m, p) {
      K.add(m, p, 'hang', { own: true, dur: 2.3 });
      T.cue(m, p, 0.3, 1.8);
      p.mvPose = 'float';
      p.mvDo = T.still;
      FS.Audio.sfx('jump');
    },
    ai(m, p) {
      const o = m.ball.owner;
      const d = range(m, p);
      return o && o !== p && o.team === p.team && o.role !== 'gk' && !m.seatOf(o) && d < 580 && d > 90 && K.dist(o, p) > 60 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.hang = {
    step(m, e, p) {
      if (p.state !== 'free' || (m.ball.owner && m.ball.owner.team !== p.team)) return false;
      p.z = HANG * FS.easeOutCubic(clamp(e.t / 0.3, 0, 1)) + 1;
      p.vz = 0;
      p.noBallT = 0.2;
      p.mvDo = T.still;
      p.dir = K.dir(p);
      T.loft(m, p, e, 140);
      if (e.t < 0.2 || !T.atHim(m, p, 40, p.z - 14, p.z + 84)) return true;
      const mate = m.bestPass(p);
      p.noBallT = 0;
      if (range(m, p) < 560 || !mate) {
        const to = T.corner(m, p, m.seatOf(p) ? m.seatOf(p).inp.my : 0);
        m.mvNote(p, 'feat:air');
        T.strike(m, p, to.x, to.y, 30, 1180, true);
        m.say('NODDED!', p.x, p.y, 190, '#ffe94a', 34);
      } else {
        K.release(m, p, mate);
        const b = m.ball;
        const t = clamp(K.dist(p, mate) / 620, 0.2, 1);
        b.vx = (mate.x - b.x) / t;
        b.vy = (mate.y - b.y) / t;
        b.vz = (0.5 * m.ballG() * t * t - b.z) / t;
        m.mvNote(p, 'good');
      }
      return false;
    },
    // The price: down slowly, and stuck while he does.
    end(m, e, p) {
      free(p);
      if (p.state !== 'bin') K.add(m, p, 'land', { own: true, dur: 0.6 });
    },
    react(m, e, p, o) {
      if (o.team === p.team || K.near(K.foes(m, p), p.x, p.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, p.x + K.dir(p) * 28, p.y, true);
      return true;
    },
  };
  Mv.KINDS.land = {
    step(m, e, p) {
      p.mvDo = T.still;
      if (p.z <= 0) p.mvPose = 'crouch';
      return true;
    },
    end(m, e, p) {
      free(p);
    },
  };

  // ORBITAL HEADER: a flight through the sky along a drawn path, to meet the ball at
  // the far end. Somebody standing there spoils it.
  Mv.DEFS['bicho.orbital'] = {
    wind: 0.35,
    pose: 'crouch',
    shout: 'LIFT OFF!',
    variant: ['speed', 'keep'],
    sig: { when: 'ball' },
    can: (m, p) => (range(m, p) > 640 ? 'Too far from goal' : range(m, p) < 220 ? 'Too close' : ''),
    aim: () => ({}),
    track(m, p, plan) {
      if (plan.x1 !== undefined) return; // the path is drawn once: it can be stood on
      const g = goal(m, p);
      const ex = g.x - K.dir(p) * 185;
      // He picks the emptiest patch to meet it.
      const room = (y) => K.foes(m, p).reduce((a, o) => Math.min(a, hyp(o.x - ex, o.y - y)), 200) - Math.abs(y - g.cy) * 0.2;
      const ey = [-110, -55, 0, 55, 110].map((d) => clamp(g.cy + d, 60, K.H() - 60)).reduce((a, y) => (room(y) > room(a) ? y : a));
      const bow = p.y > g.cy ? 1 : -1;
      Object.assign(plan, { x0: p.x, y0: p.y, cx: (p.x + ex) / 2, cy: clamp((p.y + ey) / 2 + bow * 150, 20, K.H() - 20), x1: ex, y1: ey });
    },
    fire(m, p, q) {
      const air = 0.95;
      p.noBallT = air;
      K.release(m, p, null);
      K.loft(m, q.x1, q.y1, air);
      m.ball.vz += 96 / air; // it arrives above everybody else's reach
      K.add(m, p, 'orbit', { own: true, dur: air + 0.1, air, x0: q.x0, y0: q.y0, cx: q.cx, cy: q.cy, x1: q.x1, y1: q.y1, kick: m.ball.kickId });
      m.shake = Math.max(m.shake, 8);
      FS.Audio.sfx('boom');
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 240 && d < 620 && nearest(m, p) > 105 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.orbit = {
    step(m, e, p, dt) {
      const b = m.ball;
      if (!T.up(p) || b.kickId !== e.kick || b.owner) return false;
      const u = clamp(e.t / e.air, 0, 1);
      const at = K.path(e, u);
      p.mvDo = { lock: true, vx: clamp((at.x - p.x) / dt, -900, 900), vy: clamp((at.y - p.y) / dt, -900, 900) };
      p.z = 210 * Math.sin(Math.PI * u) + 95 * u + 1;
      p.vz = 0;
      p.noBallT = 0.2;
      p.mvPose = 'dive';
      p.dir = K.dir(p);
      m.puff('star', p.x, p.y, p.z + 40, 1, '#7fe9ff');
      if (u < 1) return true;
      // There. Anyone already standing under it gets in the way.
      const wall = K.foes(m, p).some((o) => hyp(o.x - e.x1, o.y - e.y1) < 34);
      if (wall || hyp(b.x - p.x, b.y - p.y) > 80) {
        b.vx = rand(-160, 160);
        b.vy = rand(-160, 160);
        m.say('BLOCKED!', p.x, p.y, 150, '#ffffff', 34);
        return false;
      }
      p.noBallT = 0;
      const to = T.corner(m, p, 0);
      m.mvNote(p, 'feat:air');
      T.strike(m, p, to.x, to.y, 22, 1350, false);
      m.say('ORBITAL! ☄️', p.x, p.y, 220, '#7fe9ff', 42);
      m.puff('fire', b.x, b.y, b.z, 22, '#7fe9ff');
      m.shake = 14;
      m.slow = Math.max(m.slow, 0.3);
      return false;
    },
    end(m, e, p) {
      free(p);
      if (p.state !== 'bin') K.add(m, p, 'land', { own: true, dur: 0.6 });
    },
    react(m, e, p, o) {
      // (they look up a moment late)
      if (o.team === p.team || e.t < 0.45 || K.near(K.foes(m, p), e.x1, e.y1) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x1, e.y1, true);
      return true;
    },
  };

  // ================================================================ DINHO
  // INVISIBLE PASS: every sign says one team mate, the ball goes to the other. The
  // ball itself is always there to see.
  Mv.DEFS['dinho.invisible'] = {
    wind: 0.35,
    shout: 'LOOK OVER THERE!',
    sig: { when: 'ball' },
    can: (m, p) => (K.mates(m, p).length > 1 ? '' : 'Needs two team mates'),
    aim(m, p, mx, my) {
      const q = m.passTarget(p, mx, my);
      const fake = K.mates(m, p).find((o) => o !== q);
      return { to: m.players.indexOf(q), fake: m.players.indexOf(fake) };
    },
    track(m, p, plan) {
      const f = m.players[plan.fake];
      Object.assign(plan, { gx: f.x, gy: f.y });
    },
    fire(m, p, plan) {
      const q = m.players[plan.to];
      const b = m.ball;
      const from = { x: b.x, y: b.y };
      m.pass(p, q);
      m.mvNote(p, 'pass', { kick: b.kickId });
      b.vx *= 1.15;
      b.vy *= 1.15;
      K.add(m, p, 'decoy', { dur: 1.1, x0: from.x, y0: from.y, x: plan.gx, y: plan.gy, to: plan.to, kick: b.kickId });
    },
    ai(m, p) {
      if (K.mates(m, p).length < 2 || nearest(m, p) > 190 || nearest(m, p) < 55) return null;
      const q = m.bestPass(p);
      if (!q) return null;
      const l = K.dist(p, q) || 1;
      return { mx: (q.x - p.x) / l, my: (q.y - p.y) / l };
    },
  };
  Mv.KINDS.decoy = {
    step(m, e, p) {
      if (m.ball.owner && m.ball.owner === m.players[e.to]) {
        m.mvNote(p, 'good');
        return false;
      }
      return !m.ball.owner || m.ball.owner.team === p.team;
    },
    react: (m, e, p, o) => T.lured(m, e, p, o, e.x, e.y),
  };

  // BACKWARDS SAMBA: a moonwalk out of trouble, quick and with the ball. No shot and
  // no pass until the music stops; the stick only drifts him up or down.
  Mv.DEFS['dinho.samba'] = {
    shout: 'SAMBA, BACKWARDS!',
    sig: { when: 'ball' },
    can: (m, p) => (nearest(m, p) > 190 ? 'Nobody to dance away from' : ''),
    fire(m, p, plan) {
      void plan;
      K.add(m, p, 'moon', { own: true, dur: 1.4 });
      p.mvPose = 'moon';
    },
    ai(m, p) {
      const d = K.dir(p);
      const foes = K.foes(m, p);
      const front = foes.some((o) => (o.x - p.x) * d > -10 && K.dist(o, p) < 115);
      const behind = foes.some((o) => (o.x - p.x) * d < -10 && K.dist(o, p) < 170);
      return front && !behind && Math.abs(p.x - m.goal(p.team).x) > 330 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.moon = {
    step(m, e, p) {
      if (p.state !== 'free' || m.ball.owner !== p) return false;
      const s = m.seatOf(p);
      const o = K.near(K.foes(m, p), p.x, p.y);
      const way = s ? s.inp.my : o && o.y > p.y ? -0.6 : 0.6;
      p.mvDo = { lock: true, vx: -K.dir(p) * 265, vy: clamp(way, -1, 1) * 150 };
      p.charging = false;
      p.mvPose = 'moon';
      return true;
    },
    end(m, e, p) {
      if (m.ball.owner === p && nearest(m, p) > 75) m.mvNote(p, 'good');
      free(p);
    },
  };

  // CARNIVAL OF EYES: arrows, masks and confetti everywhere. Those who believe
  // them run off to the wrong places. Nobody's own stick is touched.
  Mv.DEFS['dinho.carnival'] = {
    shout: 'CARNIVAL!',
    variant: ['time', 'boost'],
    sig: { when: 'ball', time: 4 },
    fire(m, p) {
      const marks = [];
      for (let i = 0; i < 6; i++) marks.push({ x: clamp(p.x + Math.cos(i * 1.05 + 0.5) * rand(220, 340), 40, K.W() - 40), y: clamp(p.y + Math.sin(i * 1.05 + 0.5) * rand(150, 230), 40, K.H() - 40) });
      K.add(m, p, 'carnival', { own: true, dur: p.sig.time, marks });
      for (const o of K.foes(m, p)) if (K.dist(o, p) < 260) o.fooled = 0;
      m.puff('confetti', p.x, p.y, 70, 40, '#ff7ad9');
      FS.Audio.sfx('whoosh');
    },
    ai(m, p) {
      return nearest(m, p) < 190 && range(m, p) < 850 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.carnival = {
    step(m, e, p) {
      const o = m.ball.owner;
      if (o && o.team !== p.team) return false;
      // Found somebody, or walked the length of the song with it.
      if ((o && o !== p) || (o === p && e.t > 1.5)) m.mvNote(p, 'good');
      if (Math.random() < 0.25) m.puff('confetti', p.x + rand(-200, 200), p.y + rand(-90, 90), rand(40, 160), 2, '#ffd60a');
      return true;
    },
    end(m, e, p) {
      if (!m.ball.owner || m.ball.owner.team === p.team) m.mvNote(p, 'good');
    },
    react(m, e, p, o) {
      const q = e.marks[m.players.indexOf(o) % e.marks.length];
      return T.lured(m, e, p, o, q.x, q.y);
    },
  };

  // ================================================================ ZIZOU
  // COUNTERATTACK: a stance. Whoever punches or slides in goes down instead.
  Mv.DEFS['zizou.counter'] = {
    shout: 'COME ON THEN.',
    sig: { when: 'near', time: 2.4 },
    can: (m, p) => (nearest(m, p) > 170 ? 'Nobody near enough to try it' : ''),
    fire(m, p) {
      K.add(m, p, 'counter', { own: true, dur: p.sig.time });
      p.mvPose = 'karate';
      p.mvK = 0.55;
    },
    ai(m, p) {
      const d = nearest(m, p);
      return d < (m.ball.owner === p ? 120 : 65) && d > 35 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.counter = {
    step(m, e, p) {
      return p.state === 'free';
    },
    end(m, e, p) {
      // Nobody dared, and he still has it.
      if (m.ball.owner === p && p.state === 'free') m.mvNote(p, 'good');
      free(p);
    },
    // Who has seen it keeps his hands and feet to himself.
    react(m, e, p, o) {
      if (o.team === p.team || K.dist(o, p) > 130 || !K.heeds(m, e, o)) return false;
      const l = K.dist(o, p) || 1;
      m.moveTo(o, p.x + ((o.x - p.x) / l) * 135, p.y + ((o.y - p.y) / l) * 135, false);
      return true;
    },
  };
  // A punch or a slide has reached o (js/game.js). True: he was ready for it.
  Mv.parry = function (m, a, o) {
    const i = m.players.indexOf(o);
    const n = m.mvs.findIndex((e) => e.k === 'counter' && e.pi === i);
    if (n < 0 || a.team === o.team) return false;
    m.mvs.splice(n, 1); // one go, one answer
    free(o);
    K.knock(m, o, a, 1.1, -a.vx * 0.5 - K.dir(a) * 120, -a.vy * 0.4);
    m.say('NOT SO FAST!', o.x, o.y, 120, '#ffe94a', 34);
    m.puff('star', a.x, a.y, 60, 10, '#ffe94a');
    m.shake = Math.max(m.shake, 9);
    m.mvNote(o, 'good');
    m.mvNote(o, 'feat:fight');
    FS.Audio.sfx('punch');
    return true;
  };

  // SHOULDER TURN: a full spin round his man and away. The ball is open behind him.
  const turn = K.turn({ reach: 95, time: 0.5, shout: 'SHOULDER TURN!' });
  Mv.DEFS['zizou.turn'] = Object.assign({}, turn, {
    fire(m, p, q) {
      turn.fire(m, p, q);
      K.add(m, p, 'vortex', { dur: 1.3 });
    },
  });
  Mv.KINDS.vortex = {
    step(m, e, p) {
      if (e.t > 0.55) p.mvK = 1.28;
      return m.ball.owner === p;
    },
    end(m, e, p) {
      p.mvK = 0;
    },
  };

  // BULL RING: a red ring and a moment to step out of it. Who stays gets a charge and
  // a fight he starts behind in, though not by as much as with the HEADBUTT.
  const RING = 0.75;
  Mv.DEFS['zizou.bull'] = {
    shout: 'TORO!',
    variant: ['wide', 'keep'],
    sig: { when: 'near', reach: 250, wide: 1 },
    can(m, p) {
      if (m.ball.owner === p) return 'Not with the ball';
      const o = K.near(K.foes(m, p), p.x, p.y);
      return o && K.dist(o, p) < p.sig.reach * (p.sig.wide > 1 ? 1.3 : 1) ? '' : 'Nobody close enough';
    },
    fire(m, p) {
      const o = K.near(K.foes(m, p), p.x, p.y);
      const r = p.sig.reach * (p.sig.wide > 1 ? 1.3 : 1);
      K.add(m, p, 'bull', { own: true, dur: RING + 0.9, who: m.players.indexOf(o), x: p.x, y: p.y, r });
      p.mvPose = 'matador';
      p.mvDo = T.still;
    },
    ai(m, p) {
      if (m.ball.owner === p) return null;
      const o = m.ball.owner && m.ball.owner.team !== p.team ? m.ball.owner : null;
      return o && o.role !== 'gk' && K.dist(o, p) < 190 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.bull = {
    step(m, e, p) {
      if (p.state !== 'free') return false;
      if (e.t < RING) return true;
      const o = m.players[e.who];
      if (!K.open(o, p) || hyp(o.x - e.x, o.y - e.y) > e.r) {
        m.say('GONE!', p.x, p.y, 110, '#ffffff', 28);
        return false;
      }
      p.mvPose = 'head';
      p.mvDo = { lock: true, vx: ((o.x - p.x) / (K.dist(o, p) || 1)) * 640, vy: ((o.y - p.y) / (K.dist(o, p) || 1)) * 640 };
      m.puff('dust', p.x, p.y, 0, 2, '#d8d2c4');
      if (K.dist(o, p) > 42) return true;
      free(p);
      m.mvNote(p, 'good');
      m.startFight(p, o);
      if (m.fight) m.fight.bar = Math.max(m.fight.bar, 0.66);
      return false;
    },
    end(m, e, p) {
      free(p);
    },
    react(m, e, p, o) {
      if (m.players.indexOf(o) !== e.who || e.t < 0.2 || !K.heeds(m, e, o)) return false;
      const l = hyp(o.x - e.x, o.y - e.y) || 1;
      m.moveTo(o, clamp(e.x + ((o.x - e.x) / l) * (e.r + 90), 20, K.W() - 20), clamp(e.y + ((o.y - e.y) / l) * (e.r + 90), 20, K.H() - 20), true);
      return true;
    },
  };
})();
