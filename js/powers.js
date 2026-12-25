'use strict';
// Fight Soccer — what a Legend's power does in a match, and when the CPU uses
// it. The lists a power is made from are in js/legends.js; js/stars.js and
// js/game.js call in here. No drawing: js/render.js shows m.throws, m.rings and
// m.shotBy, and the rest is ordinary player state.
(function () {
  const FS = window.FS;
  const P = (FS.Powers = {});
  const Match = FS.Match;
  const { clamp, rand } = FS;
  let W = 0; // the pitch, always the size of the match at hand
  let H = 0;
  FS.onPitch((w, h) => ((W = w), (H = h)));
  const hyp = Math.hypot;

  // Everything below is by size: small, medium, huge.
  // Seconds an effect lasts. push: how long he slides.
  // Nobody is out of the game for more than 2.5 seconds.
  const LAST = { knock: [1.5, 1.9, 2.3], freeze: [1.5, 2, 2.5], dizzy: [2.2, 2.8, 3.4], fool: [1.7, 2.1, 2.5], push: [0.4, 0.5, 0.65] };
  const SHOVE = [620, 760, 920]; // how fast a shoved player slides
  const WAVE = [0.55, 0.7, 0.85]; // a whole team gets it for this much of the time
  const BLAST = [170, 250, 350];
  const PULL = [260, 430, 700];
  const SHOT_SPEED = [1040, 1130, 1230];
  const SHOT_REACH = [55, 75, 105];
  const DASH = { time: [2.2, 3.2, 4.5], boost: [1.5, 1.6, 1.7], reach: [42, 48, 56] };
  const GROW = { time: [3.5, 5, 6.5], boost: [1.14, 1.2, 1.26], reach: [46, 58, 72] };
  const THROW = { speed: [620, 850, 760], count: [1, 1, 3] };
  const SPARE = 0.6; // after an effect, how long before another power can touch him
  const WORD = { knock: 'SPLAT!', freeze: 'FROZEN!', dizzy: 'DIZZY!', fool: 'WRONG WAY!', push: 'WHOOSH!' };
  P.LAST = LAST;
  // The longest a trained effect may last. WRONG WAY and DIZZY are not quite out of it.
  P.full = (fx) => (fx === 'dizzy' ? 4 : fx === 'fool' ? 3.2 : 2.5);
  P.BLAST = BLAST;
  P.PULL = PULL;
  P.DASH = DASH;
  P.GROW = GROW;

  // The extra sig fields the match reads.
  P.sig = function (w) {
    const i = w.size - 1;
    const s = { time: 0, boost: 1, shot: w.act === 'shot', air: false };
    if (w.act === 'dash') Object.assign(s, { time: DASH.time[i], boost: DASH.boost[i] });
    if (w.act === 'grow') Object.assign(s, { time: GROW.time[i], boost: GROW.boost[i] });
    return s;
  };

  // Can a power touch him? Keepers never, nor anyone already out of it.
  function open(o, p) {
    return o.team !== p.team && o.role !== 'gk' && o.state !== 'bin' && o.state !== 'down' && !(o.frozen > 0) && !(o.eff.giant > 0) && !(o.hexT > 0);
  }
  const others = (m, p) => m.players.filter((o) => open(o, p));
  const near = (m, p, r) => others(m, p).filter((o) => hyp(o.x - p.x, o.y - p.y) <= r);

  // The nearest opponent the move is meant for, or null. BALL MAGNET needs the
  // one with the ball, near enough.
  P.target = function (m, p) {
    const w = p.sig.w;
    if (w.act === 'pull') {
      const o = m.ball.owner;
      return o && open(o, p) && hyp(o.x - p.x, o.y - p.y) <= PULL[w.size - 1] * (p.sig.wide || 1) ? o : null;
    }
    let best = null;
    for (const o of others(m, p)) if (!best || hyp(o.x - p.x, o.y - p.y) < hyp(best.x - p.x, best.y - p.y)) best = o;
    return best;
  };

  // Puts the effect on one player. (ux, uy) is the way it came from him to them,
  // k shortens it. False when it did nothing to him.
  function hit(m, p, o, ux, uy, k) {
    if (!open(o, p) || m.pop(o)) return false; // or his bubble shield took it
    const w = p.sig.w;
    const d = hyp(ux, uy) || 1;
    ux /= d;
    uy /= d;
    let t = LAST[w.fx][w.size - 1] * (k || 1);
    // A trained one lasts longer, up to as long as anyone may be out of it.
    if (p.sig.long) t = Math.max(t, Math.min(t * p.sig.long, P.full(w.fx)));
    const b = m.ball;
    // All but WRONG WAY shake the ball loose.
    if (w.fx !== 'fool' && w.fx !== 'knock' && b.owner === o) {
      b.owner = null;
      b.vx = ux * 130 + rand(-60, 60); b.vy = uy * 130 + rand(-60, 60); b.vz = 150;
    }
    if (w.fx === 'knock') m.knock(o, t, ux * 210, uy * 210, true);
    else {
      o.charging = false;
      o.trick = 0;
      o.homing = null;
      if (o.state !== 'celebrate') o.state = 'free';
      if (w.fx === 'freeze') {
        o.frozen = t;
        o.vx = o.vy = 0;
      } else if (w.fx === 'dizzy') {
        o.dizzy = t;
        o.noBallT = Math.max(o.noBallT, 0.8);
      } else if (w.fx === 'fool') {
        o.fooled = t;
        o.hexFool = true;
      } else {
        o.shoveT = t;
        o.shoveX = ux * SHOVE[w.size - 1];
        o.shoveY = uy * SHOVE[w.size - 1] * 0.8;
        o.noBallT = Math.max(o.noBallT, t + 0.5);
      }
    }
    o.hexT = t + SPARE;
    m.credit(o, 'hurt', p);
    m.say(WORD[w.fx], o.x, o.y, 96, w.color, 30);
    m.puff(w.fx === 'freeze' ? 'spark' : 'star', o.x, o.y, 60, 8, w.color);
    return true;
  }

  // His shout, when the move starts.
  P.shout = function (m, p) {
    const w = p.sig.w;
    m.say(w.shout || w.name + '!', p.x, p.y, 160, w.color, 42);
    m.puff('star', p.x, p.y, 60, 8, w.color);
  };

  // The price he pays.
  function pay(m, p) {
    const cost = p.sig.w.cost;
    if (p.state === 'bin') return;
    if (cost === 'tired') {
      p.windedT = 4.5;
      m.say('*PUFF PUFF*', p.x, p.y, 110, '#ffffff', 28);
    } else if (cost === 'slow') {
      p.slowT = 3.5;
      m.say('SO HEAVY…', p.x, p.y, 110, '#ffffff', 28);
    } else if (cost === 'dizzy' || cost === 'miss') {
      p.dizzy = 1.8;
      m.say(cost === 'miss' ? 'OH NO!' : 'WOOZY…', p.x, p.y, 110, '#ffffff', 30);
      m.puff('star', p.x, p.y, 80, 5, '#ffe94a');
    } else if (cost === 'card' && Math.random() < 0.3) {
      p.yellow++;
      m.stats[p.team].yellow++;
      m.credit(p, 'card', { red: p.yellow >= 2 && m.benchCount(p.team) < 2 });
      m.say('YELLOW CARD!', p.x, p.y, 120, '#ffe100', 32);
      FS.Audio.sfx('card');
      if (p.yellow < 2) return;
      if (m.benchCount(p.team) < 2) {
        p.yellow = 0;
        m.stats[p.team].red++;
        p.eff.star = p.eff.giant = 0;
        p.powRun = false;
        m.bin(p, Match.RED_TIME);
      } else p.yellow = 1;
    }
  }

  function throwThings(m, p) {
    const w = p.sig.w;
    const i = w.size - 1;
    const o = m.ball.owner;
    // The one with the ball first, then whoever is closest.
    const list = others(m, p).sort((a, c) => (c === o ? 1 : 0) - (a === o ? 1 : 0) || hyp(a.x - p.x, a.y - p.y) - hyp(c.x - p.x, c.y - p.y));
    const n = THROW.count[i];
    for (let k = 0; k < n; k++) {
      const t = list.length ? list[k % list.length] : null;
      const a = (t ? Math.atan2(t.y - p.y, t.x - p.x) : p.team === 0 ? 0 : Math.PI) + (n > 1 ? (k - (n - 1) / 2) * 0.7 : 0);
      const sp = THROW.speed[i] * (p.sig.speed || 1);
      m.throws.push({ x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 14, z: 46, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, sp, t: 0, by: p, tgt: t, icon: w.icon, color: w.color, big: w.size });
    }
    FS.Audio.sfx('whoosh');
  }

  // Everything except SUPER SHOT happens from here, the moment he uses it.
  P.use = function (m, p) {
    const w = p.sig.w;
    const i = w.size - 1;
    // A goal from him in the next few seconds is the power's goal.
    p.powGoal = m.time + 3;
    if (w.act === 'dash' || w.act === 'grow') {
      p.powRun = true;
      if (w.act === 'grow') {
        p.eff.giant = p.sig.time;
        m.puff('dust', p.x, p.y, 0, 14, '#d8d2c4');
        m.shake = 16;
        FS.Audio.sfx('boom');
      } else FS.Audio.sfx('whoosh');
      return;
    }
    if (w.act === 'throw') throwThings(m, p);
    else if (w.act === 'blast') {
      const r = BLAST[i] * (p.sig.wide || 1);
      for (const o of near(m, p, r)) hit(m, p, o, o.x - p.x, o.y - p.y);
      m.ring('blast', p.x, p.y, 0, 0, r, w.color);
      m.shake = 17;
      FS.Audio.sfx('boom');
    } else if (w.act === 'wave') {
      for (const o of others(m, p)) hit(m, p, o, o.x - p.x, o.y - p.y, w.fx === 'push' ? 1 : WAVE[i]);
      m.ring('wave', p.x, p.y, 0, 0, W, w.color);
      m.shake = 17;
      m.flash = 0.35;
      FS.Audio.sfx('boom');
    } else if (w.act === 'pull') {
      const o = P.target(m, p);
      if (o) {
        m.ring('beam', p.x, p.y, o.x, o.y, 0, w.color);
        if (hit(m, p, o, o.x - p.x, o.y - p.y)) {
          p.noBallT = 0;
          m.give(p);
          m.ball.x = p.x + p.dir * 16; m.ball.y = p.y + 2; m.ball.z = 0;
          m.stats[p.team].steals++;
          m.credit(p, 'steal');
          m.say('MINE!', p.x, p.y, 120, '#ffffff', 34);
        }
      }
      FS.Audio.sfx('item');
    }
    pay(m, p);
  };

  P.shotSpeed = (p) => SHOT_SPEED[p.sig.w.size - 1];
  // The SUPER SHOT has just left his foot.
  P.shot = function (m, p) {
    m.shotBy = p;
    p.shotId = m.ball.kickId;
    m.puff('star', m.ball.x, m.ball.y, m.ball.z, 8, p.sig.w.color);
    if (p.sig.w.cost !== 'miss') pay(m, p); // that one waits to see: stepShot
  };

  // Every step while his DASH or GROW is running.
  P.run = function (m, p) {
    const w = p.sig.w;
    if (p.state !== 'free' && p.state !== 'kick') return;
    const R = (w.act === 'grow' ? GROW : DASH).reach[w.size - 1] * (p.sig.wide || 1);
    const b = m.ball;
    if (Math.random() < 0.25 && (p.vx || p.vy)) m.puff(w.act === 'grow' ? 'dust' : 'spark', p.x, p.y, w.act === 'grow' ? 0 : 30, 1, w.color);
    if (m.phase !== 'play') return;
    for (const o of m.players) {
      const dx = o.x - p.x;
      const dy = o.y - p.y;
      if (!open(o, p) || hyp(dx, dy) > R || Math.abs(o.z - p.z) > 70) continue;
      const had = b.owner === o;
      if (!hit(m, p, o, dx, dy)) continue;
      m.shake = Math.max(m.shake, 7);
      FS.Audio.sfx('tackle');
      if (had) {
        p.noBallT = 0;
        m.give(p);
        o.noBallT = Math.max(o.noBallT, 1);
        m.stats[p.team].steals++;
        m.credit(p, 'steal');
        m.say('MINE!', p.x, p.y, 150, '#ffffff', 34);
      }
    }
    // A giant the CPU is running goes straight for whoever has the ball.
    const team = m.teams[p.team];
    if (w.act !== 'grow' || (team.human !== null && m.seatOf(p)) || p.dummy) return;
    const o = b.owner;
    if (o === p || (o && (o.team === p.team || o.role === 'gk'))) return;
    const tx = o ? o.x + o.vx * 0.15 : b.x;
    const ty = o ? o.y + o.vy * 0.15 : b.y;
    const d = hyp(tx - p.x, ty - p.y) || 1;
    p.ix = (tx - p.x) / d;
    p.iy = (ty - p.y) / d;
    p.sprint = true;
  };

  // A shoved player slides whatever he is trying to do.
  P.shove = function (p, dt) {
    p.shoveT -= dt;
    p.vx = p.shoveX;
    p.vy = p.shoveY;
    p.ix = p.iy = 0;
    p.sprint = false;
    p.charging = false;
  };

  // Is this goal his power's doing?
  P.goal = (m, k) => !!k.sig && k.sig.k === 'legend' && m.time < k.powGoal;

  // Is it a good moment? The CPU asks a few times a second.
  P.ai = function (m, p) {
    const w = p.sig.w;
    const i = w.size - 1;
    const o = m.ball.owner;
    const theirs = !!o && o.team !== p.team && o.role !== 'gk';
    const g = m.goal(1 - p.team);
    const dG = hyp(g.x - p.x, g.cy - p.y);
    switch (w.act) {
      case 'shot': return dG < 430 + 50 * i && dG > 90;
      case 'throw':
        if (theirs) return open(o, p) && hyp(o.x - p.x, o.y - p.y) < 650;
        return !!o && o.team === p.team && others(m, p).some((q) => hyp(q.x - o.x, q.y - o.y) < 160);
      case 'blast': {
        const r = BLAST[i] * (p.sig.wide || 1);
        return (theirs && open(o, p) && hyp(o.x - p.x, o.y - p.y) < r * 0.9) || near(m, p, r * 0.85).length >= 2;
      }
      case 'dash': return dG < 800 && dG > 150;
      case 'grow': return theirs ? hyp(o.x - p.x, o.y - p.y) < 450 : o === p && near(m, p, 220).length > 0;
      case 'wave': return others(m, p).length >= 2 && (theirs || (!!o && o.team === p.team && Math.abs(g.x - o.x) < 560));
      case 'pull': return !!P.target(m, p);
    }
    return false;
  };

  // Stops whatever is still running: a kick-off, a break.
  P.reset = function (m) {
    m.throws = [];
    m.rings = [];
    m.shotBy = null;
    for (const p of m.players) {
      if (p.sig && p.sig.k === 'legend') {
        if (p.powRun) p.eff.star = p.eff.giant = 0;
        p.powRun = false;
        p.powGoal = 0;
      }
      if (p.hexFool) p.fooled = 0;
      p.hexFool = false;
      p.hexT = p.slowT = p.windedT = p.shoveT = 0;
    }
  };

  function stepThrows(m, dt) {
    for (let i = m.throws.length - 1; i >= 0; i--) {
      const t = m.throws[i];
      t.t += dt;
      if (!t.tgt || !open(t.tgt, t.by)) t.tgt = null;
      if (t.tgt) {
        const d = hyp(t.tgt.x - t.x, t.tgt.y - t.y) || 1;
        const k = 1 - Math.exp(-7 * dt);
        t.vx += (((t.tgt.x - t.x) / d) * t.sp - t.vx) * k;
        t.vy += (((t.tgt.y - t.y) / d) * t.sp - t.vy) * k;
      }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      // Whoever is in the way gets it. A good jump clears it.
      const o = m.players.find((q) => open(q, t.by) && q.z < 55 && hyp(q.x - t.x, q.y - t.y) < 24 + t.big * 5);
      if (o) {
        hit(m, t.by, o, t.vx, t.vy);
        m.shake = Math.max(m.shake, 8);
        FS.Audio.sfx('punch');
      }
      if (o || t.t > 2.2 || t.x < -30 || t.x > W + 30 || t.y < -30 || t.y > H + 30) {
        if (!o) m.puff('dust', clamp(t.x, 0, W), clamp(t.y, 0, H), 20, 4, t.color);
        m.throws.splice(i, 1);
      }
    }
  }

  // The SUPER SHOT in flight, until it is over one way or the other.
  function stepShot(m) {
    const p = m.shotBy;
    const b = m.ball;
    const w = p.sig.w;
    const dir = p.team === 0 ? 1 : -1;
    const live = m.phase === 'play' && b.kickId === p.shotId && !b.owner && b.vx * dir > 0 && hyp(b.vx, b.vy) > 250;
    if (!live) {
      m.shotBy = null;
      const scored = m.phase === 'goal' && m.goalInfo.team === p.team;
      if (w.cost === 'miss' && !scored) pay(m, p);
      return;
    }
    m.puff('spark', b.x, b.y, b.z + 8, 1, w.color);
    for (const o of m.players) {
      if (!open(o, p) || hyp(o.x - b.x, o.y - b.y) > SHOT_REACH[w.size - 1] * (p.sig.wide || 1) || b.z - o.z > 110) continue;
      // Thrown aside, out of the ball's way.
      hit(m, p, o, b.vx * 0.2, o.y >= b.y ? 1000 : -1000);
      m.shake = Math.max(m.shake, 8);
      FS.Audio.sfx('punch');
    }
  }

  Object.assign(Match.prototype, {
    // Blast rings, the wave and the magnet line. Only pictures.
    ring(k, x, y, x2, y2, r, c) {
      this.rings.push({ k, x, y, x2, y2, r, c, t: 0, dur: k === 'wave' ? 0.8 : k === 'beam' ? 0.55 : 0.65 });
    },

    // Every step of a match with drafted players in it.
    stepPowers(dt) {
      for (const p of this.players) {
        if (p.hexT > 0) p.hexT -= dt;
        // Whoever is already out cannot be hit the moment he is back.
        if (p.frozen > 0 || p.state === 'down') p.hexT = Math.max(p.hexT || 0, SPARE);
        if (p.slowT > 0) {
          p.slowT -= dt;
          if (Math.random() < dt * 8) this.puff('dust', p.x, p.y, 0, 1, '#8a8a8a');
        }
        if (p.windedT > 0) {
          p.windedT -= dt;
          p.stamina = Math.min(p.stamina, 0.05);
          p.tired = true;
          if (Math.random() < dt * 5) this.puff('spark', p.x, p.y, 70, 1, '#7fd4ff');
        }
        if (p.powRun && !(p.eff.star > 0)) {
          p.powRun = false;
          pay(this, p);
        }
      }
      if (this.phase !== 'play') this.throws.length = 0;
      else if (this.throws.length) stepThrows(this, dt);
      if (this.shotBy) stepShot(this);
    },
  });
})();
