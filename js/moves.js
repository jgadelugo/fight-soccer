'use strict';
// Fight Soccer — Rookie careers: the switchable moves in a match. The engine half of
// js/movelist.js. docs/legends/powers-interface.md
//
// This file arms a move, asks whether it can go off, and holds the shared pieces:
// wind-ups, curved balls, marked landing spots and the list of what is going on.
// js/moves/*.js holds each move; js/moves/fx.js draws them. game.js and stars.js
// call in only for a player whose sig has `mv`, or once one has left something
// behind (m.mvs), so no other match draws a single extra random number.
//
// DEFS[id] = { sig, variant?, can(m, p), aim(m, p, mx, my), wind?, pose?, track?,
//              fire(m, p, plan), ai(m, p) -> { mx, my } | null, arm?(m, p), save?(m, p) }
// KINDS[k] = { step(m, e, p, dt) -> false when over, end?(m, e, p), react?(m, e, p, o, D, dt) }
// An effect e is plain data: { k, pi (whose), t, dur, ... }.
(function () {
  const FS = window.FS;
  const Match = FS.Match;
  const { clamp } = FS;
  const hyp = Math.hypot;
  const Mv = (FS.Moves = { DEFS: {}, KINDS: {} });
  let W = 0;
  let H = 0;
  FS.onPitch((w, h) => ((W = w), (H = h)));

  // ---------------------------------------------------------------- arming
  const FULL_EVOS = ['speed', 'wide', 'long', 'time', 'boost', 'keep', 'run'];

  // The captain's power as his own move: small (c.basic) or as it was designed (c.full).
  function power(star, id) {
    const L = FS.Legends;
    const own = star.sig && star.sig.w;
    if (!own) return null;
    const small = L.basic(own);
    let w = small;
    if (id === 'c.full') {
      w = L.cleanPower(own);
      w.size = Math.max(2, w.size); // at least medium, whatever it costs him
    }
    const act = L.ACTS[w.act];
    const sig = Object.assign({ k: 'legend', w, name: w.name, tip: L.describe(w), when: act.when, time: 0 }, FS.Powers.sig(w));
    Object.assign(sig, { mv: id, evoOf: { k: 'legend', w: small }, evoOk: FULL_EVOS.concat(id === 'c.basic' ? ['safe'] : []) });
    return Object.assign({}, star, { sig });
  }

  // The star as he plays with this move: a copy with another sig, before his training.
  // The original: the star himself. null: no such move for him, or not built yet.
  Mv.arm = function (star, id) {
    const q = FS.MoveList.get(id);
    if (!q || !star) return null;
    if (q.star === 'captain') {
      if (!star.legend) return null;
    } else if (q.star !== star.id) return null;
    else if (q.slot === 1) return star;
    if (id === 'c.basic' || id === 'c.full') return power(star, id);
    const d = Mv.DEFS[id];
    if (!d) return null;
    const sig = Object.assign({ k: 'move', mv: id, name: q.name, icon: q.icon, tip: q.tip || '', when: 'any', time: 0, boost: 1, shot: false, air: false }, d.sig);
    if (q.star === 'captain') {
      const w = star.sig && star.sig.w;
      if (!w) return null;
      Object.assign(sig, { color: w.color, powerIcon: w.icon, shout: w.shout || w.name + '!' });
    }
    if (d.variant) Object.assign(sig, { evoOf: Object.assign({}, star.sig), evoOk: d.variant.slice() });
    return Object.assign({}, star, { sig });
  };
  const def = (p) => Mv.DEFS[p.sig.mv];
  Mv.def = def;

  // ---------------------------------------------------------------- can it go off?
  // For a switched move, past what every special needs (stars.js canSignature).
  Mv.can = function (m, p) {
    if (m.pens) return 'Not in a shootout';
    if (p.sig.when === 'auto') return 'Goes off by himself';
    if (p.sig.when === 'ball' && m.ball.owner !== p) return 'Needs the ball';
    if (m.mvs && m.mvs.some((e) => e.own && m.players[e.pi] === p)) return 'Still going';
    const d = def(p);
    return d && d.can ? d.can(m, p) : '';
  };

  // '' or a short reason why it cannot go off now, for the screen.
  Mv.ready = function (m, p) {
    if (!p || !p.sig) return '';
    if (m.pens) return 'Not in a shootout';
    if (m.phase !== 'play') return 'Wait for play';
    if (p.role === 'gk' && p.sig.when === 'auto') return m.time < p.cdSig ? 'Ready in ' + Math.ceil(p.cdSig - m.time) + 's' : '';
    if (m.meter[p.team] < 1) return 'Meter not full';
    if (p.state !== 'free' || p.trick || p.z > 0 || p.dizzy > 0 || p.frozen > 0) return 'Busy';
    if (p.sig.k === 'move') return Mv.can(m, p);
    if (p.eff.star > 0) return 'Already on';
    if (p.sig.when === 'ball' && m.ball.owner !== p) return 'Needs the ball';
    if ((p.sig.when === 'def' || p.sig.when === 'near') && !m.sigTarget(p)) return 'Nobody in reach';
    return '';
  };

  // ---------------------------------------------------------------- shared pieces
  const K = (Mv.kit = {});
  K.W = () => W;
  K.H = () => H;
  K.dir = (p) => (p.team === 0 ? 1 : -1);
  const up = (o) => o.state !== 'bin' && o.state !== 'down' && !(o.frozen > 0);
  K.foes = (m, p) => m.players.filter((o) => o.team !== p.team && o.role !== 'gk' && up(o));
  K.mates = (m, p) => m.players.filter((o) => o !== p && o.team === p.team && o.role !== 'gk' && up(o));
  K.keeper = (m, team) => m.players.find((o) => o.team === team && o.role === 'gk');
  K.dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
  K.near = (list, x, y) => list.reduce((a, o) => (!a || hyp(o.x - x, o.y - y) < hyp(a.x - x, a.y - y) ? o : a), null);
  K.stick = (mx, my) => (hyp(mx, my) > 0.25 ? { x: mx / hyp(mx, my), y: my / hyp(mx, my) } : null);
  // How far (x, y) is from the line a-b, and how far along it the closest point is.
  K.seg = function (x, y, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return { d: hyp(x - ax - dx * t, y - ay - dy * t), t, x: ax + dx * t, y: ay + dy * t };
  };
  // Someone a move may knock over? Keepers never, nor anyone just knocked.
  K.open = (o, p) => o.team !== p.team && o.role !== 'gk' && up(o) && !(o.eff.giant > 0) && !(o.hexT > 0);
  // Down he goes, once: he cannot be chained straight into another.
  K.knock = function (m, p, o, secs, vx, vy) {
    if (!K.open(o, p) || !m.knock(o, secs, vx, vy)) return false;
    o.hexT = secs + 0.8;
    m.credit(o, 'hurt', p);
    m.mvNote(p, 'hit', o);
    return true;
  };
  // The ball comes to him, won from the other side.
  K.win = function (m, p) {
    p.noBallT = 0;
    m.give(p);
    m.ball.x = p.x + p.faceX * 16;
    m.ball.y = p.y + 2;
    m.ball.z = 0;
    m.stats[p.team].steals++;
    m.credit(p, 'steal');
    m.fill(p.team, 'steal');
    m.mvNote(p, 'win');
  };

  K.add = function (m, p, k, o) {
    const e = Object.assign({ k, pi: m.players.indexOf(p), t: 0, dur: 1 }, o);
    (m.mvs || (m.mvs = [])).push(e);
    if (m.mvs.length > 40) m.mvs.shift();
    return e;
  };
  // Does this computer player take the hint? Settled once for each thing he sees.
  const HEED = { beginner: 0.2, easy: 0.4, normal: 0.65, hard: 0.85 };
  K.HEED = HEED;
  K.skill = (m, team) => (m.teams[team].human === null && !m.attract ? m.diffKey : 'normal');
  K.heeds = function (m, e, p) {
    const i = m.players.indexOf(p);
    if (!e.seen) e.seen = {};
    if (e.seen[i] === undefined) e.seen[i] = Math.random() < HEED[K.skill(m, p.team)] ? 1 : 0;
    return !!e.seen[i];
  };

  // He lets go of the ball towards a team-mate, as a pass does.
  K.release = function (m, p, mate) {
    const b = m.ball;
    const from = m.seatOf(p);
    b.owner = null; b.shot = false; b.fire = false; b.curve = null; b.passTo = mate || null; b.passAt = m.time;
    b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
    b.passSeat = from ? from.i : null; b.passKick = b.kickId;
    p.noBallT = 0.4; p.state = 'kick'; p.st = 0.2; p.charging = false;
    if (mate) m.takeBall(mate, from);
    m.mvNote(p, 'pass', { kick: b.kickId });
    FS.Audio.sfx('pass');
  };
  // A special shot has left his foot. soft: a body in the way can still block it.
  K.shot = function (m, p, soft) {
    const b = m.ball;
    b.owner = null; b.shot = true; b.passTo = null; b.fire = false; b.curve = null; b.mega = 0;
    b.lastTeam = p.team; b.lastKicker = p; b.kickId++;
    m.markSpecial(p);
    m.mvSoft = soft ? b.kickId : -1;
    p.noBallT = 0.5; p.state = 'kick'; p.st = 0.3; p.dir = p.faceX = K.dir(p); p.faceY = 0;
    m.stats[p.team].shots++;
    m.credit(p, 'shot', { special: true });
    m.mvNote(p, 'shot', { kick: b.kickId });
    m.shake = Math.max(m.shake, 8);
    m.puff('spark', b.x, b.y, b.z, 12, p.sig.color || '#ffe94a');
    FS.Audio.sfx('fire');
  };
  // Which side of the goal to aim at: the stick's, else away from the keeper.
  K.side = function (m, p, my) {
    const g = m.goal(1 - p.team);
    const k = K.keeper(m, 1 - p.team);
    return Math.abs(my) > 0.3 ? Math.sign(my) : k && k.state !== 'bin' && k.y > g.cy ? -1 : 1;
  };

  // Lofted to a marked spot, arriving after T seconds. wall: the y of a side wall it
  // banks off on the way (the cage gives back 0.7 of the speed).
  K.loft = function (m, x, y, T, wall) {
    const b = m.ball;
    b.vx = (x - b.x) / T;
    b.vy = wall === undefined ? (y - b.y) / T : (wall - b.y + (wall - y) / 0.7) / T;
    b.vz = (0.5 * m.ballG() * T * T - b.z) / T;
  };
  // Straight at (x, y), there at height hT. soft: a body on the way can block it.
  K.launch = function (m, p, x, y, sp, hT, soft) {
    const b = m.ball;
    const t = clamp(hyp(x - b.x, y - b.y) / (sp * (p.sig.speed || 1)), 0.14, 1.6);
    b.vx = (x - b.x) / t;
    b.vy = (y - b.y) / t;
    b.vz = clamp((hT - b.z + 0.5 * m.ballG() * t * t) / t, -600, 900);
    K.shot(m, p, soft);
    return t;
  };
  // What he shouts, one at a time: the next takes the place of the last.
  K.cry = function (m, p, txt, color, size, z) {
    const i = m.players.indexOf(p);
    const was = m.mvCry && m.mvCry[i];
    if (was) {
      const n = m.texts.indexOf(was);
      if (n >= 0) m.texts.splice(n, 1);
    }
    m.say(txt, p.x, p.y, z || (p.role === 'gk' ? 185 : 140), color, size || 32);
    (m.mvCry || (m.mvCry = {}))[i] = m.texts[m.texts.length - 1];
  };
  // The marked spot, until somebody has the ball. damp: how much speed it keeps landing.
  K.drop = function (m, p, o) {
    return K.add(m, p, 'drop', Object.assign({ dur: o.T + 1.2, kick: m.ball.kickId, landed: false, damp: 0.3 }, o));
  };
  Mv.KINDS.drop = {
    step(m, e, p) {
      const b = m.ball;
      if (b.kickId !== e.kick || b.owner) {
        const got = b.owner && b.owner.team === p.team && b.owner !== p;
        if (got) {
          m.mvNote(p, 'good');
          if (e.bank) m.mvNote(p, 'banked');
        }
        return false;
      }
      if (!e.landed && e.t >= e.T) {
        e.landed = true;
        b.vx *= e.damp;
        b.vy *= e.damp;
        if (e.back) b.vx = -K.dir(p) * e.back; // the spin brings it back
        b.vz = 90;
        m.puff('dust', b.x, b.y, 0, 8, '#ffffff');
      }
      return true;
    },
    // Each side's chaser goes to the circle, not to where the ball is now.
    react(m, e, p, o) {
      if (e.landed || m.teams[o.team].chaser !== o || m.ball.owner === o || !K.heeds(m, e, o)) return false;
      m.moveTo(o, e.x, e.y, true);
      return true;
    },
  };

  // A curved ball: from where it was kicked (x0, y0) to (x1, y1), out round (cx, cy).
  K.path = function (e, u) {
    const v = 1 - u;
    return { x: v * v * e.x0 + 2 * v * u * e.cx + u * u * e.x1, y: v * v * e.y0 + 2 * v * u * e.cy + u * u * e.y1 };
  };

  // Every step of a loose ball, before it moves: a bend it is on, and anything in its way.
  Mv.ball = function (m, dt) {
    const b = m.ball;
    const q = m.mvBall;
    if (q) {
      q.t += dt;
      const u = q.t / q.T;
      if (b.kickId !== q.kick || b.owner || b.passAt < 0 || m.phase !== 'play') m.mvBall = null;
      else {
        const at = K.path(q, Math.min(1, u));
        b.vx = (at.x - b.x) / dt;
        b.vy = (at.y - b.y) / dt;
        b.z = 6 + 30 * Math.sin(Math.PI * Math.min(1, u));
        b.vz = 0;
        if (u >= 1) {
          // Off the end of the bend it carries on the way it was going.
          const was = K.path(q, 0.96);
          const l = hyp(at.x - was.x, at.y - was.y) || 1;
          b.vx = ((at.x - was.x) / l) * q.sp * 0.35;
          b.vy = ((at.y - was.y) / l) * q.sp * 0.35;
          m.mvBall = null;
        }
      }
    }
    if (m.mvs) for (const e of m.mvs) if (Mv.KINDS[e.k].ball) Mv.KINDS[e.k].ball(m, e, dt);
  };

  // ---------------------------------------------------------------- going off
  // The meter has just been spent (stars.js signature).
  Mv.use = function (m, p, mx, my) {
    const d = def(p);
    const c = p.sig.color || '#ffe94a';
    const txt = p.sig.shout || d.shout;
    p.mvAt = m.time; // a keeper leaves him the ball for a moment (js/game.js smother)
    if (txt) m.say(txt, p.x, p.y, 140, c, 36);
    const plan = d.aim ? d.aim(m, p, mx, my) : {};
    if (!d.wind) return d.fire(m, p, plan);
    // A wind-up with the ball at his feet: the warning, and the chance to stop it.
    p.trick = Match.TRICK.SPECIAL;
    p.trT = 0;
    p.trX = mx;
    p.trY = my;
    p.charging = false;
    p.mvPose = d.pose || 'wind';
    K.add(m, p, 'wind', { own: true, dur: d.wind + 0.5, plan });
    if (d.track) d.track(m, p, plan);
  };
  const windOf = (m, p) => m.mvs && m.mvs.find((e) => e.k === 'wind' && m.players[e.pi] === p);
  Mv.windup = function (m, p, dt) {
    const e = windOf(m, p);
    if (!e || p.state !== 'free' || m.ball.owner !== p) {
      p.trick = 0;
      p.mvPose = '';
      if (e) m.mvs.splice(m.mvs.indexOf(e), 1);
      return;
    }
    const d = def(p);
    p.trT += dt;
    p.ix = p.iy = 0;
    p.dir = K.dir(p);
    if (d.track) d.track(m, p, e.plan); // the drawn line follows whoever it is for
    if (p.trT < d.wind) return;
    p.trick = 0;
    p.mvPose = '';
    m.mvs.splice(m.mvs.indexOf(e), 1);
    d.fire(m, p, e.plan);
  };
  Mv.KINDS.wind = {
    step(m, e, p) {
      if (p.trick === Match.TRICK.SPECIAL) return true;
      p.mvPose = '';
      return false;
    },
    // The nearest of them goes for him while there is time.
    react(m, e, p, o) {
      if (o.team === p.team || K.near(K.foes(m, p), p.x, p.y) !== o || !K.heeds(m, e, o)) return false;
      const d = m.moveTo(o, p.x, p.y, true);
      if (d < 85 && d > 24 && o.cdSlide <= 0 && o.z <= 0) m.startSlide(o, p.x - o.x, p.y - o.y);
      return true;
    },
  };

  // A keeper's move has just armed itself against a shot (stars.js keeperSignature).
  Mv.keeperArm = function (m, p) {
    const d = def(p);
    p.mvAt = m.time;
    if (d && d.arm) d.arm(m, p);
    else K.cry(m, p, p.sig.name, '#7fe9ff');
  };
  // He has a hand to it. True when the move dealt with the ball.
  Mv.keeperSave = function (m, p) {
    const d = def(p);
    if (!d || !d.save) return false;
    if (d.save(m, p) === false) return false;
    p.eff.star = 0;
    return true;
  };

  // ---------------------------------------------------------------- every step
  function clear(p) {
    p.mvPose = '';
    p.mvDo = null;
    p.mvK = 0;
    p.mvNap = 0;
    p.mvGrip = 0;
    p.mvTrail = null;
  }
  Mv.step = function (m, dt) {
    if (m.phase !== 'play') return Mv.reset(m);
    for (const p of m.players) if (p.mvNap > 0 && (p.mvNap -= dt) <= 0 && p.mvPose === 'nap') p.mvPose = '';
    for (let i = m.mvs.length - 1; i >= 0; i--) {
      const e = m.mvs[i];
      if (!e) continue; // a whistle inside an earlier one
      const p = m.players[e.pi];
      const kind = Mv.KINDS[e.k];
      e.t += dt;
      const keep = p.state !== 'bin' && e.t < e.dur && kind.step(m, e, p, dt) !== false;
      if (keep || m.mvs[i] !== e) continue;
      m.mvs.splice(i, 1);
      if (kind.end) kind.end(m, e, p);
    }
  };
  // A goal, the whistle, a break, a kick-off: everything is over.
  Mv.reset = function (m) {
    if (m.mvs) m.mvs.length = 0;
    m.mvBall = null;
    m.mvSoft = -1;
    m.mvCry = null;
    for (const p of m.players) {
      if (p.sig && p.sig.k === 'move' && p.trick === Match.TRICK.SPECIAL) p.trick = 0;
      // Oscar's lava went with the list, so his size goes too.
      if (p.sig && p.sig.mv === 'oscar.inferno') p.eff.star = p.eff.giant = 0;
      clear(p);
    }
  };
  // He has left the pitch: whatever was his, or aimed at him, stops.
  Mv.drop = function (m, p) {
    clear(p);
    if (!m.mvs) return;
    const i = m.players.indexOf(p);
    for (let n = m.mvs.length - 1; n >= 0; n--) {
      const e = m.mvs[n];
      if (e.pi !== i) continue;
      m.mvs.splice(n, 1);
      // What he did to a team mate ends with it. Every other end() is about himself.
      if (e.k === 'taxi' || e.k === 'waiting') Mv.KINDS[e.k].end(m, e, p);
    }
  };

  // He is being run by a move: his own stick and legs wait.
  Mv.locked = (p) => !!(p.mvDo && p.mvDo.lock);
  // After his own wish to move: what a move makes of it.
  Mv.drive = function (m, p) {
    const d = p.mvDo;
    if (!d.lock || (p.state !== 'free' && p.state !== 'kick')) return;
    p.vx = d.vx;
    p.vy = d.vy;
    p.sprint = false;
    if (d.vx || d.vy) {
      const l = hyp(d.vx, d.vy);
      p.ix = (d.vx / l) * 0.3;
      p.iy = (d.vy / l) * 0.3;
    }
  };
  // The ball has just come to him, from `from`.
  Mv.given = function (m, p, from) {
    const i = m.players.indexOf(p);
    for (const e of m.mvs) if (e.k === 'spring' && e.pi === i) Mv.KINDS.spring.got(m, e, p, from);
  };
  // Where the ball is for a player mid-roll: out behind him.
  Mv.held = function (m, o) {
    if (o.mvPose !== 'turn' || !o.mvDo) return;
    const l = hyp(o.mvDo.vx, o.mvDo.vy) || 1;
    m.ball.x = clamp(o.x - (o.mvDo.vx / l) * 34, 2, W - 2);
    m.ball.y = clamp(o.y - (o.mvDo.vy / l) * 26, 5, H - 5);
  };

  // A computer player sees what is coming. True: he has dealt with it this step.
  Mv.react = function (m, o, D, dt) {
    for (const e of m.mvs) {
      const kind = Mv.KINDS[e.k];
      if (kind.react && kind.react(m, e, m.players[e.pi], o, D, dt)) return true;
    }
    return false;
  };
  // A passing lane somebody is sitting on, that the passer has noticed.
  Mv.covered = function (m, from, to) {
    return m.mvs.some((e) => e.k === 'guard' && m.players[e.pi].team !== from.team && K.seg(e.x, e.y, from.x, from.y, to.x, to.y).d < e.r && K.heeds(m, e, from));
  };

  // Every step for a player whose move must remember where she has been.
  Mv.trail = function (m, p, dt) {
    const t = p.mvTrail;
    const last = t && t[t.length - 1];
    if (last && m.time - last.t < 0.1) return;
    // A new list each time: a replay keeps the old one as it was.
    p.mvTrail = (t || []).concat([{ x: p.x, y: p.y, t: m.time }]).slice(-15);
  };
  // What a move does to somebody's aim: how far his shot strays.
  Mv.aimErr = function (m, p) {
    const e = m.mvs.find((q) => q.k === 'mirror' && m.players[q.pi].team !== p.team);
    return e ? FS.rand(-70, 70) : 0;
  };
  // What a move does to a keeper's eyes: how much longer before he moves.
  Mv.fog = function (m, k) {
    let fog = 0;
    for (const e of m.mvs) {
      if (e.k === 'midnight' && m.players[e.pi].team !== k.team) fog = Math.max(fog, 0.2);
      if (e.k === 'ghost' && m.players[e.pi].team !== k.team && e.t < 0.3) fog = Math.max(fog, 0.16);
    }
    return fog;
  };

  // The computer spends its meter when the moment suits the move.
  Mv.ai = function (m, p) {
    const d = def(p);
    const aim = d.ai && d.ai(m, p);
    return aim ? m.signature(p, aim.mx || 0, aim.my || 0) : false;
  };

  // js/movetrack.js listens here; everywhere else nothing does.
  Match.prototype.mvNote = function () {};
})();
