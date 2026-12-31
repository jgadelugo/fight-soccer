'use strict';
// Comic players, prototype: reads a match and says which clip shows it, and how far in. It only
// reads. The match keeps its own time: the phase comes from the charge, the kick, the punch and the
// distance run, never from a clock here, so pause, slow motion and replays need nothing special.
// The agreement between the files is docs/art/round-3/contract.md. Owner: animation.
(function () {
  const FS = (window.FS = window.FS || {});
  const Comic = (FS.Comic = FS.Comic || {});
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const part = (v) => v - Math.floor(v);
  const num = (v, d) => (Number.isFinite(v) ? v : d);

  const PUNCH = 0.36; // Match.PUNCH_TIME
  const KICK = { shoot: 0.22, pass: 0.16, throw: 0.2 }; // seconds of kick state: js/game.js shoot(), pass(), throwOut()
  // Running or standing, sprint or jog. All from the match's own numbers at this moment, so a pause and
  // a replay answer the same. What he is told to do (ix, iy) counts as much as how fast he goes: a man
  // turning round passes through no speed at all and must not stand up for one frame.
  const TOLD = 0.5; // of a full push: he is on his way
  const MOVING = 40; // world units a second: slower, and not told to go, he stands
  const KEEPER = 45; // a keeper shuffles his feet all the time
  const RUSH = 140; // this fast is a sprint whatever he is told
  const COAST = 60; // and a runner who eases off keeps his stride down to this
  const PUSH = 0.4;
  // Charging longer than this he is held on the plant, and trembles with it.
  const HELD = 0.42;
  // Charging, in seconds: down into the load at once, so a tap reads; then up on to the standing foot.
  const LOAD = 0.09;
  const PLANT = 0.36;
  const U = { load: 0.1, near: 0.345, plant: 0.35, strike: 0.5 };

  function winding(sec) {
    if (sec <= LOAD) return (U.load * sec) / LOAD;
    if (sec >= PLANT) return Math.min(U.plant, U.near + (sec - PLANT) * 0.01);
    const t = (sec - LOAD) / (PLANT - LOAD);
    return U.load + (U.near - U.load) * t * t * (3 - 2 * t);
  }

  // What kind of kick this is. The match only says 'kick', but it also keeps him off the ball for a
  // while, and the two clocks are a fixed step apart: 0.13 s after a shot, 0.14 a pass, 0.2 a keeper's
  // throw (and one step of the match more). Anything else is a shot.
  function kindOf(p) {
    if (p.role === 'gk') return 'throw';
    const gap = num(p.noBallT, 0) - p.st;
    return gap > 0.1393 && gap < 0.16 && p.st <= KICK.pass + 1e-6 ? 'pass' : 'shoot';
  }

  // In a replay the owner is a copy of the player (js/replay.js); a bare snapshot has his number.
  function hasBall(m, p) {
    const o = m && m.ball ? m.ball.owner : null;
    if (o === null || o === undefined) return false;
    if (o === p) return true;
    if (typeof o === 'number') return o >= 0 && !!m.players && m.players[o] === p;
    return o.team === p.team && o.slot === p.slot && !!o.slot; // one of Chipi's copies, or a copy of a copy
  }

  const trick = (p, i) => {
    const T = FS.Match && FS.Match.TRICK_TIME;
    return T && p && p.trick ? clamp(num(p.trT, 0) / T[i], 0, 1) : 0.5;
  };

  // Asked for less movement, a gesture is one still picture: the middle of it.
  function own(f, calm, loop) {
    const clip = Comic.Gestures && Comic.Gestures.clip(f.pose, f.look);
    return clip ? { clip, u: calm ? 0.5 : loop(clip), face: undefined, hit: false } : null;
  }

  const Director = (Comic.Director = {
    // f: what js/render.js gives to figure(). null: nothing here for it, use the old drawing.
    read(f) {
      const out = Director.pick(f);
      // These change from frame to frame in ways no kept picture can follow.
      if (out && num(f.mane, 0) > 0) out.live = true;
      return out;
    },
    pick(f) {
      const L = Comic.Clips.LIST;
      const p = f.p || null;
      const m = f.m || null;
      const calm = !!(Comic.set && Comic.set.calm); // reduced motion: he stands still when he stands
      const say = (clip, u, face, hit) => ({ clip, u, face: face || 'set', hit: !!hit });
      const time = num(f.t, 0) + num(f.seed, 0);
      const loop = (id) => (calm ? 0 : part(time / L[id].secs));
      if (p && p.scared > 0) return say('scared', 0);
      const step = () => part(num(f.a, 0) / (TAU * Comic.Clips.GAIT)); // one phase for every gait
      let pose = f.pose;
      const told = p ? Math.hypot(num(p.ix, 0), num(p.iy, 0)) : 0;
      const speed = p ? Math.hypot(num(p.vx, 999), num(p.vy, 0)) : 999;
      const keeper = f.gk === true || !!(p && p.role === 'gk');
      if (p && (pose === 'run' || pose === 'idle') && !(p.frozen > 0)) {
        const moving = keeper ? speed > KEEPER : told > TOLD || speed > MOVING || (pose === 'run' && hasBall(m, p));
        pose = moving ? 'run' : 'idle';
      }
      switch (pose) {
        case 'run': {
          const u = step();
          if (p && !keeper && hasBall(m, p)) return say('dribble', u);
          const held = p && (p.slowT > 0 || p.dizzy > 0); // he cannot do better than a trot
          const sprint = !p || speed >= RUSH || (!keeper && !held && (speed >= COAST || told > PUSH));
          return say(sprint ? 'sprint' : 'jog', u);
        }
        case 'idle': { // his own way of waiting, at its own pace: Oscar braces
          const id = Comic.Clips.of(Comic.Cast && Comic.Cast.of(f.look), 'idle');
          return say(id, loop(id));
        }
        case 'charge': {
          if (p && p.moving) return say('windup', step());
          const c = p ? num(p.charge, 0) : HELD;
          if (c > HELD) return say('charged', calm ? 0 : part((c - HELD) * (3 + c - HELD))); // quicker as it builds
          return say('shoot', p ? winding(c) : U.plant);
        }
        case 'kick': {
          if (!p || !Number.isFinite(p.st)) return say('shoot', U.strike); // a card: the moment itself
          const kind = kindOf(p);
          const gone = clamp(1 - p.st / KICK[kind], 0, 1);
          return kind === 'shoot' ? say('shoot', U.strike + (1 - U.strike) * gone) : say(kind, gone);
        }
        case 'punch': {
          if (!p || !Number.isFinite(p.st)) return say('punch', f.ext ? 0.45 : 0.1);
          return say('punch', clamp((PUNCH - p.st) / PUNCH, 0, 1), 'set', p.hit);
        }
        case 'jump':
          return say('jump', p && Number.isFinite(p.vz) ? clamp(0.5 - p.vz / 1080, 0, 1) : 0.5);
        case 'cheer': // also the wind-up of a special shot: both arms up, as poseOf (js/render.js) has it
          return say('cheer', loop('cheer'), 'react');
        case 'guard':
          return say('guard', loop('guard'));
        case 'flick':
          return say('flick', trick(p, 1));
        case 'spin':
          return say('spin', 0);
        case 'feint':
          return say('feint', trick(p, 3));
        case 'slide':
        case 'tuck':
        case 'dive':
        case 'hold':
          return say(pose, 0);
        case 'down':
          return say('down', 0, 'react');
        default:
          return own(f, calm, loop); // a gesture of somebody's own (js/personaart.js), or nothing we know
      }
    },
  });
  Director.kindOf = kindOf;
  Director.winding = winding;
})();
