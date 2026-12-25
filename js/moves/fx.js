'use strict';
// Fight Soccer — what a switched move looks like: the warnings on the ground (lanes,
// curved paths, landing circles, lava) and the signs over heads. Everything is drawn
// from plain data (m.mvs and p.mvPose), so a replay shows it too. Shapes and words,
// never colour alone.
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const R = FS.Render;
  const TAU = FS.TAU;
  const { clamp } = FS;
  const FX = (Mv.FX = {});
  const pr = (x, y, z) => FS.project(x, y, z || 0);

  function ring(ctx, x, y, r, color, dashed) {
    const g = pr(x, y);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.setLineDash(dashed ? [10, 7] : []);
    for (const [w, c] of [[7, 'rgba(0,0,0,0.5)'], [3.5, color]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, r * g.s, r * g.s * 0.55, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  // A dashed line along the ground through the points, with a head at the end.
  function path(ctx, m, pts, color, head) {
    const q = pts.map((p) => pr(p.x, p.y));
    ctx.lineJoin = 'round';
    for (const [w, c, dash] of [[8, 'rgba(0,0,0,0.5)', []], [4, color, [14, 9]]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.setLineDash(dash);
      ctx.lineDashOffset = -m.time * 60;
      ctx.beginPath();
      q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    if (head === false || q.length < 2) return;
    const b = q[q.length - 1];
    const a = q[q.length - 2];
    const t = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(b.x + Math.cos(t) * 8, b.y + Math.sin(t) * 8);
    ctx.lineTo(b.x + Math.cos(t + 2.5) * 15, b.y + Math.sin(t + 2.5) * 15);
    ctx.lineTo(b.x + Math.cos(t - 2.5) * 15, b.y + Math.sin(t - 2.5) * 15);
    ctx.closePath();
    ctx.fill();
  }
  const bend = (e) => Array.from({ length: 17 }, (_, i) => Mv.kit.path(e, i / 16));
  const word = (ctx, s, x, y, z, color, size) => {
    const g = pr(x, y, z);
    R.txt(ctx, s, g.x, g.y, size || 14, color, { lw: 3 });
  };

  const UNDER = {
    wind(ctx, m, e, p) {
      const q = e.plan;
      const c = p.sig.color || '#ffe94a';
      if (q.wx !== undefined) {
        path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.wx, y: q.wy }, { x: q.x1, y: q.y1 }], c);
        ring(ctx, q.wx, q.wy, 30, c);
        word(ctx, 'WALL', q.wx, q.wy, 46, c);
      } else if (q.cx !== undefined) path(ctx, m, bend(q), c);
      else if (q.x !== undefined && q.to !== undefined) {
        path(ctx, m, [{ x: p.x, y: p.y }, { x: q.x, y: q.y }], c, false);
        ring(ctx, q.x, q.y, 34, c, true);
        word(ctx, 'LAND', q.x, q.y, 0, c);
      } else if (q.x0 !== undefined) {
        path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.x, y: q.y }], c);
        word(ctx, 'CHIP', q.x0, q.y0, 110, c);
      }
    },
    drop(ctx, m, e) {
      if (e.landed) return;
      const c = e.circus ? '#ff7ad9' : '#ffd24a';
      const u = clamp(e.t / e.T, 0, 1);
      ring(ctx, e.x, e.y, 34, c, true);
      ring(ctx, e.x, e.y, 6 + 24 * u, c);
      word(ctx, 'LAND', e.x, e.y, 0, c);
      if (e.bank) {
        path(ctx, m, [{ x: e.x0, y: e.y0 }, { x: e.wx, y: e.wy }, { x: e.x, y: e.y }], c, false);
        ring(ctx, e.wx, e.wy, 24, c);
      }
    },
    flight(ctx, m, e, p) {
      const pts = e.wx === undefined ? [{ x: e.x0, y: e.y0 }, { x: e.x1, y: e.y1 }] : [{ x: e.x0, y: e.y0 }, { x: e.wx, y: e.wy }, { x: e.x1, y: e.y1 }];
      path(ctx, m, pts, p.sig.color || '#ffe94a', false);
    },
    waiting(ctx, m, e, p) {
      ring(ctx, e.x, e.y, 24, p.sig.color || '#ffffff', true);
    },
    charge(ctx, m, e) {
      if (e.stop) return;
      const nx = -e.dy * 32;
      const ny = e.dx * 32;
      const q = [pr(e.x0 + nx, e.y0 + ny), pr(e.x1 + nx, e.y1 + ny), pr(e.x1 - nx, e.y1 - ny), pr(e.x0 - nx, e.y0 - ny)];
      ctx.fillStyle = 'rgba(255,90,60,' + (0.22 + 0.1 * Math.sin(m.time * 20)).toFixed(3) + ')';
      ctx.beginPath();
      q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      path(ctx, m, [{ x: e.x0, y: e.y0 }, { x: e.x1, y: e.y1 }], '#ff5a3c');
    },
    bridge(ctx, m, e) {
      const rise = clamp(e.t / e.rise, 0, 1) * (e.t > e.rise + e.time ? clamp(1 - (e.t - e.rise - e.time) / 0.6, 0, 1) : 1);
      const end = (s) => ({ x: e.x - e.ny * e.half * s, y: e.y + e.nx * e.half * s });
      ring(ctx, end(1).x, end(1).y, 9, '#ffd24a');
      ring(ctx, end(-1).x, end(-1).y, 9, '#ffd24a');
      if (e.t < e.rise) path(ctx, m, [end(-1), end(1)], '#ffd24a', false);
      // The planks, up to the height nothing gets under.
      const h = e.top * 0.6 * rise;
      const a = end(-1);
      const b = end(1);
      const q = [pr(a.x, a.y), pr(b.x, b.y), pr(b.x, b.y, h), pr(a.x, a.y, h)];
      ctx.fillStyle = 'rgba(160,110,50,0.55)';
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let i = 1; i < 6; i++) {
        const x = a.x + ((b.x - a.x) * i) / 6;
        const y = a.y + ((b.y - a.y) * i) / 6;
        const lo = pr(x, y);
        const hi = pr(x, y, h);
        ctx.beginPath();
        ctx.moveTo(lo.x, lo.y);
        ctx.lineTo(hi.x, hi.y);
        ctx.stroke();
      }
    },
    inferno(ctx, m, e) {
      for (const q of e.lava) {
        const age = e.t - q.born;
        const g = pr(q.x, q.y);
        const hot = age > 0.2;
        ctx.globalAlpha = clamp((2 - age) * 2, 0, 1);
        ctx.fillStyle = '#3a1206';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, 24 * g.s, 13 * g.s, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = hot ? '#ff6a1f' : '#8a3a12';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y, 16 * g.s, 8 * g.s, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffe36a';
        for (let i = 0; hot && i < 3; i++) {
          const a = q.born * 7 + i * 2.1;
          ctx.fillRect(g.x + Math.cos(a) * 9 - 2, g.y + Math.sin(a) * 4 - 2 - Math.abs(Math.sin(m.time * 6 + a)) * 6, 4, 4);
        }
        ctx.globalAlpha = 1;
      }
    },
    guard(ctx, m, e, p) {
      const a = m.players[e.from];
      const b = m.players[e.to];
      const c = p.sig.color || '#7fe9ff';
      path(ctx, m, [{ x: a.x, y: a.y }, { x: b.x, y: b.y }], c, false);
      ring(ctx, e.x, e.y, e.r, c, true);
      word(ctx, '✋ LANE', e.x, e.y, 0, c);
    },
    leap(ctx, m, e, p) {
      if (e.down) return;
      const c = p.sig.color || '#ffd24a';
      ring(ctx, e.x, e.y, e.catchR, c);
      ring(ctx, e.x, e.y, e.catchR * clamp(e.t / (e.crouch + e.air), 0, 1), c, true);
      word(ctx, 'LAND', e.x, e.y, 0, c);
    },
    spring(ctx, m, e, p) {
      ring(ctx, p.x, p.y, e.go > 0 ? 20 : 55, p.sig.color || '#7fe9ff', e.go <= 0);
    },
  };

  const OVER = {
    wind(ctx, m, e, p) {
      if (p.sig.mv !== 'becks.satellite') return;
      // A dish and something in orbit: there is no missing it.
      const a = m.time * 9;
      const g = pr(p.x, p.y, 135);
      R.txt(ctx, '📡', g.x, g.y, 34, '#ffffff', { stroke: false });
      R.txt(ctx, '🛰️', g.x + Math.cos(a) * 38, g.y + Math.sin(a) * 12, 22, '#ffffff', { stroke: false });
      word(ctx, 'TACKLE HIM NOW!', p.x, p.y, 175, '#ff5a3c', 16);
    },
    turn(ctx, m) {
      const b = m.ball;
      ring(ctx, b.x, b.y, 16, '#ff5a3c');
      word(ctx, 'OPEN', b.x, b.y, 30, '#ff5a3c', 12);
    },
    zzz(ctx, m, e, p) {
      for (let i = 0; i < 3; i++) {
        const u = (m.time * 0.9 + i / 3) % 1;
        word(ctx, 'z', p.x + 14 + u * 26, p.y, 60 + u * 60, '#c9b6ff', 14 + u * 12);
      }
    },
    bridge(ctx, m, e, p) {
      word(ctx, e.t > e.rise + e.time ? 'STUCK' : 'CHIP ME', p.x, p.y, 120, '#ffd24a', 14);
    },
    charge(ctx, m, e, p) {
      if (e.t < e.wind) word(ctx, '❗', p.x, p.y, 115, '#ff5a3c', 26);
    },
    spring(ctx, m, e, p) {
      word(ctx, e.go > 0 ? '💨' : '🏹', p.x, p.y, 118, '#ffffff', 20);
    },
  };

  // The other files of js/moves add their own here. POSES: name -> (ctx, p, t).
  Object.assign(FX, { UNDER, OVER, POSES: {}, kit: { pr, path, bend, word, ring } });

  const each = (ctx, m, set) => {
    if (!m.mvs) return;
    for (const e of m.mvs) {
      const draw = set[e.k];
      if (!draw) continue;
      ctx.save();
      draw(ctx, m, e, m.players[e.pi]);
      ctx.restore();
    }
  };
  FX.under = (ctx, m) => each(ctx, m, UNDER);
  FX.over = (ctx, m) => each(ctx, m, OVER);

  // How a move's pose bends the figure. Called with the origin at his feet, facing right.
  FX.pose = function (ctx, p, t) {
    if (FX.POSES[p.mvPose]) return FX.POSES[p.mvPose](ctx, p, t);
    switch (p.mvPose) {
      case 'spread':
        ctx.scale(1.7, 1.08);
        break;
      case 'head': // head down, pawing the ground
        ctx.translate(4 * Math.sin(t * 40), 0);
        ctx.rotate(0.42);
        break;
      case 'skid':
        ctx.rotate(-0.38);
        break;
      case 'wind':
        ctx.rotate(-0.22 - 0.05 * Math.sin(t * 30));
        break;
      case 'beat':
        ctx.translate(0, -Math.abs(Math.sin(t * 9)) * 7);
        break;
      case 'crouch':
        ctx.scale(1.18, 0.7);
        break;
      case 'guard':
        ctx.scale(1.3, 0.88);
        break;
      case 'spring':
        ctx.scale(1.05, 0.88 + 0.06 * Math.sin(t * 16));
        break;
      case 'turn':
        ctx.scale(Math.cos(t * 16) || 0.1, 1);
        break;
      case 'nap':
        ctx.translate(28, -6);
        ctx.rotate(-Math.PI / 2);
        break;
      case 'wheel':
        ctx.translate(0, -40);
        ctx.rotate(t * 14);
        ctx.translate(0, 40);
        break;
    }
  };
})();
