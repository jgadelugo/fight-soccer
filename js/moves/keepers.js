'use strict';
// Fight Soccer — the keepers' moves. They go off by themselves, on their own
// cooldown, against ordinary shots only. So far: El Loco.
// sig: time (how long he is ready for that shot), wait (cooldown), grip and dive (how
// much further he reaches and dives), top (the highest he gets a hand to, if it is less).
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp, rand } = FS;

  // ---------------------------------------------------------------- CAT NAP
  // Smothers it dead, then lies on it. High shots and chips go over the cat.
  Mv.DEFS['loco.nap'] = {
    sig: { when: 'auto', time: 1.6, wait: 50, grip: 1.9, dive: 1.9, top: 62, nap: 2.3 },
    arm(m, p) {
      K.cry(m, p, '*YAWN*', '#c9b6ff', 28);
    },
    save(m, p) {
      m.give(p);
      p.mvNap = p.sig.nap;
      p.mvPose = 'nap';
      m.mvNote(p, 'good');
      K.cry(m, p, 'ZZZ… MINE.', '#c9b6ff', 34);
      K.add(m, p, 'zzz', { dur: p.sig.nap });
    },
  };
  Mv.KINDS.zzz = {
    step: (m, e, p) => m.ball.owner === p,
    end(m, e, p) {
      p.mvNap = 0;
      p.mvPose = '';
    },
  };

  // ---------------------------------------------------------------- PINBALL
  // Off the side of the cage and into the middle: first there gets it.
  Mv.DEFS['loco.pinball'] = {
    sig: { when: 'auto', time: 1.6, wait: 55, grip: 1.7, dive: 1.8 },
    save(m, p) {
      const b = m.ball;
      const d = K.dir(p);
      m.burst();
      const wall = b.y < K.H() / 2 ? 5 : K.H() - 5;
      const x = clamp(p.x + d * K.W() * 0.42, 60, K.W() - 60);
      const y = K.H() / 2 + rand(-90, 90);
      const T = 1.15;
      b.z = Math.max(b.z, 30);
      b.owner = null; b.shot = false; b.fire = false; b.passTo = null; b.curve = null; b.passAt = -9;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      K.loft(m, x, y, T, wall);
      p.noBallT = 0.7; p.state = 'dive'; p.st = 0.4; p.vz = 200;
      m.mvNote(p, 'pass', { kick: b.kickId });
      K.drop(m, p, { x, y, T, damp: 0.35, bank: true, x0: b.x, y0: b.y, wx: b.x + b.vx * ((wall - b.y) / b.vy), wy: wall });
      K.cry(m, p, 'PINBALL!', '#ffd24a', 38);
      FS.Audio.sfx('bounce');
    },
  };

  // ---------------------------------------------------------------- FLYING CIRCUS
  // A cartwheel and a clearance into the clouds, on to his furthest man. They have
  // all the time it hangs there to get under it.
  Mv.DEFS['loco.circus'] = {
    variant: ['wait', 'time'],
    sig: { when: 'auto', time: 1.6, wait: 78, grip: 1.7, dive: 1.8 },
    save(m, p) {
      const b = m.ball;
      const d = K.dir(p);
      const best = K.mates(m, p).reduce((a, c) => (!a || (c.x - a.x) * d > 0 ? c : a), null);
      if (!best) return false;
      m.burst();
      const x = clamp(best.x + d * 110, 90, K.W() - 90);
      const y = clamp(best.y, 50, K.H() - 50);
      const T = 1.75;
      b.z = Math.max(b.z, 30);
      b.owner = null; b.shot = false; b.fire = false; b.curve = null; b.passTo = best; b.passAt = m.time;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      K.loft(m, x, y, T);
      p.noBallT = 0.9; p.state = 'dive'; p.st = 0.55; p.vz = 420;
      p.mvPose = 'wheel';
      K.add(m, p, 'wheel', { dur: 0.7 });
      m.mvNote(p, 'pass', { kick: b.kickId });
      K.drop(m, p, { x, y, T, damp: 0.25, circus: true, x0: b.x, y0: b.y });
      if (!m.seatOf(best)) K.add(m, best, 'run', { dur: T + 0.2, x, y, kick: b.kickId });
      K.cry(m, p, 'LADIES AND GENTLEMEN!', '#ff7ad9', 34, 185);
      m.puff('confetti', p.x, p.y, 50, 30, '#ff7ad9');
      m.puff('confetti', p.x, p.y, 50, 20, '#ffd24a');
      FS.Audio.sfx('boom');
    },
  };
  Mv.KINDS.wheel = {
    step: () => true,
    end(m, e, p) {
      p.mvPose = '';
    },
  };
})();

// ---------------------------------------------------------------- Black Spider and Dibu
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const K = Mv.kit;
  const { clamp } = FS;

  // Where the ball is heading, at the keeper's line.
  const heading = (m, p) => {
    const b = m.ball;
    const t = b.vx ? (p.x - b.x) / b.vx : 0;
    return clamp(b.y + b.vy * Math.max(0, Math.min(1.2, t)), 0, K.H());
  };
  const hold = (m, p, word, color) => {
    m.give(p);
    m.mvNote(p, 'good');
    K.cry(m, p, word, color);
  };
  // Put the keeper on his way to (x, y).
  const hop = (p, x, y, v) => {
    const d = Math.hypot(x - p.x, y - p.y);
    const s = Math.min(v, d * 10);
    p.mvDo = d > 3 ? { lock: true, vx: ((x - p.x) / d) * s, vy: ((y - p.y) / d) * s } : { lock: true, vx: 0, vy: 0 };
  };
  const stand = {
    end(m, e, p) {
      p.mvPose = '';
      p.mvDo = null;
      p.mvGrip = 0;
    },
  };

  // SPIDER WEB: whatever comes in low sticks. Nothing up high.
  Mv.DEFS['arana.web'] = {
    sig: { when: 'auto', time: 1.6, wait: 48, grip: 1.6, dive: 1.5, top: 50 },
    arm(m, p) {
      K.cry(m, p, 'SPIDER WEB', '#e8f4ff');
      K.add(m, p, 'web', { dur: p.sig.time });
    },
    save(m, p) {
      hold(m, p, 'STUCK!', '#e8f4ff');
      m.puff('spark', m.ball.x, m.ball.y, m.ball.z, 12, '#ffffff');
    },
  };
  Mv.KINDS.web = { step: (m, e, p) => p.state !== 'bin' };

  // CORNER THREAD: swings right across to the far post. What he cannot hold drops
  // in the middle, for whoever gets there.
  Mv.DEFS['arana.thread'] = {
    sig: { when: 'auto', time: 1.6, wait: 45, grip: 2, dive: 2.3 },
    arm(m, p) {
      const g = m.goal(p.team);
      const y = heading(m, p) < g.cy ? g.y0 + 6 : g.y1 - 6;
      K.cry(m, p, 'THWIP!', '#e8f4ff');
      K.add(m, p, 'thread', { dur: p.sig.time, x: g.x + K.dir(p) * 6, y });
    },
    save(m, p) {
      const b = m.ball;
      const g = m.goal(p.team);
      if (Math.abs(b.y - g.cy) < 42) return hold(m, p, 'GOT IT!', '#e8f4ff'); // no need to swing for this one
      const x = g.x + K.dir(p) * 260;
      const y = g.cy;
      const T = 0.9;
      b.z = Math.max(b.z, 30);
      b.owner = null; b.shot = false; b.fire = false; b.passTo = null; b.curve = null; b.passAt = -9;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      K.loft(m, x, y, T);
      p.noBallT = 0.6; p.state = 'dive'; p.st = 0.45; p.vz = 260;
      K.drop(m, p, { x, y, T, damp: 0.3 });
      m.mvNote(p, 'good');
      K.cry(m, p, 'TWANG!', '#e8f4ff');
    },
  };
  Mv.KINDS.thread = { step: (m, e, p) => p.state !== 'bin' };

  // WEB DOME: one web over the whole goal mouth, gone again before long.
  const RISE = 0.16;
  const HOLD = 0.85;
  Mv.DEFS['arana.dome'] = {
    variant: ['wait'],
    sig: { when: 'auto', time: 0.2, wait: 70, grip: 1.3, dive: 1.2 },
    arm(m, p) {
      const g = m.goal(p.team);
      K.cry(m, p, 'WEB DOME!', '#e8f4ff', 38, 190);
      K.add(m, p, 'dome', { dur: RISE + HOLD + 0.45, rise: RISE, hold: HOLD, x: g.x + K.dir(p) * 40, y0: g.y0 - 16, y1: g.y1 + 16, h: g.h + 14 });
      m.puff('spark', p.x, p.y, 40, 20, '#ffffff');
      FS.Audio.sfx('whoosh');
    },
    save: () => false,
  };
  Mv.KINDS.dome = {
    step: (m, e, p) => p.state !== 'bin',
    ball(m, e, dt) {
      const b = m.ball;
      if (e.t < e.rise || e.t > e.rise + e.hold || b.owner || b.z > e.h || m.isSpecial()) return;
      const p = m.players[e.pi];
      const out = K.dir(p);
      // Coming from the pitch side, and through the web this very step.
      if (b.vx * out >= 0 || (b.x - e.x) * out < 0 || (b.x + b.vx * dt - e.x) * out > 0) return;
      const y = b.y + b.vy * dt;
      if (y < e.y0 || y > e.y1) return;
      if (b.shot) {
        m.stats[p.team].saves++;
        m.credit(p, 'save');
        m.fill(p.team, 'save');
      }
      b.vx = -b.vx * 0.4;
      b.vy *= 0.5;
      b.vz = Math.max(b.vz, 200);
      b.shot = false; b.passTo = null; b.passAt = -9; b.curve = null;
      b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
      m.mvNote(p, 'good');
      K.cry(m, p, 'BOING!', '#e8f4ff');
      m.puff('spark', b.x, b.y, b.z, 14, '#ffffff');
      FS.Audio.sfx('bounce');
    },
    // Hold the shot until it comes down.
    react(m, e, p, o) {
      if (o.team === p.team || m.ball.owner !== o || e.t > e.rise + e.hold || Math.abs(o.x - e.x) > 420 || !K.heeds(m, e, o)) return false;
      m.moveTo(o, o.x, o.y + (o.y > K.H() / 2 ? -80 : 80), false);
      return true;
    },
  };

  // FAKE DIVE: a hop the wrong way with short arms, then back like a spring.
  Mv.DEFS['dibu.fake'] = {
    sig: { when: 'auto', time: 1.8, wait: 42, grip: 2.2, dive: 1.6 },
    arm(m, p) {
      const way = heading(m, p) > p.y ? -1 : 1;
      K.cry(m, p, 'THIS WAY!', '#ffd24a');
      p.mvGrip = 0.8;
      K.add(m, p, 'fake', { dur: p.sig.time, way, fake: 0.2, x: p.x, y: p.y });
    },
    save(m, p) {
      if (p.mvGrip < 1) return false; // the first one is only an ordinary save
      hold(m, p, 'GOTCHA!', '#ffd24a');
    },
  };
  Mv.KINDS.fake = {
    step(m, e, p) {
      if (p.state !== 'free' && p.state !== 'kick' && p.state !== 'dive') return false;
      if (e.t < e.fake) {
        p.mvPose = 'fakeout';
        p.mvDo = { lock: true, vx: 0, vy: e.way * 190 };
      } else {
        p.mvPose = '';
        p.mvGrip = p.sig.grip;
        const b = m.ball;
        if (b.owner) return false;
        hop(p, e.x, clamp(b.y + b.vy * 0.15, m.goal(p.team).y0, m.goal(p.team).y1), 380);
      }
      return true;
    },
    end: stand.end,
  };

  // STARE DOWN: on his line, eyes on the ball. Anything lifted is his; a low drive is not.
  Mv.DEFS['dibu.stare'] = {
    sig: { when: 'auto', time: 2.2, wait: 55, grip: 2.1, dive: 1.2, top: 150 },
    arm(m, p) {
      K.cry(m, p, 'GO ON. CHIP ME.', '#ffd24a', 28);
      p.mvGrip = 0.95;
      K.add(m, p, 'stare', { dur: p.sig.time });
    },
    save(m, p) {
      if (m.ball.z < 45) return false;
      hold(m, p, 'SAW IT.', '#ffd24a');
    },
  };
  Mv.KINDS.stare = {
    step(m, e, p) {
      if (p.state !== 'free' && p.state !== 'kick') return p.state === 'dive';
      const g = m.goal(p.team);
      const b = m.ball;
      if (b.owner === p) return false;
      p.mvPose = 'stare';
      p.mvGrip = b.z > 45 ? p.sig.grip : 0.95;
      hop(p, g.x + K.dir(p) * 20, clamp(b.y, g.y0 + 12, g.y1 - 12), 190);
      return true;
    },
    end: stand.end,
  };

  // MIRROR DANCE: two Dibus who are not there, and one short real dive. Whoever
  // shoots at three of him does not know where to put it.
  Mv.DEFS['dibu.mirror'] = {
    variant: ['wait', 'long'],
    sig: { when: 'auto', time: 1.4, wait: 60, grip: 1.6, dive: 0.95 },
    arm(m, p) {
      const g = m.goal(p.team);
      K.cry(m, p, 'WHICH ONE?', '#ff7ad9', 34);
      K.add(m, p, 'mirror', { dur: 4 * (p.sig.long || 1), y0: g.y0 + 12, y1: g.y1 - 12, x: g.x + K.dir(p) * 26 });
      FS.Audio.sfx('whoosh');
    },
    save: () => false,
  };
  Mv.KINDS.mirror = { step: (m, e, p) => p.state !== 'bin' };
})();
