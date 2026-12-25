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

  const count = (m, p) => m.say('SAVE!', p.x, p.y, 100, '#ffffff', 30);

  // ---------------------------------------------------------------- CAT NAP
  // Smothers it dead, then lies on it. High shots and chips go over the cat.
  Mv.DEFS['loco.nap'] = {
    sig: { when: 'auto', time: 1.6, wait: 50, grip: 1.9, dive: 1.9, top: 62, nap: 2.3 },
    arm(m, p) {
      m.say('*YAWN*', p.x, p.y, 120, '#c9b6ff', 28);
    },
    save(m, p) {
      m.give(p);
      p.mvNap = p.sig.nap;
      p.mvPose = 'nap';
      m.mvNote(p, 'good');
      m.say('ZZZ… MINE.', p.x, p.y, 110, '#c9b6ff', 34);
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
      count(m, p);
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
      m.say('PINBALL!', p.x, p.y, 130, '#ffd24a', 38);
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
      count(m, p);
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
      m.say('LADIES AND GENTLEMEN!', p.x, p.y, 150, '#ff7ad9', 34);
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
