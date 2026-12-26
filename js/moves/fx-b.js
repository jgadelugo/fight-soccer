'use strict';
// Fight Soccer — what the keepers', defenders' and last forwards' moves look like.
// Same rules as fx.js: plain data only, shapes and words, never colour alone.
(function () {
  const FS = window.FS;
  const Mv = FS.Moves;
  const FX = Mv.FX;
  const R = FS.Render;
  const { pr, path, bend, word, ring } = FX.kit;
  const TAU = FS.TAU;
  const { clamp } = FS;
  const U = FX.UNDER;
  const O = FX.OVER;
  const P = FX.POSES;

  // A shape through points in the air or on the floor.
  function poly(ctx, pts, fill, stroke, w) {
    ctx.beginPath();
    pts.forEach((q, i) => {
      const g = pr(q[0], q[1], q[2]);
      if (i) ctx.lineTo(g.x, g.y);
      else ctx.moveTo(g.x, g.y);
    });
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = w || 2;
      ctx.stroke();
    }
  }
  const line = (ctx, a, b, color, w) => poly(ctx, [a, b], null, color, w);
  // A spider's web hung upright across the goal mouth at x, from y0 to y1, h high.
  function net(ctx, x, y0, y1, h, color, w) {
    const cy = (y0 + y1) / 2;
    const half = (y1 - y0) / 2;
    const pt = (a, r) => [x, cy + Math.cos(a) * half * r, clamp(h / 2 + Math.sin(a) * (h / 2) * r, 0, h)];
    for (let i = 0; i < 12; i++) line(ctx, pt(0, 0), pt((i / 12) * TAU, 1), color, w);
    for (let ri = 1; ri <= 4; ri++) poly(ctx, Array.from({ length: 13 }, (_, i) => pt((i / 12) * TAU, ri / 4)), null, color, w);
  }
  const sun = (ctx, x, y, z, r, t) => {
    const g = pr(x, y, z);
    ctx.fillStyle = 'rgba(255,190,40,0.35)';
    ctx.beginPath();
    ctx.arc(g.x, g.y, r * 1.5 * g.s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffd24a';
    ctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + t * 1.5;
      ctx.beginPath();
      ctx.moveTo(g.x + Math.cos(a) * r * g.s * 1.1, g.y + Math.sin(a) * r * g.s * 1.1);
      ctx.lineTo(g.x + Math.cos(a) * r * g.s * 1.8, g.y + Math.sin(a) * r * g.s * 1.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff9a1f';
    ctx.beginPath();
    ctx.arc(g.x, g.y, r * g.s, 0, TAU);
    ctx.fill();
  };

  // ---------------------------------------------------------------- keepers
  // A round cobweb, facing us, from his boots to his chest.
  O.web = (ctx, m, e, p) => {
    const g = m.goal(p.team);
    const x = p.x + (p.team ? -12 : 12);
    const c = pr(x, p.y, 34);
    const r = 50 * c.s;
    const pt = (i, k) => [c.x + Math.cos((i / 10) * TAU) * r * k, c.y + Math.sin((i / 10) * TAU) * r * k * 0.82];
    ctx.fillStyle = 'rgba(225,240,255,0.22)';
    for (const [w, col] of [[5, 'rgba(0,0,0,0.45)'], [2, '#f4f9ff']]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(...pt(i, 1));
      }
      for (const k of [0.35, 0.65, 1]) for (let i = 0; i <= 10; i++) if (i) ctx.lineTo(...pt(i, k));
      else ctx.moveTo(...pt(0, k));
      ctx.stroke();
    }
    line(ctx, [x, p.y - 30, 58], [g.x, g.y0, g.h], '#e8f4ff', 2);
    line(ctx, [x, p.y + 30, 58], [g.x, g.y1, g.h], '#e8f4ff', 2);
    word(ctx, 'LOW ONLY', x, p.y, -30, '#e8f4ff', 13);
  };
  O.thread = (ctx, m, e, p) => {
    line(ctx, [p.x, p.y, 62], [e.x, e.y, 70], '#ffffff', 3);
    line(ctx, [p.x, p.y, 40], [e.x, e.y, 30], '#e8f4ff', 1.5);
    const g = pr(e.x, e.y, 70);
    R.txt(ctx, '🕷️', g.x, g.y, 20, '#ffffff', { stroke: false });
  };
  // A hood of web bulging out over the whole mouth.
  O.dome = (ctx, m, e, p) => {
    const fade = clamp((e.rise + e.hold + 0.25 - e.t) * 4, 0, 1);
    const up = clamp(e.t / e.rise, 0, 1);
    if (fade <= 0) return;
    const g = m.goal(p.team);
    const depth = (e.x - g.x) * 2.4;
    // v: across the mouth (0..1). u: from the grass, out and over to the bar.
    const pt = (v, u) => {
      const bulge = Math.sin(Math.PI * (0.12 + 0.76 * v));
      const a = (u * Math.PI) / 2;
      return [g.x + depth * bulge * Math.cos(a), e.y0 + (e.y1 - e.y0) * v, e.h * 1.15 * up * Math.sin(a)];
    };
    const V = 6;
    const U_ = 4;
    ctx.globalAlpha = fade;
    for (let i = 0; i < V; i++) {
      for (let j = 0; j < U_; j++) poly(ctx, [pt(i / V, j / U_), pt((i + 1) / V, j / U_), pt((i + 1) / V, (j + 1) / U_), pt(i / V, (j + 1) / U_)], 'rgba(215,238,255,0.22)', '#ffffff', 2.5);
    }
    word(ctx, 'WEB', ...pt(0.5, 1).slice(0, 2), e.h * 1.15 + 16, '#ffffff', 18);
    ctx.globalAlpha = 1;
  };
  O.fake = (ctx, m, e, p) => {
    if (e.t < e.fake) word(ctx, e.way < 0 ? '⇧' : '⇩', p.x, p.y + e.way * 46, 40, '#ffd24a', 34);
  };
  O.stare = (ctx, m, e, p) => {
    const b = m.ball;
    for (const s of [-5, 5]) {
      ctx.setLineDash([6, 8]);
      line(ctx, [p.x, p.y + s, 66], [b.x, b.y + s, b.z + 10], 'rgba(255,210,74,0.8)', 2.5);
      ctx.setLineDash([]);
    }
    const g = pr(p.x, p.y, 138);
    R.txt(ctx, '👁️', g.x, g.y, 24, '#ffffff', { stroke: false });
  };
  // Two more of him, one of them always diving.
  O.mirror = (ctx, m, e, p) => {
    const def = m.teams[p.team].def;
    for (const i of [0, 1]) {
      const y = clamp(p.y + Math.sin(m.time * 3.1 + i * Math.PI) * 74, e.y0, e.y1);
      const x = e.x + Math.sin(m.time * 5 + i * 2) * 16;
      const g = pr(x, y);
      const lean = Math.sin(m.time * 2.3 + i * 2.6);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.scale(g.s, g.s);
      ctx.rotate(lean > 0.5 ? (i ? 1.2 : -1.2) : 0);
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(m.time * 22 + i);
      ctx.fillStyle = def.gk || '#2ec4b6';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.rect(-13, -54, 26, 38);
      ctx.rect(-12, -17, 9, 17);
      ctx.rect(3, -17, 9, 17);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -68, 14, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);
    for (const o of m.players) if (o.team !== p.team && m.ball.owner === o) word(ctx, '??', o.x, o.y, 112, '#ff7ad9', 26);
  };

  // ---------------------------------------------------------------- warnings
  const wind = U.wind;
  U.wind = (ctx, m, e, p) => {
    const q = e.plan;
    switch (p.sig.mv) {
      case 'bala.fuse':
        path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.x1, y: q.y1 }], '#ff7a1f');
        word(ctx, 'FUSE', q.x0, q.y0, 40, '#ff7a1f', 14);
        break;
      case 'bala.corkscrew': {
        const pts = Array.from({ length: 25 }, (_, i) => {
          const u = i / 24;
          const v = 1 - u;
          const c = (a, b, c2, d) => v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c2 + u * u * u * d;
          return { x: c(q.x0, q.ax, q.bx, q.x1), y: c(q.y0, q.ay, q.by, q.y1) };
        });
        path(ctx, m, pts, '#ff7a1f');
        for (const [i, s] of [[7, '1'], [17, '2']]) {
          ring(ctx, pts[i].x, pts[i].y, 22, '#ff7a1f');
          word(ctx, s, pts[i].x, pts[i].y, 30, '#ffffff', 18);
        }
        break;
      }
      case 'rei.solar':
        path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.x1, y: q.y1 }], '#ffd24a');
        word(ctx, 'IN THE WAY!', (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, 26, '#ffd24a', 14);
        break;
      case 'juancho.haunted':
        // Two roads: which one is real?
        path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.x1, y: q.y1 }], '#c79bff');
        path(ctx, m, [{ x: q.x0, y: q.y0 }, { x: q.gx, y: q.gy }], '#c79bff');
        word(ctx, '?', q.x1, q.y1, 30, '#c79bff', 22);
        word(ctx, '?', q.gx, q.gy, 30, '#c79bff', 22);
        break;
      case 'diez.divine':
        ring(ctx, q.x, q.y, 36, '#ffffff', true);
        word(ctx, 'FROM THE CLOUDS', q.x, q.y, 0, '#ffffff', 13);
        break;
      case 'diez.switch': {
        const g = m.goal(1 - p.team);
        path(ctx, m, [{ x: p.x, y: p.y }, { x: g.x, y: g.cy }], '#ff5a3c');
        break;
      }
      default:
        wind(ctx, m, e, p);
    }
  };
  const over = O.wind;
  O.wind = (ctx, m, e, p) => {
    if (p.sig.mv === 'rei.solar') {
      sun(ctx, p.x - FS.Moves.kit.dir(p) * 14, p.y, 105, 26 + e.t * 34, m.time);
      word(ctx, '❗', p.x, p.y, 190, '#ff5a3c', 28);
      return;
    }
    if (p.sig.mv === 'diez.switch') return;
    over(ctx, m, e, p);
  };

  // ---------------------------------------------------------------- defenders
  const guard = U.guard;
  U.guard = (ctx, m, e, p) => {
    guard(ctx, m, e, p);
    if (p.sig.mv !== 'capitano.lockdown') return;
    // A bar of light across the lane, with its posts.
    const a = m.players[e.from];
    const b = m.players[e.to];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / l) * e.r;
    const ny = ((b.x - a.x) / l) * e.r;
    const ends = [[e.x + nx, e.y + ny], [e.x - nx, e.y - ny]];
    for (const z of [16, 34]) {
      line(ctx, [ends[0][0], ends[0][1], z], [ends[1][0], ends[1][1], z], 'rgba(0,0,0,0.6)', 9);
      line(ctx, [ends[0][0], ends[0][1], z], [ends[1][0], ends[1][1], z], '#ffe94a', 5);
    }
    for (const q of ends) line(ctx, [q[0], q[1], 0], [q[0], q[1], 46], '#ffffff', 6);
    const g = pr(e.x, e.y, 58);
    R.txt(ctx, '🔒', g.x, g.y, 20, '#ffffff', { stroke: false });
  };
  const charge = O.charge;
  O.charge = (ctx, m, e, p) => {
    charge(ctx, m, e, p);
    if (e.sweep && e.t >= e.wind && !e.stop) {
      // The broom of his leg, low along the grass.
      for (let i = 1; i < 5; i++) ring(ctx, p.x - e.dx * i * 20, p.y - e.dy * i * 20, 22 - i * 3, '#e8f4ff', true);
      return;
    }
    if (!e.wall) return;
    // Castle towers abreast, going where he goes. Each has a face, a side and a top,
    // so it reads however he is running.
    const nx = -e.dy;
    const ny = e.dx;
    const h = 44 * (e.t < e.wind ? e.t / e.wind : 1);
    for (const s of [-46, 0, 46].sort((a, b) => ny * (a - b))) {
      const c = [p.x + e.dx * 34 + nx * s, p.y + e.dy * 34 + ny * s];
      const at = (i, j, z) => [c[0] + i * 17, c[1] + j * 15, z];
      poly(ctx, [at(-1, -1, h), at(1, -1, h), at(1, 1, h), at(-1, 1, h)], '#c9c9d6', '#2b2b33', 2);
      poly(ctx, [at(-1, 1, 0), at(1, 1, 0), at(1, 1, h), at(-1, 1, h)], '#8f8fa0', '#2b2b33', 2.5);
      for (const i of [-1, 0.3]) poly(ctx, [at(i, 1, h), at(i + 0.7, 1, h), at(i + 0.7, 1, h + 13), at(i, 1, h + 13)], '#b9b9c6', '#2b2b33', 2);
    }
  };
  const flight = U.flight;
  U.flight = (ctx, m, e, p) => {
    flight(ctx, m, e, p);
    const b = m.ball;
    if (b.kickId !== e.kick || b.owner) return;
    const l = Math.hypot(b.vx, b.vy) || 1;
    if (e.sun) return sun(ctx, b.x, b.y, b.z + 8, 20, m.time);
    if (p.sig.mv !== 'bala.ricochet') return;
    for (let i = 1; i < 6; i++) {
      const g = pr(b.x - (b.vx / l) * i * 17, b.y - (b.vy / l) * i * 17, b.z + 6);
      ctx.fillStyle = i % 2 ? '#ff7a1f' : '#ffd24a';
      ctx.beginPath();
      ctx.arc(g.x, g.y, (12 - i * 1.7) * g.s, 0, TAU);
      ctx.fill();
    }
  };
  O.fuse = (ctx, m, e) => {
    if (e.gone) return;
    const b = m.ball;
    const g = pr(b.x, b.y, b.z + 30);
    R.txt(ctx, '🧨', g.x, g.y, 22, '#ffffff', { stroke: false });
    word(ctx, Math.max(0, e.burst - e.t).toFixed(1), b.x, b.y, b.z + 52, '#ff7a1f', 18);
  };
  U.screw = (ctx, m, e) => {
    const b = m.ball;
    const a = m.time * 30;
    ring(ctx, b.x, b.y, 17, '#ff7a1f');
    for (const s of [0, Math.PI]) line(ctx, [b.x, b.y, b.z + 6], [b.x + Math.cos(a + s) * 26, b.y + Math.sin(a + s) * 26, b.z + 6], '#ffd24a', 4);
  };
  // A narrow lane of sound, and the roar going down it.
  U.call = (ctx, m, e) => {
    const nx = -e.dy * e.half;
    const ny = e.dx * e.half;
    const x1 = e.x0 + e.dx * e.len;
    const y1 = e.y0 + e.dy * e.len;
    ctx.setLineDash([12, 8]);
    poly(ctx, [[e.x0 + nx, e.y0 + ny, 0], [x1 + nx, y1 + ny, 0], [x1 - nx, y1 - ny, 0], [e.x0 - nx, e.y0 - ny, 0]], 'rgba(255,200,60,0.18)', '#ffd24a', 3);
    ctx.setLineDash([]);
    if (e.t < e.wind) return;
    const front = Math.min(e.len, (e.t - e.wind) * e.sp);
    for (let k = 0; k < 3; k++) {
      const a = front - k * 60;
      if (a < 0) break;
      const cx = e.x0 + e.dx * a;
      const cy = e.y0 + e.dy * a;
      poly(ctx, [[cx + nx, cy + ny, 0], [cx + nx * 0.7, cy + ny * 0.7, 44], [cx + e.dx * 26, cy + e.dy * 26, 62], [cx - nx * 0.7, cy - ny * 0.7, 44], [cx - nx, cy - ny, 0]], null, '#fff3b0', 6 - k);
    }
  };
  // The ground itself, rolling.
  U.quake = (ctx, m, e) => {
    const H = m.pens ? 0 : FS.PITCH.h;
    if (e.t < e.wind) {
      for (let i = 1; i <= 3; i++) ring(ctx, e.x0, e.y0, 30 * i + 20 * ((e.t * 3) % 1), '#c9a56a', true);
      path(ctx, m, [{ x: e.x0, y: e.y0 }, { x: e.x0 + e.way * e.len, y: e.y0 }], '#ff5a3c');
      word(ctx, 'JUMP!', e.x0 + e.way * 150, e.y0, 20, '#ff5a3c', 20);
      return;
    }
    const x = e.x0 + e.way * Math.min(e.len, (e.t - e.wind) * e.sp);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const y = (H * (i + 0.5)) / n;
      const h = 26 + 18 * Math.sin(e.t * 18 + i * 1.7);
      const x0 = x - e.way * 30;
      poly(ctx, [[x0, y - H / n / 2, 0], [x, y, h], [x0, y + H / n / 2, 0]], '#8a6a3a', '#3a2a12', 2);
      poly(ctx, [[x, y, h], [x + e.way * 16, y + 8, 0], [x, y + H / n / 2, 0]], '#4f8a2a', null);
    }
  };
  // The ball that is not there.
  O.ghost = (ctx, m, e) => {
    const u = clamp(e.t / e.dur, 0, 1);
    for (let i = 3; i >= 0; i--) {
      const v = clamp(u - i * 0.05, 0, 1);
      const g = pr(e.x0 + (e.x1 - e.x0) * v, e.y0 + (e.y1 - e.y0) * v, 30);
      ctx.globalAlpha = 0.75 - i * 0.17;
      R.txt(ctx, i ? '⚪' : '👻', g.x, g.y, i ? 16 : 30, '#ffffff', { stroke: false });
    }
    ctx.globalAlpha = 1;
  };
  U.boo = (ctx, m, e) => {
    const g = pr(e.x, e.y);
    const r = (14 + 30 * clamp(e.t / 0.55, 0, 1)) * g.s;
    ctx.fillStyle = 'rgba(20,0,40,0.65)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, r, r * 0.55, 0, 0, TAU);
    ctx.fill();
    ring(ctx, e.x, e.y, 46, '#c79bff', true);
    word(ctx, '👻', e.x, e.y, 34, '#ffffff', 26);
  };
  // Night falls at their end. The ball keeps a light round it.
  O.midnight = (ctx, m, e, p) => {
    const g = m.goal(1 - p.team);
    const x = g.x + (g.x < 100 ? 430 : -430);
    const a = 0.5 * clamp(e.t * 4, 0, 1) * clamp((e.dur - e.t) * 3, 0, 1);
    poly(ctx, [[g.x, 0, 0], [x, 0, 0], [x, FS.PITCH.h, 0], [g.x, FS.PITCH.h, 0]], 'rgba(10,6,48,' + a.toFixed(2) + ')');
    const moon = pr((g.x + x) / 2, 40, 200);
    R.txt(ctx, '🌙', moon.x, moon.y, 34, '#ffffff', { stroke: false });
    for (let i = 0; i < 4; i++) {
      const u = (m.time * 1.3 + i * 0.27) % 1;
      const bx = x + (g.x - x) * u;
      const by = g.cy + Math.sin(i * 2.4 + m.time) * 90;
      const q = pr(bx, by, 26);
      ctx.strokeStyle = 'rgba(199,155,255,' + (0.8 - u * 0.5).toFixed(2) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 8 * q.s, 0, TAU);
      ctx.stroke();
    }
    const b = m.ball;
    ring(ctx, b.x, b.y, 18, '#ffffff');
    const k = m.players[e.keeper];
    if (k) word(ctx, '💤?', k.x, k.y, 118, '#c79bff', 18);
  };

  // ---------------------------------------------------------------- Caroloca
  const clockFace = (ctx, x, y, z, r, turn) => {
    const g = pr(x, y, z);
    ctx.strokeStyle = '#7fe9ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(g.x, g.y, r, 0, TAU);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + Math.cos(turn) * r * 0.8, g.y + Math.sin(turn) * r * 0.8);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + Math.cos(turn / 12) * r * 0.5, g.y + Math.sin(turn / 12) * r * 0.5);
    ctx.stroke();
  };
  // Where she would go back to, shown for as long as the meter is full.
  const under = FX.under;
  FX.under = (ctx, m) => {
    under(ctx, m);
    for (const p of m.players) {
      if (!p.mvTrail || !p.sig || p.sig.mv !== 'caroloca.rewind' || m.meter[p.team] < 1) continue;
      const q = p.mvTrail.find((s) => m.time - s.t <= 1.4);
      if (!q || Math.hypot(q.x - p.x, q.y - p.y) < 70) continue;
      ctx.save();
      ring(ctx, q.x, q.y, 20, '#7fe9ff', true);
      clockFace(ctx, q.x, q.y, 36, 11, -m.time * 5);
      ctx.restore();
    }
  };
  O.rewound = (ctx, m, e) => {
    if (e.t > 0.45) return;
    path(ctx, m, [{ x: e.x, y: e.y }, { x: e.x1, y: e.y1 }], '#7fe9ff');
    for (let i = 0; i < 4; i++) clockFace(ctx, e.x + ((e.x1 - e.x) * i) / 4, e.y + ((e.y1 - e.y) * i) / 4, 40, 14, -m.time * 20 + i);
    word(ctx, '⏪', e.x, e.y, 60, '#7fe9ff', 28);
  };
  O.taxi = (ctx, m, e) => {
    if (!e.on) {
      // On its way with the ball.
      const b = m.ball;
      const g = pr(b.x, b.y, b.z + 30);
      R.txt(ctx, '🚕', g.x, g.y, 24, '#ffffff', { stroke: false });
      return;
    }
    const q = m.players[e.to];
    const d = q.team ? -1 : 1;
    // The sign on the roof, and the wheels under him.
    const s = pr(q.x, q.y, 130);
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(s.x - 24, s.y - 10, 48, 20);
    ctx.fill();
    ctx.stroke();
    R.txt(ctx, 'TAXI', s.x, s.y, 14, '#111111', { stroke: false });
    for (let i = 0; i < 3; i++) line(ctx, [q.x - d * 24, q.y - 14 + i * 14, 12 + i * 9], [q.x - d * (62 + 14 * Math.sin(m.time * 30 + i)), q.y - 14 + i * 14, 12 + i * 9], '#ffd60a', 4);
  };
  // A striped lane where the clocks run slow.
  U.tunnel = (ctx, m, e) => {
    const l = Math.hypot(e.x1 - e.x0, e.y1 - e.y0) || 1;
    const dx = (e.x1 - e.x0) / l;
    const dy = (e.y1 - e.y0) / l;
    const nx = -dy * e.half;
    const ny = dx * e.half;
    const a = clamp(e.t * 5, 0, 1) * clamp((e.dur - e.t) * 2, 0, 1);
    ctx.globalAlpha = a;
    for (let s = 0, i = 0; s < l; s += 50, i++) {
      const t = Math.min(l, s + 50);
      const A = [e.x0 + dx * s, e.y0 + dy * s];
      const B = [e.x0 + dx * t, e.y0 + dy * t];
      poly(ctx, [[A[0] + nx, A[1] + ny, 0], [B[0] + nx, B[1] + ny, 0], [B[0] - nx, B[1] - ny, 0], [A[0] - nx, A[1] - ny, 0]], i % 2 ? 'rgba(90,60,200,0.42)' : 'rgba(127,233,255,0.3)');
    }
    for (let s = 40; s < l; s += 160) {
      const x = e.x0 + dx * s;
      const y = e.y0 + dy * s;
      poly(ctx, Array.from({ length: 9 }, (_, i) => {
        const g = (i / 8) * Math.PI;
        return [x + nx * Math.cos(g), y + ny * Math.cos(g), Math.sin(g) * 76];
      }), null, '#7fe9ff', 3);
      clockFace(ctx, x, y, 92, 12, m.time * 1.2 + s);
    }
    ctx.globalAlpha = 1;
    word(ctx, 'SLOW', (e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, 0, '#ffffff', 22);
  };

  // ---------------------------------------------------------------- forwards
  const crown = (ctx, x, y, z, r) => {
    const g = pr(x, y, z);
    const s = r * g.s;
    ctx.fillStyle = '#ffd24a';
    ctx.strokeStyle = '#5a3a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    [[-1, 0.5], [-1, -0.6], [-0.5, 0], [0, -0.9], [0.5, 0], [1, -0.6], [1, 0.5]].forEach(([a, b], i) => (i ? ctx.lineTo(g.x + a * s, g.y + b * s) : ctx.moveTo(g.x + a * s, g.y + b * s)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  U.volley = (ctx, m, e, p) => {
    if (e.hit) return;
    ring(ctx, e.x, e.y, 30, '#ffd24a', true);
    word(ctx, 'VOLLEY', e.x, e.y, 0, '#ffd24a', 14);
    crown(ctx, p.x, p.y, p.z + 122, 16);
  };
  const drop = U.drop;
  U.drop = (ctx, m, e, p) => {
    drop(ctx, m, e, p);
    if (e.crown && !e.landed) crown(ctx, m.ball.x, m.ball.y, m.ball.z + 30, 17);
  };
  O.heel = (ctx, m, e) => {
    path(ctx, m, [{ x: e.x, y: e.y }, { x: e.x1, y: e.y1 }], '#ffffff');
    const g = pr(e.x, e.y, 20);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(g.x, g.y, (20 + e.t * 50) * g.s, -1, 2.4);
    ctx.stroke();
  };
  O.law = (ctx, m, e, p) => {
    const o = m.players[e.who];
    // The arm across him, and the eye of the referee while it lasts.
    if (e.t < 0.35) {
      line(ctx, [p.x, p.y, 58], [o.x, o.y, 58], '#111111', 12);
      line(ctx, [p.x, p.y, 58], [o.x, o.y, 58], '#e0a878', 7);
      word(ctx, '🟨?', p.x, p.y, 120, '#ffe100', 22);
    }
  };
  // Out of the clouds.
  O.divine = (ctx, m, e) => {
    const a = clamp(e.t * 4, 0, 1);
    ring(ctx, e.x, e.y, 36, '#ffffff', true);
    ring(ctx, e.x, e.y, 6 + 30 * clamp(e.t / e.T, 0, 1), '#ffffff');
    ctx.globalAlpha = a * 0.9;
    const c = pr(e.x, e.y, 250);
    for (const [dx, dy, r] of [[-46, 6, 22], [-20, -10, 30], [14, -6, 27], [44, 6, 20], [0, 10, 28]]) {
      ctx.fillStyle = '#f4f7ff';
      ctx.beginPath();
      ctx.arc(c.x + dx, c.y + dy, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = a * 0.25;
    poly(ctx, [[e.x - 12, e.y, 240], [e.x + 12, e.y, 240], [e.x + 36, e.y, 0], [e.x - 36, e.y, 0]], '#fff3b0');
    ctx.globalAlpha = 1;
    const b = m.ball;
    line(ctx, [b.x, b.y, b.z + 22], [b.x - b.vx * 0.09, b.y - b.vy * 0.09, b.z + 22 - b.vz * 0.09], '#fff3b0', 6);
  };
  U.meg = (ctx, m, e) => {
    if (e.t > 0.6) return;
    path(ctx, m, [{ x: e.x0, y: e.y0 }, { x: e.ox, y: e.oy }, { x: e.x, y: e.y }], '#ffd24a');
    // An arch between his boots.
    poly(ctx, [[e.ox, e.oy - 20, 0], [e.ox, e.oy - 16, 24], [e.ox, e.oy, 34], [e.ox, e.oy + 16, 24], [e.ox, e.oy + 20, 0]], null, '#ffd24a', 5);
  };
  U.dime = (ctx, m, e, p) => {
    const d = FS.Moves.kit.dir(p);
    for (const s of [-8, 8]) {
      line(ctx, [p.x - d * 62, p.y + s, 0], [p.x, p.y + s, 0], 'rgba(0,0,0,0.55)', 5);
      line(ctx, [p.x - d * 40, p.y + s, 2], [p.x, p.y + s, 2], '#ffffff', 2);
    }
    ring(ctx, p.x, p.y, 16, '#ffffff');
    const g = pr(p.x + d * 24, p.y, 4);
    R.txt(ctx, '🪙', g.x, g.y, 18, '#ffffff', { stroke: false });
  };
  U.firefly = (ctx, m, e, p) => {
    const pts = e.trail.concat([{ x: p.x, y: p.y, born: e.t }]);
    for (let i = 1; i < pts.length; i++) line(ctx, [pts[i - 1].x, pts[i - 1].y, 10], [pts[i].x, pts[i].y, 10], 'rgba(216,255,90,' + (i / pts.length).toFixed(2) + ')', 2 + (i / pts.length) * 7);
    for (let i = 0; i < 7; i++) {
      const g = pr(p.x + Math.cos(m.time * 4 + i * 0.9) * (26 + i * 3), p.y + Math.sin(m.time * 5 + i * 1.3) * 22, 24 + (i % 3) * 18);
      ctx.fillStyle = 'rgba(216,255,90,0.35)';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 8 * g.s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f4ffb0';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 3 * g.s, 0, TAU);
      ctx.fill();
    }
  };

  // The drawbridge's sign goes under his boots, clear of the name over his head.
  O.bridge = (ctx, m, e, p) => word(ctx, e.t > e.rise + e.time ? 'STUCK' : 'CHIP ME', p.x, p.y, -34, '#ffd24a', 14);

  // ---------------------------------------------------------------- poses
  P.fakeout = (ctx) => ctx.rotate(0.5);
  P.stare = (ctx) => ctx.scale(1.45, 1.12);
  P.chest = (ctx, p, t) => {
    ctx.rotate(-0.2);
    ctx.scale(1.15 + 0.05 * Math.sin(t * 20), 1.1);
  };
  P.shout = (ctx, p, t) => {
    ctx.translate(2 * Math.sin(t * 60), 0);
    ctx.rotate(0.3);
  };
  P.fists = (ctx, p, t) => {
    ctx.scale(1.2, 1.25 + 0.05 * Math.sin(t * 30));
  };
  P.thump = (ctx) => ctx.scale(1.4, 0.6);
  P.low = (ctx) => ctx.scale(1.15, 0.8);
  P.slide = (ctx) => {
    ctx.translate(0, -8);
    ctx.rotate(-1.05);
  };
  P.arms = (ctx) => ctx.scale(1.35, 1.1);
  P.rise = (ctx) => ctx.scale(1.1, 0.75);
  P.royal = (ctx) => {
    ctx.translate(0, -30);
    ctx.rotate(-1.5);
    ctx.translate(0, 30);
  };
  P.flop = (ctx) => {
    ctx.translate(30, -6);
    ctx.rotate(Math.PI / 2);
  };
  P.hang = (ctx, p, t) => {
    ctx.translate(0, -56 - 3 * Math.sin(t * 8));
    ctx.rotate(-1.9);
    ctx.translate(0, 30);
  };
  P.dime = (ctx) => ctx.rotate(-0.5);
})();
