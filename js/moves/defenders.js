'use strict';
// Fight Soccer — the defenders' moves. So far: Oscar Alba. The charge is also the
// captain's BULLDOZER (js/moves/captain.js).
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp } = FS;
  const hyp = Math.hypot;

  // ---------------------------------------------------------------- the straight charge
  // Head down, a drawn lane, dead straight, and a long skid before he can do anything.
  K.charge = function ({ wind, run, sp, skid, knock, shout, sweep, wall }) {
    function way(m, p, mx, my) {
      const s = K.stick(mx, my);
      if (s) return s;
      const o = m.ball.owner && m.ball.owner.team !== p.team ? m.ball.owner : m.ball;
      // Where he will be when the train gets there. Up and down it runs a little slower.
      const t = wind + K.dist(p, o) / sp;
      const x = o.x + (o.vx || 0) * t * 0.85 - p.x;
      const y = (o.y + (o.vy || 0) * t * 0.85 - p.y) / 0.82;
      const l = hyp(x, y) || 1;
      return { x: x / l, y: y / l };
    }
    return {
      shout,
      sig: { when: 'def' },
      can(m, p) {
        const o = m.ball.owner;
        if (o === p) return 'Not with the ball';
        return o && o.team === p.team ? 'His own side has the ball' : '';
      },
      aim: (m, p, mx, my) => way(m, p, mx, my),
      fire(m, p, v) {
        const far = run * (p.sig.wide || 1); // an upgrade takes it further
        const len = sp * far;
        K.add(m, p, 'charge', { own: true, dur: wind + far + skid + 0.1, wind, run: far, sp, skid, knock, sweep: !!sweep, wall: !!wall, out: p.y < K.H() / 2 ? -1 : 1, dx: v.x, dy: v.y, x0: p.x, y0: p.y, x1: p.x + v.x * len, y1: p.y + v.y * len * 0.82, stop: 0, on: false });
        p.mvPose = sweep ? 'low' : wall ? 'arms' : 'head';
        p.mvDo = { lock: true, vx: 0, vy: 0 };
        p.faceX = v.x; p.faceY = v.y;
        if (Math.abs(v.x) > 0.15) p.dir = v.x > 0 ? 1 : -1;
      },
      // A carrier a short charge away.
      ai(m, p) {
        const b = m.ball;
        // The carrier, or whoever is about to have it.
        const o = b.owner || K.near(K.foes(m, p), b.x, b.y);
        if (!o || o.team === p.team || o.role === 'gk' || (o.trick && o.trick !== 4) || (!b.owner && K.dist(o, b) > 90)) return null;
        const d = K.dist(p, o);
        // Not at a man running across him: he would be gone.
        const across = Math.abs((o.vx || 0) * (o.y - p.y) - (o.vy || 0) * (o.x - p.x)) / (d || 1);
        return d > 55 && d < Math.max(165, sp * run * 0.5) && across < 150 ? { mx: 0, my: 0 } : null;
      },
    };
  };
  Mv.KINDS.charge = {
    step(m, e, p) {
      if (p.state !== 'free') return false; // somebody stopped him
      if (e.t < e.wind) return true;
      if (!e.stop && e.t < e.wind + e.run) {
        if (!e.on) {
          e.on = true;
          m.say(e.sweep ? 'SWEEP!' : e.wall ? 'NOBODY PASSES!' : 'CHOO CHOO!', p.x, p.y, e.sweep || e.wall ? 75 : 120, '#ffffff', 32);
          if (e.sweep) p.mvPose = 'slide';
          if (e.wall) p.mvPose = 'slide';
          FS.Audio.sfx('whoosh');
        }
        p.mvDo = { lock: true, vx: e.dx * e.sp, vy: e.dy * e.sp * 0.82 };
        m.puff('dust', p.x, p.y, 0, 1, '#d8d2c4');
        for (const o of m.players) {
          if (!K.open(o, p) || o.z > 30 || K.dist(o, p) > 52) continue;
          const had = m.ball.owner === o;
          if (!K.knock(m, p, o, e.knock, e.dx * 240, e.dy * 200)) continue;
          m.shake = Math.max(m.shake, 9);
          FS.Audio.sfx('tackle');
          m.mvNote(p, 'good');
          if (had && e.sweep) {
            // Brushed out towards the nearer touchline, anyone's ball.
            const b = m.ball;
            b.vx = e.dx * 90;
            b.vy = e.out * 520;
            b.vz = 130;
            b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
            o.noBallT = 1;
            m.stats[p.team].steals++;
            m.credit(p, 'steal');
            m.fill(p.team, 'steal');
          } else if (had && !e.wall) {
            K.win(m, p);
            e.stop = e.t; // and there the train stops
          }
        }
        // The rampart stops the ball too.
        const b = m.ball;
        if (e.wall && !b.owner && b.z < 60 && !m.isSpecial() && b.lastTeam !== p.team && K.dist(b, p) < 46) {
          b.vx = e.dx * 260;
          b.vy = e.dy * 260;
          b.vz = 220;
          b.shot = false; b.passTo = null; b.passAt = -9; b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
          p.noBallT = 0.6;
          m.credit(p, 'block');
          m.mvNote(p, 'good');
        }
        return true;
      }
      // The skid: straight on, slower and slower, and nothing he can do.
      if (!e.stop) e.stop = e.t;
      const k = 1 - (e.t - e.stop) / e.skid;
      if (k <= 0) return false;
      p.mvPose = e.wall ? 'rise' : 'skid';
      const slip = e.wall ? 0.12 : 0.55;
      p.mvDo = { lock: true, vx: e.dx * e.sp * slip * k, vy: e.dy * e.sp * slip * 0.82 * k };
      m.puff('dust', p.x, p.y, 0, 1, '#8a8a8a');
      return true;
    },
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
    },
    // Step out of the lane.
    react(m, e, p, o) {
      if (o.team === p.team || e.stop || e.t < 0.18) return false; // a moment to see it
      const s = K.seg(o.x, o.y, e.x0, e.y0, e.x1, e.y1);
      if (s.d > 52 || !K.heeds(m, e, o)) return false;
      const side = (o.x - s.x) * -e.dy + (o.y - s.y) * e.dx >= 0 ? 1 : -1;
      let x = o.x - e.dy * side * 90;
      let y = o.y + e.dx * side * 90;
      if (y < 20 || y > K.H() - 20) (x = o.x + e.dy * side * 90), (y = o.y - e.dx * side * 90);
      m.moveTo(o, x, y, true);
      return true;
    },
  };
  Mv.DEFS['oscar.freight'] = K.charge({ wind: 0.45, run: 0.75, sp: 540, skid: 0.85, knock: 1.3, shout: 'FREIGHT TRAIN!' });

  // ---------------------------------------------------------------- DRAWBRIDGE
  // Arms out, feet planted: nothing low gets past. A chip does, and so does anyone
  // who walks round the end.
  const RISE = 0.35;
  const LOWER = 0.6;
  Mv.DEFS['oscar.drawbridge'] = {
    shout: 'DRAWBRIDGE!',
    sig: { when: 'def', time: 2.8, half: 92, top: 70 },
    can(m, p) {
      const o = m.ball.owner;
      return o && o.team !== p.team && K.dist(o, p) < 320 ? '' : 'Nobody coming with the ball';
    },
    aim(m, p) {
      const o = m.ball.owner;
      const l = K.dist(o, p) || 1;
      return { nx: (o.x - p.x) / l, ny: (o.y - p.y) / l };
    },
    fire(m, p, v) {
      K.add(m, p, 'bridge', { own: true, dur: RISE + p.sig.time + LOWER, time: p.sig.time, rise: RISE, half: p.sig.half, top: p.sig.top, nx: v.nx, ny: v.ny, x: p.x + v.nx * 34, y: p.y + v.ny * 28 });
      p.mvPose = 'spread';
      p.mvDo = { lock: true, vx: 0, vy: 0 };
      p.dir = p.faceX = v.nx >= 0 ? 1 : -1;
    },
    // Between a carrier and our goal, and him not too close to go round in one step.
    ai(m, p) {
      const o = m.ball.owner;
      if (!o || o.team === p.team || o.role === 'gk') return null;
      const d = K.dist(p, o);
      const own = m.goal(p.team);
      return d > 70 && d < 270 && Math.abs(p.x - own.x) < Math.abs(o.x - own.x) && Math.abs(o.x - own.x) < 700 ? { mx: 0, my: 0 } : null;
    },
  };
  // Where (x, y) is against the bridge: n in front (+) or behind, a along it.
  const side = (e, x, y) => ({ n: (x - e.x) * e.nx + (y - e.y) * e.ny, a: -(x - e.x) * e.ny + (y - e.y) * e.nx });
  const solid = (e) => e.t >= e.rise && e.t < e.rise + e.time;
  Mv.KINDS.bridge = {
    step(m, e, p) {
      if (p.state !== 'free' || m.ball.owner === p) return false; // down, or the ball is his
      if (e.t >= e.rise + e.time) p.mvPose = 'skid'; // lowering it: still stuck
      // Whoever walks into it with the ball walks back out.
      const o = m.ball.owner;
      if (solid(e) && o && o.team !== p.team) {
        const s = side(e, o.x, o.y);
        if (Math.abs(s.n) < 24 && Math.abs(s.a) < e.half) {
          const way = s.n >= 0 ? 1 : -1;
          o.x = clamp(e.x + e.nx * way * 24 - e.ny * s.a, 8, K.W() - 8);
          o.y = clamp(e.y + e.ny * way * 24 + e.nx * s.a, 8, K.H() - 8);
          if (!e.bumped) {
            e.bumped = true;
            m.say('NO ENTRY!', o.x, o.y, 100, '#ffd24a', 28);
            m.mvNote(p, 'good');
          }
        }
      }
      return true;
    },
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
    },
    // A loose ball about to cross it, low enough, comes back.
    ball(m, e, dt) {
      const b = m.ball;
      if (!solid(e) || b.owner || b.z > e.top || m.isSpecial()) return;
      const was = side(e, b.x, b.y);
      const will = side(e, b.x + b.vx * dt, b.y + b.vy * dt);
      if (was.n * will.n > 0 || Math.abs(will.a) > e.half) return;
      const vn = b.vx * e.nx + b.vy * e.ny;
      b.vx = (b.vx - 2 * vn * e.nx) * 0.45;
      b.vy = (b.vy - 2 * vn * e.ny) * 0.45;
      b.vz = Math.max(b.vz, 120);
      b.shot = false; b.fire = false; b.passTo = null; b.passAt = -9; b.curve = null;
      const p = m.players[e.pi];
      m.credit(p, 'block');
      m.mvNote(p, 'good');
      m.say('CLONK!', b.x, b.y, 80, '#ffd24a', 30);
      FS.Audio.sfx('bounce');
    },
    // Go round the nearer end.
    react(m, e, p, o) {
      if (m.ball.owner !== o || o.team === p.team) return false;
      const s = side(e, o.x, o.y);
      if (s.n < 0 || s.n > 130 || Math.abs(s.a) > e.half + 20 || !K.heeds(m, e, o)) return false;
      let way = e.way || (e.way = s.a >= 0 ? 1 : -1);
      if (e.y + e.nx * way * (e.half + 45) < 20 || e.y + e.nx * way * (e.half + 45) > K.H() - 20) way = e.way = -way;
      m.moveTo(o, e.x - e.ny * way * (e.half + 45) + e.nx * 20, e.y + e.nx * way * (e.half + 45) + e.ny * 20, true);
      return true;
    },
  };

  // ---------------------------------------------------------------- INFERNOZILLA
  // A shorter OSCARZILLA that leaves the ground burning behind him, and a longer
  // dizzy spell at the end. Jump the lava or go round it: it gets each man once.
  Mv.DEFS['oscar.inferno'] = {
    variant: ['time', 'boost'],
    shout: 'INFERNOZILLA!',
    sig: { when: 'any', time: 3.6, boost: 1.12, beast: true, dizzy: 2.5 },
    fire(m, p) {
      p.eff.star = p.eff.giant = p.sig.time;
      K.add(m, p, 'inferno', { own: true, dur: p.sig.time + 1, next: 0, burned: [], lava: [] });
      m.puff('fire', p.x, p.y, 10, 24, '#ff7a1f');
      m.shake = 18;
      FS.Audio.sfx('boom');
    },
    ai(m, p) {
      const o = m.ball.owner;
      return o && o.team !== p.team && o.role !== 'gk' && K.dist(o, p) < 320 ? { mx: 0, my: 0 } : null;
    },
  };
  Mv.KINDS.inferno = {
    step(m, e, p, dt) {
      if (p.eff.star <= 0) return false;
      m.stepZilla(p, dt);
      if (e.t >= e.next && p.state === 'free' && p.moving) {
        e.next = e.t + 0.22;
        // A new list each time: a replay keeps the old one as it was.
        e.lava = e.lava.concat([{ x: p.x, y: p.y, born: e.t }]).slice(-12);
      }
      e.lava = e.lava.filter((q) => e.t - q.born < 2);
      for (const o of m.players) {
        const i = m.players.indexOf(o);
        if (!K.open(o, p) || o.z > 8 || e.burned.includes(i)) continue;
        if (!e.lava.some((q) => e.t - q.born > 0.2 && hyp(q.x - o.x, (q.y - o.y) * 1.6) < 24)) continue;
        if (!K.knock(m, p, o, 0.7, -o.vx * 0.3, -o.vy * 0.3)) continue;
        e.burned = e.burned.concat([i]);
        m.say('HOT HOT HOT!', o.x, o.y, 90, '#ff7a1f', 28);
        m.puff('fire', o.x, o.y, 20, 10, '#ff7a1f');
      }
      return true;
    },
    // Time up: small again, seeing stars, and the ball is nobody's.
    end(m, e, p) {
      if (p.state === 'bin') return;
      p.eff.star = 0;
      m.shrink(p);
      p.dizzy = p.sig.dizzy;
    },
    // Who sees the lava jumps it.
    react(m, e, p, o) {
      if (o.team === p.team || m.ball.owner === o || o.z > 0 || hyp(o.vx, o.vy) < 60) return false;
      if (e.lava.some((v) => hyp(v.x - o.x - o.vx * 0.15, v.y - o.y - o.vy * 0.15) < 30) && K.heeds(m, e, o)) o.vz = 430;
      return false;
    },
  };
})();
