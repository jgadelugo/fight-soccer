'use strict';
// Fight Soccer — what the moves of js/moves/tricksters*.js look like. Like fx.js,
// everything comes from plain data (m.mvs, p.mvPose), so a replay shows it too.
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const R = FS.Render;
  const FX = Mv.FX;
  const { pr, path, bend, word, ring } = FX.kit;
  const TAU = FS.TAU;
  const { clamp } = FS;
  const hyp = Math.hypot;

  // ---------------------------------------------------------------- the pieces
  // A player who is not there: the same figure, see-through, at (x, y).
  function ghost(ctx, m, p, x, y, alpha, o) {
    o = o || {};
    const g = pr(x, y);
    const z = o.z || 0;
    const dir = (o.dir || p.dir) * (FS.VIEW.flip ? -1 : 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 16 * g.s, 6 * g.s, 0, 0, TAU);
    ctx.fill();
    ctx.translate(g.x, g.y - z * g.s);
    ctx.scale(g.s * 1.08 * dir, g.s * 1.08);
    R.figure(ctx, { look: p.look, kit: R.kitOf(p, m.teams[p.team].def), pose: o.pose || 'run', a: p.anim + (o.lag || 0), t: m.time, seed: p.seed });
    ctx.restore();
  }
  const ball = (ctx, x, y, z, alpha) => {
    const g = pr(x, y, z);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 9 * g.s, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 3 * g.s, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  // A filled patch of floor.
  function disc(ctx, x, y, r, fill, a0, a1) {
    const g = pr(x, y);
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (a0 !== undefined) ctx.moveTo(g.x, g.y);
    ctx.ellipse(g.x, g.y, r * g.s, r * g.s * 0.55, 0, a0 || 0, a1 === undefined ? TAU : a1);
    ctx.fill();
  }
  // A jagged bolt between two points on the screen.
  function zap(ctx, a, b, seed, wide) {
    const rnd = FS.rng(seed);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const pts = [a];
    for (let i = 1; i < 7; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / 7 + (rnd() - 0.5) * 30, y: a.y + ((b.y - a.y) * i) / 7 + (rnd() - 0.5) * 30 });
    pts.push(b);
    for (const [w, c] of [[wide + 7, '#1c2f9e'], [wide + 2, '#4fc3ff'], [wide * 0.5, '#ffffff']]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.stroke();
    }
  }
  function cloud(ctx, x, y, r, t, dark) {
    ctx.fillStyle = dark || 'rgba(35,40,60,0.92)';
    ctx.strokeStyle = '#8fb8ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + t * 0.8;
      const rr = r * (0.5 + 0.18 * Math.sin(i * 3 + t * 4));
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.28, rr, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  const emo = (ctx, s, x, y, z, size) => {
    const g = pr(x, y, z);
    R.txt(ctx, s, g.x, g.y, size * g.s, '#ffffff', { stroke: false });
  };

  // ---------------------------------------------------------------- the wind-ups
  const PLANS = {
    'bicho.meteor'(ctx, m, q) {
      // Where it will hit: a shadow that darkens, and a spark coming down on it.
      disc(ctx, q.sx, q.sy, 40, 'rgba(60,10,0,0.45)');
      ring(ctx, q.sx, q.sy, 46, '#ff7a1f', true);
      const u = (m.time * 1.6) % 1;
      emo(ctx, '☄️', q.sx, q.sy, 230 * (1 - u), 28);
      word(ctx, 'IMPACT', q.sx, q.sy, 0, '#ffb04a');
    },
    'bicho.orbital'(ctx, m, q) {
      path(ctx, m, bend(q), '#7fe9ff');
      ring(ctx, q.x1, q.y1, 46, '#7fe9ff');
      word(ctx, 'STAND HERE TO BLOCK', q.x1, q.y1, 0, '#7fe9ff', 13);
    },
    'kyky.sonic'(ctx, m, q) {
      const nx = -q.uy * 45;
      const ny = q.ux * 45;
      ctx.fillStyle = 'rgba(127,233,255,' + (0.22 + 0.1 * Math.sin(m.time * 22)).toFixed(3) + ')';
      const pts = [pr(q.sx + nx, q.sy + ny), pr(q.ex + nx, q.ey + ny), pr(q.ex - nx, q.ey - ny), pr(q.sx - nx, q.sy - ny)];
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.fill();
      path(ctx, m, [{ x: q.sx, y: q.sy }, { x: q.ex, y: q.ey }], '#7fe9ff');
    },
    'rainha.offbeat'(ctx, m, q, p) {
      path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.x, y: q.y }], '#ff7ad9');
      // ONE, and a long nothing, AND.
      const n = Math.floor(m.time * 4) % 2;
      word(ctx, n ? '♪ one…' : '♫', p.x, p.y, 135, '#ff7ad9', 22);
      for (let i = 0; i < 3; i++) disc(ctx, p.x + (i - 1) * 22, p.y + 26, 7, i === Math.floor(m.time * 6) % 3 ? '#ffd60a' : 'rgba(0,0,0,0.4)');
    },
    'magic.card'(ctx, m, q, p) {
      const d = Mv.kit.dir(p);
      [-0.62, 0, 0.62].forEach((a, i) => {
        const to = { x: clamp(p.x + d * Math.cos(a) * 330, 30, FS.PITCH.w - 30), y: clamp(p.y + Math.sin(a) * 330, 30, FS.PITCH.h - 30) };
        const lit = i === q.pick;
        path(ctx, m, [{ x: p.x, y: p.y }, to], lit ? '#ffd60a' : 'rgba(255,255,255,0.45)', lit);
        // The card at the end of the lane.
        const g = pr(to.x, to.y, lit ? 36 : 20);
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate((i - 1) * 0.3);
        ctx.fillStyle = lit ? '#fff6c2' : '#d9d9e8';
        ctx.strokeStyle = lit ? '#ffd60a' : '#444466';
        ctx.lineWidth = lit ? 5 : 2;
        R.rr(ctx, -17, -24, 34, 48, 4);
        ctx.fill();
        ctx.stroke();
        R.txt(ctx, ['♠', '♥', '♣'][i], 0, 2, 26, i === 1 ? '#d61f3a' : '#111111', { stroke: false });
        ctx.restore();
      });
    },
    'chipi.false'(ctx, m, q) {
      [{ x: q.ax, y: q.ay }, { x: q.bx, y: q.by }, { x: q.ex, y: q.ey }].forEach((e) => {
        path(ctx, m, [{ x: q.sx, y: q.sy }, e], '#ff7ad9');
        word(ctx, '?', e.x, e.y, 40, '#ff7ad9', 24);
      });
    },
    'chipi.verse'(ctx, m, q, p, e) {
      // They gather, one by one.
      const n = Math.min(8, Math.floor(e.t * 9) + 1);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.5;
        const r = 60 + (i % 3) * 36;
        ghost(ctx, m, p, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.8, 0.55, { pose: 'idle', lag: i });
      }
      ring(ctx, p.x, p.y, 34, '#ffffff', true);
      word(ctx, 'REAL', p.x, p.y, 120, '#ffffff', 14);
    },
    'migue.wire'(ctx, m, q) {
      path(ctx, m, [{ x: q.sx, y: q.sy }, { x: q.ex, y: q.ey }], '#7fe9ff');
      zap(ctx, pr(q.sx, q.sy), pr(q.ex, q.ey), Math.floor(m.time * 16) + 9, 2);
      word(ctx, 'JUMP IT OR STAND ON IT', (q.sx + q.ex) / 2, (q.sy + q.ey) / 2, 34, '#bdf3ff', 13);
    },
    'migue.thunderhead'(ctx, m, q, p, e) {
      const u = clamp(e.t / 0.75, 0, 1);
      disc(ctx, p.x, p.y, 40 + 90 * u, 'rgba(10,15,40,' + (0.45 * u).toFixed(3) + ')');
      const g = pr(p.x, p.y, 150 + 25 * u);
      cloud(ctx, g.x, g.y, 24 + 70 * u, m.time);
      const n = 1 + Math.floor(u * 3);
      for (let i = 0; i < n; i++) zap(ctx, { x: g.x + (i - (n - 1) / 2) * 34, y: g.y + 10 }, pr(p.x + (i - (n - 1) / 2) * 30, p.y, 40), Math.floor(m.time * 14) * 7 + i, 2);
      word(ctx, '21', p.x, p.y, 150 + 25 * u, '#ffffff', 16 + 26 * u);
      word(ctx, 'TACKLE HIM NOW!', p.x, p.y, 250, '#ff5a3c', 16);
    },
  };
  const UNDER = FX.UNDER;
  const wind = UNDER.wind;
  UNDER.wind = function (ctx, m, e, p) {
    if (PLANS[p.sig.mv]) PLANS[p.sig.mv](ctx, m, e.plan, p, e);
    else wind(ctx, m, e, p);
  };

  // ---------------------------------------------------------------- on the floor
  Object.assign(UNDER, {
    meteor(ctx, m, e) {
      if (!e.hit) {
        disc(ctx, e.x, e.y, 16 + 30 * clamp(e.t / e.fall, 0, 1), 'rgba(60,10,0,0.55)');
        ring(ctx, e.x, e.y, 46, '#ff7a1f', true);
        return;
      }
      // The crater.
      disc(ctx, e.x, e.y, 44, 'rgba(50,25,10,0.8)');
      disc(ctx, e.x, e.y, 24, '#ff6a1f');
      ring(ctx, e.x, e.y, 44 + 320 * (e.t - e.fall), '#ffd24a');
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.3;
        path(ctx, m, [{ x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30 }, { x: e.x + Math.cos(a) * 75, y: e.y + Math.sin(a) * 75 }], '#8a4a20', false);
      }
    },
    orbit(ctx, m, e) {
      path(ctx, m, bend(e), '#7fe9ff', false);
      ring(ctx, e.x1, e.y1, 46, '#7fe9ff');
    },
    decoy(ctx, m, e) {
      // Everything says the ball is going there.
      const u = clamp(e.t / 0.4, 0, 1);
      path(ctx, m, [{ x: e.x0, y: e.y0 }, { x: e.x0 + (e.x - e.x0) * u, y: e.y0 + (e.y - e.y0) * u }], '#ffd60a');
      ring(ctx, e.x, e.y, 34, '#ffd60a', true);
      word(ctx, 'HERE!', e.x, e.y, 0, '#ffd60a');
      ball(ctx, e.x0 + (e.x - e.x0) * u, e.y0 + (e.y - e.y0) * u, 8, 0.4);
    },
    moon(ctx, m, e, p) {
      // A lit dance floor slides along with him.
      const d = Mv.kit.dir(p);
      for (let i = 0; i < 5; i++) {
        const x = p.x + d * (i - 1) * 34;
        const c = ['#ff7ad9', '#ffd60a', '#7fe9ff', '#6dfc9a'][(i + Math.floor(m.time * 8)) % 4];
        const q = [pr(x - 15, p.y - 18), pr(x + 15, p.y - 18), pr(x + 15, p.y + 18), pr(x - 15, p.y + 18)];
        ctx.globalAlpha = 0.6 - i * 0.08;
        ctx.fillStyle = c;
        ctx.beginPath();
        q.forEach((a, j) => (j ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y)));
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    carnival(ctx, m, e, p) {
      const c = ['#ff7ad9', '#ffd60a', '#6dfc9a', '#7fe9ff'];
      e.marks.forEach((q, i) => {
        // A big arrow painted on the grass, and a mask that stares.
        const bob = 0.12 * Math.sin(m.time * 7 + i);
        const a = Math.atan2(q.y - p.y, q.x - p.x) + bob;
        const tip = { x: q.x + Math.cos(a) * 46, y: q.y + Math.sin(a) * 46 };
        path(ctx, m, [{ x: q.x - Math.cos(a) * 46, y: q.y - Math.sin(a) * 46 }, tip], c[i % 4]);
        ring(ctx, q.x, q.y, 30, c[(i + 1) % 4], true);
        emo(ctx, i % 2 ? '🎭' : '👀', q.x, q.y, 70 + 10 * Math.sin(m.time * 5 + i), 34);
        word(ctx, i % 2 ? 'PASS!' : 'OVER HERE!', q.x, q.y, 110, c[i % 4], 17);
      });
    },
    counter(ctx, m, e, p) {
      ring(ctx, p.x, p.y, 44, '#ffe94a');
      ring(ctx, p.x, p.y, 62 + 4 * Math.sin(m.time * 12), '#ffe94a', true);
    },
    vortex(ctx, m, e, p) {
      for (let i = 0; i < 3; i++) {
        const g = pr(p.x, p.y, 10 + i * 22);
        const a = m.time * 14 + i * 2;
        ctx.strokeStyle = i % 2 ? '#ffffff' : '#7fb8ff';
        ctx.lineWidth = 4;
        ctx.globalAlpha = clamp((e.dur - e.t) * 2, 0, 1);
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, (30 + i * 6) * g.s, (13 + i * 2) * g.s, 0, a, a + 4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    bull(ctx, m, e) {
      disc(ctx, e.x, e.y, e.r, 'rgba(230,30,40,' + (0.16 + 0.1 * Math.sin(m.time * 14)).toFixed(3) + ')');
      ring(ctx, e.x, e.y, e.r, '#ff2a3a');
      if (e.t < 0.75) ring(ctx, e.x, e.y, e.r * (1 - e.t / 0.75), '#ffffff', true);
      word(ctx, 'STEP OUT!', e.x, e.y + e.r * 0.85, 0, '#ffffff', 17);
    },
    sonic(ctx, m, e) {
      if (e.t > e.run) return;
      path(ctx, m, [{ x: e.sx, y: e.sy }, { x: e.ex, y: e.ey }], '#7fe9ff', false);
    },
    circle(ctx, m, e) {
      const g = pr(e.x, e.y);
      // Petals on the floor turning round, with the open side left bare.
      const gap = e.open;
      disc(ctx, e.x, e.y, e.r, 'rgba(255,122,217,0.2)', gap + 0.85, gap + TAU - 0.85);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU + m.time * 2.2;
        if (Math.cos(a - gap) > 0.65) continue;
        for (const [r, c] of [[0.95, '#ffd60a'], [0.55, '#ff7ad9']]) {
          const q = pr(e.x + Math.cos(a * (r > 0.7 ? 1 : -1)) * e.r * r, e.y + Math.sin(a * (r > 0.7 ? 1 : -1)) * e.r * r);
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 6 * g.s, 0, TAU);
          ctx.fill();
        }
      }
      word(ctx, 'WAY OUT', e.x + Math.cos(gap) * e.r * 0.85, e.y + Math.sin(gap) * e.r * 0.85, 0, '#6dfc9a', 15);
    },
    parade(ctx, m, e) {
      const c = ['#ffd60a', '#ff3d8b', '#35d0ff', '#4dff7a'];
      e.trail.forEach((q, i) => {
        const y = q.y + 22 * Math.sin(e.t * 5 + q.born * 9);
        ctx.globalAlpha = clamp((2.4 - (e.t - q.born)) * 1.5, 0, 1);
        disc(ctx, q.x, y, 22, c[i % 4]);
        emo(ctx, i % 3 ? (i % 3 === 1 ? '🎺' : '🥁') : '💃', q.x, y, 26 + 8 * Math.abs(Math.sin(m.time * 9 + i)), 26);
        ctx.globalAlpha = 1;
      });
      for (let i = 1; i < e.trail.length; i++) {
        const a = e.trail[i - 1];
        const b = e.trail[i];
        const g = pr(a.x, a.y + 22 * Math.sin(e.t * 5 + a.born * 9), 6);
        const h = pr(b.x, b.y + 22 * Math.sin(e.t * 5 + b.born * 9), 6);
        ctx.strokeStyle = c[i % 4];
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(h.x, h.y);
        ctx.stroke();
      }
    },
    double(ctx, m) {
      const b = m.ball;
      ring(ctx, b.x, b.y, 24, '#ff5a3c', true);
      word(ctx, 'LOOSE!', b.x, b.y, 0, '#ff5a3c', 13);
    },
    crash(ctx, m, e, p) {
      path(ctx, m, [{ x: p.x, y: p.y }, { x: e.x, y: e.y }], '#ffe94a');
      ring(ctx, e.x, e.y, 40, '#ffe94a');
      word(ctx, 'NEAR POST', e.x, e.y, 0, '#ffe94a');
      for (let i = 1; i < 4; i++) ghost(ctx, m, p, p.x - p.vx * 0.04 * i, p.y - p.vy * 0.04 * i, 0.3 - i * 0.07, { lag: -i });
    },
    thunder(ctx, m, e) {
      ring(ctx, e.x, e.y, 42, '#7fe9ff');
      ring(ctx, e.x, e.y, 90 - 48 * ((m.time * 1.5) % 1), '#7fe9ff', true);
      word(ctx, 'ON THE SPOT', e.x, e.y + 40, 0, '#bdf3ff', 13);
    },
    vanish(ctx, m, e) {
      if (e.out) return;
      ring(ctx, e.x, e.y, 26 + 6 * Math.sin(m.time * 10), '#c79bff');
      word(ctx, '✨ HERE ✨', e.x, e.y, 0, '#c79bff', 15);
    },
    deal(ctx, m, e) {
      ctx.globalAlpha = clamp((e.dur - e.t) * 2, 0, 1);
      path(ctx, m, [{ x: e.sx, y: e.sy }, { x: e.ex, y: e.ey }], '#ffd60a', false);
      ctx.globalAlpha = 1;
    },
    shells(ctx, m, e, p) {
      for (const [x, y] of [[e.ax, e.ay], [e.bx, e.by]]) {
        const d = hyp(x - e.x0, y - e.y0) || 1;
        const u = Math.min(1, (e.sp * e.t) / d);
        const bx = e.x0 + (x - e.x0) * u;
        const by = e.y0 + (y - e.y0) * u;
        path(ctx, m, [{ x: e.x0, y: e.y0 }, { x: bx, y: by }], 'rgba(255,122,217,0.5)', false);
        // Her own side sees through it.
        ball(ctx, bx, by, 6, m.teams[p.team].human !== null ? 0.55 : 1);
      }
    },
    wire(ctx, m, e) {
      path(ctx, m, [{ x: e.sx, y: e.sy }, { x: e.ex, y: e.ey }], '#7fe9ff', false);
      zap(ctx, pr(e.sx, e.sy, 6), pr(m.ball.x, m.ball.y, 6), Math.floor(m.time * 30), 3);
    },
  });

  // ---------------------------------------------------------------- over heads
  const OVER = FX.OVER;
  // KYKY's sling is a great forked catapult behind him, not the captain's ring.
  const spring = UNDER.spring;
  UNDER.spring = function (ctx, m, e, p) {
    if (p.sig.mv !== 'kyky.sling') spring(ctx, m, e, p);
  };
  const overSpring = OVER.spring;
  OVER.spring = function (ctx, m, e, p) {
    if (p.sig.mv !== 'kyky.sling') return overSpring(ctx, m, e, p);
    const d = Mv.kit.dir(p);
    if (e.go > 0) {
      // Let go: streaks and copies of the boot he left with.
      for (let i = 1; i < 4; i++) ghost(ctx, m, p, p.x - p.vx * 0.05 * i, p.y - p.vy * 0.05 * i, 0.4 - i * 0.1, { lag: -i });
      word(ctx, '💨', p.x, p.y, 118, '#ffffff', 24);
      return;
    }
    const top = pr(p.x - d * 70, p.y - 26, 70);
    const bot = pr(p.x - d * 70, p.y + 26, 70);
    const hip = pr(p.x - d * 8, p.y, 34);
    ctx.lineCap = 'round';
    for (const q of [top, bot]) {
      const foot = pr(p.x - d * 70, p.y);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(foot.x, foot.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      ctx.strokeStyle = '#c98a3a';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = '#ff3d3d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(hip.x, hip.y);
      ctx.stroke();
    }
    word(ctx, 'PASS TO ME', p.x, p.y, 122, '#ffffff', 14);
  };

  Object.assign(OVER, {
    hang(ctx, m, e, p) {
      // A column of air under him, rings going up, and the clock running.
      for (let i = 0; i < 3; i++) {
        const z = ((m.time * 1.4 + i / 3) % 1) * p.z;
        const g = pr(p.x, p.y, z);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, 22 * g.s, 9 * g.s, 0, 0, TAU);
        ctx.stroke();
      }
      word(ctx, 'HANGING ' + Math.max(0, e.dur - e.t).toFixed(1), p.x, p.y, p.z + 122, '#ffe94a', 15);
    },
    land(ctx, m, e, p) {
      word(ctx, 'OOF', p.x, p.y, p.z + 112, '#ffffff', 14);
    },
    orbit(ctx, m, e, p) {
      for (let i = 1; i < 7; i++) {
        const u = clamp((e.t - i * 0.05) / e.air, 0, 1);
        const at = Mv.kit.path(e, u);
        emo(ctx, i % 2 ? '✨' : '⭐', at.x, at.y, 210 * Math.sin(Math.PI * u) + 95 * u + 45, 26 - i * 2);
      }
      emo(ctx, '🪐', p.x - Mv.kit.dir(p) * 70, p.y, p.z + 90, 40);
    },
    moon(ctx, m, e, p) {
      for (let i = 0; i < 3; i++) {
        const u = (m.time * 1.3 + i / 3) % 1;
        word(ctx, i % 2 ? '♪' : '♫', p.x + Mv.kit.dir(p) * (18 + u * 46), p.y, 70 + u * 55, '#ffd60a', 24 - u * 8);
      }
    },
    carnival(ctx, m, e, p) {
      const c = ['#ff7ad9', '#ffd60a', '#6dfc9a', '#7fe9ff'];
      for (let i = 0; i < 36; i++) {
        const x = (i * 211 + 40) % FS.PITCH.w;
        const y = (i * 97 + 30) % FS.PITCH.h;
        const g = pr(x, y, 190 - ((m.time * 90 + i * 53) % 190));
        ctx.fillStyle = c[i % 4];
        ctx.fillRect(g.x, g.y, 7 * Math.abs(Math.sin(m.time * 6 + i)) + 2, 7);
      }
      ring(ctx, p.x, p.y, 20, '#ff7ad9');
    },
    counter(ctx, m, e, p) {
      word(ctx, '⚠ COUNTER', p.x, p.y, 122, '#ffe94a', 16);
    },
    bull(ctx, m, e, p) {
      const o = m.players[e.who];
      if (e.t < 0.75) word(ctx, '❗', o.x, o.y, 115, '#ff2a3a', 28);
      // The cape.
      const d = Mv.kit.dir(p);
      const a = pr(p.x + d * 16, p.y, 62);
      const sway = 10 * Math.sin(m.time * 11);
      ctx.fillStyle = '#e01b2c';
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      const k = d * (FS.VIEW.flip ? -1 : 1) * a.s;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + 34 * k, a.y - 4 * a.s);
      ctx.quadraticCurveTo(a.x + (42 * d + sway) * a.s, a.y + 28 * a.s, a.x + 36 * k + sway, a.y + 50 * a.s);
      ctx.lineTo(a.x + 4 * k, a.y + 44 * a.s);
      ctx.closePath();
      if (e.t < 0.75) {
        ctx.fill();
        ctx.stroke();
      }
    },
    after(ctx, m, e, p) {
      // The copy, running straight on, and the trail it leaves.
      const fade = clamp((e.dur - e.t) * 3, 0, 1);
      for (let i = 3; i > 0; i--) ghost(ctx, m, p, e.x - e.v * 0.06 * i, e.y, (0.36 - i * 0.09) * fade, { dir: Math.sign(e.v), lag: -i * 0.6 });
      ghost(ctx, m, p, e.x, e.y, 0.82 * fade, { dir: Math.sign(e.v) });
      ball(ctx, e.x + Math.sign(e.v) * 22, e.y, 4 + 6 * Math.abs(Math.sin(m.time * 12)), 0.45 * fade);
    },
    sonic(ctx, m, e, p) {
      if (e.t > e.run) {
        word(ctx, 'SKIDDING…', p.x, p.y, 118, '#ffffff', 14);
        return;
      }
      // The shock cone in front, and rings left in the air behind.
      const nose = { x: p.x + e.ux * 58, y: p.y + e.uy * 58 };
      const back = (s) => pr(p.x - e.ux * 55 - e.uy * s * 75, p.y - e.uy * 55 + e.ux * s * 75, 40);
      const n = pr(nose.x, nose.y, 40);
      const l = back(-1);
      const r = back(1);
      ctx.fillStyle = 'rgba(200,245,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#eaffff';
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.quadraticCurveTo(n.x, n.y, n.x, n.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      for (let i = 1; i < 6; i++) {
        const u = e.t - i * 0.09;
        if (u < 0) break;
        const g = pr(e.sx + e.ux * 830 * u, e.sy + e.uy * 830 * u, 40);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 - i * 0.13).toFixed(2) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, (8 + i * 4) * g.s, (30 + i * 11) * g.s, 0, 0, TAU);
        ctx.stroke();
      }
    },
    double(ctx, m, e, p) {
      word(ctx, e.t < 0.5 ? 'ONE…' : 'TWO!', p.x, p.y, 135, '#ffe94a', 18);
    },
    thunder(ctx, m, e, p) {
      const g = pr(p.x, p.y, 145);
      cloud(ctx, g.x, g.y, 30 + Math.min(20, e.t * 16), m.time, 'rgba(70,80,120,0.85)');
      zap(ctx, { x: g.x, y: g.y + 8 }, pr(p.x, p.y, 45), Math.floor(m.time * 12), 1.5);
    },
    vanish(ctx, m, e, p) {
      if (e.out) return;
      // The top hat, the ball peeking out of it.
      const g = pr(p.x, p.y, 112);
      const s = g.s;
      ctx.fillStyle = '#17122b';
      ctx.strokeStyle = '#c79bff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.x - 26 * s, g.y - 6 * s);
      ctx.lineTo(g.x - 19 * s, g.y + 30 * s);
      ctx.lineTo(g.x + 19 * s, g.y + 30 * s);
      ctx.lineTo(g.x + 26 * s, g.y - 6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(g.x, g.y - 6 * s, 38 * s, 9 * s, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ball(ctx, p.x, p.y, 126 + 3 * Math.sin(m.time * 14));
      word(ctx, '✨', p.x + 34, p.y, 140 + 8 * Math.sin(m.time * 9), '#ffffff', 22);
    },
    fireworks(ctx, m, e) {
      const b = m.ball;
      const c = ['#ffd60a', '#ff7ad9', '#7fe9ff', '#6dfc9a'];
      // A corkscrew round the ball, and bursts in the sky.
      for (let i = 0; i < 14; i++) {
        const u = i / 14;
        const a = m.time * 26 - i * 0.8;
        const g = pr(b.x - b.vx * u * 0.12, b.y - b.vy * u * 0.12 + Math.cos(a) * 26 * u, b.z + Math.sin(a) * 26 * u);
        ctx.fillStyle = c[i % 4];
        ctx.beginPath();
        ctx.arc(g.x, g.y, (9 - u * 6) * g.s, 0, TAU);
        ctx.fill();
      }
      for (let k = 0; k < 3; k++) {
        const u = (e.t * 2.2 + k / 3) % 1;
        const g = pr(FS.PITCH.w * (0.25 + 0.25 * k), 60, 150 + 40 * (k % 2));
        ctx.strokeStyle = c[(k + Math.floor(e.t * 2.2)) % 4];
        ctx.lineWidth = 4;
        ctx.globalAlpha = 1 - u;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          ctx.beginPath();
          ctx.moveTo(g.x + Math.cos(a) * 60 * u, g.y + Math.sin(a) * 60 * u);
          ctx.lineTo(g.x + Math.cos(a) * 85 * u, g.y + Math.sin(a) * 85 * u);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    },
    escape(ctx, m, e, p) {
      const own = m.teams[p.team].human !== null;
      for (const c of Mv.tk.twins(p, e)) ghost(ctx, m, p, c.x, c.y, own ? 0.5 : 1, { lag: c.i + 1, pose: p.moving ? 'run' : 'idle' });
    },
    verse(ctx, m, e, p) {
      const u = e.t / e.dur;
      const faint = m.teams[p.team].human !== null ? 0.5 : 1;
      for (let i = 0; i < e.fakes.length; i++) {
        const f = e.fakes[i];
        ghost(ctx, m, p, f.x, f.y, 0.75 * clamp((1 - u) * 2, 0, 1), { pose: 'kick', lag: i });
        const k = Math.min(1, u * 1.2);
        ball(ctx, f.x + (e.gx - f.x) * k, f.y + (f.ty - f.y) * k, 14 + 20 * Math.sin(Math.PI * k), faint * clamp((1 - u) * 3, 0, 1));
      }
    },
    bolt(ctx, m, e) {
      ctx.globalAlpha = clamp((e.dur - e.t) * 3, 0, 1);
      for (let i = 1; i < e.pts.length; i++) {
        const a = e.pts[i - 1];
        const b = e.pts[i];
        zap(ctx, pr(a.x, a.y, 48), pr(b.x, b.y, 48), Math.floor(m.time * 22) * 13 + i, 5);
        ring(ctx, b.x, b.y, 24, '#7fe9ff');
        emo(ctx, '⚡', b.x, b.y, 118, 30);
      }
      ctx.globalAlpha = 1;
    },
    storm(ctx, m, e) {
      const b = m.ball;
      const g = pr(b.x, b.y, b.z + 8);
      const d = Math.hypot(b.vx, b.vy) || 1;
      for (let i = 3; i > 0; i--) {
        const q = pr(b.x - (b.vx / d) * i * 40, b.y - (b.vy / d) * i * 40, b.z + 8);
        ctx.globalAlpha = 0.7 - i * 0.17;
        cloud(ctx, q.x, q.y, 30 * q.s, m.time + i);
      }
      ctx.globalAlpha = 0.72;
      cloud(ctx, g.x, g.y, 46 * g.s, m.time);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 4; i++) {
        const a = m.time * 9 + i * 1.6;
        zap(ctx, g, { x: g.x + Math.cos(a) * 80 * g.s, y: g.y + Math.sin(a) * 55 * g.s }, Math.floor(m.time * 24) + i, 2);
      }
      ball(ctx, b.x, b.y, b.z + 8);
    },
  });

  // ---------------------------------------------------------------- poses
  Object.assign(FX.POSES, {
    float(ctx, p, t) {
      ctx.translate(0, -30);
      ctx.rotate(-0.3 + 0.05 * Math.sin(t * 4));
      ctx.translate(0, 30);
    },
    dive(ctx) {
      ctx.translate(0, -30);
      ctx.rotate(0.9);
      ctx.translate(0, 30);
    },
    moon(ctx, p, t) {
      ctx.rotate(-0.2);
      ctx.translate(0, -Math.abs(Math.sin(t * 12)) * 4);
    },
    karate(ctx, p, t) {
      ctx.scale(1.3, 0.82);
      ctx.rotate(-0.12 + 0.03 * Math.sin(t * 14));
    },
    matador(ctx) {
      ctx.rotate(-0.16);
      ctx.scale(0.92, 1.1);
    },
    coil(ctx, p, t) {
      ctx.rotate(-0.5);
      ctx.scale(1.12, 0.86 + 0.04 * Math.sin(t * 40));
    },
  });
})();
