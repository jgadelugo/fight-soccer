'use strict';
// Fight Soccer — more forwards' moves, second part: Kyky, A Rainha, Josedelu.
// What they share is in tricksters.js.
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const T = Mv.tk;
  const { clamp, rand } = FS;
  const hyp = Math.hypot;
  const { goal, range, nearest, free } = T;

  // ================================================================ KYKY
  // AFTERIMAGE: he cuts across, and a copy of him runs straight on.
  Mv.DEFS['kyky.after'] = {
    shout: 'WHICH ONE?',
    sig: { when: 'ball' },
    fire(m, p, plan) {
      void plan;
      const o = K.near(K.foes(m, p), p.x, p.y);
      const s = m.seatOf(p);
      let way = s && Math.abs(s.inp.my) > 0.3 ? Math.sign(s.inp.my) : o && o.y > p.y ? -1 : 1;
      if (p.y + way * 110 < 25 || p.y + way * 110 > K.H() - 25) way = -way;
      K.add(m, p, 'after', { own: true, dur: 1.5, way, x: p.x, y: p.y, v: K.dir(p) * 340 });
      FS.Audio.sfx('whoosh');
    },
    ai(m, p) {
      const d = K.dir(p);
      const o = K.near(K.foes(m, p), p.x, p.y);
      return o && (o.x - p.x) * d > -10 && K.dist(o, p) < 140 && K.dist(o, p) > 40 ? { mx: d, my: 0 } : null;
    },
  };
  Mv.KINDS.after = {
    step(m, e, p, dt) {
      if (m.ball.owner && m.ball.owner.team !== p.team) return false;
      if (e.t < 0.34 && m.ball.owner === p) p.mvDo = { lock: true, vx: K.dir(p) * 110, vy: e.way * 340 };
      else {
        p.mvDo = null;
        p.mvK = m.ball.owner === p ? 1.18 : 0;
      }
      e.x = clamp(e.x + e.v * dt, 8, K.W() - 8);
      // A tackle on the copy finds nothing but air.
      for (const o of K.foes(m, p)) {
        if (o.state !== 'slide' || hyp(o.x - e.x, o.y - e.y) > 34) continue;
        m.puff('spark', e.x, e.y, 40, 20, '#7fe9ff');
        m.say('WRONG ONE!', e.x, e.y, 90, '#7fe9ff', 30);
        e.t = e.dur;
      }
      return true;
    },
    end(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good');
      free(p);
    },
    react: (m, e, p, o) => T.lured(m, e, p, o, e.x, e.y),
  };

  // SLINGSHOT: drawn back for the next pass, and then he is gone. Quicker off the
  // mark than the captain's SPRINGBOARD, and a computer team mate feeds him at once.
  const sling = K.sling({ time: 4.5, boost: 1.75, burst: 1.5, shout: 'SLINGSHOT!' });
  Mv.DEFS['kyky.sling'] = Object.assign({}, sling, {
    can: (m, p) => (m.ball.owner === p ? 'He needs a pass, not the ball' : ''),
    fire(m, p, plan) {
      sling.fire(m, p, plan);
      T.cue(m, p, 0.3, 2);
    },
  });

  // SOUND BARRIER: one dead straight sprint with a boom in front of it, then a long
  // skid. The lane is drawn first; no turning.
  Mv.DEFS['kyky.sonic'] = {
    wind: 0.55,
    pose: 'head',
    shout: 'SOUND BARRIER!',
    variant: ['time', 'boost'],
    sig: { when: 'ball', time: 0.75 },
    can: (m, p) => (Math.abs(goal(m, p).x - p.x) < 330 ? 'No room to sprint' : ''),
    aim: (m, p, mx, my) => ({ my }),
    track(m, p, plan) {
      const g = goal(m, p);
      const d = K.dir(p);
      const reach = Math.min(620, Math.max(0, (g.x - p.x) * d - 230));
      const ty = clamp(Math.abs(plan.my || 0) > 0.3 ? p.y + Math.sign(plan.my) * 190 : p.y + (g.cy - p.y) * 0.55, 30, K.H() - 30);
      const dx = d * reach;
      const l = hyp(dx, ty - p.y) || 1;
      Object.assign(plan, { sx: p.x, sy: p.y, ex: p.x + dx, ey: ty, ux: dx / l, uy: (ty - p.y) / l, len: l });
    },
    fire(m, p, q) {
      const run = Math.min(p.sig.time * (p.sig.boost || 1), q.len / 830);
      K.add(m, p, 'sonic', { own: true, dur: run + 0.7, run, sx: q.sx, sy: q.sy, ex: q.ex, ey: q.ey, ux: q.ux, uy: q.uy, hit: [] });
      p.mvPose = 'head';
      m.say('BOOOM!', p.x, p.y, 130, '#7fe9ff', 44);
      m.puff('dust', p.x, p.y, 0, 22, '#ffffff');
      m.shake = 14;
      FS.Audio.sfx('boom');
    },
    ai(m, p) {
      const d = range(m, p);
      return Math.abs(goal(m, p).x - p.x) > 500 && d < 950 && nearest(m, p) > 55 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.sonic = {
    step(m, e, p) {
      if (p.state !== 'free' || m.ball.owner !== p) return false;
      if (e.t < e.run) {
        p.mvDo = { lock: true, vx: e.ux * 830, vy: e.uy * 830 };
        p.dir = e.ux >= 0 ? 1 : -1;
        m.puff('dust', p.x, p.y, 0, 2, '#ffffff');
        for (const o of K.foes(m, p)) {
          const i = m.players.indexOf(o);
          if (e.hit.includes(i) || o.z > 25 || K.dist(o, p) > 70 || (o.x - p.x) * e.ux + (o.y - p.y) * e.uy < -5) continue;
          const side = (o.x - p.x) * -e.uy + (o.y - p.y) * e.ux >= 0 ? 1 : -1;
          e.hit = e.hit.concat([i]);
          if (K.knock(m, p, o, 0.6, -e.uy * side * 260, e.ux * side * 220)) m.mvNote(p, 'good');
        }
        return true;
      }
      // Slowing down takes a while, and anyone can walk up.
      const k = 1 - (e.t - e.run) / 0.7;
      p.mvPose = 'skid';
      p.mvDo = { lock: true, vx: e.ux * 300 * Math.max(0, k), vy: e.uy * 300 * Math.max(0, k) };
      return k > 0;
    },
    end(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good');
      free(p);
    },
    react(m, e, p, o) {
      if (o.team === p.team || e.t > e.run || e.t < 0.1) return false;
      const s = K.seg(o.x, o.y, e.sx, e.sy, e.ex, e.ey);
      if (s.d > 75 || !K.heeds(m, e, o)) return false;
      const side = (o.x - s.x) * -e.uy + (o.y - s.y) * e.ux >= 0 ? 1 : -1;
      m.moveTo(o, o.x - e.uy * side * 90, clamp(o.y + e.ux * side * 90, 20, K.H() - 20), true);
      return true;
    },
  };

  // ================================================================ A RAINHA
  // SAMBA CIRCLE: a dance step on the floor that draws defenders in, open on the
  // side towards their goal. Walking against it works.
  Mv.DEFS['rainha.circle'] = {
    shout: 'DANCE WITH ME!',
    sig: { when: 'ball', time: 1.8 },
    can: (m, p) => (nearest(m, p) > 240 ? 'Nobody near to lure' : ''),
    fire(m, p) {
      K.add(m, p, 'circle', { own: true, dur: p.sig.time, x: p.x - K.dir(p) * 25, y: p.y, r: 235, open: K.dir(p) > 0 ? 0 : Math.PI });
      m.mvNote(p, 'feat:skill');
      FS.Audio.sfx('whoosh');
    },
    ai(m, p) {
      const d = nearest(m, p);
      return d < 170 && d > 40 ? { mx: 0, my: 0 } : null;
    },
  };
  // Is (x, y) in the open side of the circle?
  const open = (e, x, y) => Math.cos(Math.atan2(y - e.y, x - e.x) - e.open) > 0.65;
  Mv.KINDS.circle = {
    step(m, e, p, dt) {
      if (m.ball.owner && m.ball.owner.team !== p.team) return false;
      p.mvK = m.ball.owner === p ? 1.22 : 0;
      for (const o of K.foes(m, p)) {
        const d = hyp(e.x - o.x, e.y - o.y);
        if (o.state !== 'free' || d > e.r || d < 26 || open(e, o.x, o.y)) continue;
        o.x = clamp(o.x + ((e.x - o.x) / d) * 120 * dt, 8, K.W() - 8);
        o.y = clamp(o.y + ((e.y - o.y) / d) * 120 * dt, 8, K.H() - 8);
      }
      return true;
    },
    end(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good');
      free(p);
    },
    react(m, e, p, o) {
      return o.team !== p.team && hyp(o.x - e.x, o.y - e.y) < e.r && T.lured(m, e, p, o, e.x, e.y);
    },
  };

  // OFFBEAT: a whole beat on one foot, and their keeper may come out for it. Then
  // over the top.
  const dink = K.dink({ wind: 0.75, far: 640, shout: 'AND… ONE…' });
  const BITE = { beginner: 0.8, easy: 0.65, normal: 0.45, hard: 0.3 };
  Mv.DEFS['rainha.offbeat'] = Object.assign({}, dink, {
    aim(m, p, mx, my) {
      const k = K.keeper(m, 1 - p.team);
      if (k && Math.random() < BITE[K.skill(m, k.team)]) K.add(m, k, 'bite', { dur: 1, x: clamp(k.x - K.dir(p) * 85, 20, K.W() - 20), y: k.y });
      return dink.aim(m, p, mx, my);
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 140 && d < 625 && nearest(m, p) > 30 ? { mx: 0, my: 0 } : null;
    },
  });
  // A keeper who could not wait.
  Mv.KINDS.bite = {
    step(m, e, p) {
      if (m.ball.owner === p) return false;
      T.run(p, e.x, e.y, 190);
      return true;
    },
    end(m, e, p) {
      p.mvDo = null;
    },
  };

  // PARADE: a marching trail of ribbons behind her that trips whoever walks into
  // it. It sways. Jump it or go round.
  Mv.DEFS['rainha.parade'] = {
    shout: 'PARADE!',
    variant: ['time', 'boost'],
    sig: { when: 'ball', time: 4 },
    fire(m, p) {
      K.add(m, p, 'parade', { own: true, dur: p.sig.time, next: 0, trail: [], hit: [] });
      m.puff('confetti', p.x, p.y, 70, 30, '#ffd60a');
    },
    ai(m, p) {
      const d = nearest(m, p);
      return d < 220 && d > 45 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.parade = {
    step(m, e, p) {
      if (m.ball.owner && m.ball.owner.team !== p.team) return false;
      p.mvK = m.ball.owner === p ? 1.12 : 0;
      if (e.t >= e.next && p.moving) {
        e.next = e.t + 0.14;
        e.trail = e.trail.concat([{ x: p.x, y: p.y, born: e.t }]).slice(-16);
      }
      e.trail = e.trail.filter((q) => e.t - q.born < 2.4);
      for (const o of K.foes(m, p)) {
        const i = m.players.indexOf(o);
        if (o.z > 8 || e.hit.includes(i)) continue;
        if (!e.trail.some((q) => e.t - q.born > 0.2 && hyp(q.x - o.x, (q.y + 22 * Math.sin(e.t * 5 + q.born * 9) - o.y) * 1.5) < 26)) continue;
        if (!K.knock(m, p, o, 0.6, -o.vx * 0.2, -o.vy * 0.2)) continue;
        e.hit = e.hit.concat([i]);
        m.say('TRIP!', o.x, o.y, 90, '#ff7ad9', 28);
      }
      return true;
    },
    end(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good');
      free(p);
    },
    react(m, e, p, o) {
      if (o.team === p.team || o.z > 0 || hyp(o.vx, o.vy) < 60) return false;
      if (e.trail.some((q) => hyp(q.x - o.x - o.vx * 0.15, q.y - o.y - o.vy * 0.15) < 32) && K.heeds(m, e, o)) o.vz = 430;
      return false;
    },
  };

  // ================================================================ JOSEDELU
  // DOUBLE VOLLEY: up off his own boot, then smashed on the way down. Between the two
  // touches it is anyone's.
  Mv.DEFS['josedelu.double'] = {
    shout: 'ONE… TWO!',
    variant: ['speed', 'keep'],
    sig: { when: 'ball' },
    can: (m, p) => (range(m, p) > 560 ? 'Too far from goal' : ''),
    aim: (m, p, mx, my) => ({ my }),
    fire(m, p, plan) {
      const b = m.ball;
      K.release(m, p, null);
      b.z = 6;
      b.vx = K.dir(p) * 70;
      b.vy = 0;
      b.vz = 390;
      p.noBallT = 0.6;
      K.add(m, p, 'double', { own: true, dur: 1, kick: b.kickId, my: plan.my || 0 });
      FS.Audio.sfx('jump');
    },
    ai(m, p) {
      const d = range(m, p);
      return d > 130 && d < 440 && nearest(m, p) > 72 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.double = {
    step(m, e, p) {
      const b = m.ball;
      if (!T.up(p) || b.owner || b.kickId !== e.kick) return false;
      p.noBallT = 0.2;
      p.mvDo = { lock: true, vx: K.dir(p) * 70, vy: 0 };
      b.vx = (p.x + K.dir(p) * 16 - b.x) * 8;
      b.vy = (p.y - b.y) * 8;
      if (e.t < 0.36 || b.z > 62) return true;
      p.noBallT = 0;
      const to = T.corner(m, p, e.my);
      p.vz = 260;
      T.strike(m, p, to.x, to.y, 28, 1280, false);
      m.say('BANG!', p.x, p.y, 120, '#ffe94a', 36);
      return false;
    },
    end(m, e, p) {
      free(p);
    },
  };

  // CRASH THE POST: he tears off to the near post and the cross follows him.
  Mv.DEFS['josedelu.crash'] = {
    shout: 'NEAR POST!',
    sig: { when: 'any' },
    can(m, p) {
      const o = m.ball.owner;
      if (!o || o === p || o.team !== p.team) return 'A team mate needs the ball';
      return Math.abs(goal(m, p).x - p.x) > 640 ? 'Too far from the post' : '';
    },
    fire(m, p) {
      const g = goal(m, p);
      const o = m.ball.owner;
      const y = g.cy + (o.y < g.cy ? -1 : 1) * (g.y1 - g.cy - 8);
      const x = g.x - K.dir(p) * 105;
      K.add(m, p, 'crash', { own: true, dur: 2.6, x, y, cross: -1 });
      T.cue(m, p, Math.min(1, hyp(x - p.x, y - p.y) / 500), 2);
    },
    ai(m, p) {
      const o = m.ball.owner;
      const g = goal(m, p);
      return o && o !== p && o.team === p.team && !m.seatOf(o) && Math.abs(g.x - p.x) < 520 && Math.abs(g.x - p.x) > 90 && Math.abs(g.x - o.x) < 620 && K.dist(o, p) > 120 ? { mx: 0, my: 0 } : null;
    },
  };
  // His first touch of a team mate's ball goes at goal.
  function firstTime(m, p, sp, soft, h) {
    const mine = m.ball.lastTeam === p.team && m.ball.lastKicker !== p;
    p.noBallT = 0;
    const to = T.corner(m, p, m.seatOf(p) ? m.seatOf(p).inp.my : 0);
    if (mine) m.mvNote(p, 'feat:first');
    T.strike(m, p, to.x, to.y, h, sp, soft);
  }
  Mv.KINDS.crash = {
    step(m, e, p) {
      if (p.state !== 'free' || (m.ball.owner && m.ball.owner.team !== p.team)) return false;
      T.run(p, e.x, e.y, 360);
      p.noBallT = 0.2;
      T.loft(m, p, e, 40, e);
      if (!T.atHim(m, p, 42, 0, 100) || m.ball.lastKicker === p) return true;
      firstTime(m, p, 1150, true, 26);
      m.say('CRASH!', p.x, p.y, 120, '#ffe94a', 34);
      return false;
    },
    end(m, e, p) {
      free(p);
    },
    // Get there first.
    react(m, e, p, o) {
      if (o.team === p.team || K.near(K.foes(m, p), e.x, e.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x, e.y, true);
      return true;
    },
  };

  // THUNDERCLAP: he plants himself and swings at the cross as it lands on his spot.
  // A pass that is off the spot and he hits nothing but air.
  Mv.DEFS['josedelu.thunder'] = {
    shout: 'CHARGING…',
    variant: ['speed', 'keep'],
    sig: { when: 'any' },
    can(m, p) {
      const o = m.ball.owner;
      if (!o || o === p || o.team !== p.team) return 'A team mate needs the ball';
      return range(m, p) > 620 ? 'Too far from goal' : '';
    },
    fire(m, p) {
      K.add(m, p, 'thunder', { own: true, dur: 2.4, x: p.x, y: p.y, cross: -1, best: 999 });
      T.cue(m, p, 0.35, 1.8);
      p.mvPose = 'coil';
      p.mvDo = T.still;
    },
    ai(m, p) {
      const o = m.ball.owner;
      const d = range(m, p);
      return o && o !== p && o.team === p.team && !m.seatOf(o) && o.role !== 'gk' && d < 605 && d > 100 && K.dist(o, p) > 80 && K.dist(o, p) < 600 && nearest(m, p) > 35 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.thunder = {
    step(m, e, p) {
      if (p.state !== 'free' || (m.ball.owner && m.ball.owner.team !== p.team)) return false;
      p.mvDo = T.still;
      p.noBallT = 0.2;
      p.dir = K.dir(p);
      T.loft(m, p, e, 44);
      const b = m.ball;
      const d = hyp(b.x - p.x, b.y - p.y);
      if (b.owner || b.lastKicker === p) return true;
      if (T.atHim(m, p, 40, 0, 100)) {
        firstTime(m, p, 1500, false, 22);
        m.say('THUNDERCLAP! 🌩️', p.x, p.y, 160, '#7fe9ff', 42);
        m.puff('spark', p.x, p.y, 30, 30, '#7fe9ff');
        m.shake = 18;
        m.slow = Math.max(m.slow, 0.25);
        FS.Audio.sfx('boom');
        return false;
      }
      e.best = Math.min(e.best, d);
      if (e.best < 80 && d > e.best + 30) {
        m.say('AIR SHOT!', p.x, p.y, 110, '#ffffff', 30);
        m.knock(p, 0.6, rand(-40, 40), 0, true);
        return false;
      }
      return true;
    },
    end(m, e, p) {
      free(p);
    },
    react(m, e, p, o) {
      if (o.team === p.team || K.near(K.foes(m, p), p.x, p.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, p.x - 24, p.y, true);
      return true;
    },
  };
})();
