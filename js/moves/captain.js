'use strict';
// Fight Soccer — a Legend of your own, as captain: small, adapted copies of the
// stars' tricks, in his colour and with his shout. c.basic and c.full are his own
// power and live in js/powers.js. The guard, the wall shot, the leap, the roll, the
// late dink and the springboard are written here for the stars to borrow too.
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp, rand } = FS;
  const hyp = Math.hypot;

  // ---------------------------------------------------------------- guard a passing lane
  // He plants himself on the line from the ball to one of their men. r: how far he
  // can lunge for it. The lane is drawn: pass somewhere else, chip it, or dribble.
  K.guard = function ({ r, time, reach, shout }) {
    // The man to cut off: the one the stick points at, else the nearest to our goal.
    function lane(m, p, mx, my, far) {
      const o = m.ball.owner;
      if (!o || o.team === p.team || o.role === 'gk') return null;
      const s = K.stick(mx, my);
      const own = m.goal(p.team);
      const score = (q) => (s ? ((q.x - p.x) * s.x + (q.y - p.y) * s.y) / (K.dist(p, q) || 1) : -hyp(q.x - own.x, q.y - own.cy));
      const likely = s ? null : m.bestPass(o);
      for (const q of K.mates(m, o).sort((a, c) => (c === likely) - (a === likely) || score(c) - score(a))) {
        const t = clamp(K.seg(p.x, p.y, o.x, o.y, q.x, q.y).t, 0.3, 0.75);
        const x = o.x + (q.x - o.x) * t;
        const y = o.y + (q.y - o.y) * t;
        if (hyp(x - p.x, y - p.y) <= (far || reach)) return { to: m.players.indexOf(q), x, y };
      }
      return null;
    }
    K.lane = (m, p, mx, my, far) => lane(m, p, mx, my, far);
    return {
      shout,
      sig: { when: 'def', time, r },
      can: (m, p) => (m.ball.owner === p ? 'Not with the ball' : lane(m, p, 0, 0) ? '' : 'No passing lane close by'),
      aim: (m, p, mx, my) => lane(m, p, mx, my) || lane(m, p, 0, 0),
      fire(m, p, q) {
        const d = hyp(q.x - p.x, q.y - p.y);
        K.add(m, p, 'guard', { own: true, dur: p.sig.time + 0.3, x: q.x, y: q.y, to: q.to, from: m.players.indexOf(m.ball.owner), r: p.sig.r, v: Math.max(260, d / 0.25) });
        p.mvPose = 'guard';
        p.mvDo = { lock: true, vx: 0, vy: 0 };
      },
      ai(m, p) {
        if (!lane(m, p, 0, 0)) return null;
        const o = m.ball.owner;
        const own = m.goal(p.team);
        return Math.abs(o.x - own.x) < 1000 && K.dist(o, p) > 50 ? { mx: 0, my: 0 } : null;
      },
    };
  };
  Mv.KINDS.guard = {
    step(m, e, p, dt) {
      if (p.state !== 'free') return false;
      // He shuffles along with the lane while the same man still has it.
      const a = m.players[e.from];
      if (m.ball.owner === a) {
        const c = m.players[e.to];
        const at = e.at === undefined ? (e.at = K.seg(e.x, e.y, a.x, a.y, c.x, c.y).t) : e.at;
        const x = a.x + (c.x - a.x) * at;
        const y = a.y + (c.y - a.y) * at;
        const l = hyp(x - e.x, y - e.y);
        const go = Math.min(1, (170 * dt) / (l || 1));
        e.x += (x - e.x) * go;
        e.y += (y - e.y) * go;
      }
      const d = hyp(e.x - p.x, e.y - p.y);
      const v = Math.min(e.v, d * 12);
      p.mvDo = d > 3 ? { lock: true, vx: ((e.x - p.x) / d) * v, vy: ((e.y - p.y) / d) * v } : { lock: true, vx: 0, vy: 0 };
      const b = m.ball;
      // Their ball, loose and low, within a lunge of where he stands: he has it.
      if (!b.owner && b.lastTeam !== p.team && !m.isSpecial() && b.z < 70 && hyp(b.x - p.x, b.y - p.y) < e.r) {
        K.win(m, p);
        m.say('GOOD DOG!', p.x, p.y, 110, p.sig.color || '#ffffff', 30);
        m.mvNote(p, 'good');
        return false;
      }
      return m.ball.owner !== p;
    },
    end(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good');
      p.mvPose = '';
      p.mvDo = null;
    },
  };
  Mv.DEFS['c.lane'] = K.guard({ r: 70, time: 3.2, reach: 140, shout: 'GUARD DOG!' });

  // ---------------------------------------------------------------- the wall shot
  // Off the side of the cage and in. The wall spot and the whole line are drawn, and
  // a body on the line can block it.
  K.bank = function ({ sp, wind, far, shout }) {
    function line(m, p, my) {
      const b = m.ball;
      const g = m.goal(1 - p.team);
      const ty = g.cy + K.side(m, p, 0) * (g.y1 - g.cy - 30);
      // The stick picks the wall; left alone, the nearer one.
      const wall = Math.abs(my) > 0.3 ? (my < 0 ? 5 : K.H() - 5) : b.y < K.H() / 2 ? 5 : K.H() - 5;
      const near = Math.abs(wall - b.y);
      const after = Math.abs(wall - ty);
      const dx = g.x - b.x;
      const T = clamp(hyp(dx, near + after / 0.7) / (sp * (p.sig.speed || 1)), 0.2, 1.2);
      return { x0: b.x, y0: b.y, wx: b.x + (dx * near) / (near + after / 0.7 || 1), wy: wall, x1: g.x, y1: ty, T };
    }
    return {
      wind,
      shout,
      sig: { when: 'ball' },
      can(m, p) {
        const g = m.goal(1 - p.team);
        return hyp(g.x - p.x, g.cy - p.y) > far ? 'Too far from goal' : '';
      },
      aim: (m, p, mx, my) => ({ my }),
      track(m, p, plan) {
        Object.assign(plan, line(m, p, plan.my));
      },
      fire(m, p, plan) {
        const q = line(m, p, plan.my);
        const b = m.ball;
        const hT = rand(16, 40);
        b.vx = (q.x1 - b.x) / q.T;
        b.vy = (q.wy - b.y + (q.wy - q.y1) / 0.7) / q.T;
        b.vz = clamp((hT - b.z + 0.5 * m.ballG() * q.T * q.T) / q.T, -600, 640);
        K.shot(m, p, true);
        K.add(m, p, 'flight', { dur: q.T + 0.1, x0: q.x0, y0: q.y0, wx: q.wx, wy: q.wy, x1: q.x1, y1: q.y1, kick: b.kickId });
      },
      ai(m, p) {
        const g = m.goal(1 - p.team);
        const d = hyp(g.x - p.x, g.cy - p.y);
        if (d > far * 0.85 || d < 150) return null;
        // Worth it when the straight way is shut, or it is a long way.
        const shut = d > 330 || K.foes(m, p).some((o) => K.seg(o.x, o.y, p.x, p.y, g.x, g.cy).d < 55);
        const q = line(m, p, 0);
        const clear = !K.foes(m, p).some((o) => K.seg(o.x, o.y, q.x0, q.y0, q.wx, q.wy).d < 35 || K.dist(o, p) < 60);
        return shut && clear ? { mx: 0, my: 0 } : null;
      },
    };
  };
  // The drawn line of a shot in the air, until it gets there or is stopped.
  Mv.KINDS.flight = {
    step: (m, e) => m.ball.kickId === e.kick && !m.ball.owner && m.ball.shot,
  };
  Mv.DEFS['c.bank'] = K.bank({ sp: 900, wind: 0.5, far: 520, shout: 'OFF THE WALL!' });

  // ---------------------------------------------------------------- the leap
  // A crouch, a circle on the ground, and he is in the air to it. Where he was is
  // left open, and he lands in a crouch.
  K.leap = function ({ far, air, rest, catchR, shout, all }) {
    const CROUCH = 0.22;
    function spot(m, p, mx, my) {
      const s = K.stick(mx, my);
      if (s) return { x: clamp(p.x + s.x * far, 14, K.W() - 14), y: clamp(p.y + s.y * far * 0.82, 14, K.H() - 14) };
      const b = m.ball;
      const o = b.owner === p ? { x: p.x + K.dir(p) * far, y: p.y, vx: 0, vy: 0 } : b.owner || b;
      const x = o.x + (o.vx || 0) * (CROUCH + air) * 0.85 - p.x;
      const y = o.y + (o.vy || 0) * (CROUCH + air) * 0.85 - p.y;
      const k = Math.min(1, far / (hyp(x, y) || 1));
      return { x: clamp(p.x + x * k, 14, K.W() - 14), y: clamp(p.y + y * k, 14, K.H() - 14) };
    }
    return {
      shout,
      sig: { when: 'any' },
      aim: spot,
      fire(m, p, q) {
        K.add(m, p, 'leap', { own: true, dur: CROUCH + air + rest, crouch: CROUCH, air, x: q.x, y: q.y, catchR, all: !!all, up: false, down: false });
        p.mvPose = 'crouch';
        p.mvDo = { lock: true, vx: 0, vy: 0 };
      },
      ai(m, p) {
        const b = m.ball;
        const o = b.owner;
        if (o === p) return K.foes(m, p).some((q) => K.dist(q, p) < 55) && !K.foes(m, p).some((q) => hyp(q.x - p.x - K.dir(p) * far, q.y - p.y) < 70) ? { mx: K.dir(p), my: 0 } : null;
        if (o && (o.team === p.team || o.role === 'gk')) return null;
        const q = o || b;
        // A man running away will not be there when he lands.
        if (o && (o.vx || 0) * (o.x - p.x) + (o.vy || 0) * (o.y - p.y) > 60 * K.dist(p, o)) return null;
        const t = CROUCH + air;
        const d = hyp(q.x + (q.vx || 0) * t * 0.85 - p.x, q.y + (q.vy || 0) * t * 0.85 - p.y);
        return K.dist(p, q) > 60 && d > 40 && d < far ? { mx: 0, my: 0 } : null; // near enough to reach
      },
    };
  };
  Mv.KINDS.leap = {
    step(m, e, p) {
      if (p.state !== 'free') return false;
      if (e.t < e.crouch) return true;
      if (!e.up) {
        e.up = true;
        p.vz = (m.gP * e.air) / 2;
        p.z = 1;
        p.mvDo = { lock: true, vx: (e.x - p.x) / e.air, vy: (e.y - p.y) / e.air };
        p.mvPose = '';
        FS.Audio.sfx('jump');
      }
      if (e.t < e.crouch + e.air) return true;
      if (!e.down) {
        e.down = true;
        p.z = p.vz = 0;
        p.mvPose = 'crouch';
        p.mvDo = { lock: true, vx: 0, vy: 0 };
        m.puff('dust', p.x, p.y, 0, 12, '#d8d2c4');
        m.shake = Math.max(m.shake, 8);
        const b = m.ball;
        const o = b.owner;
        if (e.all) {
          for (const q of K.foes(m, p)) {
            if (q === o || K.dist(q, p) > e.catchR) continue;
            if (K.knock(m, p, q, 0.7, (q.x - p.x) * 3, (q.y - p.y) * 3)) m.mvNote(p, 'good');
          }
        }
        if (o === p) m.mvNote(p, 'good'); // over them with it
        if (o && o.team !== p.team && o.role !== 'gk' && K.dist(o, p) < e.catchR && K.knock(m, p, o, 0.7, 0, 0)) {
          K.win(m, p);
          m.mvNote(p, 'good');
        } else if (!o && b.z < 70 && hyp(b.x - p.x, b.y - p.y) < e.catchR && !m.isSpecial()) {
          if (b.lastTeam !== p.team) K.win(m, p);
          else m.give(p);
          m.mvNote(p, 'good');
        }
      }
      return true;
    },
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
    },
    // The one under it gets out of the circle.
    react(m, e, p, o) {
      if (o.team === p.team || m.ball.owner !== o || e.down || hyp(o.x - e.x, o.y - e.y) > e.catchR + 20 || !K.heeds(m, e, o)) return false;
      const l = hyp(o.x - e.x, o.y - e.y) || 1;
      m.moveTo(o, o.x + ((o.x - e.x) / l) * 90 + K.dir(o) * 20, o.y + ((o.y - e.y) / l) * 90, true);
      return true;
    },
  };
  Mv.DEFS['c.leap'] = K.leap({ far: 190, air: 0.55, rest: 0.55, catchR: 48, shout: 'BOING!' });

  // ---------------------------------------------------------------- roll past a marker
  // A spin to the far side of the man on him. The ball trails behind: a second
  // defender can simply take it.
  K.turn = function ({ reach, time, shout }) {
    const marker = (m, p) => {
      const o = K.near(K.foes(m, p), p.x, p.y);
      return o && K.dist(o, p) < reach ? o : null;
    };
    return {
      shout,
      sig: { when: 'ball' },
      can: (m, p) => (marker(m, p) ? '' : 'Nobody close enough to roll'),
      aim(m, p, mx, my) {
        const o = marker(m, p);
        const way = Math.abs(my) > 0.3 ? Math.sign(my) : o.y > p.y ? -1 : 1;
        const x = clamp(o.x + K.dir(p) * 55, 14, K.W() - 14);
        let y = o.y + way * 34;
        if (y < 14 || y > K.H() - 14) y = o.y - way * 34;
        return { x, y, who: m.players.indexOf(o) };
      },
      fire(m, p, q) {
        K.add(m, p, 'turn', { own: true, dur: time, who: q.who });
        p.mvPose = 'turn';
        p.mvDo = { lock: true, vx: (q.x - p.x) / time, vy: (q.y - p.y) / time };
        const o = m.players[q.who];
        o.dizzy = Math.max(o.dizzy, 0.55);
        m.say('OLÉ!', o.x, o.y, 110, '#ffffff', 28);
        FS.Audio.sfx('whoosh');
      },
      ai(m, p) {
        const o = marker(m, p);
        if (!o || (o.x - p.x) * K.dir(p) < -10) return null;
        return K.foes(m, p).filter((q) => K.dist(q, p) < 150).length < 2 ? { mx: 0, my: 0 } : null;
      },
    };
  };
  Mv.KINDS.turn = {
    step(m, e, p) {
      if (p.state !== 'free' || m.ball.owner !== p) return false;
      const b = m.ball;
      // The ball is out behind him: anyone else's toe will do.
      for (const o of m.players) {
        if (o.team === p.team || o.role === 'gk' || m.players.indexOf(o) === e.who || o.state === 'down' || o.state === 'bin' || o.frozen > 0 || o.dizzy > 0) continue;
        if (hyp(o.x - b.x, o.y - b.y) > (o.state === 'slide' ? 32 : 24)) continue;
        b.owner = null;
        b.vx = (b.x - p.x) * 3; b.vy = (b.y - p.y) * 3; b.vz = 120;
        b.lastTeam = o.team; b.lastKicker = o; b.kickId++;
        p.noBallT = 0.8;
        m.stats[o.team].steals++;
        m.credit(o, 'steal');
        m.say('NICKED IT!', o.x, o.y, 90, '#ffffff', 28);
        return false;
      }
      return true;
    },
    end(m, e, p) {
      if (m.ball.owner === p) m.mvNote(p, 'good');
      p.mvPose = '';
      p.mvDo = null;
    },
  };
  Mv.DEFS['c.turn'] = K.turn({ reach: 80, time: 0.45, shout: 'ROLL AWAY!' });

  // ---------------------------------------------------------------- the late dink
  // He waits a whole beat, then lifts it over. The beat is the time to get him.
  K.dink = function ({ wind, far, shout }) {
    const to = (m, p, my) => {
      const g = m.goal(1 - p.team);
      return { x: g.x, y: g.cy + K.side(m, p, my) * (g.y1 - g.cy) * 0.4 };
    };
    return {
      wind,
      pose: 'beat',
      shout,
      sig: { when: 'ball' },
      can(m, p) {
        const g = m.goal(1 - p.team);
        const d = hyp(g.x - p.x, g.cy - p.y);
        return d > far ? 'Too far from goal' : d < 110 ? 'Too close to chip' : '';
      },
      aim: (m, p, mx, my) => ({ my }),
      track(m, p, plan) {
        Object.assign(plan, to(m, p, plan.my), { x0: p.x + K.dir(p) * 14, y0: p.y });
      },
      fire(m, p, plan) {
        const q = to(m, p, plan.my);
        const b = m.ball;
        const dx = q.x - b.x;
        const dy = q.y - b.y;
        const T = clamp(hyp(dx, dy) / 300, 0.9, 1.35);
        b.vx = dx / T;
        b.vy = dy / T;
        b.vz = clamp((52 - b.z + 0.5 * m.ballG() * T * T) / T, -250, 900);
        K.shot(m, p, true);
        b.lob = b.kickId;
        K.add(m, p, 'flight', { dur: T + 0.1, x0: b.x, y0: b.y, x1: q.x, y1: q.y, kick: b.kickId });
        m.say('…NOW!', p.x, p.y, 110, p.sig.color || '#ffffff', 34);
      },
      // With the keeper off his line, and nobody about to get him during the beat.
      ai(m, p) {
        const g = m.goal(1 - p.team);
        const d = hyp(g.x - p.x, g.cy - p.y);
        const k = K.keeper(m, 1 - p.team);
        if (d < 130 || K.foes(m, p).some((o) => K.dist(o, p) < 55)) return null;
        return !k || Math.abs(k.x - g.x) > 18 || d < 470 ? { mx: 0, my: 0 } : null;
      },
    };
  };
  Mv.DEFS['c.dink'] = K.dink({ wind: 0.6, far: 540, shout: 'WAIT FOR IT…' });

  // ---------------------------------------------------------------- the springboard
  // Coiled for the next pass to him. Stick to him and it never goes off.
  K.sling = function ({ time, boost, burst, shout }) {
    return {
      shout,
      sig: { when: 'any', time, burst: boost },
      aim: () => ({}),
      fire(m, p) {
        K.add(m, p, 'spring', { own: true, dur: p.sig.time, mark: 0, go: 0, burst });
        p.mvPose = 'spring';
      },
      ai(m, p) {
        const o = m.ball.owner;
        if (!o || o === p || o.team !== p.team) return null;
        return K.foes(m, p).some((q) => K.dist(q, p) < 110) ? null : { mx: 0, my: 0 };
      },
    };
  };
  Mv.KINDS.spring = {
    step(m, e, p, dt) {
      if (e.go > 0) {
        e.go -= dt;
        m.puff('spark', p.x, p.y, 20, 1, p.sig.color || '#7fe9ff');
        return e.go > 0;
      }
      if (K.foes(m, p).some((q) => K.dist(q, p) < 55)) e.mark += dt;
      else e.mark = Math.max(0, e.mark - dt * 0.5);
      if (e.mark > 0.9 || e.t > e.dur - 0.05) {
        m.say(e.mark > 0.9 ? 'MARKED OUT!' : 'TOO LATE…', p.x, p.y, 100, '#ffffff', 26);
        return false;
      }
      return true;
    },
    // A pass from a team-mate: off he goes.
    got(m, e, p, from) {
      if (e.go > 0 || !from || from === p || from.team !== p.team) return;
      e.go = e.burst;
      e.t = 0;
      e.dur = e.burst + 0.1;
      p.mvPose = '';
      p.mvK = p.sig.burst;
      p.stamina = 1;
      p.tired = false;
      m.say('SPROING!', p.x, p.y, 120, p.sig.color || '#7fe9ff', 36);
      m.puff('dust', p.x, p.y, 0, 10, '#ffffff');
      m.mvNote(p, 'good');
      FS.Audio.sfx('jump');
    },
    end(m, e, p) {
      p.mvPose = '';
      p.mvK = 0;
    },
    // Their man goes and stands next to him.
    react(m, e, p, o) {
      if (o.team === p.team || e.go > 0 || m.teams[o.team].chaser === o || K.near(K.foes(m, p), p.x, p.y) !== o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, p.x - K.dir(o) * 20, p.y, true);
      return true;
    },
  };
  Mv.DEFS['c.spring'] = K.sling({ time: 4, boost: 1.55, burst: 1.3, shout: 'SPRINGBOARD!' });

  // ---------------------------------------------------------------- borrowed whole
  Mv.DEFS['c.cross'] = K.curl({ bulge: 95, sp: 540, wind: 0.4, shout: 'BENDING CROSS!' });
  Mv.DEFS['c.charge'] = K.charge({ wind: 0.45, run: 0.55, sp: 500, skid: 0.75, knock: 1.1, shout: 'BULLDOZER!' });
})();
